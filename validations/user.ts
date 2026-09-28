import { z } from "zod";

import {
  checkboxField,
  emailField,
  optionalText,
  passwordField,
  phoneField,
  shortText,
} from "./common";

const roleField = z.enum(["ADMIN", "USER"], { message: "Choose a role." });

export const createUserSchema = z.object({
  fullName: shortText("Full name", 120),
  email: emailField(),
  password: passwordField,
  role: roleField.default("USER"),
  department: shortText("Department", 120),
  designation: z
    .string()
    .trim()
    .max(120, "Designation is too long.")
    .default(""),
  phone: phoneField,
  isActive: checkboxField.default(true),
});

export const updateUserSchema = z.object({
  fullName: shortText("Full name", 120),
  email: emailField(),
  role: roleField,
  department: shortText("Department", 120),
  designation: z
    .string()
    .trim()
    .max(120, "Designation is too long.")
    .default(""),
  phone: phoneField,
  isActive: checkboxField.default(true),
});

export const adminPasswordSchema = z.object({
  password: passwordField,
  note: optionalText(240),
});

export const userStatusSchema = z.object({
  isActive: checkboxField,
  note: optionalText(240),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
