"use client";

import { useActionState } from "react";

import { decideBookingAction } from "@/app/actions/bookings";
import { SubmitButton } from "@/components/ui/submit-button";
import { Field, FormAlert, Textarea } from "@/components/ui/fields";
import type { ActionResult } from "@/types/domain";

const INITIAL_STATE: ActionResult = { ok: true };

export function BookingDecisionForm({ bookingId }: { bookingId: string }) {
  const [state, action] = useActionState(decideBookingAction, INITIAL_STATE);

  return (
    <form action={action} className="space-y-3 border-t border-slate-200 pt-4">
      <input type="hidden" name="id" value={bookingId} />
      {state.message ? (
        <FormAlert tone={state.ok ? "success" : "error"}>
          {state.message}
        </FormAlert>
      ) : null}
      <Field
        name="reason"
        label="Decision note"
        hint="Required for a rejection"
        error={state.fieldErrors?.reason}
      >
        <Textarea
          id={`reason-${bookingId}`}
          name="reason"
          rows={2}
          maxLength={500}
          error={state.fieldErrors?.reason}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <SubmitButton
          name="decision"
          value="APPROVE"
          variant="success"
          pendingLabel="Saving…"
        >
          Approve request
        </SubmitButton>
        <SubmitButton
          name="decision"
          value="REJECT"
          variant="danger"
          pendingLabel="Saving…"
        >
          Reject request
        </SubmitButton>
      </div>
    </form>
  );
}
