import { z } from "zod";

import { clockField, dayKeyField, emailField, optionalText, phoneField, shortText } from "./common";

const bookingDetailsSchema = z.object({
  venueId: z.string().uuid("Choose a venue."),
  title: shortText("Event title", 200),
  departmentEventId: shortText("Department event ID", 120),
  eventLevelId: z.string().uuid("Choose an event level."),
  eventTypeId: z.string().uuid("Choose an event type."),
  purpose: z
    .string()
    .trim()
    .min(5, "Describe the purpose in at least 5 characters.")
    .max(200, "Keep the purpose under 200 characters."),
  attendeeCount: z.coerce
    .number({ message: "Enter the expected number of attendees." })
    .int("Attendees must be a whole number.")
    .min(1, "At least one attendee is required.")
    .max(20000, "That attendee count looks too large."),
  department: shortText("Department", 120),
  contactName: shortText("Contact person", 120),
  contactEmail: emailField("Contact email"),
  contactPhone: phoneField,
  requirements: optionalText(1000),
  notes: optionalText(1000),
});

const bookingScheduleEntrySchema = z.object({
  day: dayKeyField,
  startTime: clockField,
  endTime: clockField,
});

const bookingScheduleSchema = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value;
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  },
  z
    .array(bookingScheduleEntrySchema)
    .min(1, "Select at least one booking date.")
    .max(121, "Choose no more than 121 booking dates.")
    .superRefine((entries, context) => {
      const dates = new Set<string>();
      entries.forEach((entry, index) => {
        if (dates.has(entry.day)) {
          context.addIssue({
            code: "custom",
            message: "A date can only be selected once.",
            path: [index, "day"],
          });
        }
        dates.add(entry.day);
      });
    }),
);

/** New requests can contain individually timed bookings on selected dates. */
export const bookingCreateSchema = bookingDetailsSchema.extend({
  schedule: bookingScheduleSchema,
});

/** Existing booking edits still update one booking and one date at a time. */
export const bookingRequestSchema = bookingDetailsSchema.extend({
  day: dayKeyField,
  startTime: clockField,
  endTime: clockField,
});

export const bookingUpdateSchema = bookingRequestSchema;

/** Administrator decision on a pending request. */
export const bookingDecisionSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"], { message: "Choose a decision." }),
  reason: optionalText(500),
  /** Optional reschedule on approval. When absent the request is used as-is. */
  approvedVenueId: z.string().uuid().optional(),
  approvedDay: z.union([dayKeyField, z.literal("")]).optional(),
  approvedStartTime: z.union([clockField, z.literal("")]).optional(),
  approvedEndTime: z.union([clockField, z.literal("")]).optional(),
});

export const bookingCancelSchema = z.object({
  reason: optionalText(500),
});

export const availabilityQuerySchema = z.object({
  venueId: z.string().uuid("A venue id is required."),
  day: dayKeyField,
});

export type BookingRequestInput = z.infer<typeof bookingRequestSchema>;
export type BookingCreateInput = z.infer<typeof bookingCreateSchema>;
export type BookingDecisionInput = z.infer<typeof bookingDecisionSchema>;
