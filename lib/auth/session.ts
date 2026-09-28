import "server-only";

import { cache } from "react";

import { cookies } from "next/headers";

import { SESSION_COOKIE, SESSION_TTL_DAYS } from "@/lib/config";
import { db } from "@/lib/db";
import {
  deleteExpiredSessions,
  deleteSessionByTokenHash,
  deleteSessionsForUser,
  findActiveSessionByTokenHash,
  generateToken,
  hashToken,
  insertSession,
  sessionExpiry,
} from "@/repositories/session.repository";
import { userRepository } from "@/repositories/user.repository";
import type { User } from "@/types/domain";

/**
 * Database backed sessions.
 *
 * A random 32-byte token is stored in an httpOnly cookie; the database keeps
 * only its SHA-256 hash, so a database leak cannot be replayed as a login.
 * Sessions expire after `SESSION_TTL_DAYS` and can be revoked instantly.
 */
export async function createSession(userId: string, userAgent: string): Promise<string> {
  const token = generateToken();
  const expiresAt = sessionExpiry();
  await insertSession({ userId, tokenHash: hashToken(token), expiresAt, userAgent });

  const cookieStore = await cookies();
  cookieStore.set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  // Opportunistic housekeeping: expired rows can never be used again.
  void deleteExpiredSessions().catch(() => undefined);

  return token;
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await deleteSessionByTokenHash(hashToken(token));
  }
  cookieStore.delete(SESSION_COOKIE);
}

/** Signs the user out everywhere (used when deactivating an account). */
export async function revokeSessionsForUser(userId: string): Promise<void> {
  await deleteSessionsForUser(userId);
}

/**
 * The signed-in user for the current request, or null.
 *
 * Wrapped in React's `cache` so multiple components can call it during one
 * render without repeating the query.
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await findActiveSessionByTokenHash(hashToken(token));
  if (!session) return null;

  const user = await userRepository.findById(session.userId, db);
  if (!user || !user.is_active) return null;

  return user;
});

export { SESSION_TTL_DAYS };
