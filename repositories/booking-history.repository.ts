/**
 * Booking audit trail. Every write to a booking that a human could care about
 * produces a row here, and the UI renders the timeline straight from it.
 */
import "server-only";

import { db, type Queryable } from "@/lib/db";
import type { BookingAction, BookingChange, BookingHistoryEntry, Role } from "@/types/domain";

export interface HistoryInput {
  bookingId: string;
  actorId: string | null;
  actorRole: Role | "SYSTEM";
  action: BookingAction;
  summary: string;
  changes?: BookingChange[];
  note?: string | null;
}

export const bookingHistoryRepository = {
  async insert(input: HistoryInput, tx: Queryable = db): Promise<void> {
    await tx.query(
      `INSERT INTO booking_history (booking_id, actor_id, actor_role, action, summary, changes, note)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)`,
      [
        input.bookingId,
        input.actorId,
        input.actorRole,
        input.action,
        input.summary,
        JSON.stringify(input.changes ?? []),
        input.note ?? null,
      ],
    );
  },

  async listForBooking(bookingId: string, tx: Queryable = db): Promise<BookingHistoryEntry[]> {
    return tx.query<BookingHistoryEntry>(
      `SELECT h.id, h.booking_id, h.actor_id, h.actor_role, h.action, h.summary,
              h.changes, h.note, h.created_at,
              COALESCE(u.full_name, 'System') AS actor_name
       FROM booking_history h
       LEFT JOIN users u ON u.id = h.actor_id
       WHERE h.booking_id = $1
       ORDER BY h.created_at ASC, h.id ASC`,
      [bookingId],
    );
  },

  /** Most recent activity across the campus — used on the admin dashboard. */
  async listRecent(
    limit = 8,
    tx: Queryable = db,
  ): Promise<Array<BookingHistoryEntry & { booking_reference: string; booking_purpose: string }>> {
    return tx.query(
      `SELECT h.id, h.booking_id, h.actor_id, h.actor_role, h.action, h.summary, h.changes,
              h.note, h.created_at,
              COALESCE(u.full_name, 'System') AS actor_name,
              b.reference AS booking_reference,
              b.purpose AS booking_purpose
       FROM booking_history h
       JOIN bookings b ON b.id = h.booking_id
       LEFT JOIN users u ON u.id = h.actor_id
       ORDER BY h.created_at DESC, h.id DESC
       LIMIT $1`,
      [limit],
    );
  },
};
