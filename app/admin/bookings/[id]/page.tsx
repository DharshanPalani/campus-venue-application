import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { BookingDecisionForm } from "@/components/admin/booking-decision-form";
import { PageHeader } from "@/components/layout/shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, DetailList } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth/guards";
import { formatStamp, formatTimeRange } from "@/lib/format";
import { getBookingForViewer } from "@/services/booking.service";
import { BOOKING_STATUS_LABELS } from "@/types/domain";

export const metadata: Metadata = { title: "Review booking" };
const tones = {
  PENDING: "amber",
  APPROVED: "emerald",
  REJECTED: "rose",
  CANCELLED: "slate",
} as const;

export default async function AdminBookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, admin] = await Promise.all([
    params,
    requireAdmin("/admin/bookings"),
  ]);
  let record;
  try {
    record = await getBookingForViewer(admin, id);
  } catch {
    notFound();
  }
  const { booking, history } = record;

  return (
    <>
      <Link
        href="/admin/bookings"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-brand-700"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> Booking requests
      </Link>
      <PageHeader
        title={booking.title || booking.reference}
        description={`${booking.reference} · ${booking.purpose}`}
        backHref="/admin/bookings"
        backLabel="Booking requests"
        actions={
          <Badge tone={tones[booking.status]}>
            {BOOKING_STATUS_LABELS[booking.status]}
          </Badge>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardBody>
            <h2 className="mb-4 text-sm font-semibold text-slate-900">
              Request details
            </h2>
            <DetailList
              items={[
                { label: "Event title", value: booking.title || booking.purpose },
                {
                  label: "Department event ID",
                  value: booking.department_event_id || "Not provided",
                },
                {
                  label: "Event level",
                  value: booking.event_level_name || "Not specified",
                },
                {
                  label: "Event type",
                  value: booking.event_type_name || "Not specified",
                },
                {
                  label: "Requester",
                  value: `${booking.requester_name} · ${booking.requester_email}`,
                },
                { label: "Department", value: booking.requester_department },
                { label: "Venue", value: booking.venue_name },
                {
                  label: "Date and time",
                  value: `${formatStamp(booking.effective_start)} · ${formatTimeRange(booking.effective_start, booking.effective_end)}`,
                },
                { label: "Attendees", value: booking.attendee_count },
                {
                  label: "Contact",
                  value: `${booking.contact_name} · ${booking.contact_email} · ${booking.contact_phone || "No phone"}`,
                },
                {
                  label: "Setup requirements",
                  value: booking.requirements || "None",
                },
                { label: "Notes", value: booking.notes || "None" },
                { label: "Submitted", value: formatStamp(booking.created_at) },
              ]}
            />
            {booking.decision_reason ? (
              <p className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-700">
                Decision note: {booking.decision_reason}
              </p>
            ) : null}
          </CardBody>
        </Card>
        <div className="space-y-5">
          <Card>
            <CardBody>
              <h2 className="mb-3 text-sm font-semibold text-slate-900">
                Decision
              </h2>
              {booking.status === "PENDING" ? (
                <BookingDecisionForm bookingId={booking.id} />
              ) : (
                <p className="text-sm text-slate-600">
                  This request has already been reviewed.
                </p>
              )}
            </CardBody>
          </Card>
          <section>
            <h2 className="mb-3 text-sm font-semibold text-slate-900">
              Activity
            </h2>
            <ol className="space-y-3">
              {history.map((entry) => (
                <li key={entry.id} className="border-l-2 border-slate-200 pl-3">
                  <p className="text-sm text-slate-800">{entry.summary}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {entry.actor_name ?? "System"} ·{" "}
                    {formatStamp(entry.created_at)}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </>
  );
}
