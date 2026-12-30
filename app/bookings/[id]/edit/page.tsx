import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { updateBookingAction } from "@/app/actions/bookings";
import { BookingRequestForm } from "@/components/booking/booking-request-form";
import { PageHeader, PageShell } from "@/components/layout/shell";
import { requireUser } from "@/lib/auth/guards";
import { canManageBooking } from "@/lib/auth/guards";
import { COLLEGE } from "@/lib/config";
import { clockOf, dayKeyOf } from "@/lib/format";
import { addDaysKey, todayKey } from "@/lib/time";
import { getBookingForViewer } from "@/services/booking.service";
import { listActiveVenues } from "@/services/venue.service";
import { listBookingEventOptions } from "@/services/booking-event-option.service";

export const metadata: Metadata = { title: "Edit booking request" };

export default async function EditBookingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/bookings/${id}/edit`);
  let record;
  try {
    record = await getBookingForViewer(user, id);
  } catch {
    notFound();
  }
  const { booking } = record;
  if (!canManageBooking(user, booking)) redirect(`/bookings/${booking.id}`);
  const [venues, eventOptions] = await Promise.all([
    listActiveVenues(),
    listBookingEventOptions(true),
  ]);
  const today = todayKey(COLLEGE.timeZone);

  return (
    <PageShell size="narrow">
      <PageHeader
        title="Edit booking request"
        description="Update the request details. Availability and booking rules will be checked again when you save."
        backHref={`/bookings/${booking.id}`}
        backLabel="Booking"
        breadcrumbs={[
          { href: `/bookings/${booking.id}`, label: booking.reference },
        ]}
      />
      <div className="border-y border-slate-200 bg-white px-5 py-6 sm:px-7">
        <BookingRequestForm
          action={updateBookingAction}
          bookingId={booking.id}
          venues={venues}
          defaultVenueId={booking.effective_venue_id}
          day={dayKeyOf(booking.effective_start)}
          eventOptions={eventOptions}
          startTime={clockOf(booking.effective_start)}
          endTime={clockOf(booking.effective_end)}
          maxDay={addDaysKey(today, 120)}
          profile={{
            fullName: booking.contact_name,
            email: booking.contact_email,
            department: booking.department,
            phone: booking.contact_phone,
          }}
          initial={{
            title: booking.title,
            departmentEventId: booking.department_event_id,
            eventLevelId: booking.event_level_id ?? "",
            eventTypeId: booking.event_type_id ?? "",
            purpose: booking.purpose,
            attendeeCount: booking.attendee_count,
            department: booking.department,
            contactName: booking.contact_name,
            contactEmail: booking.contact_email,
            contactPhone: booking.contact_phone,
            requirements: booking.requirements,
            notes: booking.notes,
          }}
        />
      </div>
    </PageShell>
  );
}
