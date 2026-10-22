import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader, PageShell } from "@/components/layout/shell";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { requireUser } from "@/lib/auth/guards";
import { formatStamp, formatTimeRange } from "@/lib/format";
import { bookingRepository } from "@/services/booking.service";
import {
  BOOKING_STATUSES,
  BOOKING_STATUS_LABELS,
  type BookingSort,
  type BookingStatus,
} from "@/types/domain";

export const metadata: Metadata = { title: "My bookings" };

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

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const [user, query] = await Promise.all([
    requireUser("/bookings"),
    searchParams,
  ]);
  const statusParam = first(query.status);
  const status: BookingStatus | "ALL" | "UPCOMING" =
    statusParam === "UPCOMING"
      ? "UPCOMING"
      : (BOOKING_STATUSES.find((value) => value === statusParam) ?? "ALL");
  const sortParam = first(query.sort);
  const sort: BookingSort =
    sortParam === "oldest" || sortParam === "upcoming" ? sortParam : "newest";
  const search = first(query.q)?.trim() ?? "";
  const page = Math.max(1, Number(first(query.page)) || 1);
  const result = await bookingRepository.list({
    userId: user.id,
    status,
    sort,
    search,
    page,
    pageSize: 10,
  });
  const href = (nextPage: number) => {
    const params = new URLSearchParams();
    if (status !== "ALL") params.set("status", status);
    if (sort !== "newest") params.set("sort", sort);
    if (search) params.set("q", search);
    params.set("page", String(nextPage));
    return `/bookings?${params.toString()}`;
  };

  return (
    <PageShell>
      <PageHeader
        title="My bookings"
        description="Review requests, decisions, and booking passes."
      />
      <form
        method="get"
        className="grid gap-3 border-y border-slate-200 py-4 sm:grid-cols-[1fr_220px_180px_auto]"
      >
        <label className="sr-only" htmlFor="q">
          Search bookings
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={search}
          placeholder="Reference, venue, purpose"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <label className="sr-only" htmlFor="status">
          Status
        </label>
        <select
          id="status"
          name="status"
          defaultValue={status}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="ALL">All statuses</option>
          <option value="UPCOMING">Upcoming approved</option>
          {BOOKING_STATUSES.map((value) => (
            <option key={value} value={value}>
              {BOOKING_STATUS_LABELS[value]}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="sort">
          Sort
        </label>
        <select
          id="sort"
          name="sort"
          defaultValue={sort}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="upcoming">Date soonest</option>
        </select>
        <button className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
          Filter
        </button>
      </form>
      <p className="my-4 text-sm text-slate-600">
        {result.total} booking{result.total === 1 ? "" : "s"}
      </p>
      {result.items.length ? (
        <div className="divide-y divide-slate-200 border-y border-slate-200">
          {result.items.map((booking) => (
            <Link
              key={booking.id}
              href={`/bookings/${booking.id}`}
              className="grid gap-2 py-4 transition-colors hover:bg-white sm:grid-cols-[1fr_auto] sm:items-center sm:px-2"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {booking.title || booking.purpose}
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  {booking.venue_name} · {formatStamp(booking.effective_start)}{" "}
                  ·{" "}
                  {formatTimeRange(
                    booking.effective_start,
                    booking.effective_end,
                  )}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {booking.reference}
                </p>
              </div>
              <Badge tone={tones[booking.status]}>
                {BOOKING_STATUS_LABELS[booking.status]}
              </Badge>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No bookings found"
          description="Try changing the filters or request a venue."
        />
      )}
      <Pagination
        page={result.page}
        totalPages={result.totalPages}
        makeHref={href}
        className="mt-7"
      />
    </PageShell>
  );
}
