/**
 * Helpers shared by route handlers (`app/api/**`).
 *
 * Server actions answer with an `ActionResult`, but fetch/`<img>`/download
 * clients need real status codes, so this mirrors `toActionResult` in
 * `lib/errors.ts` while keeping responses uncached: availability changes the
 * moment somebody else's booking is approved.
 */
import { getPgError, isAppError } from "@/lib/errors";

export const NO_STORE = { "Cache-Control": "private, no-store" } as const;

export function jsonResponse(
  data: unknown,
  init: { status?: number; headers?: Record<string, string> } = {},
): Response {
  return Response.json(data, {
    status: init.status ?? 200,
    headers: { ...NO_STORE, ...init.headers },
  });
}

/** Maps a thrown value onto `{ error, message, fieldErrors }` plus a status. */
export function apiErrorResponse(error: unknown): Response {
  const appError = isAppError(error) ? error : getPgError(error);

  if (appError) {
    if (appError.status >= 500) {
      console.error("[api] unexpected failure", error);
    }
    return jsonResponse(
      {
        error: appError.code,
        message: appError.message,
        fieldErrors: appError.fieldErrors,
      },
      { status: appError.status },
    );
  }

  console.error("[api] unexpected failure", error);
  return jsonResponse(
    {
      error: "INTERNAL",
      message: "Something went wrong on our side. Please try again.",
    },
    { status: 500 },
  );
}
