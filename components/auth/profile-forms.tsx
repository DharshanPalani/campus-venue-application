"use client";

import { useActionState } from "react";

import { changePasswordAction, updateProfileAction } from "@/app/actions/auth";
import { Field, FormAlert, Input } from "@/components/ui/fields";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionResult } from "@/types/domain";

const INITIAL_STATE: ActionResult = { ok: true };

export function ProfileForm({
  profile,
}: {
  profile: {
    fullName: string;
    email: string;
    department: string;
    designation: string;
    phone: string;
  };
}) {
  const [state, action] = useActionState(updateProfileAction, INITIAL_STATE);
  const errors = state.fieldErrors;

  return (
    <form action={action} className="space-y-4">
      {state.message ? (
        <FormAlert tone={state.ok ? "success" : "error"}>
          {state.message}
        </FormAlert>
      ) : null}
      <Field
        name="fullName"
        label="Full name"
        required
        error={errors?.fullName}
      >
        <Input
          id="fullName"
          name="fullName"
          defaultValue={profile.fullName}
          required
          maxLength={120}
          error={errors?.fullName}
        />
      </Field>
      <Field name="email" label="Campus email">
        <Input
          id="email"
          type="email"
          value={profile.email}
          readOnly
          disabled
        />
      </Field>
      <Field
        name="department"
        label="Department"
        required
        error={errors?.department}
      >
        <Input
          id="department"
          name="department"
          defaultValue={profile.department}
          required
          maxLength={120}
          error={errors?.department}
        />
      </Field>
      <Field name="designation" label="Designation" error={errors?.designation}>
        <Input
          id="designation"
          name="designation"
          defaultValue={profile.designation}
          maxLength={120}
          error={errors?.designation}
        />
      </Field>
      <Field name="phone" label="Phone" error={errors?.phone}>
        <Input
          id="phone"
          name="phone"
          type="tel"
          defaultValue={profile.phone}
          maxLength={24}
          error={errors?.phone}
        />
      </Field>
      <div className="flex justify-end border-t border-slate-200 pt-4">
        <SubmitButton pendingLabel="Saving…">Save profile</SubmitButton>
      </div>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action] = useActionState(changePasswordAction, INITIAL_STATE);
  const errors = state.fieldErrors;

  return (
    <form action={action} className="space-y-4">
      {state.message ? (
        <FormAlert tone={state.ok ? "success" : "error"}>
          {state.message}
        </FormAlert>
      ) : null}
      <Field
        name="currentPassword"
        label="Current password"
        required
        error={errors?.currentPassword}
      >
        <Input
          id="currentPassword"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          required
          error={errors?.currentPassword}
        />
      </Field>
      <Field
        name="newPassword"
        label="New password"
        hint="8+ characters, uppercase, lowercase and a number"
        required
        error={errors?.newPassword}
      >
        <Input
          id="newPassword"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          required
          error={errors?.newPassword}
        />
      </Field>
      <Field
        name="confirmPassword"
        label="Confirm new password"
        required
        error={errors?.confirmPassword}
      >
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          error={errors?.confirmPassword}
        />
      </Field>
      <div className="flex justify-end border-t border-slate-200 pt-4">
        <SubmitButton pendingLabel="Updating…">Change password</SubmitButton>
      </div>
    </form>
  );
}
