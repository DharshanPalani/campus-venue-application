import "server-only";

/**
 * Availability: what a venue looks like on a given day, and which venues are
 * free for one specific window.
 *
 * Availability is *derived*, never stored: APPROVED bookings block a slot,
 * PENDING requests are shown as a hint, everything else is ignored. The
 * calendar therefore cannot drift out of sync with the booking table.
 */
import { BOOKING_RULES, COLLEGE } from "@/lib/config";
import { db, type Queryable } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";
import {
  addDaysKey,
  clockSlots,
  DATE_FORMATS,
  durationMinutes,
  formatInstant,
  minutesOfDay,
  timeFromMinutes,
  todayKey,
  zonedDateTimeToInstant,
} from "@/lib/time";
import { bookingRepository } from "@/repositories/booking.repository";
import { venueRepository } from "@/repositories/venue.repository";
import type {
  AvailabilitySlot,
  DayAvailability,
  VenueCategory,
  VenueSlotOccupancy,
  VenueWithImage,
} from "@/types/domain";

const TZ = COLLEGE.timeZone;

function isApproved(slot: VenueSlotOccupancy): boolean {
  return slot.status === "APPROVED";
}

function overlaps(slot: VenueSlotOccupancy, start: Date, end: Date): boolean {
  return slot.start.getTime() < end.getTime() && start.getTime() < slot.end.getTime();
}

/**
 * Builds the slot grid for one day. A slot is:
 *  - PAST when it has already finished,
 *  - MINE when one of my own approved bookings occupies it,
 *  - BOOKED when an approved booking by someone else does,
 *  - REQUESTED when only a pending request covers it,
 *  - AVAILABLE otherwise.
 */
export function buildSlots(
  venue: Pick<VenueWithImage, "open_time" | "close_time" | "slot_minutes">,
  day: string,
  occupancy: VenueSlotOccupancy[],
  now = new Date(),
): AvailabilitySlot[] {
  const grid = clockSlots(venue.open_time, venue.close_time, venue.slot_minutes);
  const slots: AvailabilitySlot[] = [];

  for (let index = 0; index < grid.length - 1; index += 1) {
    const start = zonedDateTimeToInstant(day, grid[index]!, TZ);
    const end = zonedDateTimeToInstant(day, grid[index + 1]!, TZ);

    const blocking = occupancy.find((slot) => isApproved(slot) && overlaps(slot, start, end));
    const pending = occupancy.find((slot) => !isApproved(slot) && overlaps(slot, start, end));

    let state: AvailabilitySlot["state"] = "AVAILABLE";
    if (end.getTime() <= now.getTime()) state = "PAST";
    else if (blocking) state = blocking.is_mine ? "MINE" : "BOOKED";
    else if (pending) state = "REQUESTED";

    slots.push({
      start: grid[index]!,
      end: grid[index + 1]!,
      label: `${formatInstant(start, TZ, DATE_FORMATS.time)} – ${formatInstant(end, TZ, DATE_FORMATS.time)}`,
      state,
      bookingId: (blocking ?? pending)?.id,
      bookingReference: (blocking ?? pending)?.reference,
    });
  }

  return slots;
}

async function loadVenue(
  input: { venueId?: string; slug?: string },
  tx: Queryable,
): Promise<VenueWithImage> {
  const venue = input.venueId
    ? await venueRepository.findById(input.venueId, tx)
    : input.slug
      ? await venueRepository.findBySlug(input.slug, tx)
      : null;
  if (!venue) throw new NotFoundError("That venue could not be found.");
  return venue;
}

export interface DayAvailabilityQuery {
  venueId?: string;
  slug?: string;
  day: string;
  viewerId?: string;
  /** Pending requests of other people are hidden from anonymous visitors. */
  includeRequested?: boolean;
}

/** The slot grid for one venue on one day — powers the calendar and wizard. */
export async function getDayAvailability(
  query: DayAvailabilityQuery,
  tx: Queryable = db,
): Promise<DayAvailability> {
  const venue = await loadVenue(query, tx);
  const includeRequested = query.includeRequested ?? true;

  const from = zonedDateTimeToInstant(query.day, "00:00", TZ);
  const to = zonedDateTimeToInstant(addDaysKey(query.day, 1), "00:00", TZ);

  const occupancy = venue.is_active
    ? await bookingRepository.listOccupancy(
        { venueId: venue.id, from, to, viewerId: query.viewerId, includeRequested },
        tx,
      )
    : [];

  return {
    day: query.day,
    venueId: venue.id,
    venueSlug: venue.slug,
    venueName: venue.name,
    openTime: venue.open_time,
    closeTime: venue.close_time,
    slotMinutes: venue.slot_minutes,
    isActive: venue.is_active,
    isOpenDay: venue.is_active,
    slots: venue.is_active ? buildSlots(venue, query.day, occupancy) : [],
  };
}

/** Day views for several venues at once (wizard step: compare halls). */
export async function getAvailabilityForVenues(
  query: { venueIds?: string[]; day: string; viewerId?: string; category?: VenueCategory },
  tx: Queryable = db,
): Promise<DayAvailability[]> {
  const selected = query.venueIds?.length
    ? await Promise.all(query.venueIds.map((id) => venueRepository.findById(id, tx)))
    : await venueRepository.listActive(tx);

  const venues = selected.filter(
    (venue): venue is VenueWithImage =>
      Boolean(venue?.is_active) && (!query.category || venue!.category === query.category),
  );

  const from = zonedDateTimeToInstant(query.day, "00:00", TZ);
  const to = zonedDateTimeToInstant(addDaysKey(query.day, 1), "00:00", TZ);

  return Promise.all(
    venues.map(async (venue) => {
      const occupancy = await bookingRepository.listOccupancy(
        { venueId: venue.id, from, to, viewerId: query.viewerId },
        tx,
      );
      return {
        day: query.day,
        venueId: venue.id,
        venueSlug: venue.slug,
        venueName: venue.name,
        openTime: venue.open_time,
        closeTime: venue.close_time,
        slotMinutes: venue.slot_minutes,
        isActive: venue.is_active,
        isOpenDay: venue.is_active,
        slots: buildSlots(venue, query.day, occupancy),
      };
    }),
  );
}


/** Compact free/busy summary per day, used by the month calendar. */
export interface DaySummary {
  day: string;
  booked: number;
  requested: number;
  freeSlots: number;
  totalSlots: number;
  isPast: boolean;
}

export async function getMonthSummaries(
  input: { venueId: string; month: string; viewerId?: string },
  tx: Queryable = db,
): Promise<DaySummary[]> {
  const venue = await venueRepository.findById(input.venueId, tx);
  if (!venue) throw new NotFoundError("That venue could not be found.");

  const firstDay = `${input.month}-01`;
  const [year, month] = firstDay.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year!, month!, 0)).getUTCDate();

  const from = zonedDateTimeToInstant(firstDay, "00:00", TZ);
  const to = zonedDateTimeToInstant(addDaysKey(firstDay, daysInMonth), "00:00", TZ);
  const occupancy = await bookingRepository.listOccupancy(
    { venueId: venue.id, from, to, viewerId: input.viewerId },
    tx,
  );

  const now = new Date();
  const summaries: DaySummary[] = [];
  for (let index = 0; index < daysInMonth; index += 1) {
    const day = addDaysKey(firstDay, index);
    const slots = buildSlots(venue, day, occupancy, now);
    summaries.push({
      day,
      booked: slots.filter((slot) => slot.state === "BOOKED" || slot.state === "MINE").length,
      requested: slots.filter((slot) => slot.state === "REQUESTED").length,
      freeSlots: slots.filter((slot) => slot.state === "AVAILABLE").length,
      totalSlots: slots.length,
      isPast: slots.length > 0 && slots.every((slot) => slot.state === "PAST"),
    });
  }

  return summaries;
}

export interface WindowQuery {
  venueId: string;
  day: string;
  startTime: string;
  endTime: string;
  viewerId?: string;
  /** Ignore this booking, e.g. when editing it. */
  excludeBookingId?: string;
}

export interface WindowAvailability {
  venue: VenueWithImage;
  day: string;
  startTime: string;
  endTime: string;
  start: Date;
  end: Date;
  /** True when no APPROVED booking covers the window. */
  isFree: boolean;
  withinOpeningHours: boolean;
  durationMinutes: number;
  conflicts: VenueSlotOccupancy[];
  requests: VenueSlotOccupancy[];
  /** Free start times on the same day that fit the requested duration. */
  alternatives: string[];
}


/** Answers "can I book exactly this window?" together with close alternatives. */
export async function getWindowAvailability(
  query: WindowQuery,
  tx: Queryable = db,
): Promise<WindowAvailability> {
  const venue = await venueRepository.findById(query.venueId, tx);
  if (!venue) throw new NotFoundError("That venue could not be found.");

  const start = zonedDateTimeToInstant(query.day, query.startTime, TZ);
  const end = zonedDateTimeToInstant(query.day, query.endTime, TZ);
  const minutes = durationMinutes(start, end);

  const from = zonedDateTimeToInstant(query.day, "00:00", TZ);
  const to = zonedDateTimeToInstant(addDaysKey(query.day, 1), "00:00", TZ);
  const occupancy = await bookingRepository.listOccupancy(
    { venueId: venue.id, from, to, viewerId: query.viewerId },
    tx,
  );

  const inWindow = occupancy.filter(
    (slot) => slot.id !== query.excludeBookingId && overlaps(slot, start, end),
  );
  const conflicts = inWindow.filter(isApproved);
  const requests = inWindow.filter((slot) => !isApproved(slot));

  const open = minutesOfDay(venue.open_time);
  const close = minutesOfDay(venue.close_time);
  const startMinutes = minutesOfDay(query.startTime);
  const endMinutes = minutesOfDay(query.endTime);

  return {
    venue,
    day: query.day,
    startTime: query.startTime,
    endTime: query.endTime,
    start,
    end,
    isFree: conflicts.length === 0,
    withinOpeningHours: minutes > 0 && startMinutes >= open && endMinutes <= close,
    durationMinutes: minutes,
    conflicts,
    requests,
    alternatives: minutes > 0 ? freeStartTimes(venue, query.day, occupancy, minutes) : [],
  };
}

export interface VenueWindowSuggestion {
  venue: VenueWithImage;
  isFree: boolean;
  withinOpeningHours: boolean;
  capacityOk: boolean;
  conflicts: VenueSlotOccupancy[];
  requests: VenueSlotOccupancy[];
}


/**
 * Every active venue judged against one window — used when a request clashes
 * and the requester needs a suggestion they can act on immediately.
 */
export async function findFreeVenuesForWindow(
  query: {
    day: string;
    startTime: string;
    endTime: string;
    attendees?: number;
    category?: VenueCategory;
    viewerId?: string;
  },
  tx: Queryable = db,
): Promise<VenueWindowSuggestion[]> {
  const start = zonedDateTimeToInstant(query.day, query.startTime, TZ);
  const end = zonedDateTimeToInstant(query.day, query.endTime, TZ);
  const minutes = durationMinutes(start, end);
  const from = zonedDateTimeToInstant(query.day, "00:00", TZ);
  const to = zonedDateTimeToInstant(addDaysKey(query.day, 1), "00:00", TZ);

  const venues = (await venueRepository.listActive(tx)).filter(
    (venue) => !query.category || venue.category === query.category,
  );

  const suggestions = await Promise.all(
    venues.map(async (venue): Promise<VenueWindowSuggestion> => {
      const occupancy = await bookingRepository.listOccupancy(
        { venueId: venue.id, from, to, viewerId: query.viewerId },
        tx,
      );
      const inWindow = occupancy.filter((slot) => overlaps(slot, start, end));
      const open = minutesOfDay(venue.open_time);
      const close = minutesOfDay(venue.close_time);
      return {
        venue,
        isFree: inWindow.every((slot) => !isApproved(slot)),
        withinOpeningHours:
          minutes > 0 &&
          minutesOfDay(query.startTime) >= open &&
          minutesOfDay(query.endTime) <= close,
        capacityOk: query.attendees ? venue.capacity >= query.attendees : true,
        conflicts: inWindow.filter(isApproved),
        requests: inWindow.filter((slot) => !isApproved(slot)),
      };
    }),
  );

  return suggestions.sort((a, b) => {
    const rank = (item: VenueWindowSuggestion) =>
      (item.isFree && item.withinOpeningHours && item.capacityOk ? 0 : 2) + item.conflicts.length;
    const difference = rank(a) - rank(b);
    return difference !== 0 ? difference : b.venue.capacity - a.venue.capacity;
  });
}


/**
 * Start times on `day` where a block of `minutes` fits without touching an
 * approved booking, stepping along the venue's slot grid.
 */
function freeStartTimes(
  venue: Pick<VenueWithImage, "open_time" | "close_time" | "slot_minutes">,
  day: string,
  occupancy: VenueSlotOccupancy[],
  minutes: number,
  limit = 4,
): string[] {
  const blocked = occupancy.filter(isApproved);
  const open = minutesOfDay(venue.open_time);
  const close = minutesOfDay(venue.close_time);
  const step = Math.max(venue.slot_minutes, 15);
  const startTimes: string[] = [];

  for (let minute = open; minute + minutes <= close; minute += step) {
    const candidateStart = zonedDateTimeToInstant(day, timeFromMinutes(minute), TZ);
    const candidateEnd = zonedDateTimeToInstant(day, timeFromMinutes(minute + minutes), TZ);
    const clash = blocked.some((slot) => overlaps(slot, candidateStart, candidateEnd));
    if (!clash) startTimes.push(timeFromMinutes(minute));
    if (startTimes.length >= limit) break;
  }

  return startTimes;
}

/** Powers the wizard's "next free slot" shortcut, searching day by day. */
export async function suggestNextAvailableSlot(
  input: {
    venueId: string;
    fromDay?: string;
    minutes?: number;
    viewerId?: string;
    horizonDays?: number;
  },
  tx: Queryable = db,
): Promise<{ day: string; startTime: string; endTime: string } | null> {
  const venue = await venueRepository.findById(input.venueId, tx);
  if (!venue || !venue.is_active) return null;

  const minutes = input.minutes ?? BOOKING_RULES.defaultDurationMinutes;
  const firstDay = input.fromDay ?? todayKey(TZ);
  const horizon = Math.min(input.horizonDays ?? 14, 60);

  for (let offset = 0; offset < horizon; offset += 1) {
    const day = addDaysKey(firstDay, offset);
    const from = zonedDateTimeToInstant(day, "00:00", TZ);
    const to = zonedDateTimeToInstant(addDaysKey(day, 1), "00:00", TZ);
    const occupancy = await bookingRepository.listOccupancy(
      { venueId: venue.id, from, to, viewerId: input.viewerId },
      tx,
    );
    const candidate = freeStartTimes(venue, day, occupancy, minutes, 1)[0];
    if (candidate) {
      return {
        day,
        startTime: candidate,
        endTime: timeFromMinutes(minutesOfDay(candidate) + minutes),
      };
    }
  }

  return null;
}

