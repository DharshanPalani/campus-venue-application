"use server";

/**
 * Venue administration actions.
 *
 * UploadThing is optional (see lib/uploadthing-server.ts): when the venue image
 * is replaced or cleared we hand the previous file keys to
 * `deleteUploadedFiles`, which no-ops for the seeded local placeholders.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { fail, ok, readId, SIGNED_OUT_MESSAGE } from "@/lib/actions";
import { assertAdmin } from "@/lib/auth/guards";
import { getCurrentUser } from "@/lib/auth/session";
import { toActionResult } from "@/lib/errors";
import { deleteUploadedFiles } from "@/lib/uploadthing-server";
import {
  clearVenueImage,
  createVenue,
  deleteVenue,
  setVenueActive,
  setVenueImage,
  updateVenue,
} from "@/services/venue.service";
import type { ActionResult } from "@/types/domain";
import { parseFormData, parseInput } from "@/validations/common";
import { venueImageSchema, venueSchema } from "@/validations/venue";

function revalidateVenueSurfaces(slug?: string, venueId?: string): void {
  revalidatePath("/");
  revalidatePath("/venues");
  revalidatePath("/admin/venues");
  revalidatePath("/bookings/new");
  if (venueId) revalidatePath(`/admin/venues/${venueId}/edit`);
  if (slug) {
    revalidatePath(`/venues/${slug}`);
    revalidatePath(`/venues/${slug}/book`);
  }
}

export async function createVenueAction(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  let venueId: string | null = null;

  try {
    const user = await getCurrentUser();
    if (!user) return fail(SIGNED_OUT_MESSAGE);
    assertAdmin(user);

    const venue = await createVenue(parseFormData(venueSchema, formData));
    venueId = venue.id;
  } catch (error) {
    return toActionResult(error);
  }

  if (!venueId) return fail("The venue could not be created. Please try again.");

  revalidateVenueSurfaces(undefined, venueId);
  redirect(`/admin/venues/${venueId}/edit?created=1`);
}

export async function updateVenueAction(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const venueId = readId(formData);

  try {
    const user = await getCurrentUser();
    if (!user) return fail(SIGNED_OUT_MESSAGE);
    assertAdmin(user);

    const venue = await updateVenue(venueId, parseFormData(venueSchema, formData));
    revalidateVenueSurfaces(venue.slug, venue.id);
  } catch (error) {
    return toActionResult(error);
  }

  return ok("The venue has been saved.");
}

export async function setVenueImageAction(input: {
  venueId: string;
  url: string;
  fileKey?: string | null;
  altText?: string;
}): Promise<ActionResult<{ imageUrl: string | null }>> {
  let imageUrl: string | null = null;

  try {
    const user = await getCurrentUser();
    if (!user) return fail(SIGNED_OUT_MESSAGE);
    assertAdmin(user);

    const payload = parseInput(venueImageSchema, {
      url: input.url,
      fileKey: input.fileKey ?? null,
      altText: input.altText ?? "",
    });
    const { venue, removedFileKeys } = await setVenueImage(input.venueId, payload);
    await deleteUploadedFiles(removedFileKeys);

    imageUrl = venue.image_url;
    revalidateVenueSurfaces(venue.slug, venue.id);
  } catch (error) {
    return toActionResult(error);
  }

  return ok("The venue image has been updated.", { imageUrl });
}

export async function clearVenueImageAction(venueId: string): Promise<ActionResult> {
  let slug: string | undefined;

  try {
    const user = await getCurrentUser();
    if (!user) return fail(SIGNED_OUT_MESSAGE);
    assertAdmin(user);

    const { venue, removedFileKeys } = await clearVenueImage(venueId);
    await deleteUploadedFiles(removedFileKeys);
    slug = venue.slug;
    revalidateVenueSurfaces(slug, venue.id);
  } catch (error) {
    return toActionResult(error);
  }

  return ok("The venue image has been removed.");
}

export async function setVenueActiveAction(
  venueId: string,
  isActive: boolean,
): Promise<ActionResult> {
  let slug: string | undefined;

  try {
    const user = await getCurrentUser();
    if (!user) return fail(SIGNED_OUT_MESSAGE);
    assertAdmin(user);

    const venue = await setVenueActive(venueId, isActive);
    slug = venue.slug;
    revalidateVenueSurfaces(slug, venue.id);
  } catch (error) {
    return toActionResult(error);
  }

  return ok(isActive ? "The venue is now bookable." : "The venue has been taken out of service.");
}

/** Only allowed while the venue has never been booked — the service enforces it. */
export async function deleteVenueAction(venueId: string): Promise<ActionResult> {
  let removedFiles = 0;

  try {
    const user = await getCurrentUser();
    if (!user) return fail(SIGNED_OUT_MESSAGE);
    assertAdmin(user);

    const fileKeys = await deleteVenue(venueId);
    removedFiles = await deleteUploadedFiles(fileKeys);
    revalidateVenueSurfaces();
  } catch (error) {
    return toActionResult(error);
  }

  return ok(
    removedFiles > 0
      ? `The venue has been deleted and ${removedFiles} uploaded file(s) cleaned up.`
      : "The venue has been deleted.",
  );
}
