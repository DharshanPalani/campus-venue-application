import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { updateVenueAction } from "@/app/actions/venues";
import { VenueForm } from "@/components/admin/venue-form";
import { PageHeader } from "@/components/layout/shell";
import { getVenueById } from "@/services/venue.service";

export const metadata: Metadata = { title: "Edit venue" };

export default async function EditAdminVenuePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let venue;
  try {
    venue = await getVenueById(id);
  } catch {
    notFound();
  }
  return (
    <>
      <PageHeader
        title={`Edit ${venue.name}`}
        description="Changes to opening hours are checked against approved bookings."
        backHref="/admin/venues"
        backLabel="Venues"
        breadcrumbs={[{ href: "/admin/venues", label: "Venues" }]}
      />
      <div className="max-w-3xl border-y border-slate-200 bg-white py-6">
        <VenueForm venue={venue} action={updateVenueAction} />
      </div>
    </>
  );
}
