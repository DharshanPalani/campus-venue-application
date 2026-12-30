import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarCheck, Clock, MapPin, Users } from "lucide-react";

import { PageHeader, PageShell } from "@/components/layout/shell";
import { buttonClass } from "@/components/ui/button";
import { Chip, Badge } from "@/components/ui/badge";
import { DayAvailabilityGrid } from "@/components/venue/day-availability";
import { AvailabilityMonthCalendar } from "@/components/venue/month-calendar";
import { VenueImage } from "@/components/venue/venue-image";
import { getCurrentUser } from "@/lib/auth/session";
import { COLLEGE } from "@/lib/config";
import { formatClockLabel, formatDayKey } from "@/lib/format";
import { addDaysKey, todayKey } from "@/lib/time";
import {
  getDayAvailability,
  getMonthSummaries,
} from "@/services/availability.service";
import { getVenueBySlug } from "@/services/venue.service";
import { VENUE_CATEGORY_LABELS } from "@/types/domain";

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function validDay(value: string | undefined, fallback: string): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return fallback;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
    ? fallback
    : value;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const venue = await getVenueBySlug(slug);
    return { title: venue.name, description: venue.description };
  } catch {
    return { title: "Venue not found" };
  }
}

export default async function VenuePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ slug }, query, user] = await Promise.all([
    params,
    searchParams,
    getCurrentUser(),
  ]);
  let venue;
  try {
    venue = await getVenueBySlug(slug);
  } catch {
    notFound();
  }

  const today = todayKey(COLLEGE.timeZone);
  const day = validDay(first(query.day), today);
  const rawSelectedDays = Array.isArray(query.days)
    ? query.days.flatMap((value) => value.split(","))
    : (query.days ?? "").split(",");
  const selectedDays = [
    ...new Set(
      rawSelectedDays
        .map((value) => validDay(value, ""))
        .filter(
          (value) =>
            value >= today && value <= addDaysKey(today, 120),
        ),
    ),
  ].sort();
  const monthValue = first(query.month);
  const month =
    monthValue && /^\d{4}-\d{2}$/.test(monthValue)
      ? monthValue
      : day.slice(0, 7);
  const [availability, summaries] = await Promise.all([
    getDayAvailability({ venueId: venue.id, day, viewerId: user?.id }),
    getMonthSummaries({ venueId: venue.id, month, viewerId: user?.id }),
  ]);

  return (
    <PageShell>
      <Link
        href="/venues"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-brand-700"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> All venues
      </Link>
      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <VenueImage
            src={venue.image_url}
            alt={venue.image_alt || venue.name}
            priority
            className="aspect-[16/9] w-full rounded-lg"
            sizes="(min-width: 1024px) 60vw, 100vw"
          />
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Badge tone="brand">{VENUE_CATEGORY_LABELS[venue.category]}</Badge>
            {!venue.is_active ? <Badge tone="rose">Not bookable</Badge> : null}
          </div>
          <PageHeader
            title={venue.name}
            description={venue.description}
            backHref="/venues"
            backLabel="Browse venues"
            className="mt-2"
            actions={
              venue.is_active ? (
                <Link
                  href={`/venues/${venue.slug}/book?day=${day}${selectedDays.length ? `&days=${encodeURIComponent(selectedDays.join(","))}` : ""}`}
                  className={buttonClass()}
                >
                  <CalendarCheck className="h-4 w-4" aria-hidden /> Request this
                  venue
                </Link>
              ) : undefined
            }
          />
          <div className="grid gap-3 border-y border-slate-200 py-4 sm:grid-cols-3">
            <p className="flex items-center gap-2 text-sm text-slate-700">
              <MapPin className="h-4 w-4 text-brand-700" aria-hidden />
              {venue.location}
            </p>
            <p className="flex items-center gap-2 text-sm text-slate-700">
              <Users className="h-4 w-4 text-brand-700" aria-hidden />
              Up to {venue.capacity} people
            </p>
            <p className="flex items-center gap-2 text-sm text-slate-700">
              <Clock className="h-4 w-4 text-brand-700" aria-hidden />
              {formatClockLabel(venue.open_time)}–
              {formatClockLabel(venue.close_time)}
            </p>
          </div>
          {venue.facilities.length > 0 ? (
            <section className="py-5">
              <h2 className="text-sm font-semibold text-slate-900">
                Facilities
              </h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {venue.facilities.map((facility) => (
                  <Chip key={facility}>{facility}</Chip>
                ))}
              </div>
            </section>
          ) : null}
          {venue.rules ? (
            <section className="border-t border-slate-200 py-5">
              <h2 className="text-sm font-semibold text-slate-900">
                Venue rules
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600">
                {venue.rules}
              </p>
            </section>
          ) : null}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-28 lg:self-start">
          <section>
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Check availability
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Select a day to see its free slots.
                </p>
              </div>
              <form method="get" className="flex items-center gap-2">
                {selectedDays.length ? (
                  <input
                    type="hidden"
                    name="days"
                    value={selectedDays.join(",")}
                  />
                ) : null}
                <input type="hidden" name="month" value={month} />
                <label htmlFor="availability-day" className="sr-only">
                  Choose a date
                </label>
                <input
                  id="availability-day"
                  type="date"
                  name="day"
                  defaultValue={day}
                  min={today}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                />
                <button
                  className={buttonClass({ size: "sm", variant: "outline" })}
                >
                  Go
                </button>
              </form>
            </div>
            <AvailabilityMonthCalendar
              venueSlug={venue.slug}
              monthKey={month}
              days={summaries}
              activeDay={day}
              selectedDays={selectedDays}
              today={today}
            />
          </section>
          <section className="border-t border-slate-200 pt-5">
            <h3 className="mb-3 text-sm font-semibold text-slate-900">
              {formatDayKey(day, "long")}
            </h3>
            <DayAvailabilityGrid
              availability={availability}
              signedIn={Boolean(user)}
            />
          </section>
        </aside>
      </div>
    </PageShell>
  );
}
