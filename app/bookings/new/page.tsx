import type { Metadata } from "next";

import { PageHeader, PageShell } from "@/components/layout/shell";
import { BookingRequestForm } from "@/components/booking/booking-request-form";
import { requireUser } from "@/lib/auth/guards";
import { COLLEGE } from "@/lib/config";
import { addDaysKey, todayKey } from "@/lib/time";
import { listActiveVenues } from "@/services/venue.service";
import { listBookingEventOptions } from "@/services/booking-event-option.service";

export const metadata: Metadata = { title: "New booking request" };

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function validClock(value: string | undefined, fallback: string): string {
  return value && /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : fallback;
}

function isValidDayKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export default async function NewBookingPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const [user, query, venues, eventOptions] = await Promise.all([
    requireUser("/bookings/new"),
    searchParams,
    listActiveVenues(),
    listBookingEventOptions(),
  ]);
  const today = todayKey(COLLEGE.timeZone);
  const requestedDay = first(query.day);
  const day =
    requestedDay &&
    /^\d{4}-\d{2}-\d{2}$/.test(requestedDay) &&
    requestedDay >= today
      ? requestedDay
      : today;
  const maxDay = addDaysKey(today, 120);
  const selectedDaysQuery = Array.isArray(query.days)
    ? query.days.flatMap((value) => value.split(","))
    : (query.days ?? "").split(",");
  const selectedDays = [
    ...new Set(
      selectedDaysQuery.filter(
        (value) =>
          isValidDayKey(value) &&
          value >= today &&
          value <= maxDay,
      ),
    ),
  ].sort();
  const requestedVenue = first(query.venue);
  const selectedVenue = venues.find(
    (venue) => venue.slug === requestedVenue || venue.id === requestedVenue,
  );
  const defaultVenueId = selectedVenue?.id ?? venues[0]?.id ?? "";

  return (
    <PageShell size="narrow">
      <PageHeader
        title="Request a venue"
        description="Tell us what you’re planning. Your request will be sent to the campus venue team for review."
        backHref={selectedVenue ? `/venues/${selectedVenue.slug}` : "/dashboard"}
        backLabel={selectedVenue ? "Venue details" : "Dashboard"}
        breadcrumbs={[{ href: "/venues", label: "Browse venues" }]}
      />
      {venues.length ? (
        <div className="border-y border-slate-200 bg-white px-5 py-6 sm:px-7">
          {!eventOptions.some((option) => option.kind === "LEVEL" && !option.deleted_at) ||
          !eventOptions.some((option) => option.kind === "TYPE" && !option.deleted_at) ? (
            <p className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              An administrator needs to add at least one active event level and
              event type before booking requests can be submitted.
            </p>
          ) : null}
          <BookingRequestForm
            venues={venues}
            defaultVenueId={defaultVenueId}
            day={day}
            selectedDays={selectedDays}
            eventOptions={eventOptions}
            startTime={validClock(first(query.start), "09:00")}
            endTime={validClock(first(query.end), "10:00")}
            maxDay={maxDay}
            profile={{
              fullName: user.full_name,
              email: user.email,
              department: user.department,
              phone: user.phone,
            }}
          />
        </div>
      ) : (
        <div className="border-y border-slate-200 bg-white py-12 text-center">
          <p className="font-semibold text-slate-900">
            There are no bookable venues right now.
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Please contact the campus venue team for assistance.
          </p>
        </div>
      )}
    </PageShell>
  );
}
