import "server-only";

/**
 * Booking business rules.
 *
 * Everything the product promises about bookings lives here: the state machine,
 * the open-hours and lead-time checks, the friendly pre-check for double
 * bookings (the database constraint remains the final authority), and the audit
 * entries that record who changed what.
 */
import { BOOKING_RULES, COLLEGE } from "@/lib/config";
import { withTransaction, type Queryable } from "@/lib/db";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { canCancelBooking, canManageBooking } from "@/lib/auth/guards";
import {
  addDaysKey,
  DATE_FORMATS,
  durationMinutes,
  formatInstant,
  humanDuration,
  minutesOfDay,
  toDayKey,
  todayKey,
  zonedDateTimeToInstant,
} from "@/lib/time";
import { bookingHistoryRepository } from "@/repositories/booking-history.repository";
import { bookingRepository } from "@/repositories/booking.repository";
import { venueRepository } from "@/repositories/venue.repository";
import { requireBookingEventOption } from "@/services/booking-event-option.service";
import type {
  BookingChange,
  BookingDetail,
  BookingHistoryEntry,
  User,
  VenueWithImage,
} from "@/types/domain";
import type {
  BookingCreateInput,
  BookingDecisionInput,
  BookingRequestInput,
} from "@/validations/booking";

const TZ = COLLEGE.timeZone;

interface Window {
  start: Date;
  end: Date;
  startTime: string;
  endTime: string;
}

function toWindow(day: string, startTime: string, endTime: string): Window {
  return {
    start: zonedDateTimeToInstant(day, startTime, TZ),
    end: zonedDateTimeToInstant(day, endTime, TZ),
    startTime,
    endTime,
  };
}

/** "14:00" -> "2:00 PM" */
function formatClock(time: string): string {
  const total = minutesOfDay(time);
  const hours24 = Math.floor(total / 60) % 24;
  const minutes = String(total % 60).padStart(2, "0");
  const suffix = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${minutes} ${suffix}`;
}

/**
 * Shared validation for a candidate window: ordering, duration, lead time,
 * booking horizon, opening hours and slot alignment.
 */
function validateWindow(
  window: Window,
  venue: Pick<VenueWithImage, "open_time" | "close_time" | "slot_minutes" | "is_active">,
  options: { requireGrid?: boolean; allowPast?: boolean; allowBeyondHorizon?: boolean; now?: Date } = {},
): void {
  const now = options.now ?? new Date();
  const duration = durationMinutes(window.start, window.end);

  if (duration <= 0) {
    throw new ValidationError("The end time must be after the start time.", {
      endTime: "End time must be after the start time.",
    });
  }
  if (duration > BOOKING_RULES.maxDurationMinutes) {
    throw new ValidationError(
      `A single booking cannot be longer than ${humanDuration(BOOKING_RULES.maxDurationMinutes)}.`,
      { endTime: `Maximum duration is ${humanDuration(BOOKING_RULES.maxDurationMinutes)}.` },
    );
  }
  if (
    !options.allowPast &&
    window.start.getTime() < now.getTime() + BOOKING_RULES.minLeadTimeMinutes * 60_000
  ) {
    throw new ValidationError(
      `Requests must start at least ${BOOKING_RULES.minLeadTimeMinutes} minutes from now.`,
      { startTime: "Choose a later start time." },
    );
  }
  if (!options.allowBeyondHorizon && window.start.getTime() > maxHorizon()) {
    throw new ValidationError(
      `Bookings can be made at most ${BOOKING_RULES.maxAdvanceDays} days in advance.`,
      { day: `Choose a date within the next ${BOOKING_RULES.maxAdvanceDays} days.` },
    );
  }
  if (!venue.is_active) {
    throw new ValidationError("This venue is not available for booking right now.", {
      venueId: "This venue is currently closed for bookings.",
    });
  }

  const open = minutesOfDay(venue.open_time);
  const close = minutesOfDay(venue.close_time);
  const startMinutes = minutesOfDay(window.startTime);
  const endMinutes = minutesOfDay(window.endTime);

  if (startMinutes < open || endMinutes > close) {
    throw new ValidationError(
      `Bookings for this venue must be between ${formatClock(venue.open_time)} and ${formatClock(venue.close_time)}.`,
      { startTime: "That time is outside the venue's opening hours." },
    );
  }

  if (options.requireGrid !== false && venue.slot_minutes > 0) {
    if (startMinutes % venue.slot_minutes !== 0 || endMinutes % venue.slot_minutes !== 0) {
      throw new ValidationError(
        `Times must be in steps of ${venue.slot_minutes} minutes.`,
        { startTime: `Choose a multiple of ${venue.slot_minutes} minutes.` },
      );
    }
  }
}

function maxHorizon(): number {
  return zonedDateTimeToInstant(
    addDaysKey(todayKey(TZ), BOOKING_RULES.maxAdvanceDays),
    "23:59",
    TZ,
  ).getTime();
}

/** A booking rendered as comparable strings, for the audit diff. */
interface BookingSnapshot {
  venueName: string;
  start: Date;
  end: Date;
  title: string;
  departmentEventId: string;
  eventLevelName: string;
  eventTypeName: string;
  purpose: string;
  attendeeCount: number;
  department: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  requirements: string;
  notes: string;
}

function snapshotFromDetail(booking: BookingDetail): BookingSnapshot {
  return {
    venueName: booking.venue_name,
    start: booking.effective_start,
    end: booking.effective_end,
    title: booking.title,
    departmentEventId: booking.department_event_id,
    eventLevelName: booking.event_level_name ?? "",
    eventTypeName: booking.event_type_name ?? "",
    purpose: booking.purpose,
    attendeeCount: booking.attendee_count,
    department: booking.department,
    contactName: booking.contact_name,
    contactEmail: booking.contact_email,
    contactPhone: booking.contact_phone,
    requirements: booking.requirements,
    notes: booking.notes,
  };
}

function formatWindow(start: Date, end: Date): string {
  return `${formatInstant(start, TZ, DATE_FORMATS.dayShort)}, ${formatInstant(start, TZ, DATE_FORMATS.time)} – ${formatInstant(end, TZ, DATE_FORMATS.time)}`;
}

/** Human-readable diff used for the audit trail. */
export function diffBooking(before: BookingSnapshot, after: BookingSnapshot): BookingChange[] {
  const changes: BookingChange[] = [];
  const push = (field: string, label: string, from: string, to: string) => {
    if (from !== to) changes.push({ field, label, from, to });
  };

  push("venue", "Venue", before.venueName, after.venueName);
  push("title", "Event title", before.title, after.title);
  push("department_event_id", "Department event ID", before.departmentEventId, after.departmentEventId);
  push("event_level", "Event level", before.eventLevelName || "—", after.eventLevelName || "—");
  push("event_type", "Event type", before.eventTypeName || "—", after.eventTypeName || "—");
  push(
    "time",
    "Date & time",
    formatWindow(before.start, before.end),
    formatWindow(after.start, after.end),
  );
  push("purpose", "Purpose", before.purpose, after.purpose);
  push("attendee_count", "Attendees", String(before.attendeeCount), String(after.attendeeCount));
  push("department", "Department", before.department, after.department);
  push("contact_name", "Contact person", before.contactName, after.contactName);
  push("contact_email", "Contact email", before.contactEmail, after.contactEmail);
  push("contact_phone", "Contact phone", before.contactPhone, after.contactPhone);
  push("requirements", "Requirements", before.requirements || "—", after.requirements || "—");
  push("notes", "Notes", before.notes || "—", after.notes || "—");
  return changes;
}

function describeConflicts(conflicts: BookingDetail[]): string {
  const first = conflicts[0]!;
  const listing = `${first.venue_name} · ${formatWindow(first.effective_start, first.effective_end)}`;
  if (conflicts.length === 1) {
    return `This slot is already booked (${listing}). Please choose another time or venue.`;
  }
  return `This slot overlaps ${conflicts.length} approved bookings, starting with ${listing}. Please choose another time or venue.`;
}

async function assertNoApprovedConflict(
  input: { venueId: string; start: Date; end: Date; excludeBookingId?: string },
  tx: Queryable,
): Promise<void> {
  const conflicts = await bookingRepository.findApprovedConflicts(input, tx);
  if (conflicts.length > 0) {
    throw new ConflictError(describeConflicts(conflicts), {
      time: "That slot is already taken.",
    });
  }
}

async function requireVenue(venueId: string, tx: Queryable): Promise<VenueWithImage> {
  const venue = await venueRepository.findById(venueId, tx);
  if (!venue) {
    throw new NotFoundError("That venue no longer exists.");
  }
  return venue;
}

function assertCapacity(attendees: number, venue: Pick<VenueWithImage, "capacity" | "name">): void {
  if (attendees > venue.capacity) {
    throw new ValidationError(
      `${venue.name} seats up to ${venue.capacity} people — please reduce the attendee count or choose a larger venue.`,
      { attendeeCount: `This venue seats up to ${venue.capacity}.` },
    );
  }
}

/** Form fields as database columns (used when patching an existing booking). */
function detailsColumns(input: BookingRequestInput) {
  return {
    title: input.title,
    department_event_id: input.departmentEventId,
    event_level_id: input.eventLevelId,
    event_type_id: input.eventTypeId,
    purpose: input.purpose,
    attendee_count: input.attendeeCount,
    department: input.department,
    contact_name: input.contactName,
    contact_email: input.contactEmail,
    contact_phone: input.contactPhone,
    requirements: input.requirements,
    notes: input.notes,
  };
}

/** Same fields in the shape `bookingRepository.create` expects. */
type BookingDetailsInput = Pick<
  BookingRequestInput,
  | "purpose"
  | "attendeeCount"
  | "department"
  | "contactName"
  | "contactEmail"
  | "contactPhone"
  | "requirements"
  | "notes"
  | "title"
  | "departmentEventId"
  | "eventLevelId"
  | "eventTypeId"
>;

function detailsFields(input: BookingDetailsInput) {
  return {
    title: input.title,
    departmentEventId: input.departmentEventId,
    eventLevelId: input.eventLevelId,
    eventTypeId: input.eventTypeId,
    purpose: input.purpose,
    attendeeCount: input.attendeeCount,
    department: input.department,
    contactName: input.contactName,
    contactEmail: input.contactEmail,
    contactPhone: input.contactPhone,
    requirements: input.requirements,
    notes: input.notes,
  };
}

// -- commands -----------------------------------------------------------------

/** Creates a PENDING request and records the first audit entry. */
export async function createBooking(user: User, input: BookingRequestInput): Promise<BookingDetail> {
  const [booking] = await createBookings(user, {
    ...input,
    schedule: [{ day: input.day, startTime: input.startTime, endTime: input.endTime }],
  });
  return booking!;
}

/** Creates one pending request for each selected date, atomically. */
export async function createBookings(
  user: User,
  input: BookingCreateInput,
): Promise<BookingDetail[]> {
  return withTransaction(async (tx) => {
    const venue = await requireVenue(input.venueId, tx);
    await requireBookingEventOption(input.eventLevelId, "LEVEL", {}, tx);
    await requireBookingEventOption(input.eventTypeId, "TYPE", {}, tx);
    assertCapacity(input.attendeeCount, venue);
    const created: BookingDetail[] = [];

    for (const schedule of input.schedule) {
      const window = toWindow(schedule.day, schedule.startTime, schedule.endTime);
      validateWindow(window, venue);
      await assertNoApprovedConflict(
        { venueId: venue.id, start: window.start, end: window.end },
        tx,
      );

      const reference = await bookingRepository.nextReference(
        Number(toDayKey(window.start, TZ).slice(0, 4)),
        tx,
      );
      const booking = await bookingRepository.create(
        {
          reference,
          userId: user.id,
          venueId: venue.id,
          start: window.start,
          end: window.end,
          ...detailsFields(input),
        },
        tx,
      );

      await bookingHistoryRepository.insert(
        {
          bookingId: booking.id,
          actorId: user.id,
          actorRole: user.role,
          action: "CREATED",
          summary: `Requested ${venue.name} for ${formatWindow(window.start, window.end)}`,
          note: input.notes || null,
        },
        tx,
      );

      const detail = await bookingRepository.findDetailById(booking.id, tx);
      created.push(detail!);
    }

    return created;
  });
}

/**
 * Edits an existing booking.
 *
 * Owners may edit their own PENDING requests. Administrators may edit any
 * request that has not been rejected or cancelled — including APPROVED ones,
 * where the edit becomes an official reschedule and is re-checked against the
 * conflict rules.
 */
export async function updateBooking(
  user: User,
  bookingId: string,
  input: BookingRequestInput,
): Promise<BookingDetail> {
  return withTransaction(async (tx) => {
    const current = await bookingRepository.findByIdForUpdate(bookingId, tx);
    if (!current) throw new NotFoundError("That booking request no longer exists.");
    if (!canManageBooking(user, current)) {
      throw new ForbiddenError(
        current.status === "PENDING"
          ? "You can only edit your own pending requests."
          : "Only administrators can edit a booking that has been decided.",
      );
    }

    const venue = await requireVenue(input.venueId, tx);
    await requireBookingEventOption(input.eventLevelId, "LEVEL", {
      allowDeleted: input.eventLevelId === current.event_level_id,
    }, tx);
    await requireBookingEventOption(input.eventTypeId, "TYPE", {
      allowDeleted: input.eventTypeId === current.event_type_id,
    }, tx);
    const window = toWindow(input.day, input.startTime, input.endTime);
    validateWindow(window, venue, { requireGrid: user.role !== "ADMIN" });
    assertCapacity(input.attendeeCount, venue);

    const isApproved = current.status === "APPROVED";
    await assertNoApprovedConflict(
      { venueId: venue.id, start: window.start, end: window.end, excludeBookingId: bookingId },
      tx,
    );

    const before = await bookingRepository.findDetailById(bookingId, tx);

    await bookingRepository.update(
      bookingId,
      isApproved
        ? {
            ...detailsColumns(input),
            approved_venue_id: venue.id,
            approved_start: window.start,
            approved_end: window.end,
          }
        : {
            ...detailsColumns(input),
            venue_id: venue.id,
            requested_start: window.start,
            requested_end: window.end,
          },
      tx,
    );

    const after = await bookingRepository.findDetailById(bookingId, tx);
    const changes = diffBooking(snapshotFromDetail(before!), snapshotFromDetail(after!));

    if (changes.length > 0) {
      await bookingHistoryRepository.insert(
        {
          bookingId,
          actorId: user.id,
          actorRole: user.role,
          action: "UPDATED",
          summary:
            user.role === "ADMIN"
              ? "Administrator updated the booking"
              : "Requester updated the booking details",
          changes,
        },
        tx,
      );
    }

    return after!;
  });
}

/** Statuses that can no longer be changed. */
const TERMINAL_STATUSES = new Set(["REJECTED", "CANCELLED"]);

/**
 * Administrator decision on a PENDING request. Approval may include a
 * reschedule (different venue, day or times); the requester's original request
 * stays visible in the audit trail.
 */
export async function decideBooking(
  admin: User,
  bookingId: string,
  input: BookingDecisionInput,
): Promise<BookingDetail> {
  if (admin.role !== "ADMIN") {
    throw new ForbiddenError("Only administrators can approve or reject requests.");
  }

  return withTransaction(async (tx) => {
    const current = await bookingRepository.findByIdForUpdate(bookingId, tx);
    if (!current) throw new NotFoundError("That booking request no longer exists.");
    if (current.status !== "PENDING") {
      throw new ConflictError(
        `This request has already been ${current.status.toLowerCase()} and cannot be decided again.`,
      );
    }

    const now = new Date();
    const reason = input.reason?.trim() ?? "";
    const before = await bookingRepository.findDetailById(bookingId, tx);

    if (input.decision === "REJECT") {
      if (reason.length < 5) {
        throw new ValidationError("Please give the requester a reason for the rejection.", {
          reason: "Explain briefly why this request cannot be accommodated.",
        });
      }

      await bookingRepository.update(
        bookingId,
        {
          status: "REJECTED",
          reviewed_by: admin.id,
          reviewed_at: now,
          rejected_at: now,
          decision_reason: reason,
        },
        tx,
      );

      await bookingHistoryRepository.insert(
        {
          bookingId,
          actorId: admin.id,
          actorRole: "ADMIN",
          action: "REJECTED",
          summary: "Booking request rejected",
          note: reason,
        },
        tx,
      );

      return (await bookingRepository.findDetailById(bookingId, tx))!;
    }

    // -- approval, optionally rescheduled ------------------------------------
    const venueId = input.approvedVenueId || current.venue_id;
    const day = input.approvedDay || toDayKey(current.requested_start, TZ);
    const startTime =
      input.approvedStartTime || formatInstant(current.requested_start, TZ, DATE_FORMATS.clock);
    const endTime =
      input.approvedEndTime || formatInstant(current.requested_end, TZ, DATE_FORMATS.clock);

    const venue = await requireVenue(venueId, tx);
    const window = toWindow(day, startTime, endTime);

    validateWindow(window, venue, { requireGrid: false, allowPast: true, allowBeyondHorizon: true });
    assertCapacity(current.attendee_count, venue);
    await assertNoApprovedConflict(
      { venueId: venue.id, start: window.start, end: window.end, excludeBookingId: bookingId },
      tx,
    );

    await bookingRepository.update(
      bookingId,
      {
        status: "APPROVED",
        approved_venue_id: venue.id,
        approved_start: window.start,
        approved_end: window.end,
        reviewed_by: admin.id,
        reviewed_at: now,
        approved_at: now,
        decision_reason: reason || null,
      },
      tx,
    );

    const after = await bookingRepository.findDetailById(bookingId, tx);
    const changes = diffBooking(snapshotFromDetail(before!), snapshotFromDetail(after!));
    const rescheduled = changes.length > 0;

    if (rescheduled) {
      await bookingHistoryRepository.insert(
        {
          bookingId,
          actorId: admin.id,
          actorRole: "ADMIN",
          action: "UPDATED",
          summary: "Administrator adjusted the request while approving it",
          changes,
          note: reason || null,
        },
        tx,
      );
    }

    await bookingHistoryRepository.insert(
      {
        bookingId,
        actorId: admin.id,
        actorRole: "ADMIN",
        action: "APPROVED",
        summary: rescheduled
          ? `Booking approved for ${venue.name} on the adjusted slot`
          : `Booking approved for ${venue.name}`,
        note: reason || null,
      },
      tx,
    );

    return after!;
  });
}

/**
 * Cancels a request or revokes an approval. Because the effective columns are
 * derived from the status, cancelling instantly frees the slot for the
 * database's exclusion constraint.
 */
export async function cancelBooking(
  user: User,
  bookingId: string,
  reason: string,
): Promise<BookingDetail> {
  return withTransaction(async (tx) => {
    const current = await bookingRepository.findByIdForUpdate(bookingId, tx);
    if (!current) throw new NotFoundError("That booking request no longer exists.");
    if (TERMINAL_STATUSES.has(current.status)) {
      throw new ConflictError(
        `This booking is already ${current.status.toLowerCase()} and cannot be cancelled.`,
      );
    }
    if (!canCancelBooking(user, current)) {
      throw new ForbiddenError(
        current.status === "APPROVED" && current.user_id !== user.id
          ? "Only an administrator can cancel an approved booking."
          : "You can only cancel your own pending requests.",
      );
    }

    const wasApproved = current.status === "APPROVED";
    const trimmed = reason.trim();

    await bookingRepository.update(
      bookingId,
      {
        status: "CANCELLED",
        cancelled_at: new Date(),
        cancelled_by: user.id,
        decision_reason: trimmed || null,
      },
      tx,
    );

    await bookingHistoryRepository.insert(
      {
        bookingId,
        actorId: user.id,
        actorRole: user.role,
        action: "CANCELLED",
        summary: wasApproved
          ? "Approval withdrawn — the venue has been released"
          : "Booking request cancelled",
        note: trimmed || null,
      },
      tx,
    );

    return (await bookingRepository.findDetailById(bookingId, tx))!;
  });
}

// -- reads --------------------------------------------------------------------

/** Full booking plus audit trail, available to its owner and to administrators. */
export async function getBookingForViewer(
  user: User,
  bookingId: string,
): Promise<{ booking: BookingDetail; history: BookingHistoryEntry[] }> {
  const booking = await bookingRepository.findDetailById(bookingId);
  if (!booking) throw new NotFoundError("That booking could not be found.");
  if (user.role !== "ADMIN" && booking.user_id !== user.id) {
    throw new ForbiddenError("This booking belongs to another user.");
  }
  const history = await bookingHistoryRepository.listForBooking(bookingId);
  return { booking, history };
}

/** Reference lookup used by the public pass verification page. */
export async function findBookingByReference(reference: string): Promise<BookingDetail> {
  const booking = await bookingRepository.findByReference(reference.trim().toUpperCase());
  if (!booking) throw new NotFoundError("No booking matches that reference number.");
  return booking;
}

/** Reads the list filters shared by the My Bookings and admin booking screens. */
export function bookingListFiltersFrom(
  searchParams: Record<string, string | string[] | undefined>,
  defaults: { status?: string; sort?: string; pageSize?: number } = {},
) {
  const pick = (key: string) => {
    const value = searchParams[key];
    return Array.isArray(value) ? value[0] : value;
  };
  return {
    status: pick("status") ?? defaults.status ?? "ALL",
    sort: pick("sort") ?? defaults.sort ?? "newest",
    venueId: pick("venue") || undefined,
    search: pick("q") || undefined,
    from: pick("from") || undefined,
    to: pick("to") || undefined,
    page: Number(pick("page") ?? 1) || 1,
    pageSize: defaults.pageSize ?? 10,
  };
}

export { bookingRepository, bookingHistoryRepository };
