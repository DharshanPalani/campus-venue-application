import "server-only";

import type { ActionResult } from "@/types/domain";

/**
 * Helpers shared by every server action.
 *
 * Actions always answer with an `ActionResult` instead of throwing: the forms
 * are driven by `useActionState`, so a failed save must render a message rather
 * than an error page. Anything that is not a domain error is logged by
 * `toActionResult` (see lib/errors.ts).
 */
export function ok<T = undefined>(message?: string, data?: T): ActionResult<T> {
  return { ok: true, message, data };
}

export function fail<T = undefined>(
  message: string,
  fieldErrors?: Record<string, string>,
): ActionResult<T> {
  return { ok: false, message, fieldErrors };
}

export const SIGNED_OUT_MESSAGE = "Your session has expired. Please sign in again.";

/**
 * Only same-site paths may be used as a post-login destination, otherwise an
 * attacker could bounce a freshly authenticated session to another origin.
 */
export function safeNextPath(next: string | undefined, fallback: string): string {
  if (!next) return fallback;
  if (!next.startsWith("/") || next.startsWith("//")) return fallback;
  return next;
}

/** Reads the submitted id, tolerating a missing or non-string value. */
export function readId(formData: FormData, key = "id"): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}
