"use server";

/**
 * Authentication server actions: sign in, sign out, profile and password.
 *
 * Every action answers with an `ActionResult` so forms can render inline
 * messages. `redirect()` is always called *outside* the try/catch because it
 * works by throwing a control-flow signal that must not be swallowed.
 */
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { fail, ok, safeNextPath, SIGNED_OUT_MESSAGE } from "@/lib/actions";
import { getCurrentUser } from "@/lib/auth/session";
import { toActionResult } from "@/lib/errors";
import {
  changeOwnPassword,
  login,
  logout,
  updateOwnProfile,
} from "@/services/auth.service";
import type { ActionResult } from "@/types/domain";
import {
  changePasswordSchema,
  loginSchema,
  profileSchema,
} from "@/validations/auth";
import { parseFormData } from "@/validations/common";

export async function loginAction(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  let destination = "/dashboard";

  try {
    const input = parseFormData(loginSchema, formData);
    const userAgent = (await headers()).get("user-agent") ?? "unknown";
    const user = await login(
      { username: input.username, password: input.password },
      userAgent.slice(0, 400),
    );
    destination = safeNextPath(
      input.next,
      user.role === "ADMIN" ? "/admin" : "/dashboard",
    );
  } catch (error) {
    return toActionResult(error);
  }

  revalidatePath("/", "layout");
  redirect(destination);
}

/** Sign-out is a form action, so a stray GET can never end a session. */
export async function logoutAction(): Promise<void> {
  await logout();
  revalidatePath("/", "layout");
  redirect("/login?signedOut=1");
}

export async function updateProfileAction(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const user = await getCurrentUser();
    if (!user) return fail(SIGNED_OUT_MESSAGE);

    await updateOwnProfile(user, parseFormData(profileSchema, formData));
  } catch (error) {
    return toActionResult(error);
  }

  revalidatePath("/profile");
  revalidatePath("/bookings/new");
  return ok("Your profile has been saved.");
}

export async function changePasswordAction(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const user = await getCurrentUser();
    if (!user) return fail(SIGNED_OUT_MESSAGE);

    await changeOwnPassword(
      user,
      parseFormData(changePasswordSchema, formData),
    );
  } catch (error) {
    return toActionResult(error);
  }

  return ok("Your password has been changed.");
}
