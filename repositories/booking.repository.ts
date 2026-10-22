/**
 * Booking persistence.
 *
 * The database owns the strongest rule in the system: the `bookings_no_overlap`
 * GiST exclusion constraint makes two APPROVED bookings on the same venue at
 * overlapping times impossible, even under concurrent approvals. Everything in
 * this file is therefore either (a) reading data, or (b) writing data in a way
 * that keeps the generated `active_*` columns consistent, which is what the
 * constraint is built from.
 */
import "server-only";

import { db, type Queryable } from "@/lib/db";
import type {
  Booking,
  BookingDetail,
  BookingFilters,
  BookingStatus,
  Paginated,
  VenueSlotOccupancy,
} from "@/types/domain";

/**
 * Booking rows joined with everything the UI needs: the effective venue
 * (approved venue if the request was rescheduled), requester details, reviewer
 * name, plus two derived flags used to tell the user their booking changed.
 */
export const BOOKING_DETAIL_SELECT = `
  SELECT b.id, b.reference, b.user_id, b.venue_id, b.requested_start, b.requested_end,
         b.approved_venue_id, b.approved_start, b.approved_end,
         b.title, b.department_event_id, b.event_level_id, b.event_type_id, b.purpose, b.attendee_count,
         b.department, b.contact_name, b.contact_email, b.contact_phone, b.requirements,
         b.notes, b.status, b.decision_reason, b.reviewed_by, b.reviewed_at, b.approved_at,
         b.rejected_at, b.cancelled_at, b.cancelled_by, b.created_at, b.updated_at,
         COALESCE(b.approved_venue_id, b.venue_id) AS effective_venue_id,
         COALESCE(b.approved_start, b.requested_start) AS effective_start,
         COALESCE(b.approved_end, b.requested_end) AS effective_end,
         v.name AS venue_name, v.slug AS venue_slug, v.location AS venue_location,
         v.capacity AS venue_capacity, v.image_url AS venue_image_url,
         event_level.name AS event_level_name, event_type.name AS event_type_name,
         u.full_name AS requester_name, u.email AS requester_email,
         u.department AS requester_department,
         r.full_name AS reviewed_by_name,
         (SELECT count(*)::int FROM booking_history h WHERE h.booking_id = b.id) AS history_count,
         EXISTS (
           SELECT 1 FROM booking_history h2
           WHERE h2.booking_id = b.id AND h2.action = 'UPDATED' AND h2.actor_role = 'ADMIN'
         ) AS updated_by_admin
  FROM bookings b
  JOIN venue_overview v ON v.id = COALESCE(b.approved_venue_id, b.venue_id)
  JOIN users u ON u.id = b.user_id
  LEFT JOIN users r ON r.id = b.reviewed_by
  LEFT JOIN booking_event_options event_level ON event_level.id = b.event_level_id
  LEFT JOIN booking_event_options event_type ON event_type.id = b.event_type_id`;

/** Columns a service is allowed to change through `update`. */
const PATCHABLE_COLUMNS = new Set([
  "venue_id",
  "requested_start",
  "requested_end",
  "title",
  "department_event_id",
  "event_level_id",
  "event_type_id",
  "purpose",
  "attendee_count",
  "department",
  "contact_name",
  "contact_email",
  "contact_phone",
  "requirements",
  "notes",
  "status",
  "decision_reason",
  "approved_venue_id",
  "approved_start",
  "approved_end",
  "reviewed_by",
  "reviewed_at",
  "approved_at",
  "rejected_at",
  "cancelled_at",
  "cancelled_by",
]);

export type BookingPatch = Partial<Record<string, string | number | Date | null>>;

export interface CreateBookingInput {
  reference: string;
  userId: string;
  venueId: string;
  start: Date;
  end: Date;
  title: string;
  departmentEventId: string;
  eventLevelId: string;
  eventTypeId: string;
  purpose: string;
  attendeeCount: number;
  department: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  requirements: string;
  notes: string;
}

export const bookingRepository = {
  /** Reserves the next human readable reference, e.g. BK-2026-00042. */
  async nextReference(year: number, tx: Queryable = db): Promise<string> {
    const row = await tx.queryOne<{ reference: string }>(
      `SELECT 'BK-' || $1::text || '-' || lpad(nextval('booking_reference_seq')::text, 5, '0') AS reference`,
      [year],
    );
    return row!.reference;
  },

  async create(input: CreateBookingInput, tx: Queryable = db): Promise<Booking> {
    const row = await tx.queryOne<Booking>(
      `INSERT INTO bookings (
         reference, user_id, venue_id, requested_start, requested_end,
         title, department_event_id, event_level_id, event_type_id, purpose,
         attendee_count, department, contact_name, contact_email, contact_phone,
         requirements, notes, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, 'PENDING')
       RETURNING *`,
      [
        input.reference,
        input.userId,
        input.venueId,
        input.start,
        input.end,
        input.title,
        input.departmentEventId,
        input.eventLevelId,
        input.eventTypeId,
        input.purpose,
        input.attendeeCount,
        input.department,
        input.contactName,
        input.contactEmail,
        input.contactPhone,
        input.requirements,
        input.notes,
      ],
    );
    return row!;
  },

  async findById(id: string, tx: Queryable = db): Promise<Booking | null> {
    return tx.queryOne<Booking>("SELECT * FROM bookings WHERE id = $1", [id]);
  },

  async findByIdForUpdate(id: string, tx: Queryable = db): Promise<Booking | null> {
    return tx.queryOne<Booking>("SELECT * FROM bookings WHERE id = $1 FOR UPDATE", [id]);
  },

  async findDetailById(id: string, tx: Queryable = db): Promise<BookingDetail | null> {
    return tx.queryOne<BookingDetail>(`${BOOKING_DETAIL_SELECT} WHERE b.id = $1`, [id]);
  },

  async findByReference(reference: string, tx: Queryable = db): Promise<BookingDetail | null> {
    return tx.queryOne<BookingDetail>(`${BOOKING_DETAIL_SELECT} WHERE b.reference = $1`, [reference]);
  },

  /** Applies a whitelisted patch. Unknown columns are ignored. */
  async update(id: string, patch: BookingPatch, tx: Queryable = db): Promise<Booking | null> {
    const entries = Object.entries(patch).filter(
      ([column, value]) => PATCHABLE_COLUMNS.has(column) && value !== undefined,
    );
    if (entries.length === 0) return this.findById(id, tx);

    const params: unknown[] = [id];
    const assignments = entries.map(([column, value]) => {
      params.push(value);
      return `${column} = $${params.length}`;
    });

    return tx.queryOne<Booking>(
      `UPDATE bookings SET ${assignments.join(", ")} WHERE id = $1 RETURNING *`,
      params,
    );
  },

  async list(
    filters: BookingFilters & { userId?: string },
    tx: Queryable = db,
  ): Promise<Paginated<BookingDetail>> {
    const page = Math.max(1, filters.page ?? 1);
    const pageSize = Math.min(50, Math.max(5, filters.pageSize ?? 10));

    const params: unknown[] = [];
    const clauses: string[] = [];

    if (filters.userId) {
      params.push(filters.userId);
      clauses.push(`b.user_id = $${params.length}`);
    }
    if (filters.venueId) {
      params.push(filters.venueId);
      clauses.push(`(b.venue_id = $${params.length} OR b.approved_venue_id = $${params.length})`);
    }
    if (filters.status === "UPCOMING") {
      clauses.push(
        `b.status = 'APPROVED' AND COALESCE(b.approved_end, b.requested_end) >= now()`,
      );
    } else if (filters.status && filters.status !== "ALL") {
      params.push(filters.status);
      clauses.push(`b.status = $${params.length}`);
    }
    if (filters.search?.trim()) {
      params.push(`%${filters.search.trim()}%`);
      const p = `$${params.length}`;
      clauses.push(
        `(b.reference ILIKE ${p} OR b.title ILIKE ${p} OR b.department_event_id ILIKE ${p}
          OR b.purpose ILIKE ${p} OR u.full_name ILIKE ${p}
          OR u.email ILIKE ${p} OR v.name ILIKE ${p} OR b.department ILIKE ${p})`,
      );
    }
    if (filters.from) {
      params.push(filters.from);
      clauses.push(`COALESCE(b.approved_end, b.requested_end) >= $${params.length}::date`);
    }
    if (filters.to) {
      params.push(filters.to);
      clauses.push(`COALESCE(b.approved_start, b.requested_start) < ($${params.length}::date + interval '1 day')`);
    }

    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const orderBy =
      filters.sort === "oldest"
        ? "b.created_at ASC"
        : filters.sort === "upcoming"
          ? "COALESCE(b.approved_start, b.requested_start) ASC"
          : "b.created_at DESC";

    const countRow = await tx.queryOne<{ total: number }>(
      `SELECT count(*)::int AS total
       FROM bookings b
       JOIN venue_overview v ON v.id = COALESCE(b.approved_venue_id, b.venue_id)
       JOIN users u ON u.id = b.user_id
       ${where}`,
      params,
    );
    const total = countRow?.total ?? 0;

    const items = await tx.query<BookingDetail>(
      `${BOOKING_DETAIL_SELECT} ${where} ORDER BY ${orderBy}
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, pageSize, (page - 1) * pageSize],
    );

    return {
      items,
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  },

  /**
   * Bookings that occupy a venue during [from, to) — APPROVED rows block the
   * slot, PENDING rows are surfaced as "requested" hints in the calendar.
   */
  async listOccupancy(
    input: { venueId: string; from: Date; to: Date; viewerId?: string; includeRequested?: boolean },
    tx: Queryable = db,
  ): Promise<VenueSlotOccupancy[]> {
    const statuses = input.includeRequested === false ? ["APPROVED"] : ["APPROVED", "PENDING"];
    return tx.query<VenueSlotOccupancy>(
      `SELECT b.id, b.reference, b.status,
              COALESCE(b.approved_venue_id, b.venue_id) AS venue_id,
              COALESCE(b.approved_start, b.requested_start) AS "start",
              COALESCE(b.approved_end, b.requested_end) AS "end",
              b.purpose,
              u.full_name AS requester_name,
              ($4::uuid IS NOT NULL AND b.user_id = $4::uuid) AS is_mine
       FROM bookings b
       JOIN users u ON u.id = b.user_id
       WHERE COALESCE(b.approved_venue_id, b.venue_id) = $1
         AND b.status = ANY($2::text[])
         AND COALESCE(b.approved_start, b.requested_start) < $3
         AND COALESCE(b.approved_end, b.requested_end) > $5
       ORDER BY "start" ASC`,
      [input.venueId, statuses, input.to, input.viewerId ?? null, input.from],
    );
  },

  /**
   * Approved bookings that clash with a candidate window. Used to produce a
   * friendly message *before* the exclusion constraint fires — the constraint
   * remains the authority.
   */
  async findApprovedConflicts(
    input: { venueId: string; start: Date; end: Date; excludeBookingId?: string },
    tx: Queryable = db,
  ): Promise<BookingDetail[]> {
    return tx.query<BookingDetail>(
      `${BOOKING_DETAIL_SELECT}
       WHERE b.status = 'APPROVED'
         AND COALESCE(b.approved_venue_id, b.venue_id) = $1
         AND COALESCE(b.approved_start, b.requested_start) < $3
         AND COALESCE(b.approved_end, b.requested_end) > $2
         AND ($4::uuid IS NULL OR b.id <> $4::uuid)
       ORDER BY COALESCE(b.approved_start, b.requested_start) ASC`,
      [input.venueId, input.start, input.end, input.excludeBookingId ?? null],
    );
  },

  /** Pending requests that would collide if they were approved for a window. */
  async findPendingConflicts(
    input: { venueId: string; start: Date; end: Date; excludeBookingId?: string },
    tx: Queryable = db,
  ): Promise<BookingDetail[]> {
    return tx.query<BookingDetail>(
      `${BOOKING_DETAIL_SELECT}
       WHERE b.status = 'PENDING'
         AND b.venue_id = $1
         AND b.requested_start < $3
         AND b.requested_end > $2
         AND ($4::uuid IS NULL OR b.id <> $4::uuid)
       ORDER BY b.requested_start ASC`,
      [input.venueId, input.start, input.end, input.excludeBookingId ?? null],
    );
  },

  /** Bookings for one user, ordered by relevance for the dashboard. */
  async listUpcomingForUser(
    userId: string,
    limit = 5,
    tx: Queryable = db,
  ): Promise<BookingDetail[]> {
    return tx.query<BookingDetail>(
      `${BOOKING_DETAIL_SELECT}
       WHERE b.user_id = $1
         AND b.status IN ('APPROVED', 'PENDING')
         AND COALESCE(b.approved_end, b.requested_end) >= now()
       ORDER BY COALESCE(b.approved_start, b.requested_start) ASC
       LIMIT $2`,
      [userId, limit],
    );
  },

  /** Recent bookings across the campus (admin dashboard activity feed). */
  async listRecent(limit = 6, tx: Queryable = db): Promise<BookingDetail[]> {
    return tx.query<BookingDetail>(
      `${BOOKING_DETAIL_SELECT} ORDER BY b.created_at DESC LIMIT $1`,
      [limit],
    );
  },

  /** The next approved bookings on campus, used by the admin overview. */
  async listNextApproved(limit = 6, tx: Queryable = db): Promise<BookingDetail[]> {
    return tx.query<BookingDetail>(
      `${BOOKING_DETAIL_SELECT}
       WHERE b.status = 'APPROVED'
         AND COALESCE(b.approved_end, b.requested_end) >= now()
       ORDER BY COALESCE(b.approved_start, b.requested_start) ASC
       LIMIT $1`,
      [limit],
    );
  },

  /** Counts behind the dashboard cards. */
  async stats(
    tx: Queryable = db,
  ): Promise<{
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    cancelled: number;
    upcoming: number;
    pendingToday: number;
    approvalsThisWeek: number;
    pendingOldestCreatedAt: Date | null;
  }> {
    const row = await tx.queryOne<{
      total: number;
      pending: number;
      approved: number;
      rejected: number;
      cancelled: number;
      upcoming: number;
      pendingToday: number;
      approvalsThisWeek: number;
      pendingOldestCreatedAt: Date | null;
    }>(
      `SELECT
         count(*)::int AS total,
         count(*) FILTER (WHERE status = 'PENDING')::int AS pending,
         count(*) FILTER (WHERE status = 'APPROVED')::int AS approved,
         count(*) FILTER (WHERE status = 'REJECTED')::int AS rejected,
         count(*) FILTER (WHERE status = 'CANCELLED')::int AS cancelled,
         count(*) FILTER (
           WHERE status = 'APPROVED' AND COALESCE(approved_end, requested_end) >= now()
         )::int AS upcoming,
         count(*) FILTER (
           WHERE status = 'PENDING' AND COALESCE(requested_start, created_at)::date = current_date
         )::int AS pendingToday,
         count(*) FILTER (
           WHERE status = 'APPROVED'
             AND approved_at >= date_trunc('week', now())
         )::int AS approvalsThisWeek,
         min(created_at) FILTER (WHERE status = 'PENDING') AS pendingOldestCreatedAt
       FROM bookings`,
    );
    return (
      row ?? {
        total: 0,
        pending: 0,
        approved: 0,
        rejected: 0,
        cancelled: 0,
        upcoming: 0,
        pendingToday: 0,
        approvalsThisWeek: 0,
        pendingOldestCreatedAt: null,
      }
    );
  },

  async countForUser(
    userId: string,
    status?: BookingStatus,
    tx: Queryable = db,
  ): Promise<number> {
    const row = await tx.queryOne<{ count: number }>(
      `SELECT count(*)::int AS count FROM bookings
       WHERE user_id = $1 AND ($2::text IS NULL OR status = $2::text)`,
      [userId, status ?? null],
    );
    return row?.count ?? 0;
  },

  /**
   * Venue utilisation over a window: booked minutes per venue compared with the
   * venue's open hours. Powers the admin "busiest venues" panel.
   */
  async utilisationByVenue(
    input: { from: Date; to: Date; limit?: number },
    tx: Queryable = db,
  ): Promise<Array<{ venue_id: string; venue_name: string; bookings: number; hours: number }>> {
    return tx.query(
      `SELECT v.id AS venue_id,
              v.name AS venue_name,
              count(b.id)::int AS bookings,
              COALESCE(round(sum(EXTRACT(EPOCH FROM (
                COALESCE(b.approved_end, b.requested_end) - COALESCE(b.approved_start, b.requested_start)
              ))) / 3600.0, 1), 0)::float8 AS hours
       FROM venue_overview v
       LEFT JOIN bookings b
         ON COALESCE(b.approved_venue_id, b.venue_id) = v.id
        AND b.status = 'APPROVED'
        AND COALESCE(b.approved_start, b.requested_start) >= $1
        AND COALESCE(b.approved_start, b.requested_start) < $2
       GROUP BY v.id, v.name
       ORDER BY hours DESC, bookings DESC, v.name ASC
       LIMIT $3`,
      [input.from, input.to, input.limit ?? 5],
    );
  },
};
