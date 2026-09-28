import Link from "next/link";

import { buttonClass } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/fields";
import { VENUE_CATEGORIES, VENUE_CATEGORY_LABELS, type VenueCategory } from "@/types/domain";

export interface VenueFilterValues {
  q?: string;
  category?: VenueCategory | "ALL";
  capacity?: string;
  sort?: "name" | "capacity" | "newest";
}

/**
 * Catalogue filters implemented as a plain GET form: filtering works without
 * JavaScript and every result set is a shareable, bookmarkable URL.
 */
export function VenueFilters({ values }: { values: VenueFilterValues }) {
  return (
    <form method="get" action="/venues" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <div className="space-y-1.5 lg:col-span-2">
        <Label htmlFor="q">Search</Label>
        <Input
          id="q"
          name="q"
          type="search"
          defaultValue={values.q ?? ""}
          placeholder="Venue name, block or feature"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="category">Category</Label>
        <Select id="category" name="category" defaultValue={values.category ?? "ALL"}>
          <option value="ALL">All categories</option>
          {VENUE_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {VENUE_CATEGORY_LABELS[category]}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="capacity">Minimum seats</Label>
        <Input
          id="capacity"
          name="capacity"
          type="number"
          min={1}
          max={20000}
          defaultValue={values.capacity ?? ""}
          placeholder="Any"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="sort">Sort by</Label>
        <div className="flex gap-2">
          <Select id="sort" name="sort" defaultValue={values.sort ?? "name"}>
            <option value="name">Name</option>
            <option value="capacity">Capacity</option>
            <option value="newest">Recently added</option>
          </Select>
          <button type="submit" className={buttonClass({ className: "shrink-0" })}>
            Apply
          </button>
        </div>
      </div>
      <div className="sm:col-span-2 lg:col-span-5">
        <Link href="/venues" className="text-sm font-medium text-brand-700 hover:text-brand-800">
          Reset filters
        </Link>
      </div>
    </form>
  );
}
