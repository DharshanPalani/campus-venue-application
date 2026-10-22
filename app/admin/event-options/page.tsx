import type { Metadata } from "next";

import { BookingEventOptionManager } from "@/components/admin/booking-event-option-manager";
import { PageHeader } from "@/components/layout/shell";
import { listBookingEventOptions } from "@/services/booking-event-option.service";

export const metadata: Metadata = { title: "Booking event options" };

export default async function AdminBookingEventOptionsPage() {
  const options = await listBookingEventOptions(true);

  return (
    <>
      <PageHeader
        title="Event options"
        description="Manage the event levels and event types requesters can select. Deactivation preserves historical bookings."
      />
      <BookingEventOptionManager options={options} />
    </>
  );
}
