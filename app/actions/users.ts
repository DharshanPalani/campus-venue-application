"use server";

/**
 * Administrator user directory actions.
 *
 * The rules live in `services/user.service.ts` (role protection, last active
 * administrator, session revocation); these actions only resolve the actor,
 * validate input and refresh the affected screens.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { fail, ok, readId, SIGNED_OUT_MESSAGE } from "@/lib/actions";
import { assertAdmin } from "@/lib/auth/guards";
import { getCurrentUser } from "@/lib/auth/session";
import { toActionResult } from "@/lib/errors";
import {
  createUser,
  resetUserPassword,
  revokeUserSessions,
  setUserActive,
  updateUser,
} from "@/services/user.service";
import type { ActionResult } from "@/types/domain";
import { parseFormData } from "@/validations/common";
import { adminPasswordSchema, createUserSchema, updateUserSchema } from "@/validations/user";

function revalidateUserSurfaces(userId?: string): void {
  revalidatePath("/admin");
  revalidatePath("/admin/users");
  if (userId) revalidatePath(`/admin/users/${userId}/edit`);
}

export async function createUserAction(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  let userId: string | null = null;

  try {
    const actor = await getCurrentUser();
    if (!actor) return fail(SIGNED_OUT_MESSAGE);
    assertAdmin(actor);

    const user = await createUser(parseFormData(createUserSchema, formData));
    userId = user.id;
  } catch (error) {
    return toActionResult(error);
  }

  if (!userId) return fail("The account could not be created. Please try again.");

  revalidateUserSurfaces(userId);
  redirect(`/admin/users?created=${encodeURIComponent(userId)}`);
}

export async function updateUserAction(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const userId = readId(formData);

  try {
    const actor = await getCurrentUser();
    if (!actor) return fail(SIGNED_OUT_MESSAGE);
    assertAdmin(actor);

    await updateUser(actor, userId, parseFormData(updateUserSchema, formData));
    revalidateUserSurfaces(userId);
  } catch (error) {
    return toActionResult(error);
  }

  return ok("The account has been saved.");
}

export async function setUserActiveAction(
  userId: string,
  isActive: boolean,
): Promise<ActionResult> {
  try {
    const actor = await getCurrentUser();
    if (!actor) return fail(SIGNED_OUT_MESSAGE);
    assertAdmin(actor);

    await setUserActive(actor, userId, isActive);
    revalidateUserSurfaces(userId);
  } catch (error) {
    return toActionResult(error);
  }

  return ok(
    isActive
      ? "The account has been re-activated."
      : "The account has been deactivated and signed out everywhere.",
  );
}

export async function resetUserPasswordAction(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const userId = readId(formData);

  try {
    const actor = await getCurrentUser();
    if (!actor) return fail(SIGNED_OUT_MESSAGE);
    assertAdmin(actor);

    const input = parseFormData(adminPasswordSchema, formData);
    await resetUserPassword(userId, input.password);
    revalidateUserSurfaces(userId);
  } catch (error) {
    return toActionResult(error);
  }

  return ok("The password has been reset. The user was signed out everywhere.");
}

export async function revokeUserSessionsAction(userId: string): Promise<ActionResult> {
  try {
    const actor = await getCurrentUser();
    if (!actor) return fail(SIGNED_OUT_MESSAGE);
    assertAdmin(actor);

    await revokeUserSessions(userId);
  } catch (error) {
    return toActionResult(error);
  }

  return ok("That account has been signed out of every device.");
}
