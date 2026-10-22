import "server-only";

import { db, type Queryable } from "@/lib/db";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { bookingEventOptionRepository } from "@/repositories/booking-event-option.repository";
import type { BookingEventOption, BookingEventOptionKind } from "@/types/domain";

export async function listBookingEventOptions(
  includeDeleted = false,
): Promise<BookingEventOption[]> {
  return bookingEventOptionRepository.list({ includeDeleted });
}

export async function createBookingEventOption(input: {
  kind: BookingEventOptionKind;
  name: string;
}): Promise<BookingEventOption> {
  try {
    return await bookingEventOptionRepository.create({
      kind: input.kind,
      name: input.name.trim(),
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      throw new ConflictError(
        "An event option with this name already exists for that category.",
        { name: "Choose a different name or restore the existing option." },
      );
    }
    throw error;
  }
}

export async function setBookingEventOptionActive(
  id: string,
  isActive: boolean,
): Promise<BookingEventOption> {
  const option = await bookingEventOptionRepository.setActive(id, isActive);
  if (!option) throw new NotFoundError("That event option could not be found.");
  return option;
}

export async function requireBookingEventOption(
  id: string,
  kind: BookingEventOptionKind,
  options: { allowDeleted?: boolean } = {},
  tx: Queryable = db,
): Promise<BookingEventOption> {
  const option = await bookingEventOptionRepository.findById(id, tx);
  if (!option || option.kind !== kind) {
    throw new ValidationError(
      `Choose a valid event ${kind === "LEVEL" ? "level" : "type"}.`,
      { [kind === "LEVEL" ? "eventLevelId" : "eventTypeId"]: "Choose an available option." },
    );
  }
  if (option.deleted_at && !options.allowDeleted) {
    throw new ValidationError(
      `The selected event ${kind === "LEVEL" ? "level" : "type"} is no longer available.`,
      { [kind === "LEVEL" ? "eventLevelId" : "eventTypeId"]: "Choose an active option." },
    );
  }
  return option;
}
