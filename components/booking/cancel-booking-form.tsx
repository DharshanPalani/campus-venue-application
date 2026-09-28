"use client";

import { useActionState } from "react";

import { cancelBookingAction } from "@/app/actions/bookings";
import { Field, FormAlert, Textarea } from "@/components/ui/fields";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionResult } from "@/types/domain";

const INITIAL_STATE: ActionResult = { ok: true };

export function CancelBookingForm({ bookingId }: { bookingId: string }) {
  const [state, action] = useActionState(cancelBookingAction, INITIAL_STATE);

  return (
    <form action={action} className="space-y-3 border-t border-slate-200 pt-4">
      <input type="hidden" name="bookingId" value={bookingId} />
      {state.message ? (
        <FormAlert tone={state.ok ? "success" : "error"}>
          {state.message}
        </FormAlert>
      ) : null}
      <Field
        name="reason"
        label="Cancellation reason (optional)"
        error={state.fieldErrors?.reason}
      >
        <Textarea
          id="reason"
          name="reason"
          maxLength={500}
          rows={2}
          error={state.fieldErrors?.reason}
        />
      </Field>
      <SubmitButton variant="danger" pendingLabel="Cancelling…">
        Cancel booking
      </SubmitButton>
    </form>
  );
}
