"use client";

import Link from "next/link";
import { Building2 } from "lucide-react";
import { useActionState, useEffect, useState, type FormEvent } from "react";

import { createBookingAction, updateBookingAction } from "@/app/actions/bookings";
import { BookingScheduleFields } from "@/components/booking/booking-schedule-fields";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Field,
  FieldError,
  FormAlert,
  Input,
  Select,
  Textarea,
} from "@/components/ui/fields";
import { VenueCardContent } from "@/components/venue/venue-card-content";
import { SubmitButton } from "@/components/ui/submit-button";
import type {
  ActionResult,
  BookingEventOption,
  BookingDetail,
  VenueWithImage,
} from "@/types/domain";

const INITIAL_STATE: ActionResult<BookingDetail> = { ok: true };
type BookingFormAction =
  | typeof createBookingAction
  | typeof updateBookingAction;
type BookingInitialValues = {
  purpose: string;
  attendeeCount: number;
  department: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  title: string;
  departmentEventId: string;
  eventLevelId: string;
  eventTypeId: string;
  requirements: string;
  notes: string;
};

const BOOKING_STEPS = [
  "Venue",
  "Dates",
  "Times",
  "Event",
  "Contact",
] as const;

export function BookingRequestForm({
  venues,
  defaultVenueId,
  day,
  selectedDays = [],
  eventOptions,
  startTime,
  endTime,
  profile,
  maxDay,
  action = createBookingAction,
  bookingId,
  initial,
}: {
  venues: VenueWithImage[];
  defaultVenueId: string;
  day: string;
  selectedDays?: string[];
  eventOptions: BookingEventOption[];
  startTime: string;
  endTime: string;
  profile: {
    fullName: string;
    email: string;
    department: string;
    phone: string;
  };
  maxDay: string;
  action?: BookingFormAction;
  bookingId?: string;
  initial?: BookingInitialValues;
}) {
  const [state, formAction] = useActionState(action, INITIAL_STATE);
  const isWizard = !bookingId;
  const [step, setStep] = useState(0);
  const [selectedVenueId, setSelectedVenueId] = useState(defaultVenueId);
  const [stepError, setStepError] = useState("");
  const [focusTarget, setFocusTarget] = useState({ id: "", request: 0 });
  const selectedVenue = venues.find((venue) => venue.id === selectedVenueId);
  const errors = state.fieldErrors;
  const serverErrorStep = !state.ok && errors
    ? errors.venueId
      ? 0
      : errors.schedule
        ? 2
        : errors.contactName ||
            errors.contactEmail ||
            errors.contactPhone ||
            errors.requirements ||
            errors.notes
          ? 4
          : 3
    : null;

  useEffect(() => {
    if (!focusTarget.id) return;
    document.getElementById(focusTarget.id)?.focus();
  }, [focusTarget, step]);

  function getScheduleLength(form: HTMLFormElement): number {
    const scheduleField = form.querySelector<HTMLInputElement>(
      'input[name="schedule"]',
    );
    if (!scheduleField) return 0;
    try {
      const schedule: unknown = JSON.parse(scheduleField.value);
      return Array.isArray(schedule) ? schedule.length : 0;
    } catch {
      return 0;
    }
  }

  function continueStep(form: HTMLFormElement) {
    setStepError("");
    const sections = form.querySelectorAll<HTMLElement>(
      `[data-booking-step="${step}"]`,
    );
    if (step === 1 && getScheduleLength(form) === 0) {
      setStepError("Select at least one date to continue.");
      return;
    }
    const controls = Array.from(sections).flatMap((section) =>
      Array.from(
        section.querySelectorAll<
          HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
        >("input, select, textarea"),
      ),
    );
    const invalid = controls.find((control) => !control.checkValidity());
    if (invalid) {
      invalid.reportValidity();
      return;
    }
    setStep(step + 1);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (!isWizard) return;
    const form = event.currentTarget;
    if (getScheduleLength(form) === 0) {
      event.preventDefault();
      setStep(1);
      setStepError("Select at least one date to continue.");
      return;
    }

    for (let index = 0; index < BOOKING_STEPS.length; index += 1) {
      const sections = form.querySelectorAll<HTMLElement>(
        `[data-booking-step="${index}"]`,
      );
      const controls = Array.from(sections).flatMap((section) =>
        Array.from(
          section.querySelectorAll<
            HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
          >("input, select, textarea"),
        ),
      );
      const invalid = controls.find((control) => !control.checkValidity());
      if (invalid) {
        event.preventDefault();
        setStep(index);
        setStepError("");
        if (invalid.id) {
          setFocusTarget((current) => ({
            id: invalid.id,
            request: current.request + 1,
          }));
        }
        return;
      }
    }
  }

  function stepVisibility(index: number): string {
    return isWizard && step !== index ? "hidden" : "";
  }

  return (
    <form
      action={formAction}
      className="space-y-6"
      noValidate={isWizard}
      onSubmit={handleSubmit}
    >
      {bookingId ? <input type="hidden" name="id" value={bookingId} /> : null}
      {state.message ? (
        <FormAlert tone={state.ok ? "success" : "error"}>
          {state.message}
          {isWizard && serverErrorStep !== null ? (
            <button
              type="button"
              onClick={() => setStep(serverErrorStep)}
              className="ml-1 font-semibold underline underline-offset-2"
            >
              Go to {BOOKING_STEPS[serverErrorStep].toLowerCase()}
            </button>
          ) : null}
        </FormAlert>
      ) : null}
      {isWizard ? (
        <nav aria-label="Booking steps" className="relative">
          <div
            aria-hidden
            className="absolute left-[10%] right-[10%] top-4 h-0.5 bg-slate-200"
          >
            <span
              className="block h-full bg-brand-600 transition-[width]"
              style={{
                width: `${(step / (BOOKING_STEPS.length - 1)) * 100}%`,
              }}
            />
          </div>
          <ol className="relative grid grid-cols-5 gap-1">
            {BOOKING_STEPS.map((label, index) => (
              <li key={label}>
                <button
                  type="button"
                  disabled={index > step}
                  aria-current={index === step ? "step" : undefined}
                  onClick={() => {
                    if (index < step) {
                      setStepError("");
                      setStep(index);
                    }
                  }}
                  className="flex w-full flex-col items-center gap-2 text-center disabled:cursor-default"
                >
                  <span
                    className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border text-xs font-semibold ${
                      index <= step
                        ? "border-brand-700 bg-brand-700 text-white"
                        : "border-slate-300 bg-white text-slate-500"
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span
                    className={`max-w-full text-[10px] leading-tight sm:text-xs ${
                      index <= step
                        ? "font-semibold text-slate-800"
                        : "text-slate-500"
                    }`}
                  >
                    {label}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <p className="sr-only" aria-live="polite">
            Step {step + 1} of {BOOKING_STEPS.length}: {BOOKING_STEPS[step]}
          </p>
        </nav>
      ) : null}

      <section
        className={`${stepVisibility(0)} space-y-4`}
        data-booking-step="0"
      >
        {isWizard ? (
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Choose a venue
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Start with the space that best fits your event.
            </p>
          </div>
        ) : (
          <h2 className="border-b border-slate-200 pb-2 text-sm font-semibold uppercase tracking-wide text-slate-700">
            Space and time
          </h2>
        )}
        {isWizard ? (
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-slate-700">
              Venue
              <span className="ml-0.5 text-rose-600">*</span>
            </legend>
            <div className="grid gap-4 sm:grid-cols-2">
              {venues.map((venue) => (
                <label
                  key={venue.id}
                  htmlFor={`venue-${venue.id}`}
                  className="block h-full cursor-pointer"
                >
                  <input
                    id={`venue-${venue.id}`}
                    type="radio"
                    name="venueId"
                    value={venue.id}
                    checked={venue.id === selectedVenueId}
                    onChange={() => setSelectedVenueId(venue.id)}
                    required
                    className="peer sr-only"
                  />
                  <Card className="flex h-full flex-col overflow-hidden transition-shadow peer-checked:border-brand-700 peer-checked:ring-2 peer-checked:ring-brand-100 peer-focus-visible:outline-2 peer-focus-visible:outline-brand-600 hover:shadow-md">
                    <VenueCardContent
                      venue={venue}
                      sizes="(min-width: 640px) 25vw, 100vw"
                    />
                  </Card>
                </label>
              ))}
            </div>
            <FieldError message={errors?.venueId} />
          </fieldset>
        ) : (
          <Field name="venueId" label="Venue" required error={errors?.venueId}>
            <select
              id="venueId"
              name="venueId"
              defaultValue={defaultVenueId}
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-2 focus:outline-brand-600"
            >
              <option value="">Choose a venue</option>
              {venues.map((venue) => (
                <option key={venue.id} value={venue.id}>
                  {venue.name} · {venue.capacity} seats
                </option>
              ))}
            </select>
          </Field>
        )}
      </section>

      <section
        className={`${stepVisibility(step >= 2 ? 2 : 1)} space-y-4`}
        data-booking-step={step >= 2 ? "2" : "1"}
      >
        {isWizard && selectedVenue ? (
          <div className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-brand-700">
              <Building2 className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-500">
                Selected venue
              </p>
              <p className="truncate text-sm font-semibold text-slate-900">
                {selectedVenue.name}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep(0)}
              className="shrink-0 text-xs font-semibold text-brand-700 hover:text-brand-800"
            >
              Change
            </button>
          </div>
        ) : null}
        {bookingId ? (
          <div className="grid gap-4 sm:grid-cols-3">
            <Field name="day" label="Date" required error={errors?.day}>
              <Input
                id="day"
                name="day"
                type="date"
                min={day}
                max={maxDay}
                defaultValue={day}
                required
                error={errors?.day}
              />
            </Field>
            <Field
              name="startTime"
              label="Starts"
              required
              error={errors?.startTime}
            >
              <Input
                id="startTime"
                name="startTime"
                type="time"
                defaultValue={startTime}
                required
                error={errors?.startTime}
              />
            </Field>
            <Field name="endTime" label="Ends" required error={errors?.endTime}>
              <Input
                id="endTime"
                name="endTime"
                type="time"
                defaultValue={endTime}
                required
                error={errors?.endTime}
              />
            </Field>
          </div>
        ) : (
          <BookingScheduleFields
            mode={step >= 2 ? "times" : "dates"}
            day={day}
            selectedDays={selectedDays}
            startTime={startTime}
            endTime={endTime}
            maxDay={maxDay}
            error={errors?.schedule ?? stepError}
          />
        )}
        {(!isWizard || step === 1) ? (
          <p className="text-xs text-slate-500">
            Requests need 30 minutes’ notice and can be made up to 120 days
            ahead. Final availability is confirmed when each request is
            reviewed.
          </p>
        ) : null}
      </section>

      <section
        className={`${stepVisibility(3)} space-y-4`}
        data-booking-step="3"
      >
        <h2 className="border-b border-slate-200 pb-2 text-sm font-semibold uppercase tracking-wide text-slate-700">
          Event details
        </h2>
        <Field name="title" label="Event title" required error={errors?.title}>
          <Input
            id="title"
            name="title"
            defaultValue={initial?.title}
            required
            maxLength={200}
            error={errors?.title}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            name="departmentEventId"
            label="Department event ID"
            required
            error={errors?.departmentEventId}
          >
            <Input
              id="departmentEventId"
              name="departmentEventId"
              placeholder="Enter the department's event ID"
              defaultValue={initial?.departmentEventId}
              required
              maxLength={120}
              error={errors?.departmentEventId}
            />
          </Field>
          {(["LEVEL", "TYPE"] as const).map((kind) => {
            const fieldName =
              kind === "LEVEL" ? "eventLevelId" : "eventTypeId";
            const label = kind === "LEVEL" ? "Event level" : "Event type";
            const currentValue =
              kind === "LEVEL" ? initial?.eventLevelId : initial?.eventTypeId;
            const options = eventOptions.filter(
              (option) => option.kind === kind,
            );
            return (
              <Field
                key={kind}
                name={fieldName}
                label={label}
                required
                error={errors?.[fieldName]}
              >
                <Select
                  id={fieldName}
                  name={fieldName}
                  defaultValue={currentValue ?? ""}
                  required
                  error={errors?.[fieldName]}
                >
                  <option value="">Choose {label.toLowerCase()}</option>
                  {options.map((option) => (
                    <option
                      key={option.id}
                      value={option.id}
                      disabled={Boolean(option.deleted_at) && option.id !== currentValue}
                    >
                      {option.name}
                      {option.deleted_at ? " (inactive)" : ""}
                    </option>
                  ))}
                </Select>
              </Field>
            );
          })}
        </div>
        <Field name="purpose" label="Purpose" required error={errors?.purpose}>
          <Input
            id="purpose"
            name="purpose"
            placeholder="e.g. Department project presentation"
            defaultValue={initial?.purpose}
            required
            maxLength={200}
            error={errors?.purpose}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            name="attendeeCount"
            label="Expected attendees"
            required
            error={errors?.attendeeCount}
          >
            <Input
              id="attendeeCount"
              name="attendeeCount"
              type="number"
              min={1}
              max={20000}
              defaultValue={initial?.attendeeCount}
              required
              error={errors?.attendeeCount}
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
              defaultValue={initial?.department ?? profile.department}
              required
              maxLength={120}
              error={errors?.department}
            />
          </Field>
        </div>
      </section>

      <section
        className={`${stepVisibility(4)} space-y-4`}
        data-booking-step="4"
      >
        <h2 className="border-b border-slate-200 pb-2 text-sm font-semibold uppercase tracking-wide text-slate-700">
          Contact person
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            name="contactName"
            label="Name"
            required
            error={errors?.contactName}
          >
            <Input
              id="contactName"
              name="contactName"
              defaultValue={initial?.contactName ?? profile.fullName}
              required
              maxLength={120}
              error={errors?.contactName}
            />
          </Field>
          <Field
            name="contactEmail"
            label="Email"
            required
            error={errors?.contactEmail}
          >
            <Input
              id="contactEmail"
              name="contactEmail"
              type="email"
              defaultValue={initial?.contactEmail ?? profile.email}
              required
              error={errors?.contactEmail}
            />
          </Field>
          <Field
            name="contactPhone"
            label="Phone"
            required
            error={errors?.contactPhone}
          >
            <Input
              id="contactPhone"
              name="contactPhone"
              type="tel"
              defaultValue={initial?.contactPhone ?? profile.phone}
              required
              error={errors?.contactPhone}
            />
          </Field>
        </div>
      </section>

      <section
        className={`${stepVisibility(4)} space-y-4`}
        data-booking-step="4"
      >
        <h2 className="border-b border-slate-200 pb-2 text-sm font-semibold uppercase tracking-wide text-slate-700">
          Additional information
        </h2>
        <Field
          name="requirements"
          label="Equipment or setup requirements"
          error={errors?.requirements}
        >
          <Textarea
            id="requirements"
            name="requirements"
            defaultValue={initial?.requirements}
            maxLength={1000}
            placeholder="Microphones, projector, seating layout…"
            error={errors?.requirements}
          />
        </Field>
        <Field
          name="notes"
          label="Notes for the venue team"
          error={errors?.notes}
        >
          <Textarea
            id="notes"
            name="notes"
            defaultValue={initial?.notes}
            maxLength={1000}
            error={errors?.notes}
          />
        </Field>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
        {isWizard && step > 0 ? (
          <button
            type="button"
            onClick={() => {
              setStepError("");
              setStep(step - 1);
            }}
            className={buttonClass({ variant: "outline" })}
          >
            Back
          </button>
        ) : (
          <span />
        )}
        <Link href="/venues" className={buttonClass({ variant: "outline" })}>
          Cancel
        </Link>
        {isWizard && step < BOOKING_STEPS.length - 1 ? (
          <button
            type="button"
            onClick={(event) => {
              const form = event.currentTarget.form;
              if (form) continueStep(form);
            }}
            className={buttonClass()}
          >
            Continue
          </button>
        ) : (
          <SubmitButton
            pendingLabel={bookingId ? "Saving changes…" : "Sending request…"}
          >
            {bookingId ? "Save changes" : "Send booking request"}
          </SubmitButton>
        )}
      </div>
    </form>
  );
}
