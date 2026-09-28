/**
 * Application error taxonomy.
 *
 * Services throw these; server actions translate them into `ActionResult`
 * objects (see `toActionResult`) so the UI can render a helpful message instead
 * of a stack trace. PostgreSQL constraint violations are mapped to the same
 * domain errors, which is what makes the database-level conflict guard
 * user friendly.
 */
import type { ActionResult } from "@/types/domain";

export type ErrorCode =
  | "VALIDATION"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "INTERNAL";

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly fieldErrors?: Record<string, string>;

  constructor(
    code: ErrorCode,
    message: string,
    options: { status?: number; fieldErrors?: Record<string, string>; cause?: unknown } = {},
  ) {
    super(message, options.cause ? { cause: options.cause } : undefined);
    this.name = new.target.name;
    this.code = code;
    this.status = options.status ?? defaultStatus(code);
    this.fieldErrors = options.fieldErrors;
  }
}

function defaultStatus(code: ErrorCode): number {
  switch (code) {
    case "VALIDATION":
      return 422;
    case "UNAUTHENTICATED":
      return 401;
    case "FORBIDDEN":
      return 403;
    case "NOT_FOUND":
      return 404;
    case "CONFLICT":
      return 409;
    case "RATE_LIMITED":
      return 429;
    default:
      return 500;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, fieldErrors?: Record<string, string>) {
    super("VALIDATION", message, { fieldErrors });
  }
}

export class UnauthenticatedError extends AppError {
  constructor(message = "Please sign in to continue.") {
    super("UNAUTHENTICATED", message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to perform this action.") {
    super("FORBIDDEN", message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "The requested record could not be found.") {
    super("NOT_FOUND", message);
  }
}

/** Raised when a rule would be violated, e.g. an overlapping approval. */
export class ConflictError extends AppError {
  constructor(message: string, fieldErrors?: Record<string, string>) {
    super("CONFLICT", message, { fieldErrors });
  }
}

export interface PgLikeError {
  code?: string;
  constraint?: string;
  detail?: string;
  message?: string;
}

const OVERLAP_MESSAGE =
  "This slot overlaps a booking that is already approved for this venue. Please pick a different time or venue.";

/**
 * Maps raw PostgreSQL errors onto domain errors.
 *
 * 23505 unique violation, 23514/23503/23502 constraint violation,
 * 23P01 exclusion violation (the venue double-booking guard), 40001/40P01
 * serialisation failures.
 */
export function getPgError(error: unknown): AppError | null {
  const pg = error as PgLikeError | undefined;
  if (!pg || typeof pg !== "object" || !pg.code) return null;

  switch (pg.code) {
    case "23P01":
      if (pg.constraint === "bookings_no_overlap") {
        return new ConflictError(OVERLAP_MESSAGE, { time: OVERLAP_MESSAGE });
      }
      return new ConflictError("That change conflicts with an existing record.");
    case "23505":
      if (pg.constraint === "users_email_lower_key") {
        return new ConflictError("An account with this email address already exists.", {
          email: "This email is already registered.",
        });
      }
      if (pg.constraint === "venues_slug_key") {
        return new ConflictError("Another venue already uses this name.", {
          name: "A venue with a similar name already exists.",
        });
      }
      return new ConflictError("That record already exists.");
    case "23514":
      if (pg.constraint === "bookings_decision_fields") {
        return new ValidationError("The booking decision information is inconsistent.");
      }
      if (pg.constraint === "bookings_requested_range_valid") {
        return new ValidationError("The end time must be after the start time.");
      }
      return new ValidationError("The submitted values are outside the allowed range.");
    case "23503":
      return new ValidationError(
        "This record is referenced by other data and cannot be changed or removed.",
      );
    case "23502":
      return new ValidationError("A required value was missing.");
    case "22007":
    case "22008":
      return new ValidationError("One of the dates or times is not valid.");
    case "40001":
    case "40P01":
      return new ConflictError(
        "The request collided with another change. Please try again.",
      );
    default:
      return null;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

/** Converts any thrown value into the `ActionResult` contract used by the UI. */
export function toActionResult<T = undefined>(error: unknown): ActionResult<T> {
  const pgError = getPgError(error);
  const appError = isAppError(error) ? error : pgError;

  if (appError) {
    if (appError.code === "INTERNAL" || appError.status >= 500) {
      console.error("[action] unexpected failure", error);
      return { ok: false, message: appError.message };
    }
    return { ok: false, message: appError.message, fieldErrors: appError.fieldErrors };
  }

  console.error("[action] unexpected failure", error);
  return {
    ok: false,
    message: "Something went wrong on our side. Please try again.",
  };
}
