import "server-only";

/**
 * Administrator user directory: create, edit, deactivate and reset accounts.
 * Signing in and self-service profile changes live in `auth.service.ts`.
 */
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { hashPassword, passwordMeetsPolicy } from "@/lib/auth/password";
import { revokeSessionsForUser } from "@/lib/auth/session";
import {
  userRepository,
  type UserListFilters,
  type UserListItem,
} from "@/repositories/user.repository";
import type { Paginated, User } from "@/types/domain";
import type { CreateUserInput, UpdateUserInput } from "@/validations/user";

// -- administrator operations -------------------------------------------------

export async function listUsers(filters: UserListFilters = {}): Promise<Paginated<UserListItem>> {
  return userRepository.list(filters);
}

export async function getUserById(id: string): Promise<User> {
  const user = await userRepository.findById(id);
  if (!user) throw new NotFoundError("That user could not be found.");
  return user;
}

export async function createUser(input: CreateUserInput): Promise<User> {
  assertPasswordPolicy(input.password);
  if (await userRepository.emailTaken(input.email)) {
    throw new ConflictError("An account with this email address already exists.", {
      email: "This email is already registered.",
    });
  }

  return userRepository.create({
    fullName: input.fullName,
    email: input.email,
    passwordHash: await hashPassword(input.password),
    role: input.role,
    department: input.department,
    designation: input.designation,
    phone: input.phone,
    isActive: input.isActive,
  });
}

export async function updateUser(
  actor: User,
  userId: string,
  input: UpdateUserInput,
): Promise<User> {
  const target = await getUserById(userId);

  if (actor.id === target.id && input.role !== target.role) {
    throw new ForbiddenError("You cannot change your own role.");
  }
  if (actor.id === target.id && !input.isActive) {
    throw new ForbiddenError("You cannot deactivate your own account.");
  }
  if (await userRepository.emailTaken(input.email, userId)) {
    throw new ConflictError("Another account already uses this email address.", {
      email: "This email is already registered.",
    });
  }
  // The campus must always keep at least one active administrator.
  if (target.role === "ADMIN" && (input.role !== "ADMIN" || !input.isActive)) {
    await assertNotLastAdmin(target);
  }

  const updated = await userRepository.updateByAdmin(userId, {
    fullName: input.fullName,
    email: input.email,
    role: input.role,
    department: input.department,
    designation: input.designation,
    phone: input.phone,
  });
  if (!updated) throw new NotFoundError("That user could not be found.");
  if (updated.is_active !== input.isActive) {
    return setUserActive(actor, userId, input.isActive);
  }
  return updated;
}

/**
 * Deactivates or reactivates an account. Deactivating revokes every session at
 * once; bookings are never deleted so the campus history stays intact.
 */
export async function setUserActive(
  actor: User,
  userId: string,
  isActive: boolean,
): Promise<User> {
  const target = await getUserById(userId);

  if (!isActive) {
    if (actor.id === target.id) {
      throw new ForbiddenError("You cannot deactivate your own account.");
    }
    if (target.role === "ADMIN") await assertNotLastAdmin(target);
  }

  const updated = await userRepository.setActive(userId, isActive);
  if (!updated) throw new NotFoundError("That user could not be found.");

  if (!isActive) await revokeSessionsForUser(userId);

  return updated;
}

/** Signs an account out of every device without changing its status. */
export async function revokeUserSessions(userId: string): Promise<void> {
  await revokeSessionsForUser(userId);
}

/** Administrator password reset for a locked-out account. */
export async function resetUserPassword(userId: string, newPassword: string): Promise<void> {
  assertPasswordPolicy(newPassword);
  await getUserById(userId);
  await userRepository.updatePasswordHash(userId, await hashPassword(newPassword));
  await revokeSessionsForUser(userId);
}

export async function userStats() {
  return userRepository.countByRole();
}

function assertPasswordPolicy(password: string, field = "password"): void {
  if (!passwordMeetsPolicy(password)) {
    throw new ValidationError("Choose a stronger password.", {
      [field]: "Use 8+ characters with upper case, lower case and a number.",
    });
  }
}

/**
 * Refuses a change that would leave the campus without an active administrator.
 * The database cannot express "at least one row", so the rule lives here.
 */
async function assertNotLastAdmin(target: User): Promise<void> {
  const remaining = await userRepository.countActiveAdmins();
  const stillCounted = target.role === "ADMIN" && target.is_active;
  if (stillCounted && remaining <= 1) {
    throw new ConflictError(
      "This is the only active administrator account — promote another administrator first.",
    );
  }
}
