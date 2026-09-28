"use client";

import { useState, useTransition } from "react";

import { revokeUserSessionsAction } from "@/app/actions/users";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/fields";

export function RevokeSessionsButton({ userId }: { userId: string }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  function revoke() {
    setMessage("");
    startTransition(async () => {
      const result = await revokeUserSessionsAction(userId);
      setMessage(
        result.message ??
          (result.ok ? "Sessions revoked." : "Sessions could not be revoked."),
      );
    });
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" disabled={pending} onClick={revoke}>
        {pending ? "Signing out…" : "Sign out all sessions"}
      </Button>
      {message ? <FormAlert tone="info">{message}</FormAlert> : null}
    </div>
  );
}
