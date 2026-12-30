import Link from "next/link";
import { MapPin } from "lucide-react";
import type { ReactNode } from "react";

import { VenueImage } from "@/components/venue/venue-image";
import type { VenueWithImage } from "@/types/domain";

export function VenueCardContent({
  venue,
  titleHref,
  children,
  priority = false,
  sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
}: {
  venue: VenueWithImage;
  titleHref?: string;
  children?: ReactNode;
  priority?: boolean;
  sizes?: string;
}) {
  return (
    <>
      <VenueImage
        src={venue.image_url}
        alt={venue.image_alt || venue.name}
        priority={priority}
        className="aspect-[4/3] w-full"
        sizes={sizes}
      />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {titleHref ? (
              <Link href={titleHref} className="hover:text-brand-700">
                {venue.name}
              </Link>
            ) : (
              venue.name
            )}
          </h3>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden />
            {venue.location}
          </p>
        </div>
        {children ? (
          <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
            {children}
          </div>
        ) : null}
      </div>
    </>
  );
}
