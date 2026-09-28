"use client";

import { useActionState } from "react";

import { resetUserPasswordAction } from "@/app/actions/users";
import {
  Checkbox,
  Field,
  FormAlert,
  Input,
  Select,
} from "@/components/ui/fields";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionResult, Role, User } from "@/types/domain";

const INITIAL_STATE: ActionResult = { ok: true };
type UserAction = (
  previous: ActionResult,
  formData: FormData,
) => Promise<ActionResult>;

export function UserForm({
  user,
  action,
}: {
  user?: User;
  action: UserAction;
}) {
  const [state, formAction] = useActionState(action, INITIAL_STATE);
  const errors = state.fieldErrors;

  return (
    <form action={formAction} className="space-y-5">
      {user ? <input type="hidden" name="id" value={user.id} /> : null}
      {state.message ? (
        <FormAlert tone={state.ok ? "success" : "error"}>
          {state.message}
        </FormAlert>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          name="fullName"
          label="Full name"
          required
          error={errors?.fullName}
        >
          <Input
            id="fullName"
            name="fullName"
            defaultValue={user?.full_name}
            required
            maxLength={120}
            error={errors?.fullName}
          />
        </Field>
        <Field name="email" label="Campus email" required error={errors?.email}>
          <Input
            id="email"
            name="email"
            type="email"
            defaultValue={user?.email}
            required
            error={errors?.email}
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
            defaultValue={user?.department}
            required
            maxLength={120}
            error={errors?.department}
          />
        </Field>
        <Field
          name="designation"
          label="Designation"
          error={errors?.designation}
        >
          <Input
            id="designation"
            name="designation"
            defaultValue={user?.designation}
            maxLength={120}
            error={errors?.designation}
          />
        </Field>
        <Field name="phone" label="Phone" error={errors?.phone}>
          <Input
            id="phone"
            name="phone"
            type="tel"
            defaultValue={user?.phone}
            maxLength={24}
            error={errors?.phone}
          />
        </Field>
        <Field name="role" label="Role" required error={errors?.role}>
          <Select
            id="role"
            name="role"
            defaultValue={user?.role ?? "USER"}
            error={errors?.role}
          >
            <option value="USER">Staff / student</option>
            <option value="ADMIN">Administrator</option>
          </Select>
        </Field>
        {!user ? (
          <Field
            name="password"
            label="Temporary password"
            hint="8+ characters, uppercase, lowercase and a number"
            required
            error={errors?.password}
          >
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              error={errors?.password}
            />
          </Field>
        ) : null}
        <div className="flex items-end pb-1">
          <Checkbox
            name="isActive"
            label="Account is active"
            defaultChecked={user?.is_active ?? true}
          />
        </div>
      </div>
      <div className="flex justify-end border-t border-slate-200 pt-4">
        <SubmitButton pendingLabel="Saving…">
          {user ? "Save account" : "Create account"}
        </SubmitButton>
      </div>
    </form>
  );
}

export function UserPasswordResetForm({ userId }: { userId: string }) {
  const [state, action] = useActionState(
    resetUserPasswordAction,
    INITIAL_STATE,
  );
  const errors = state.fieldErrors;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={userId} />
      {state.message ? (
        <FormAlert tone={state.ok ? "success" : "error"}>
          {state.message}
        </FormAlert>
      ) : null}
      <Field
        name="password"
        label="Temporary password"
        required
        error={errors?.password}
      >
        <Input
          id="reset-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          error={errors?.password}
        />
      </Field>
      <Field name="note" label="Reset note" error={errors?.note}>
        <Input
          id="reset-note"
          name="note"
          maxLength={240}
          error={errors?.note}
        />
      </Field>
      <div className="flex justify-end border-t border-slate-200 pt-4">
        <SubmitButton variant="outline" pendingLabel="Resetting…">
          Reset password
        </SubmitButton>
      </div>
    </form>
  );
}

export type { Role };
