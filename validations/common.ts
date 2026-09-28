/**
 * Small helpers shared by every zod schema.
 */
import { z } from "zod";

import { ValidationError } from "@/lib/errors";

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function emailField(label = "Email address") {
  return z
    .string()
    .trim()
    .min(1, `${label} is required.`)
    .max(160, `${label} is too long.`)
    .regex(EMAIL_REGEX, "Enter a valid email address.")
    .transform((value) => value.toLowerCase());
}

export const passwordField = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Passwords cannot be longer than 72 characters.");

export const phoneField = z
  .string()
  .trim()
  .max(24, "Enter a valid phone number.")
  .default("");

export const shortText = (label: string, max = 160) =>
  z.string().trim().min(1, `${label} is required.`).max(max, `${label} is too long.`);

export const optionalText = (max = 2000) => z.string().trim().max(max, "This is too long.").default("");

export const dayKeyField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date.");

export const clockField = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a valid time.");

/** HTML checkboxes submit "on" when checked and nothing when unchecked. */
export const checkboxField = z.preprocess(
  (value) => value === true || value === "true" || value === "on" || value === "1",
  z.boolean(),
);

/** Converts a `FormData` into a plain object (repeated keys become arrays). */
export function formDataToObject(formData: FormData): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const key of new Set(formData.keys())) {
    const values = formData.getAll(key).map((value) => (typeof value === "string" ? value : ""));
    result[key] = values.length > 1 ? values : values[0];
  }
  return result;
}

/** Maps zod issues onto the `fieldErrors` contract consumed by the forms. */
export function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".") || "form";
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return fieldErrors;
}

/** Parses unknown input, throwing a `ValidationError` the UI can render. */
export function parseInput<T extends z.ZodType>(
  schema: T,
  input: unknown,
  message = "Please correct the highlighted fields.",
): z.output<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ValidationError(message, zodFieldErrors(result.error));
  }
  return result.data;
}

export function parseFormData<T extends z.ZodType>(schema: T, formData: FormData): z.output<T> {
  return parseInput(schema, formDataToObject(formData));
}
