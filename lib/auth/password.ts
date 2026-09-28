import "server-only";

import bcrypt from "bcryptjs";

const ROUNDS = 12;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, ROUNDS);
}

export function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

/**
 * Password policy shown to users and enforced by validation:
 * at least 8 characters with an uppercase letter, a lowercase letter,
 * and a number.
 */
export function describePasswordPolicy(): string {
  return "At least 8 characters with an uppercase letter, a lowercase letter and a number.";
}

export function passwordMeetsPolicy(password: string): boolean {
  return /[A-Z]/.test(password) && /[a-z]/.test(password) && /\d/.test(password) &&
    password.length >= 8;
}
