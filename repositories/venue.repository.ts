/**
 * Venue persistence.
 */
import "server-only";

import { db, type Queryable } from "@/lib/db";
import type { Paginated, Venue, VenueCategory, VenueWithImage } from "@/types/domain";

/**
 * Reads through the `venue_overview` view, which joins the primary image
 * (venue_images supports a full gallery; the view exposes the one to display).
 * `time` columns are formatted so they can be used directly by the UI.
 */
const VENUE_SELECT = `
  SELECT v.id, v.name, v.slug, v.category, v.description, v.location, v.capacity,
         v.facilities, v.rules,
         to_char(v.open_time, 'HH24:MI') AS open_time,
         to_char(v.close_time, 'HH24:MI') AS close_time,
         v.slot_minutes, v.is_active, v.created_at, v.updated_at,
         v.image_url, v.image_file_key, v.image_alt
  FROM venue_overview v`;

export interface VenueListFilters {
  includeInactive?: boolean;
  category?: VenueCategory | "ALL";
  search?: string;
  minCapacity?: number;
  sort?: "name" | "capacity" | "newest";
  page?: number;
  pageSize?: number;
}

export interface VenueInput {
  name: string;
  slug: string;
  category: VenueCategory;
  description: string;
  location: string;
  capacity: number;
  facilities: string[];
  rules: string;
  openTime: string;
  closeTime: string;
  slotMinutes: number;
  isActive: boolean;
}

export interface VenueImageInput {
  url: string;
  fileKey: string | null;
  altText: string;
}

export const venueRepository = {
  async list(
    filters: VenueListFilters = {},
    tx: Queryable = db,
  ): Promise<Paginated<VenueWithImage>> {
    const page = Math.max(1, filters.page ?? 1);
    const pageSize = Math.min(48, Math.max(4, filters.pageSize ?? 12));

    const params: unknown[] = [];
    const clauses: string[] = [];
    if (!filters.includeInactive) clauses.push("v.is_active");
    if (filters.category && filters.category !== "ALL") {
      params.push(filters.category);
      clauses.push(`v.category = $${params.length}`);
    }
    if (filters.search?.trim()) {
      params.push(`%${filters.search.trim()}%`);
      clauses.push(
        `(v.name ILIKE $${params.length} OR v.location ILIKE $${params.length} OR v.description ILIKE $${params.length})`,
      );
    }
    if (filters.minCapacity && filters.minCapacity > 1) {
      params.push(filters.minCapacity);
      clauses.push(`v.capacity >= $${params.length}`);
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";

    const orderBy =
      filters.sort === "capacity"
        ? "v.capacity DESC, v.name ASC"
        : filters.sort === "newest"
          ? "v.created_at DESC"
          : "v.is_active DESC, v.name ASC";

    const countRow = await tx.queryOne<{ total: number }>(
      `SELECT count(*)::int AS total FROM venues v ${where}`,
      params,
    );
    const total = countRow?.total ?? 0;

    const rows = await tx.query<VenueWithImage>(
      `${VENUE_SELECT} ${where} ORDER BY ${orderBy}
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, pageSize, (page - 1) * pageSize],
    );

    return {
      items: rows,
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  },

  /** Every venue (active and inactive) — used by admin pickers and calendars. */
  async listAll(tx: Queryable = db): Promise<VenueWithImage[]> {
    return tx.query(`${VENUE_SELECT} ORDER BY v.is_active DESC, v.name ASC`);
  },

  async listActive(tx: Queryable = db): Promise<VenueWithImage[]> {
    return tx.query(`${VENUE_SELECT} WHERE v.is_active ORDER BY v.name ASC`);
  },

  async findById(id: string, tx: Queryable = db): Promise<VenueWithImage | null> {
    return tx.queryOne<VenueWithImage>(`${VENUE_SELECT} WHERE v.id = $1`, [id]);
  },

  async findBySlug(slug: string, tx: Queryable = db): Promise<VenueWithImage | null> {
    return tx.queryOne<VenueWithImage>(`${VENUE_SELECT} WHERE v.slug = $1`, [slug]);
  },

  async slugTaken(slug: string, excludeId?: string, tx: Queryable = db): Promise<boolean> {
    const row = await tx.queryOne<{ exists: boolean }>(
      "SELECT EXISTS (SELECT 1 FROM venues WHERE slug = $1 AND ($2::uuid IS NULL OR id <> $2::uuid)) AS exists",
      [slug, excludeId ?? null],
    );
    return Boolean(row?.exists);
  },

  async create(input: VenueInput, tx: Queryable = db): Promise<Venue> {
    const row = await tx.queryOne<Venue>(
      `INSERT INTO venues (name, slug, category, description, location, capacity, facilities,
                           rules, open_time, close_time, slot_minutes, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::time, $10::time, $11, $12)
       RETURNING *`,
      [
        input.name,
        input.slug,
        input.category,
        input.description,
        input.location,
        input.capacity,
        input.facilities,
        input.rules,
        input.openTime,
        input.closeTime,
        input.slotMinutes,
        input.isActive,
      ],
    );
    return row!;
  },

  async update(id: string, input: VenueInput, tx: Queryable = db): Promise<Venue | null> {
    return tx.queryOne<Venue>(
      `UPDATE venues
         SET name = $2, slug = $3, category = $4, description = $5, location = $6,
             capacity = $7, facilities = $8, rules = $9, open_time = $10::time,
             close_time = $11::time, slot_minutes = $12, is_active = $13
       WHERE id = $1
       RETURNING *`,
      [
        id,
        input.name,
        input.slug,
        input.category,
        input.description,
        input.location,
        input.capacity,
        input.facilities,
        input.rules,
        input.openTime,
        input.closeTime,
        input.slotMinutes,
        input.isActive,
      ],
    );
  },

  async setActive(id: string, isActive: boolean, tx: Queryable = db): Promise<Venue | null> {
    return tx.queryOne<Venue>("UPDATE venues SET is_active = $2 WHERE id = $1 RETURNING *", [
      id,
      isActive,
    ]);
  },

  /**
   * Replaces the primary image, returning the UploadThing keys of any image that
   * is no longer referenced so the caller can clean them up after commit.
   */
  async setPrimaryImage(
    venueId: string,
    image: VenueImageInput,
    tx: Queryable = db,
  ): Promise<string[]> {
    const removed = await tx.query<{ file_key: string | null }>(
      "DELETE FROM venue_images WHERE venue_id = $1 AND is_primary RETURNING file_key",
      [venueId],
    );
    await tx.query(
      `INSERT INTO venue_images (venue_id, url, file_key, alt_text, is_primary, sort_order)
       VALUES ($1, $2, $3, $4, true, 0)`,
      [venueId, image.url, image.fileKey, image.altText],
    );
    return removed.map((row) => row.file_key).filter((key): key is string => Boolean(key));
  },

  async clearPrimaryImage(venueId: string, tx: Queryable = db): Promise<string[]> {
    const removed = await tx.query<{ file_key: string | null }>(
      "DELETE FROM venue_images WHERE venue_id = $1 AND is_primary RETURNING file_key",
      [venueId],
    );
    return removed.map((row) => row.file_key).filter((key): key is string => Boolean(key));
  },

  async listImages(
    venueId: string,
    tx: Queryable = db,
  ): Promise<
    Array<{ id: string; url: string; file_key: string | null; alt_text: string; is_primary: boolean }>
  > {
    return tx.query(
      `SELECT id, url, file_key, alt_text, is_primary
       FROM venue_images WHERE venue_id = $1
       ORDER BY is_primary DESC, sort_order ASC, created_at ASC`,
      [venueId],
    );
  },

  /** Number of bookings that reference the venue — venues with history are never hard deleted. */
  async countBookings(venueId: string, tx: Queryable = db): Promise<number> {
    const row = await tx.queryOne<{ count: number }>(
      "SELECT count(*)::int AS count FROM bookings WHERE venue_id = $1 OR approved_venue_id = $1",
      [venueId],
    );
    return row?.count ?? 0;
  },

  async delete(venueId: string, tx: Queryable = db): Promise<void> {
    await tx.query("DELETE FROM venues WHERE id = $1", [venueId]);
  },

  async stats(
    tx: Queryable = db,
  ): Promise<{ total: number; active: number; inactive: number; capacity: number }> {
    const row = await tx.queryOne<{
      total: number;
      active: number;
      inactive: number;
      capacity: number;
    }>(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE is_active)::int AS active,
              count(*) FILTER (WHERE NOT is_active)::int AS inactive,
              COALESCE(sum(capacity) FILTER (WHERE is_active), 0)::int AS capacity
       FROM venues`,
    );
    return row ?? { total: 0, active: 0, inactive: 0, capacity: 0 };
  },
};
