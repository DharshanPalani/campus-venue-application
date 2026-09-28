/**
 * Application configuration derived from the environment.
 *
 * This module is intentionally free of `server-only` imports because a few
 * pure constants (labels, cookie name) are also useful in shared code. The
 * values themselves are still only read on the server.
 */

function readEnv(key: string, fallback: string): string {
  const value = process.env[key];
  return value && value.trim().length > 0 ? value.trim() : fallback;
}

export const APP_URL = readEnv("APP_URL", "http://localhost:3000");

export const COLLEGE = {
  name: readEnv("COLLEGE_NAME", "Guru Nanak College"),
  shortName: readEnv("COLLEGE_SHORT_NAME", "GNC"),
  address: readEnv("COLLEGE_ADDRESS", ""),
  timeZone: readEnv("COLLEGE_TIME_ZONE", "Asia/Kolkata"),
} as const;

/** Name of the httpOnly cookie that carries the session token. */
export const SESSION_COOKIE = "campus_venue_session";
export const SESSION_TTL_DAYS = 7;

/** Booking rules that apply across the product. */
export const BOOKING_RULES = {
  /** Requests must start at least this far in the future. */
  minLeadTimeMinutes: 30,
  /** A single booking may span at most this many hours. */
  maxDurationMinutes: 8 * 60,
  /** How far ahead users may request a venue. */
  maxAdvanceDays: 120,
  /** Default duration pre-selected in the booking wizard, in minutes. */
  defaultDurationMinutes: 60,
} as const;

export const MAX_VENUE_IMAGE_BYTES = 4 * 1024 * 1024;
