/**
 * User persistence. All SQL lives here — services never build queries.
 */
import "server-only";

import { db, type Queryable } from "@/lib/db";
import type { Paginated, Role, User, UserWithSecret } from "@/types/domain";

export const USER_COLUMNS = `u.id, u.full_name, u.email, u.role, u.department, u.designation,
  u.phone, u.is_active, u.last_login_at, u.created_at, u.updated_at`;

export interface UserListFilters {
  search?: string;
  role?: Role | "ALL";
  status?: "ACTIVE" | "INACTIVE" | "ALL";
  page?: number;
  pageSize?: number;
}

export interface UserListItem extends User {
  booking_count: number;
  pending_count: number;
}

export const userRepository = {
  async findByUsername(
    username: string,
    tx: Queryable = db,
  ): Promise<UserWithSecret | null> {
    const matches = await tx.query<UserWithSecret>(
      `SELECT ${USER_COLUMNS}, u.password_hash
       FROM users u
       WHERE lower(split_part(u.email, '@', 1)) = lower($1)
       LIMIT 2`,
      [username.trim()],
    );
    return matches.length === 1 ? matches[0]! : null;
  },

  async findByEmail(
    email: string,
    tx: Queryable = db,
  ): Promise<UserWithSecret | null> {
    return tx.queryOne<UserWithSecret>(
      `SELECT ${USER_COLUMNS}, u.password_hash FROM users u WHERE lower(u.email) = lower($1)`,
      [email.trim()],
    );
  },

  async findById(id: string, tx: Queryable = db): Promise<User | null> {
    return tx.queryOne<User>(
      `SELECT ${USER_COLUMNS} FROM users u WHERE u.id = $1`,
      [id],
    );
  },

  async findByIdWithSecret(
    id: string,
    tx: Queryable = db,
  ): Promise<UserWithSecret | null> {
    return tx.queryOne<UserWithSecret>(
      `SELECT ${USER_COLUMNS}, u.password_hash FROM users u WHERE u.id = $1`,
      [id],
    );
  },

  async emailTaken(
    email: string,
    excludeId?: string,
    tx: Queryable = db,
  ): Promise<boolean> {
    const row = await tx.queryOne<{ exists: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM users u
         WHERE lower(u.email) = lower($1) AND ($2::uuid IS NULL OR u.id <> $2::uuid)
       ) AS exists`,
      [email.trim(), excludeId ?? null],
    );
    return Boolean(row?.exists);
  },

  async create(
    input: {
      fullName: string;
      email: string;
      passwordHash: string;
      role: Role;
      department: string;
      designation: string;
      phone: string;
      isActive?: boolean;
    },
    tx: Queryable = db,
  ): Promise<User> {
    const row = await tx.queryOne<User>(
      `INSERT INTO users (full_name, email, password_hash, role, department, designation, phone, is_active)
       VALUES ($1, lower($2), $3, $4, $5, $6, $7, $8)
       RETURNING id, full_name, email, role, department, designation, phone, is_active,
                 last_login_at, created_at, updated_at`,
      [
        input.fullName,
        input.email,
        input.passwordHash,
        input.role,
        input.department,
        input.designation,
        input.phone,
        input.isActive ?? true,
      ],
    );
    return row!;
  },

  async updateProfile(
    id: string,
    input: {
      fullName: string;
      department: string;
      designation: string;
      phone: string;
    },
    tx: Queryable = db,
  ): Promise<User | null> {
    return tx.queryOne<User>(
      `UPDATE users
         SET full_name = $2, department = $3, designation = $4, phone = $5
       WHERE id = $1
       RETURNING id, full_name, email, role, department, designation, phone, is_active,
                 last_login_at, created_at, updated_at`,
      [id, input.fullName, input.department, input.designation, input.phone],
    );
  },

  /** Administrator edit: profile fields, email and role. */
  async updateByAdmin(
    id: string,
    input: {
      fullName: string;
      email: string;
      role: Role;
      department: string;
      designation: string;
      phone: string;
    },
    tx: Queryable = db,
  ): Promise<User | null> {
    return tx.queryOne<User>(
      `UPDATE users
         SET full_name = $2, email = lower($3), role = $4, department = $5,
             designation = $6, phone = $7
       WHERE id = $1
       RETURNING id, full_name, email, role, department, designation, phone, is_active,
                 last_login_at, created_at, updated_at`,
      [
        id,
        input.fullName,
        input.email,
        input.role,
        input.department,
        input.designation,
        input.phone,
      ],
    );
  },

  async setActive(
    id: string,
    isActive: boolean,
    tx: Queryable = db,
  ): Promise<User | null> {
    return tx.queryOne<User>(
      `UPDATE users SET is_active = $2 WHERE id = $1
       RETURNING id, full_name, email, role, department, designation, phone, is_active,
                 last_login_at, created_at, updated_at`,
      [id, isActive],
    );
  },

  async updatePasswordHash(
    id: string,
    passwordHash: string,
    tx: Queryable = db,
  ): Promise<void> {
    await tx.query("UPDATE users SET password_hash = $2 WHERE id = $1", [
      id,
      passwordHash,
    ]);
  },

  async touchLastLogin(id: string, tx: Queryable = db): Promise<void> {
    await tx.query("UPDATE users SET last_login_at = now() WHERE id = $1", [
      id,
    ]);
  },

  async list(
    filters: UserListFilters = {},
    tx: Queryable = db,
  ): Promise<Paginated<UserListItem>> {
    const page = Math.max(1, filters.page ?? 1);
    const pageSize = Math.min(50, Math.max(5, filters.pageSize ?? 10));

    const params: unknown[] = [];
    const clauses: string[] = [];
    if (filters.search?.trim()) {
      params.push(`%${filters.search.trim()}%`);
      clauses.push(
        `(u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR u.department ILIKE $${params.length})`,
      );
    }
    if (filters.role && filters.role !== "ALL") {
      params.push(filters.role);
      clauses.push(`u.role = $${params.length}`);
    }
    if (filters.status === "ACTIVE") clauses.push("u.is_active");
    if (filters.status === "INACTIVE") clauses.push("NOT u.is_active");
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";

    const countRow = await tx.queryOne<{ total: number }>(
      `SELECT count(*)::int AS total FROM users u ${where}`,
      params,
    );
    const total = countRow?.total ?? 0;

    const rows = await tx.query<UserListItem>(
      `SELECT ${USER_COLUMNS},
              COALESCE(b.total, 0)::int AS booking_count,
              COALESCE(b.pending, 0)::int AS pending_count
       FROM users u
       LEFT JOIN (
         SELECT user_id,
                count(*) AS total,
                count(*) FILTER (WHERE status = 'PENDING') AS pending
         FROM bookings GROUP BY user_id
       ) b ON b.user_id = u.id
       ${where}
       ORDER BY u.is_active DESC, u.role ASC, u.full_name ASC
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

  async options(
    tx: Queryable = db,
  ): Promise<Array<Pick<User, "id" | "full_name" | "email" | "role">>> {
    return tx.query(
      "SELECT id, full_name, email, role FROM users ORDER BY full_name",
    );
  },

  async countByRole(
    tx: Queryable = db,
  ): Promise<{
    admins: number;
    users: number;
    inactive: number;
    total: number;
  }> {
    const row = await tx.queryOne<{
      admins: number;
      users: number;
      inactive: number;
      total: number;
    }>(
      `SELECT
         count(*) FILTER (WHERE role = 'ADMIN' AND is_active)::int AS admins,
         count(*) FILTER (WHERE role = 'USER' AND is_active)::int AS users,
         count(*) FILTER (WHERE NOT is_active)::int AS inactive,
         count(*)::int AS total
       FROM users`,
    );
    return row ?? { admins: 0, users: 0, inactive: 0, total: 0 };
  },

  async countActiveAdmins(tx: Queryable = db): Promise<number> {
    const row = await tx.queryOne<{ count: number }>(
      "SELECT count(*)::int AS count FROM users WHERE role = 'ADMIN' AND is_active",
    );
    return row?.count ?? 0;
  },
};
