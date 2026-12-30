import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";

import { PageHeader } from "@/components/layout/shell";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { VenueStatusButton } from "@/components/admin/venue-status-button";
import { VenueCardContent } from "@/components/venue/venue-card-content";
import { listAllVenues } from "@/services/venue.service";

export const metadata: Metadata = { title: "Manage venues" };

export default async function AdminVenuesPage() {
  const venues = await listAllVenues();
  return (
    <>
      <PageHeader
        title="Venues"
        description="Review venues and update their bookable status."
        backHref="/admin"
        backLabel="Admin"
        actions={
          <Link href="/admin/venues/new" className={buttonClass()}>
            <Plus className="h-4 w-4" aria-hidden /> Add venue
          </Link>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {venues.map((venue) => (
          <Card
            key={venue.id}
            className="flex h-full flex-col overflow-hidden"
          >
            <VenueCardContent
              venue={venue}
              sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw"
            >
              <Badge tone={venue.is_active ? "emerald" : "slate"}>
                {venue.is_active ? "Bookable" : "Out of service"}
              </Badge>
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
            </VenueCardContent>
          </Card>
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
