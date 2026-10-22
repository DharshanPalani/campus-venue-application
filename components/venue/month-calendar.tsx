import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { formatMonthKey, dayNumberOfDayKey, weekdayShortOfDayKey } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DaySummary } from "@/services/availability.service";

const WEEKDAY_HEADINGS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function shiftMonth(monthKey: string, delta: number): string {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * Month view of a venue's availability.
 *
 * Each day is a link, so the calendar doubles as navigation: the important
 * question is "which day has space?", not "what does this cell say?".
 */
export function AvailabilityMonthCalendar({
  venueSlug,
  monthKey,
  days,
  activeDay,
  selectedDays,
  today,
}: {
  venueSlug: string;
  monthKey: string;
  days: DaySummary[];
  activeDay: string;
  selectedDays: string[];
  today: string;
}) {
  const firstDay = days[0]?.day ?? `${monthKey}-01`;
  // Monday-first grid: shift the leading blanks by the weekday of day 1.
  const weekdayIndexes = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const leadIndex = weekdayIndexes.indexOf(weekdayShortOfDayKey(firstDay));
  const lead = leadIndex === -1 ? 0 : (leadIndex + 6) % 7;

  const selected = new Set(selectedDays);
  const href = (day: string) => {
    const nextSelected = new Set(selected);
    if (nextSelected.has(day)) nextSelected.delete(day);
    else nextSelected.add(day);

    const params = new URLSearchParams({ day, month: monthKey });
    if (nextSelected.size) {
      params.set("days", [...nextSelected].sort().join(","));
    }
    return `/venues/${venueSlug}?${params.toString()}`;
  };
  const selectionQuery = selectedDays.length
    ? `&days=${encodeURIComponent([...selectedDays].sort().join(","))}`
    : "";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <Link
          href={`/venues/${venueSlug}?day=${activeDay}&month=${shiftMonth(monthKey, -1)}${selectionQuery}`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
          aria-label="Previous month"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </Link>
        <p className="text-sm font-semibold text-slate-900">{formatMonthKey(monthKey)}</p>
        <Link
          href={`/venues/${venueSlug}?day=${activeDay}&month=${shiftMonth(monthKey, 1)}${selectionQuery}`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
          aria-label="Next month"
        >
          <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium uppercase tracking-wide text-slate-400">
        {WEEKDAY_HEADINGS.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: lead }, (_, index) => (
          <span key={`lead-${index}`} aria-hidden />
        ))}
        {days.map((day) => {
          const isActive = selected.has(day.day);
          const isFocused = day.day === activeDay;
          const isToday = day.day === today;
          const full = !day.isPast && day.freeSlots === 0;
          return (
            <Link
              key={day.day}
              href={href(day.day)}
              aria-pressed={isActive}
              aria-current={isFocused ? "date" : undefined}
              aria-label={`${day.day}${isActive ? ", selected" : ""}; ${day.freeSlots} free of ${day.totalSlots} slots`}
              className={cn(
                "flex flex-col items-center rounded-lg border px-1 py-1.5 text-xs transition-colors",
                isActive
                  ? "border-brand-600 bg-brand-600 text-white"
                  : day.isPast
                    ? "border-slate-100 bg-slate-50 text-slate-400"
                    : full
                      ? "border-rose-100 bg-rose-50 text-rose-700 hover:border-rose-300"
                      : "border-emerald-100 bg-emerald-50 text-emerald-800 hover:border-emerald-300",
                isToday && !isActive ? "ring-1 ring-brand-300" : null,
                isFocused && !isActive ? "ring-2 ring-brand-500" : null,
              )}
            >
              <span className="font-semibold">{dayNumberOfDayKey(day.day)}</span>
              <span className={cn("text-[10px]", isActive ? "text-white/80" : "opacity-80")}>
                {day.freeSlots}/{day.totalSlots}
              </span>
            </Link>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border border-emerald-100 bg-emerald-50" aria-hidden />
            Free slots
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border border-rose-100 bg-rose-50" aria-hidden />
            Fully booked
          </span>
        </span>
        <Link href={`/venues/${venueSlug}?day=${today}${selectionQuery}`} className="font-medium text-brand-700 hover:text-brand-800">
          Jump to today
        </Link>
      </div>
      <p className="mt-3 text-xs text-slate-600">
        {selectedDays.length
          ? `${selectedDays.length} date${selectedDays.length === 1 ? "" : "s"} selected. Click dates to add or remove them.`
          : "Click dates to select multiple days for your booking."}
      </p>
      {selectedDays.length ? (
        <Link
          href={`/venues/${venueSlug}/book?day=${activeDay}&days=${encodeURIComponent([...selectedDays].sort().join(","))}`}
          className="mt-3 inline-flex w-full items-center justify-center rounded-lg bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
        >
          Request {selectedDays.length} selected date{selectedDays.length === 1 ? "" : "s"}
        </Link>
      ) : null}
    </div>
  );
}
