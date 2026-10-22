"use server";

/**
 * Booking server actions.
 *
 * Thin wrappers over `services/booking.service.ts`: they resolve the actor,
 * validate the submitted `FormData`, run the command and then revalidate the
 * screens that show the result. All business rules stay in the service.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { fail, ok, readId, SIGNED_OUT_MESSAGE } from "@/lib/actions";
import { assertAdmin } from "@/lib/auth/guards";
import { getCurrentUser } from "@/lib/auth/session";
import { toActionResult } from "@/lib/errors";
import {
  createBookingEventOption,
  setBookingEventOptionActive,
} from "@/services/booking-event-option.service";
import {
  cancelBooking,
  createBookings,
  decideBooking,
  updateBooking,
} from "@/services/booking.service";
import { suggestNextAvailableSlot } from "@/services/availability.service";
import type { ActionResult, BookingDetail } from "@/types/domain";
import {
  bookingCancelSchema,
  bookingCreateSchema,
  bookingDecisionSchema,
  bookingRequestSchema,
} from "@/validations/booking";
import { parseFormData, parseInput } from "@/validations/common";
import {
  bookingEventOptionSchema,
  bookingEventOptionStatusSchema,
} from "@/validations/booking-event-option";

function revalidateBookingSurfaces(bookingId?: string): void {
  revalidatePath("/bookings");
  revalidatePath("/dashboard");
  revalidatePath("/admin");
  revalidatePath("/admin/bookings");
  if (bookingId) {
    revalidatePath(`/bookings/${bookingId}`);
    revalidatePath(`/admin/bookings/${bookingId}`);
  }
}

export async function createBookingEventOptionAction(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const user = await getCurrentUser();
    if (!user) return fail(SIGNED_OUT_MESSAGE);
    assertAdmin(user);

    const input = parseFormData(bookingEventOptionSchema, formData);
    await createBookingEventOption(input);
    revalidatePath("/admin/event-options");
    revalidatePath("/bookings/new");
  } catch (error) {
    return toActionResult(error);
  }

  return ok("The event option has been created.");
}

export async function setBookingEventOptionActiveAction(
  id: string,
  isActive: boolean,
): Promise<ActionResult> {
  try {
    const user = await getCurrentUser();
    if (!user) return fail(SIGNED_OUT_MESSAGE);
    assertAdmin(user);

    const input = parseInput(bookingEventOptionStatusSchema, { id, isActive });
    await setBookingEventOptionActive(input.id, input.isActive);
    revalidatePath("/admin/event-options");
    revalidatePath("/bookings/new");
    revalidatePath("/admin/bookings");
  } catch (error) {
    return toActionResult(error);
  }

  return ok(isActive ? "The event option has been restored." : "The event option has been deactivated.");
}

export async function createBookingAction(
  _previous: ActionResult<BookingDetail>,
  formData: FormData,
): Promise<ActionResult<BookingDetail>> {
  let created: BookingDetail[] | null = null;

  try {
    const user = await getCurrentUser();
    if (!user) return fail(SIGNED_OUT_MESSAGE);

    created = await createBookings(
      user,
      parseFormData(bookingCreateSchema, formData),
    );
  } catch (error) {
    return toActionResult(error);
  }

  const firstBooking = created?.[0];
  if (!firstBooking)
    return fail("The request could not be created. Please try again.");

  revalidateBookingSurfaces(firstBooking.id);
  redirect(`/bookings/${firstBooking.id}?created=1&count=${created.length}`);
}

export async function updateBookingAction(
  _previous: ActionResult<BookingDetail>,
  formData: FormData,
): Promise<ActionResult<BookingDetail>> {
  const bookingId = readId(formData);
  let updated: BookingDetail | null = null;

  try {
    const user = await getCurrentUser();
    if (!user) return fail(SIGNED_OUT_MESSAGE);

    updated = await updateBooking(
      user,
      bookingId,
      parseFormData(bookingRequestSchema, formData),
    );
  } catch (error) {
    return toActionResult(error);
  }

  revalidateBookingSurfaces(bookingId);
  return ok("Your changes have been saved.", updated ?? undefined);
}

export async function cancelBookingAction(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const bookingId = readId(formData);

  try {
    const user = await getCurrentUser();
    if (!user) return fail(SIGNED_OUT_MESSAGE);

    const input = parseFormData(bookingCancelSchema, formData);
    await cancelBooking(user, bookingId, input.reason);
  } catch (error) {
    return toActionResult(error);
  }

  revalidateBookingSurfaces(bookingId);
  return ok("The booking has been cancelled.");
}

export async function decideBookingAction(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const bookingId = readId(formData);

  try {
    const user = await getCurrentUser();
    if (!user) return fail(SIGNED_OUT_MESSAGE);
    assertAdmin(user);

    const input = parseFormData(bookingDecisionSchema, formData);
    await decideBooking(user, bookingId, input);
  } catch (error) {
    return toActionResult(error);
  }

  revalidateBookingSurfaces(bookingId);
  return ok("The decision has been recorded and the requester can see it.");
}

/** "Find the next free slot" shortcut used by the booking wizard. */
export async function suggestSlotAction(
  venueId: string,
  day?: string,
  minutes?: number,
): Promise<
  ActionResult<{ day: string; startTime: string; endTime: string } | null>
> {
  try {
    const user = await getCurrentUser();
    const suggestion = await suggestNextAvailableSlot({
      venueId,
      fromDay: day,
      minutes,
      viewerId: user?.id,
    });
    return ok(undefined, suggestion);
  } catch (error) {
    const result = toActionResult<null>(error);
    return {
      ok: false,
      message: result.message,
      fieldErrors: result.fieldErrors,
      data: null,
    };
  }
}
