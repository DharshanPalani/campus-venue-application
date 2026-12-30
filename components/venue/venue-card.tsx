import Link from "next/link";

import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { VenueCardContent } from "@/components/venue/venue-card-content";
import { slotLabel } from "@/lib/format";
import type { VenueWithImage } from "@/types/domain";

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
      <VenueCardContent
        venue={venue}
        titleHref={`/venues/${venue.slug}`}
        priority={featured}
        sizes={
          featured
            ? "(min-width: 1024px) 50vw, 100vw"
            : "(min-width: 1024px) 33vw, 100vw"
        }
      >
        <Link
          href={`/venues/${venue.slug}`}
          className={buttonClass({ size: "sm", variant: "outline" })}
        >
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
      </VenueCardContent>
    </Card>
  );
}
