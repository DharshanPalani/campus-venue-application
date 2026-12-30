"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  createBookingEventOptionAction,
  setBookingEventOptionActiveAction,
} from "@/app/actions/bookings";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
  const sortedOptions = [...options].sort(
    (a, b) => Number(a.deleted_at !== null) - Number(b.deleted_at !== null),
  );

  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold text-slate-900">{title}</h2>
      {options.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sortedOptions.map((option) => (
            <OptionRow
              key={`${option.id}:${option.deleted_at ? "inactive" : "active"}`}
              option={option}
            />
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-slate-200 bg-white px-4 py-5 text-sm text-slate-500">
          No {title.toLowerCase()} have been added.
        </p>
      )}
    </section>
  );
}

function OptionRow({ option }: { option: BookingEventOption }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [isActive, setIsActive] = useState(option.deleted_at === null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (confirmOpen && !dialog.open) dialog.showModal();
    else if (!confirmOpen && dialog.open) dialog.close();
  }, [confirmOpen]);

  function setActive(nextIsActive: boolean) {
    setMessage("");
    startTransition(async () => {
      const result = await setBookingEventOptionActiveAction(
        option.id,
        nextIsActive,
      );
      if (!result.ok) {
        setMessage(result.message ?? "The option could not be updated.");
      } else {
        setIsActive(nextIsActive);
        router.refresh();
      }
    });
  }

  return (
    <>
      <Card
        className={`flex min-h-36 flex-col justify-between gap-4 border-slate-200 p-4 ${
          isActive
            ? "bg-white transition-colors hover:border-slate-300"
            : "bg-slate-100"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <h3
            className={`min-w-0 break-words font-semibold ${
              isActive ? "text-slate-900" : "text-slate-500"
            }`}
          >
            {option.name}
          </h3>
          <Badge tone={isActive ? "emerald" : "slate"}>
            {isActive ? "Active" : "Inactive"}
          </Badge>
        </div>
        {message ? <FormAlert>{message}</FormAlert> : null}
        <div className="flex justify-end border-t border-slate-100 pt-3">
          {isActive ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setConfirmOpen(true)}
              disabled={pending}
            >
              Manage status
            </Button>
          ) : (
            <Button
              size="sm"
              variant="success"
              onClick={() => setActive(true)}
              disabled={pending}
            >
              {pending ? "Restoring…" : "Restore"}
            </Button>
          )}
        </div>
      </Card>
      <dialog
        ref={dialogRef}
        aria-labelledby={`manage-status-title-${option.id}`}
        onCancel={(event) => {
          event.preventDefault();
          setConfirmOpen(false);
        }}
        onClose={() => setConfirmOpen(false)}
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-950/40"
      >
        <div className="space-y-5 p-5">
          <div>
            <h2
              id={`manage-status-title-${option.id}`}
              className="text-lg font-semibold text-slate-900"
            >
              Manage status
            </h2>
            <p className="mt-1 text-sm text-slate-600">{option.name}</p>
          </div>
          <p className="flex items-center gap-2 text-sm text-slate-700">
            Current status
            <Badge tone="emerald">Active</Badge>
          </p>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={pending}
              onClick={() => {
                setConfirmOpen(false);
                setActive(false);
              }}
            >
              {pending ? "Deactivating…" : "Deactivate"}
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
