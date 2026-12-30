import type { Metadata } from "next";
import Link from "next/link";

import { BookingDecisionForm } from "@/components/admin/booking-decision-form";
import { PageHeader } from "@/components/layout/shell";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { formatStamp, formatTimeRange } from "@/lib/format";
import { bookingRepository } from "@/services/booking.service";
import {
  BOOKING_STATUSES,
  BOOKING_STATUS_LABELS,
  type BookingSort,
  type BookingStatus,
} from "@/types/domain";

export const metadata: Metadata = { title: "Booking requests" };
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

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const query = await searchParams;
  const statusParam = first(query.status);
  const status: BookingStatus | "ALL" =
    BOOKING_STATUSES.find((value) => value === statusParam) ?? "ALL";
  const sort: BookingSort =
    first(query.sort) === "oldest" ? "oldest" : "newest";
  const search = first(query.q)?.trim() ?? "";
  const page = Math.max(1, Number(first(query.page)) || 1);
  const result = await bookingRepository.list({
    status,
    search,
    sort,
    page,
    pageSize: 10,
  });
  const makeHref = (nextPage: number) => {
    const params = new URLSearchParams();
    if (status !== "ALL") params.set("status", status);
    if (sort !== "newest") params.set("sort", sort);
    if (search) params.set("q", search);
    params.set("page", String(nextPage));
    return `/admin/bookings?${params.toString()}`;
  };

  return (
    <>
      <PageHeader
        title="Booking requests"
        description="Review new requests and monitor confirmed campus bookings."
        backHref="/admin"
        backLabel="Admin"
      />
      <form
        method="get"
        className="grid gap-3 border-y border-slate-200 py-4 sm:grid-cols-[1fr_180px_180px_auto]"
      >
        <label htmlFor="q" className="sr-only">
          Search requests
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={search}
          placeholder="Reference, requester, venue"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <label htmlFor="status" className="sr-only">
          Status
        </label>
        <select
          id="status"
          name="status"
          defaultValue={status}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="ALL">All statuses</option>
          {BOOKING_STATUSES.map((value) => (
            <option key={value} value={value}>
              {BOOKING_STATUS_LABELS[value]}
            </option>
          ))}
        </select>
        <label htmlFor="sort" className="sr-only">
          Sort requests
        </label>
        <select
          id="sort"
          name="sort"
          defaultValue={sort}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
        <button className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
          Filter
        </button>
      </form>
      <p className="my-4 text-sm text-slate-600">
        {result.total} request{result.total === 1 ? "" : "s"}
      </p>
      {result.items.length ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {result.items.map((booking) => (
            <Card key={booking.id} className="flex flex-col">
              <div className="flex-1 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Link
                    href={`/admin/bookings/${booking.id}`}
                    className="text-xs font-semibold text-brand-700 hover:text-brand-800"
                  >
                    {booking.reference}
                  </Link>
                  <Badge tone={tones[booking.status]}>
                    {BOOKING_STATUS_LABELS[booking.status]}
                  </Badge>
                </div>
                <h2 className="mt-2 text-base font-semibold text-slate-900">
                  {booking.title || booking.purpose}
                </h2>
                {booking.department_event_id ? (
                  <p className="mt-1 text-xs text-slate-500">
                    Event ID: {booking.department_event_id}
                    {booking.event_level_name
                      ? ` · ${booking.event_level_name}`
                      : ""}
                    {booking.event_type_name
                      ? ` · ${booking.event_type_name}`
                      : ""}
                  </p>
                ) : null}
                <dl className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-medium text-slate-500">
                      Venue and schedule
                    </dt>
                    <dd className="mt-1 text-sm text-slate-800">
                      {booking.venue_name}
                      <br />
                      {formatStamp(booking.effective_start)} ·{" "}
                      {formatTimeRange(
                        booking.effective_start,
                        booking.effective_end,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-500">
                      Requester
                    </dt>
                    <dd className="mt-1 text-sm text-slate-800">
                      {booking.requester_name}
                    </dd>
                    <dd className="text-xs text-slate-500">
                      {booking.requester_department}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-500">
                      Attendees
                    </dt>
                    <dd className="mt-1 text-sm text-slate-800">
                      {booking.attendee_count}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-500">
                      Submitted
                    </dt>
                    <dd className="mt-1 text-sm text-slate-800">
                      {formatStamp(booking.created_at)}
                    </dd>
                  </div>
                </dl>
              </div>
              {booking.status === "PENDING" ? (
                <div className="px-5 pb-5">
                  <BookingDecisionForm bookingId={booking.id} />
                </div>
              ) : null}
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No requests found"
          description="Try another status or search term."
        />
      )}
      <Pagination
        page={result.page}
        totalPages={result.totalPages}
        makeHref={makeHref}
        className="mt-7"
      />
    </>
  );
}
