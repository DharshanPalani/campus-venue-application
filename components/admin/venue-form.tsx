"use client";

import Link from "next/link";
import { useActionState } from "react";

import { SubmitButton } from "@/components/ui/submit-button";
import {
  Checkbox,
  Field,
  FormAlert,
  Input,
  Select,
  Textarea,
} from "@/components/ui/fields";
import { buttonClass } from "@/components/ui/button";
import {
  VENUE_CATEGORIES,
  VENUE_CATEGORY_LABELS,
  type ActionResult,
  type VenueWithImage,
} from "@/types/domain";

const INITIAL_STATE: ActionResult = { ok: true };
type VenueAction = (
  previous: ActionResult,
  formData: FormData,
) => Promise<ActionResult>;

export function VenueForm({
  venue,
  action,
}: {
  venue?: VenueWithImage;
  action: VenueAction;
}) {
  const [state, formAction] = useActionState(action, INITIAL_STATE);
  const errors = state.fieldErrors;

  return (
    <form action={formAction} className="space-y-6">
      {venue ? <input type="hidden" name="id" value={venue.id} /> : null}
      {state.message ? (
        <FormAlert tone={state.ok ? "success" : "error"}>
          {state.message}
        </FormAlert>
      ) : null}
      <section className="grid gap-4 sm:grid-cols-2">
        <Field name="name" label="Venue name" required error={errors?.name}>
          <Input
            id="name"
            name="name"
            defaultValue={venue?.name}
            required
            maxLength={120}
            error={errors?.name}
          />
        </Field>
        <Field
          name="slug"
          label="URL slug"
          hint="Lowercase letters, numbers and dashes"
          error={errors?.slug}
        >
          <Input
            id="slug"
            name="slug"
            defaultValue={venue?.slug}
            maxLength={60}
            error={errors?.slug}
          />
        </Field>
        <Field
          name="category"
          label="Category"
          required
          error={errors?.category}
        >
          <Select
            id="category"
            name="category"
            defaultValue={venue?.category ?? "CLASSROOM"}
            error={errors?.category}
          >
            {VENUE_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {VENUE_CATEGORY_LABELS[category]}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          name="location"
          label="Campus location"
          required
          error={errors?.location}
        >
          <Input
            id="location"
            name="location"
            defaultValue={venue?.location}
            required
            maxLength={160}
            error={errors?.location}
          />
        </Field>
        <Field
          name="capacity"
          label="Capacity"
          required
          error={errors?.capacity}
        >
          <Input
            id="capacity"
            name="capacity"
            type="number"
            min={1}
            max={20000}
            defaultValue={venue?.capacity ?? 40}
            required
            error={errors?.capacity}
          />
        </Field>
        <Field
          name="facilities"
          label="Facilities"
          hint="Separate items with commas"
          error={errors?.facilities}
        >
          <Input
            id="facilities"
            name="facilities"
            defaultValue={venue?.facilities.join(", ")}
            error={errors?.facilities}
          />
        </Field>
        <Field
          name="openTime"
          label="Opening time"
          required
          error={errors?.openTime}
        >
          <Input
            id="openTime"
            name="openTime"
            type="time"
            defaultValue={venue?.open_time ?? "08:00"}
            required
            error={errors?.openTime}
          />
        </Field>
        <Field
          name="closeTime"
          label="Closing time"
          required
          error={errors?.closeTime}
        >
          <Input
            id="closeTime"
            name="closeTime"
            type="time"
            defaultValue={venue?.close_time ?? "18:00"}
            required
            error={errors?.closeTime}
          />
        </Field>
        <Field
          name="slotMinutes"
          label="Slot length (minutes)"
          required
          error={errors?.slotMinutes}
        >
          <Select
            id="slotMinutes"
            name="slotMinutes"
            defaultValue={venue?.slot_minutes ?? 30}
            error={errors?.slotMinutes}
          >
            {[15, 30, 45, 60, 90, 120, 180, 240].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex items-end pb-1">
          <Checkbox
            name="isActive"
            label="Available for booking"
            defaultChecked={venue?.is_active ?? true}
          />
        </div>
      </section>
      <Field
        name="description"
        label="Description"
        required
        error={errors?.description}
      >
        <Textarea
          id="description"
          name="description"
          rows={4}
          defaultValue={venue?.description}
          required
          minLength={20}
          maxLength={2000}
          error={errors?.description}
        />
      </Field>
      <Field
        name="rules"
        label="Venue rules"
        hint="Optional"
        error={errors?.rules}
      >
        <Textarea
          id="rules"
          name="rules"
          rows={4}
          defaultValue={venue?.rules}
          maxLength={2000}
          error={errors?.rules}
        />
      </Field>
      <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-4">
        <Link
          href="/admin/venues"
          className={buttonClass({ variant: "outline" })}
        >
          Cancel
        </Link>
        <SubmitButton pendingLabel="Saving…">
          {venue ? "Save venue" : "Create venue"}
        </SubmitButton>
      </div>
    </form>
  );
}
