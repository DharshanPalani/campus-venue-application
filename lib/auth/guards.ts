import "server-only";

import { redirect } from "next/navigation";

import { ForbiddenError, UnauthenticatedError } from "@/lib/errors";
import { getCurrentUser } from "@/lib/auth/session";
import type { Booking, User } from "@/types/domain";

/**
 * Route guards. Pages call `requireUser` / `requireAdmin`; server actions use
 * the same helpers so a request can never act on a page it cannot see.
 */

function loginHref(nextPath?: string): string {
  if (!nextPath || nextPath === "/") return "/login";
  return `/login?next=${encodeURIComponent(nextPath)}`;
}

/** Returns the signed-in user or redirects to the login screen. */
export async function requireUser(nextPath?: string): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect(loginHref(nextPath));
  return user;
}

/** Same as `requireUser` but throws for API routes instead of redirecting. */
export async function requireUserApi(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) throw new UnauthenticatedError();
  return user;
}

export async function requireAdmin(nextPath?: string): Promise<User> {
  const user = await requireUser(nextPath);
  if (user.role !== "ADMIN") redirect("/dashboard?denied=admin");
  return user;
}

export function assertAdmin(user: User): void {
  if (user.role !== "ADMIN") {
    throw new ForbiddenError("Only administrators can perform this action.");
  }
}

export function isAdmin(user: Pick<User, "role">): boolean {
  return user.role === "ADMIN";
}

/** Owners may manage their own bookings; administrators may manage any. */
export function canManageBooking(
  user: User,
  booking: Pick<Booking, "user_id" | "status">,
): boolean {
  if (isAdmin(user)) return booking.status === "PENDING" || booking.status === "APPROVED";
  return booking.user_id === user.id && booking.status === "PENDING";
}

/** Cancelling: the owner may cancel a pending request, admins may cancel approved ones too. */
export function canCancelBooking(
  user: User,
  booking: Pick<Booking, "user_id" | "status">,
): boolean {
  if (booking.status === "PENDING") return booking.user_id === user.id || isAdmin(user);
  if (booking.status === "APPROVED") return isAdmin(user) || booking.user_id === user.id;
  return false;
}
