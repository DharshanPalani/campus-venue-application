import { z } from "zod";

import { checkboxField, clockField, optionalText, shortText } from "./common";

const categoryField = z.enum(
  [
    "AUDITORIUM",
    "SEMINAR_HALL",
    "CONFERENCE_ROOM",
    "CLASSROOM",
    "LAB",
    "OPEN_GROUND",
    "MEETING_ROOM",
    "OTHER",
  ],
  { message: "Choose a venue category." },
);

const timeField = clockField;

export const venueSchema = z
  .object({
    name: shortText("Venue name", 120),
    slug: z
      .string()
      .trim()
      .max(60, "Slug is too long.")
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes only.")
      .optional(),
    category: categoryField,
    description: z
      .string()
      .trim()
      .min(20, "Describe the venue in at least 20 characters.")
      .max(2000, "Description is too long."),
    location: shortText("Location", 160),
    capacity: z.coerce
      .number({ message: "Enter the seating capacity." })
      .int("Capacity must be a whole number.")
      .min(1, "Capacity must be at least 1.")
      .max(20000, "Capacity looks too large."),
    facilities: z
      .union([z.string(), z.array(z.string())])
      .transform((value) =>
        (Array.isArray(value) ? value : value.split(","))
          .map((item) => item.trim())
          .filter((item) => item.length > 0)
          .slice(0, 24),
      ),
    rules: optionalText(2000),
    openTime: timeField,
    closeTime: timeField,
    slotMinutes: z.coerce
      .number({ message: "Choose a slot length." })
      .int()
      .min(15, "Slots must be at least 15 minutes.")
      .max(240, "Slots cannot exceed 4 hours."),
    isActive: checkboxField.default(true),
  })
  .refine((data) => data.openTime < data.closeTime, {
    path: ["closeTime"],
    message: "Closing time must be after the opening time.",
  });

export const venueImageSchema = z.object({
  url: z.string().trim().url("The uploaded image URL is not valid."),
  fileKey: z.string().trim().min(1).nullable().optional(),
  altText: optionalText(200),
});

export type VenueFormInput = z.infer<typeof venueSchema>;
export type VenueImageInput = z.infer<typeof venueImageSchema>;
