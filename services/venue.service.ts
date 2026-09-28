import "server-only";

/**
 * Venue catalogue rules.
 *
 * Venues are the resource every booking competes for, so the service owns the
 * invariants the UI relies on: stable unique slugs, opening hours that make
 * sense, and safety rails around deactivating or deleting a venue that people
 * have already booked.
 */
import { BOOKING_RULES, COLLEGE } from "@/lib/config";
import { withTransaction, type Queryable } from "@/lib/db";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { minutesOfDay, minutesSinceLocalMidnight } from "@/lib/time";
import { bookingRepository } from "@/repositories/booking.repository";
import {
  venueRepository,
  type VenueImageInput,
  type VenueListFilters,
} from "@/repositories/venue.repository";
import type { Paginated, VenueWithImage } from "@/types/domain";
import type { VenueFormInput } from "@/validations/venue";

const TZ = COLLEGE.timeZone;

/** "Main Auditorium (Block A)" -> "main-auditorium-block-a" */
export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

// -- reads --------------------------------------------------------------------

export async function listVenues(
  filters: VenueListFilters = {},
): Promise<Paginated<VenueWithImage>> {
  return venueRepository.list(filters);
}

export async function listAllVenues(): Promise<VenueWithImage[]> {
  return venueRepository.listAll();
}

export async function listActiveVenues(): Promise<VenueWithImage[]> {
  return venueRepository.listActive();
}

export async function getVenueById(id: string, tx?: Queryable): Promise<VenueWithImage> {
  const venue = await venueRepository.findById(id, tx);
  if (!venue) throw new NotFoundError("That venue could not be found.");
  return venue;
}

/** Public venue page lookup. */
export async function getVenueBySlug(slug: string): Promise<VenueWithImage> {
  const venue = await venueRepository.findBySlug(slug);
  if (!venue) throw new NotFoundError("That venue could not be found.");
  return venue;
}

// -- administrator commands ---------------------------------------------------

export async function createVenue(input: VenueFormInput): Promise<VenueWithImage> {
  return withTransaction(async (tx) => {
    const slug = await resolveSlug(input.name, input.slug, undefined, tx);
    const venue = await venueRepository.create(
      {
        name: input.name,
        slug,
        category: input.category,
        description: input.description,
        location: input.location,
        capacity: input.capacity,
        facilities: input.facilities,
        rules: input.rules,
        openTime: input.openTime,
        closeTime: input.closeTime,
        slotMinutes: input.slotMinutes,
        isActive: input.isActive,
      },
      tx,
    );
    return (await venueRepository.findById(venue.id, tx))!;
  });
}

export async function updateVenue(id: string, input: VenueFormInput): Promise<VenueWithImage> {
  return withTransaction(async (tx) => {
    const existing = await venueRepository.findById(id, tx);
    if (!existing) throw new NotFoundError("That venue could not be found.");

    const slug = await resolveSlug(input.name, input.slug, id, tx);
    // Shrinking opening hours must not silently invalidate approved bookings.
    await assertApprovedBookingsFit(
      { id, openTime: input.openTime, closeTime: input.closeTime },
      tx,
    );

    const updated = await venueRepository.update(
      id,
      {
        name: input.name,
        slug,
        category: input.category,
        description: input.description,
        location: input.location,
        capacity: input.capacity,
        facilities: input.facilities,
        rules: input.rules,
        openTime: input.openTime,
        closeTime: input.closeTime,
        slotMinutes: input.slotMinutes,
        isActive: input.isActive,
      },
      tx,
    );
    if (!updated) throw new NotFoundError("That venue could not be found.");
    return (await venueRepository.findById(id, tx))!;
  });
}


export async function venueStats() {
  return venueRepository.stats();
}


/**
 * Takes a venue in or out of service. Deactivating hides it from the booking
 * wizard while every historical booking stays readable.
 */
export async function setVenueActive(id: string, isActive: boolean): Promise<VenueWithImage> {
  const updated = await venueRepository.setActive(id, isActive);
  if (!updated) throw new NotFoundError("That venue could not be found.");
  return (await venueRepository.findById(id))!;
}

/**
 * Hard deletion is only allowed for a venue nobody has ever booked — otherwise
 * the campus would lose the history that audits depend on.
 */
export async function deleteVenue(id: string): Promise<string[]> {
  return withTransaction(async (tx) => {
    const venue = await venueRepository.findById(id, tx);
    if (!venue) throw new NotFoundError("That venue could not be found.");

    const bookings = await venueRepository.countBookings(id, tx);
    if (bookings > 0) {
      throw new ConflictError(
        `${venue.name} has ${bookings} booking record${bookings === 1 ? "" : "s"} and cannot be deleted. Deactivate it instead.`,
      );
    }

    const fileKeys = await venueRepository.clearPrimaryImage(id, tx);
    await venueRepository.delete(id, tx);
    return fileKeys;
  });
}

/** Replaces the primary image; returns the UploadThing keys to clean up. */
export async function setVenueImage(
  venueId: string,
  image: { url: string; fileKey?: string | null; altText?: string },
): Promise<{ venue: VenueWithImage; removedFileKeys: string[] }> {
  return withTransaction(async (tx) => {
    const venue = await venueRepository.findById(venueId, tx);
    if (!venue) throw new NotFoundError("That venue could not be found.");

    const payload: VenueImageInput = {
      url: image.url,
      fileKey: image.fileKey ?? null,
      altText: image.altText?.trim() || venue.name,
    };
    const removedFileKeys = await venueRepository.setPrimaryImage(venueId, payload, tx);
    return { venue: (await venueRepository.findById(venueId, tx))!, removedFileKeys };
  });
}

export async function clearVenueImage(
  venueId: string,
): Promise<{ venue: VenueWithImage; removedFileKeys: string[] }> {
  return withTransaction(async (tx) => {
    const venue = await venueRepository.findById(venueId, tx);
    if (!venue) throw new NotFoundError("That venue could not be found.");

    const removedFileKeys = await venueRepository.clearPrimaryImage(venueId, tx);
    return { venue: (await venueRepository.findById(venueId, tx))!, removedFileKeys };
  });
}


// -- internals ----------------------------------------------------------------

/** Uses the requested slug, or derives one from the name, and guarantees it is free. */
async function resolveSlug(
  name: string,
  requested: string | undefined,
  excludeId: string | undefined,
  tx: Queryable,
): Promise<string> {
  const wanted = requested?.trim() || slugify(name);
  if (!wanted) {
    throw new ValidationError("Enter a venue name that contains letters or numbers.", {
      name: "Please use letters or numbers.",
    });
  }
  if (!(await venueRepository.slugTaken(wanted, excludeId, tx))) return wanted;

  // Try progressively numbered variants before giving up.
  for (let suffix = 2; suffix <= 20; suffix += 1) {
    const candidate = `${wanted}-${suffix}`;
    if (!(await venueRepository.slugTaken(candidate, excludeId, tx))) return candidate;
  }
  throw new ConflictError("Another venue already uses a very similar name.", {
    name: "Choose a more distinctive name.",
  });
}

/**
 * Refuses opening-hour changes that would leave an upcoming approved booking
 * outside the venue's own opening hours.
 */
async function assertApprovedBookingsFit(
  input: { id: string; openTime: string; closeTime: string },
  tx: Queryable,
): Promise<void> {
  const now = new Date();
  const horizon = new Date(now.getTime() + BOOKING_RULES.maxAdvanceDays * 24 * 60 * 60 * 1000);

  const occupancy = await bookingRepository.listOccupancy(
    { venueId: input.id, from: now, to: horizon, includeRequested: false },
    tx,
  );
  const open = minutesOfDay(input.openTime);
  const close = minutesOfDay(input.closeTime);

  const outside = occupancy.find((slot) => {
    const start = minutesSinceLocalMidnight(slot.start, TZ);
    const end = minutesSinceLocalMidnight(slot.end, TZ);
    return start < open || end > close;
  });

  if (outside) {
    throw new ConflictError(
      `Approved booking ${outside.reference} falls outside these opening hours. Cancel or reschedule it first.`,
      { closeTime: "This would conflict with an approved booking." },
    );
  }
}
