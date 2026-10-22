import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarDays, CircleUserRound } from "lucide-react";

import { PageHeader, PageShell } from "@/components/layout/shell";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { requireUser } from "@/lib/auth/guards";
import { formatStamp, formatTimeRange } from "@/lib/format";
import { bookingRepository } from "@/services/booking.service";
import { BOOKING_STATUS_LABELS } from "@/types/domain";

export const metadata: Metadata = { title: "Dashboard" };

const statusTone = {
  PENDING: "amber",
  APPROVED: "emerald",
  REJECTED: "rose",
  CANCELLED: "slate",
} as const;

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");
  const bookings = await bookingRepository.list({
    userId: user.id,
    sort: "newest",
    pageSize: 5,
  });
  const pending = bookings.items.filter(
    (booking) => booking.status === "PENDING",
  ).length;
  const approved = bookings.items.filter(
    (booking) => booking.status === "APPROVED",
  ).length;

  return (
    <PageShell>
      <PageHeader
        title={`Good day, ${user.full_name.split(" ")[0]}`}
        description="Your campus venue requests, all in one place."
        actions={
          <Link href="/bookings/new" className={buttonClass()}>
            New request
          </Link>
        }
      />
      <div className="grid gap-4 border-y border-slate-200 py-5 sm:grid-cols-3">
        <Stat
          label="Requests shown"
          value={bookings.total}
          icon={<CalendarDays className="h-5 w-5" aria-hidden />}
        />
        <Stat
          label="Awaiting review"
          value={pending}
          icon={<span className="h-2.5 w-2.5 rounded-full bg-amber-500" />}
        />
        <Stat
          label="Approved"
          value={approved}
          icon={<span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />}
        />
      </div>
      <section className="mt-7">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">
            Recent requests
          </h2>
          <Link
            href="/bookings"
            className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800"
          >
            All bookings <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
        {bookings.items.length ? (
          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {bookings.items.map((booking) => (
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
                    {booking.venue_name} ·{" "}
                    {formatStamp(booking.effective_start)} ·{" "}
                    {formatTimeRange(
                      booking.effective_start,
                      booking.effective_end,
                    )}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {booking.reference}
                  </p>
                </div>
                <Badge tone={statusTone[booking.status]}>
                  {BOOKING_STATUS_LABELS[booking.status]}
                </Badge>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<CircleUserRound className="h-9 w-9" aria-hidden />}
            title="No requests yet"
            description="Browse the campus venues and request a space for your next event."
            action={
              <Link href="/venues" className={buttonClass({ size: "sm" })}>
                Browse venues
              </Link>
            }
          />
        )}
      </section>
    </PageShell>
  );
}

function Stat({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-brand-700">
        {icon}
      </span>
      <div>
        <p className="text-2xl font-semibold text-slate-950">{value}</p>
        <p className="text-xs text-slate-500">{label}</p>
      </div>
    </div>
  );
}
