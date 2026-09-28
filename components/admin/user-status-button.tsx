"use client";

import { useState, useTransition } from "react";

import { setUserActiveAction } from "@/app/actions/users";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/fields";

export function UserStatusButton({
  userId,
  isActive,
  disabled = false,
}: {
  userId: string;
  isActive: boolean;
  disabled?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  function toggle() {
    setMessage("");
    startTransition(async () => {
      const result = await setUserActiveAction(userId, !isActive);
      if (!result.ok)
        setMessage(result.message ?? "The account could not be updated.");
    });
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        size="sm"
        variant="outline"
        disabled={pending || disabled}
        onClick={toggle}
      >
        {pending ? "Saving…" : isActive ? "Deactivate" : "Reactivate"}
      </Button>
      {message ? <FormAlert>{message}</FormAlert> : null}
    </div>
  );
}
