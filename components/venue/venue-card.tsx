import Link from "next/link";
import { Clock, MapPin, Users } from "lucide-react";

import { Badge, Chip } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { VenueImage } from "@/components/venue/venue-image";
import { formatClockLabel, slotLabel } from "@/lib/format";
import { VENUE_CATEGORY_LABELS, type VenueWithImage } from "@/types/domain";
import { pluralize } from "@/lib/utils";

/** Catalogue tile used on the landing page and the browse screen. */
export function VenueCard({
  venue,
  featured = false,
}: {
  venue: VenueWithImage;
  featured?: boolean;
}) {
  return (
    <Card className="flex flex-col overflow-hidden transition-shadow hover:shadow-md">
      <VenueImage
        src={venue.image_url}
        alt={venue.image_alt || venue.name}
        priority={featured}
        className="aspect-[4/3] w-full"
        sizes={featured ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 33vw, 100vw"}
      />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="brand">{VENUE_CATEGORY_LABELS[venue.category]}</Badge>
          {!venue.is_active ? <Badge tone="slate">Not bookable</Badge> : null}
        </div>
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            <Link href={`/venues/${venue.slug}`} className="hover:text-brand-700">
              {venue.name}
            </Link>
          </h3>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden />
            {venue.location}
          </p>
        </div>
        <p className="line-clamp-3 text-sm text-slate-600">{venue.description}</p>

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-4 w-4" aria-hidden />
            {pluralize(venue.capacity, "seat")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-4 w-4" aria-hidden />
            {formatClockLabel(venue.open_time)} – {formatClockLabel(venue.close_time)}
          </span>
        </div>

        {venue.facilities.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {venue.facilities.slice(0, 3).map((facility) => (
              <Chip key={facility}>{facility}</Chip>
            ))}
            {venue.facilities.length > 3 ? (
              <Chip>+{venue.facilities.length - 3} more</Chip>
            ) : null}
          </div>
        ) : null}

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
          <Link href={`/venues/${venue.slug}`} className={buttonClass({ size: "sm", variant: "outline" })}>
            Check availability
          </Link>
          {venue.is_active ? (
            <Link
              href={`/venues/${venue.slug}/book`}
              className={buttonClass({ size: "sm", variant: "ghost" })}
            >
              Book ({slotLabel(venue.slot_minutes)} slots)
            </Link>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
