import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, CalendarClock, Users } from "lucide-react";

import { PageHeader } from "@/components/layout/shell";
import { StatCard } from "@/components/ui/stat-card";
import { buttonClass } from "@/components/ui/button";
import { bookingRepository } from "@/services/booking.service";
import { listAllVenues } from "@/services/venue.service";
import { userStats } from "@/services/user.service";
import { formatStamp } from "@/lib/format";

export const metadata: Metadata = { title: "Admin overview" };

export default async function AdminPage() {
  const [venues, users, pending] = await Promise.all([
    listAllVenues(),
    userStats(),
    bookingRepository.list({ status: "PENDING", sort: "oldest", pageSize: 5 }),
  ]);
  const activeVenues = venues.filter((venue) => venue.is_active).length;

  return (
    <>
      <PageHeader
        title="Operations overview"
        description="A live view of campus booking activity."
        actions={
          <Link
            href="/admin/bookings"
            className={buttonClass({ variant: "outline" })}
          >
            Review requests <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        }
      />
      <div className="grid gap-4 border-y border-slate-200 py-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Pending requests"
          value={pending.total}
          icon={<CalendarClock className="h-4 w-4" aria-hidden />}
          tone="amber"
        />
        <StatCard
          label="Active venues"
          value={activeVenues}
          hint={`${venues.length} total`}
          icon={<Building2 className="h-4 w-4" aria-hidden />}
          tone="emerald"
        />
        <StatCard
          label="Active users"
          value={users.users + users.admins}
          hint={`${users.admins} administrators`}
          icon={<Users className="h-4 w-4" aria-hidden />}
          tone="brand"
        />
        <StatCard
          label="Inactive accounts"
          value={users.inactive}
          icon={<Users className="h-4 w-4" aria-hidden />}
          tone="slate"
        />
      </div>
      <section className="mt-7">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">
            Requests awaiting review
          </h2>
          <Link
            href="/admin/bookings"
            className="text-sm font-semibold text-brand-700 hover:text-brand-800"
          >
            All requests
          </Link>
        </div>
        {pending.items.length ? (
          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {pending.items.map((booking) => (
              <Link
                key={booking.id}
                href={`/admin/bookings/${booking.id}`}
                className="grid gap-1 py-4 hover:bg-white sm:grid-cols-[1fr_auto] sm:items-center sm:px-2"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-slate-900">
                    {booking.title || booking.purpose}
                  </span>
                  <span className="mt-1 block text-sm text-slate-600">
                    {booking.venue_name} · {booking.requester_name} ·{" "}
                    {formatStamp(booking.effective_start)}
                  </span>
                </span>
                <span className="text-xs font-semibold text-amber-700">
                  {booking.reference}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="border-y border-slate-200 py-8 text-center text-sm text-slate-500">
            There are no pending requests.
          </p>
        )}
      </section>
    </>
  );
}
