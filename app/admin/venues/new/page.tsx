import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/shell";
import { VenueForm } from "@/components/admin/venue-form";
import { createVenueAction } from "@/app/actions/venues";

export const metadata: Metadata = { title: "Add venue" };

export default function NewAdminVenuePage() {
  return (
    <>
      <PageHeader
        title="Add venue"
        description="Create a space that campus users can discover and request."
        backHref="/admin/venues"
        backLabel="Venues"
        breadcrumbs={[{ href: "/admin/venues", label: "Venues" }]}
      />
      <div className="max-w-3xl border-y border-slate-200 bg-white py-6">
        <VenueForm action={createVenueAction} />
      </div>
    </>
  );
}
