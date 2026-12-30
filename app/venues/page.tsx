import type { Metadata } from "next";
import Link from "next/link";
import { Building2 } from "lucide-react";

import { PageHeader, PageShell } from "@/components/layout/shell";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { VenueCard } from "@/components/venue/venue-card";
import { VenueFilters } from "@/components/venue/venue-filters";
import { listVenues } from "@/services/venue.service";
import { VENUE_CATEGORIES, type VenueCategory } from "@/types/domain";

export const metadata: Metadata = { title: "Browse venues" };

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function VenuesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const query = first(params.q)?.trim() ?? "";
  const categoryValue = first(params.category);
  const category =
    VENUE_CATEGORIES.find((value) => value === categoryValue) ?? "ALL";
  const capacity = Math.max(1, Number(first(params.capacity)) || 1);
  const sortValue = first(params.sort);
  const sort =
    sortValue === "capacity" || sortValue === "newest" ? sortValue : "name";
  const page = Math.max(1, Number(first(params.page)) || 1);

  const result = await listVenues({
    search: query,
    category: category as VenueCategory | "ALL",
    minCapacity: capacity,
    sort,
    page,
    pageSize: 12,
  });

  function makeHref(nextPage: number): string {
    const next = new URLSearchParams();
    if (query) next.set("q", query);
    if (category !== "ALL") next.set("category", category);
    if (capacity > 1) next.set("capacity", String(capacity));
    if (sort !== "name") next.set("sort", sort);
    next.set("page", String(nextPage));
    return `/venues?${next.toString()}`;
  }

  return (
    <PageShell>
      <PageHeader
        title="Find a campus venue"
        description="Compare capacity, facilities, and location, then check the calendar for a time that works."
        backHref="/dashboard"
        backLabel="Dashboard"
      />
      <section
        className="border-y border-slate-200 py-5"
        aria-label="Venue filters"
      >
        <VenueFilters
          values={{
            q: query,
            category,
            capacity: capacity > 1 ? String(capacity) : "",
            sort,
          }}
        />
      </section>
      <div className="mb-4 mt-6 flex items-center justify-between gap-3 text-sm text-slate-600">
        <p>
          <span className="font-semibold text-slate-900">{result.total}</span>{" "}
          venue{result.total === 1 ? "" : "s"}
        </p>
        {query ? <p className="truncate">Results for “{query}”</p> : null}
      </div>
      {result.items.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {result.items.map((venue) => (
            <VenueCard key={venue.id} venue={venue} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Building2 className="h-9 w-9" aria-hidden />}
          title="No venues match those filters"
          description="Try a different category, a smaller capacity, or a broader search."
          action={
            <Link
              className="text-sm font-semibold text-brand-700 hover:text-brand-800"
              href="/venues"
            >
              Clear filters
            </Link>
          }
        />
      )}
      <Pagination
        page={result.page}
        totalPages={result.totalPages}
        makeHref={makeHref}
        className="mt-8"
      />
    </PageShell>
  );
}
