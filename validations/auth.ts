import { z } from "zod";

import { optionalText, passwordField, phoneField, shortText } from "./common";

export const loginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(1, "Enter your username.")
    .max(160, "Username is too long.")
    .regex(/^[^\s@]+$/, "Enter your username without an email address."),
  password: z.string().min(1, "Enter your password."),
  next: z.string().optional(),
});

export const profileSchema = z.object({
  fullName: shortText("Full name", 120),
  department: shortText("Department", 120),
  designation: z
    .string()
    .trim()
    .max(120, "Designation is too long.")
    .default(""),
  phone: phoneField,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: passwordField,
    confirmPassword: z.string().min(1, "Re-enter the new password."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "The two passwords do not match.",
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ["newPassword"],
    message: "Choose a password different from the current one.",
  });

export const adminPasswordSchema = z.object({
  password: passwordField,
  note: optionalText(240),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
