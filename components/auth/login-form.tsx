"use client";

import { useActionState } from "react";

import { loginAction } from "@/app/actions/auth";
import { SubmitButton } from "@/components/ui/submit-button";
import { Field, FormAlert, Input } from "@/components/ui/fields";
import type { ActionResult } from "@/types/domain";

const INITIAL_STATE: ActionResult = { ok: true };

export function LoginForm({
  nextPath,
  signedOut,
}: {
  nextPath: string;
  signedOut: boolean;
}) {
  const [state, action] = useActionState(loginAction, INITIAL_STATE);

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={nextPath} />
      {signedOut && !state.message ? (
        <FormAlert tone="success">You have signed out.</FormAlert>
      ) : null}
      {state.message ? <FormAlert>{state.message}</FormAlert> : null}
      <Field
        name="username"
        label="Username"
        required
        error={state.fieldErrors?.username}
      >
        <Input
          id="username"
          name="username"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          error={state.fieldErrors?.username}
        />
      </Field>
      <Field
        name="password"
        label="Password"
        required
        error={state.fieldErrors?.password}
      >
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          error={state.fieldErrors?.password}
        />
      </Field>
      <SubmitButton full pendingLabel="Signing in…">
        Sign in
      </SubmitButton>
      <p className="text-center text-xs text-slate-500">
        Accounts are provided by your campus administrator.
      </p>
    </form>
  );
}
