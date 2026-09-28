import Link from "next/link";
import { Ban, Check, Clock, Lock, UserCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { AvailabilitySlot, DayAvailability } from "@/types/domain";

const STATE_STYLES: Record<AvailabilitySlot["state"], string> = {
  AVAILABLE: "border-emerald-200 bg-emerald-50 text-emerald-900 hover:border-emerald-400 hover:bg-emerald-100",
  MINE: "border-brand-300 bg-brand-50 text-brand-900",
  BOOKED: "border-slate-200 bg-slate-100 text-slate-500",
  REQUESTED: "border-amber-200 bg-amber-50 text-amber-900",
  PAST: "border-slate-200 bg-white text-slate-400",
  CLOSED: "border-slate-200 bg-white text-slate-400",
};

/**
 * One day of a venue's slot grid.
 *
 * Availability is derived on the server (see services/availability.service.ts),
 * so this component only paints the states it is handed. Free slots are links
 * into the booking wizard with the window pre-filled.
 */
export function DayAvailabilityGrid({
  availability,
  signedIn = true,
}: {
  availability: DayAvailability;
  signedIn?: boolean;
}) {
  const freeSlots = availability.slots.filter((slot) => slot.state === "AVAILABLE").length;

  if (!availability.isActive) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-600">
        This venue is currently out of service, so no slots can be booked.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600">
          {availability.slots.length} slot{availability.slots.length === 1 ? "" : "s"} ·{" "}
          <span className="font-medium text-emerald-700">{freeSlots} free</span>
        </p>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
          <LegendItem className="border-emerald-200 bg-emerald-50 text-emerald-800" label="Free" />
          <LegendItem className="border-amber-200 bg-amber-50 text-amber-800" label="Requested" />
          <LegendItem className="border-slate-200 bg-slate-100 text-slate-600" label="Booked" />
          <LegendItem className="border-brand-300 bg-brand-50 text-brand-700" label="Yours" />
        </div>
      </div>

      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {availability.slots.map((slot) => {
          const bookable = slot.state === "AVAILABLE";
          const href = `/venues/${availability.venueSlug}/book?day=${availability.day}&start=${slot.start}&end=${slot.end}`;
          const target = signedIn ? href : `/login?next=${encodeURIComponent(href)}`;

          const body = (
            <>
              <span className="flex items-center gap-1.5 text-sm font-medium">
                {slot.state === "BOOKED" ? <Lock className="h-3.5 w-3.5" aria-hidden /> : null}
                {slot.state === "REQUESTED" ? <Clock className="h-3.5 w-3.5" aria-hidden /> : null}
                {slot.state === "MINE" ? <UserCheck className="h-3.5 w-3.5" aria-hidden /> : null}
                {bookable ? <Check className="h-3.5 w-3.5" aria-hidden /> : null}
                {slot.state === "PAST" ? <Ban className="h-3.5 w-3.5" aria-hidden /> : null}
                {slot.label}
              </span>
              <span className="text-xs opacity-80">{STATE_LABELS[slot.state]}</span>
            </>
          );

          return (
            <li key={`${slot.start}-${slot.end}`}>
              {slot.state === "AVAILABLE" ? (
                <Link
                  href={target}
                  className={cn(
                    "flex flex-col rounded-xl border px-3 py-2.5 transition-colors",
                    STATE_STYLES[slot.state],
                  )}
                >
                  {body}
                </Link>
              ) : (
                <div
                  className={cn(
                    "flex flex-col rounded-xl border px-3 py-2.5",
                    STATE_STYLES[slot.state],
                  )}
                >
                  {body}
                </div>
              )}
            </li>
          );
        })}
        {availability.slots.length === 0 ? (
          <li className="col-span-full rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
            No slots are configured for this day.
          </li>
        ) : null}
      </ul>

      {availability.slots.some((slot) => slot.bookingReference && slot.state !== "MINE") ? (
        <p className="text-xs text-slate-500">
          Blocked slots show the reference of the approved booking that holds them.
        </p>
      ) : null}
    </div>
  );
}

const STATE_LABELS: Record<AvailabilitySlot["state"], string> = {
  AVAILABLE: "Click to request",
  BOOKED: "Approved booking",
  MINE: "Your own booking",
  REQUESTED: "Awaiting approval",
  PAST: "Already finished",
  CLOSED: "Closed",
};

function LegendItem({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("h-3 w-3 rounded border", className)} aria-hidden />
      {label}
    </span>
  );
}

/** Compact reference chip for a booking that holds a slot. */
export function SlotReferenceBadge({ reference }: { reference: string }) {
  return <Badge tone="slate">{reference}</Badge>;
}
