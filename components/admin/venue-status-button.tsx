"use client";

import { useState, useTransition } from "react";

import { setVenueActiveAction } from "@/app/actions/venues";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/fields";

export function VenueStatusButton({
  venueId,
  isActive,
}: {
  venueId: string;
  isActive: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");

  function toggle() {
    setMessage("");
    startTransition(async () => {
      const result = await setVenueActiveAction(venueId, !isActive);
      if (!result.ok)
        setMessage(result.message ?? "The venue could not be updated.");
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" variant="outline" onClick={toggle} disabled={pending}>
        {pending ? "Saving…" : isActive ? "Take out of service" : "Reactivate"}
      </Button>
      {message ? <FormAlert>{message}</FormAlert> : null}
    </div>
  );
}
