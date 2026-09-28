import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";

import { PageHeader } from "@/components/layout/shell";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { VenueStatusButton } from "@/components/admin/venue-status-button";
import { listAllVenues } from "@/services/venue.service";
import { formatClockLabel } from "@/lib/format";
import { VENUE_CATEGORY_LABELS } from "@/types/domain";

export const metadata: Metadata = { title: "Manage venues" };

export default async function AdminVenuesPage() {
  const venues = await listAllVenues();
  return (
    <>
      <PageHeader
        title="Venues"
        description="Manage bookable spaces, capacities, operating hours, and facilities."
        actions={
          <Link href="/admin/venues/new" className={buttonClass()}>
            <Plus className="h-4 w-4" aria-hidden /> Add venue
          </Link>
        }
      />
      <div className="divide-y divide-slate-200 border-y border-slate-200">
        {venues.map((venue) => (
          <article
            key={venue.id}
            className="grid gap-3 py-4 sm:grid-cols-[1fr_auto] sm:items-center"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900">
                  {venue.name}
                </h2>
                <Badge tone={venue.is_active ? "emerald" : "slate"}>
                  {venue.is_active ? "Bookable" : "Out of service"}
                </Badge>
                <Badge>{VENUE_CATEGORY_LABELS[venue.category]}</Badge>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {venue.location} · {venue.capacity} seats ·{" "}
                {formatClockLabel(venue.open_time)}–
                {formatClockLabel(venue.close_time)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/admin/venues/${venue.id}/edit`}
                className={buttonClass({ variant: "outline", size: "sm" })}
              >
                Edit
              </Link>
              <VenueStatusButton
                venueId={venue.id}
                isActive={venue.is_active}
              />
            </div>
          </article>
        ))}
      </div>
      {!venues.length ? (
        <p className="py-10 text-center text-sm text-slate-500">
          No venues have been created.
        </p>
      ) : null}
    </>
  );
}
