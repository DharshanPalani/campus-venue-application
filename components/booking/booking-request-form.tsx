"use client";

import Link from "next/link";
import { useActionState } from "react";

import {
  createBookingAction,
  updateBookingAction,
} from "@/app/actions/bookings";
import { BookingScheduleFields } from "@/components/booking/booking-schedule-fields";
import { buttonClass } from "@/components/ui/button";
import { Field, FormAlert, Input, Select, Textarea } from "@/components/ui/fields";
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
  const errors = state.fieldErrors;

  return (
    <form action={formAction} className="space-y-6">
      {bookingId ? <input type="hidden" name="id" value={bookingId} /> : null}
      {state.message ? (
        <FormAlert tone={state.ok ? "success" : "error"}>
          {state.message}
        </FormAlert>
      ) : null}
      <section className="space-y-4">
        <h2 className="border-b border-slate-200 pb-2 text-sm font-semibold uppercase tracking-wide text-slate-700">
          Space and time
        </h2>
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
            day={day}
            selectedDays={selectedDays}
            startTime={startTime}
            endTime={endTime}
            maxDay={maxDay}
            error={errors?.schedule}
          />
        )}
        <p className="text-xs text-slate-500">
          Requests need 30 minutes’ notice and can be made up to 120 days ahead.
          Final availability is confirmed when each request is reviewed.
        </p>
      </section>

      <section className="space-y-4">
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

      <section className="space-y-4">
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

      <section className="space-y-4">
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

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-5">
        <Link href="/venues" className={buttonClass({ variant: "outline" })}>
          Cancel
        </Link>
        <SubmitButton
          pendingLabel={bookingId ? "Saving changes…" : "Sending request…"}
        >
          {bookingId ? "Save changes" : "Send booking request"}
        </SubmitButton>
      </div>
    </form>
  );
}
