import { redirect } from "next/navigation";

type SearchParams = Record<string, string | string[] | undefined>;
function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function VenueBookingRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const destination = new URLSearchParams({ venue: slug });
  for (const key of ["day", "start", "end"]) {
    const value = first(query[key]);
    if (value) destination.set(key, value);
  }
  const selectedDays = Array.isArray(query.days)
    ? query.days.flatMap((value) => value.split(","))
    : (query.days ?? []).toString().split(",");
  if (selectedDays.length && selectedDays[0]) {
    destination.set("days", [...new Set(selectedDays)].join(","));
  }
  redirect(`/bookings/new?${destination.toString()}`);
}
