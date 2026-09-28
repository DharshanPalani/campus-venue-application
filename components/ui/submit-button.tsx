"use client";

import { useFormStatus } from "react-dom";

import { Button, type ButtonProps } from "./button";

/**
 * Submit button for server-action forms: shows a pending label and disables
 * itself while the action is in flight (prevents double submissions).
 */
export function SubmitButton({
  children,
  pendingLabel = "Please wait…",
  disabled,
  ...props
}: ButtonProps & { pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending || disabled} {...props}>
      {pending ? pendingLabel : children}
    </Button>
  );
}
