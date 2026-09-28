import Image from "next/image";
import { Building2 } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Venue artwork with a graceful fallback.
 *
 * Seeded venues ship with placeholder files under /public; venues created by an
 * administrator may have no image at all, so the fallback matters.
 */
export function VenueImage({
  src,
  alt,
  className,
  sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
  priority,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  return (
    <div className={cn("relative overflow-hidden bg-slate-100", className)}>
      {src ? (
        <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-400">
          <Building2 className="h-8 w-8" aria-hidden />
          <span className="text-xs font-medium">No photo yet</span>
        </div>
      )}
    </div>
  );
}
