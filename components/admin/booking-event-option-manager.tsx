"use client";

import { useActionState, useState, useTransition } from "react";

import {
  createBookingEventOptionAction,
  setBookingEventOptionActiveAction,
} from "@/app/actions/bookings";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Field, FormAlert, Input, Select } from "@/components/ui/fields";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionResult, BookingEventOption } from "@/types/domain";

const INITIAL_STATE: ActionResult = { ok: true };

export function BookingEventOptionManager({
  options,
}: {
  options: BookingEventOption[];
}) {
  const [state, formAction] = useActionState(
    createBookingEventOptionAction,
    INITIAL_STATE,
  );
  const activeLevels = options.filter(
    (option) => option.kind === "LEVEL" && !option.deleted_at,
  );
  const activeTypes = options.filter(
    (option) => option.kind === "TYPE" && !option.deleted_at,
  );

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">
          Add an event level or type
        </h2>
        <p className="text-sm text-slate-600">
          Active options appear in the event booking form.
        </p>
        <form
          action={formAction}
          className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-[220px_1fr_auto] sm:items-end"
        >
          {state.message ? (
            <div className="sm:col-span-full">
              <FormAlert tone={state.ok ? "success" : "error"}>
                {state.message}
              </FormAlert>
            </div>
          ) : null}
          <Field
            name="kind"
            label="Option category"
            required
            error={state.fieldErrors?.kind}
          >
            <Select id="kind" name="kind" defaultValue="LEVEL" required>
              <option value="LEVEL">Event level</option>
              <option value="TYPE">Event type</option>
            </Select>
          </Field>
          <Field
            name="name"
            label="Option name"
            required
            error={state.fieldErrors?.name}
          >
            <Input id="name" name="name" maxLength={120} required />
          </Field>
          <SubmitButton pendingLabel="Adding…" className={buttonClass()}>
            Add option
          </SubmitButton>
        </form>
      </section>

      <OptionList
        title="Event levels"
        options={options.filter((option) => option.kind === "LEVEL")}
      />
      <OptionList
        title="Event types"
        options={options.filter((option) => option.kind === "TYPE")}
      />
      {!activeLevels.length || !activeTypes.length ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Booking requests require at least one active event level and one
          active event type.
        </p>
      ) : null}
    </div>
  );
}

function OptionList({
  title,
  options,
}: {
  title: string;
  options: BookingEventOption[];
}) {
  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold text-slate-900">{title}</h2>
      {options.length ? (
        <ul className="divide-y divide-slate-200 border-y border-slate-200">
          {options.map((option) => (
            <OptionRow key={option.id} option={option} />
          ))}
        </ul>
      ) : (
        <p className="border-y border-slate-200 py-5 text-sm text-slate-500">
          No {title.toLowerCase()} have been added.
        </p>
      )}
    </section>
  );
}

function OptionRow({ option }: { option: BookingEventOption }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const isActive = !option.deleted_at;

  function toggle() {
    setMessage("");
    startTransition(async () => {
      const result = await setBookingEventOptionActiveAction(
        option.id,
        !isActive,
      );
      if (!result.ok)
        setMessage(result.message ?? "The option could not be updated.");
    });
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-slate-900">{option.name}</span>
        <Badge tone={isActive ? "emerald" : "slate"}>
          {isActive ? "Active" : "Soft deleted"}
        </Badge>
      </div>
      <div className="flex items-center gap-3">
        {message ? (
          <span role="alert" className="text-xs text-rose-700">
            {message}
          </span>
        ) : null}
        <button
          type="button"
          onClick={toggle}
          disabled={pending}
          className="text-sm font-semibold text-brand-700 hover:text-brand-800 disabled:opacity-50"
        >
          {pending ? "Saving…" : isActive ? "Deactivate" : "Restore"}
        </button>
      </div>
    </li>
  );
}
