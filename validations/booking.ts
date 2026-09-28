import { z } from "zod";

import { clockField, dayKeyField, emailField, optionalText, phoneField, shortText } from "./common";

/** Step 2 of the wizard: which venue, when, for how long. */
export const bookingRequestSchema = z.object({
  venueId: z.string().uuid("Choose a venue."),
  day: dayKeyField,
  startTime: clockField,
  endTime: clockField,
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
export type BookingDecisionInput = z.infer<typeof bookingDecisionSchema>;
