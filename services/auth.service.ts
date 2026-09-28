import "server-only";

/**
 * Authentication service: sign in, sign out, and the self-service account
 * screens (profile, password). Administrator directory work lives in
 * `user.service.ts`.
 */
import { NotFoundError, ValidationError } from "@/lib/errors";
import {
  hashPassword,
  passwordMeetsPolicy,
  verifyPassword,
} from "@/lib/auth/password";
import { createSession, destroySession } from "@/lib/auth/session";
import { userRepository } from "@/repositories/user.repository";
import type { User } from "@/types/domain";
import type { ChangePasswordInput, ProfileInput } from "@/validations/auth";

/**
 * Deliberately identical for "no such account", "wrong password" and
 * "deactivated account": the sign-in form must never reveal which staff
 * accounts exist.
 */
const BAD_CREDENTIALS = "The username or password is incorrect.";

export async function login(
  input: { username: string; password: string },
  userAgent: string,
): Promise<User> {
  const record = await userRepository.findByUsername(input.username);
  if (!record) throw new ValidationError(BAD_CREDENTIALS);

  const valid = await verifyPassword(input.password, record.password_hash);
  if (!valid || !record.is_active) throw new ValidationError(BAD_CREDENTIALS);

  await userRepository.touchLastLogin(record.id);
  await createSession(record.id, userAgent);

  const { password_hash: _ignored, ...user } = record;
  return user;
}

/** Clears the session cookie and deletes the session row. */
export async function logout(): Promise<void> {
  await destroySession();
}

/** Self-service profile edit; email and role stay administrator-only. */
export async function updateOwnProfile(
  user: User,
  input: ProfileInput,
): Promise<User> {
  const updated = await userRepository.updateProfile(user.id, {
    fullName: input.fullName,
    department: input.department,
    designation: input.designation,
    phone: input.phone,
  });
  if (!updated) throw new NotFoundError("Your account could not be found.");
  return updated;
}

export async function changeOwnPassword(
  user: User,
  input: ChangePasswordInput,
): Promise<void> {
  const record = await userRepository.findByIdWithSecret(user.id);
  if (!record) throw new NotFoundError("Your account could not be found.");

  const valid = await verifyPassword(
    input.currentPassword,
    record.password_hash,
  );
  if (!valid) {
    throw new ValidationError("Your current password is not correct.", {
      currentPassword: "Incorrect password.",
    });
  }
  if (!passwordMeetsPolicy(input.newPassword)) {
    throw new ValidationError("Choose a stronger password.", {
      newPassword:
        "Use 8+ characters with upper case, lower case and a number.",
    });
  }

  await userRepository.updatePasswordHash(
    user.id,
    await hashPassword(input.newPassword),
  );
}
