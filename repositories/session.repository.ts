/**
 * Session storage.
 *
 * Sessions are opaque random tokens; only their SHA-256 hash is stored, so the
 * database never holds a usable credential. Sessions can be revoked per device
 * (delete by token hash) or wholesale (delete by user).
 */
import "server-only";

import { createHash, randomBytes } from "node:crypto";

import { db, type Queryable } from "@/lib/db";
import { SESSION_TTL_DAYS } from "@/lib/config";

export interface SessionRow {
  id: string;
  user_id: string;
  token_hash: string;
  user_agent: string;
  expires_at: Date;
  created_at: Date;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export function sessionExpiry(): Date {
  return new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export async function insertSession(
  input: { userId: string; tokenHash: string; expiresAt: Date; userAgent: string },
  tx: Queryable = db,
): Promise<SessionRow> {
  const row = await tx.queryOne<SessionRow>(
    `INSERT INTO sessions (user_id, token_hash, user_agent, expires_at)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [input.userId, input.tokenHash, input.userAgent, input.expiresAt],
  );
  return row!;
}

/** Returns the session plus the owning user, or null when unusable. */
export async function findActiveSessionByTokenHash(
  tokenHash: string,
  tx: Queryable = db,
): Promise<{ session: SessionRow; userId: string } | null> {
  const row = await tx.queryOne<SessionRow>(
    `SELECT s.* FROM sessions s
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [tokenHash],
  );
  if (!row) return null;
  return { session: row, userId: row.user_id };
}

export async function deleteSessionByTokenHash(
  tokenHash: string,
  tx: Queryable = db,
): Promise<void> {
  await tx.query("DELETE FROM sessions WHERE token_hash = $1", [tokenHash]);
}

export async function deleteSessionsForUser(userId: string, tx: Queryable = db): Promise<void> {
  await tx.query("DELETE FROM sessions WHERE user_id = $1", [userId]);
}

export async function deleteExpiredSessions(tx: Queryable = db): Promise<number> {
  const rows = await tx.query<{ count: number }>(
    "WITH deleted AS (DELETE FROM sessions WHERE expires_at <= now() RETURNING 1) SELECT count(*)::int AS count FROM deleted",
  );
  return rows[0]?.count ?? 0;
}
