import type { Metadata } from "next";
import Link from "next/link";
import { SearchCheck } from "lucide-react";

import { PageHeader, PageShell } from "@/components/layout/shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, DetailList } from "@/components/ui/card";
import { BOOKING_STATUS_LABELS, type BookingDetail } from "@/types/domain";
import { formatStamp, formatTimeRange } from "@/lib/format";
import { findBookingByReference } from "@/services/booking.service";

export const metadata: Metadata = { title: "Track a booking" };
type SearchParams = Record<string, string | string[] | undefined>;
function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
const tones = {
  PENDING: "amber",
  APPROVED: "emerald",
  REJECTED: "rose",
  CANCELLED: "slate",
} as const;

export default async function TrackBookingPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const query = await searchParams;
  const reference = first(query.reference)?.trim().toUpperCase() ?? "";
  let booking: BookingDetail | null = null;
  let error = "";
  if (reference) {
    try {
      booking = await findBookingByReference(reference);
    } catch {
      error = "No booking matches that reference number.";
    }
  }

  return (
    <PageShell size="narrow">
      <PageHeader
        title="Track a booking pass"
        description="Enter the reference number shown on your request confirmation."
      />
      <form
        method="get"
        className="flex flex-col gap-3 border-y border-slate-200 bg-white py-5 sm:flex-row"
      >
        <label htmlFor="reference" className="sr-only">
          Booking reference
        </label>
        <input
          id="reference"
          name="reference"
          defaultValue={reference}
          placeholder="BK-2026-00042"
          autoComplete="off"
          className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
        />
        <button className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700">
          <SearchCheck className="h-4 w-4" aria-hidden /> Check reference
        </button>
      </form>
      {error ? (
        <p
          role="alert"
          className="mt-5 border-l-4 border-rose-500 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </p>
      ) : null}
      {booking ? (
        <Card className="mt-6">
          <CardBody>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Booking reference
                </p>
                <h2 className="mt-1 text-xl font-semibold text-slate-950">
                  {booking.reference}
                </h2>
              </div>
              <Badge tone={tones[booking.status]}>
                {BOOKING_STATUS_LABELS[booking.status]}
              </Badge>
            </div>
            <DetailList
              items={[
                { label: "Venue", value: booking.venue_name },
                { label: "Event title", value: booking.title || booking.purpose },
                {
                  label: "Department event ID",
                  value: booking.department_event_id || "Not provided",
                },
                {
                  label: "Event level",
                  value: booking.event_level_name || "Not specified",
                },
                {
                  label: "Event type",
                  value: booking.event_type_name || "Not specified",
                },
                { label: "Purpose", value: booking.purpose },
                {
                  label: "Date and time",
                  value: `${formatStamp(booking.effective_start)} · ${formatTimeRange(booking.effective_start, booking.effective_end)}`,
                },
                { label: "Attendees", value: booking.attendee_count },
                {
                  label: "Last updated",
                  value: formatStamp(booking.updated_at),
                },
              ]}
            />
            <p className="mt-5 border-t border-slate-100 pt-4 text-sm text-slate-600">
              For contact details or to manage this request,{" "}
              <Link
                href="/login"
                className="font-semibold text-brand-700 hover:text-brand-800"
              >
                sign in
              </Link>
              .
            </p>
          </CardBody>
        </Card>
      ) : null}
    </PageShell>
  );
}
