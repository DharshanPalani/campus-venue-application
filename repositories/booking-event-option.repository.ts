import "server-only";

import { db, type Queryable } from "@/lib/db";
import type { BookingEventOption, BookingEventOptionKind } from "@/types/domain";

export const bookingEventOptionRepository = {
  async list(
    input: { includeDeleted?: boolean } = {},
    tx: Queryable = db,
  ): Promise<BookingEventOption[]> {
    return tx.query<BookingEventOption>(
      `SELECT id, kind, name, deleted_at, created_at
       FROM booking_event_options
       ${input.includeDeleted ? "" : "WHERE deleted_at IS NULL"}
       ORDER BY kind, lower(name)`,
    );
  },

  async findById(id: string, tx: Queryable = db): Promise<BookingEventOption | null> {
    return tx.queryOne<BookingEventOption>(
      `SELECT id, kind, name, deleted_at, created_at
       FROM booking_event_options WHERE id = $1`,
      [id],
    );
  },

  async create(
    input: { kind: BookingEventOptionKind; name: string },
    tx: Queryable = db,
  ): Promise<BookingEventOption> {
    const option = await tx.queryOne<BookingEventOption>(
      `INSERT INTO booking_event_options (kind, name)
       VALUES ($1, $2)
       RETURNING id, kind, name, deleted_at, created_at`,
      [input.kind, input.name],
    );
    return option!;
  },

  async setActive(
    id: string,
    isActive: boolean,
    tx: Queryable = db,
  ): Promise<BookingEventOption | null> {
    return tx.queryOne<BookingEventOption>(
      `UPDATE booking_event_options
       SET deleted_at = ${isActive ? "NULL" : "now()"}
       WHERE id = $1
       RETURNING id, kind, name, deleted_at, created_at`,
      [id],
    );
  },
};
