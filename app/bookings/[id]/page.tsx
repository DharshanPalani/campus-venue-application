import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, MapPin } from "lucide-react";

import { CancelBookingForm } from "@/components/booking/cancel-booking-form";
import { PageHeader, PageShell } from "@/components/layout/shell";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Card, CardBody, DetailList } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/guards";
import { canCancelBooking, canManageBooking } from "@/lib/auth/guards";
import { formatStamp, formatTimeRange } from "@/lib/format";
import { getBookingForViewer } from "@/services/booking.service";
import { BOOKING_STATUS_LABELS } from "@/types/domain";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return { title: `Booking ${id.slice(0, 8)}` };
}

const tones = {
  PENDING: "amber",
  APPROVED: "emerald",
  REJECTED: "rose",
  CANCELLED: "slate",
} as const;

export default async function BookingDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, user] = await Promise.all([params, requireUser("/bookings")]);
  let record;
  try {
    record = await getBookingForViewer(user, id);
  } catch {
    notFound();
  }
  const { booking, history } = record;
  const canEdit = canManageBooking(user, booking);
  const canCancel = canCancelBooking(user, booking);
  const query = await searchParams;
  const createdCount = Number(first(query, "count")) || 1;

  return (
    <PageShell size="narrow">
      <Link
        href="/bookings"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-brand-700"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> My bookings
      </Link>
      <PageHeader
        title={booking.title || booking.reference}
        description={`${booking.reference} · ${booking.purpose}`}
        actions={
          <Badge tone={tones[booking.status]}>
            {BOOKING_STATUS_LABELS[booking.status]}
          </Badge>
        }
      />
      {first(query, "created") === "1" ? (
        <p
          role="status"
          className="mb-5 border-l-4 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          {createdCount > 1
            ? `${createdCount} separate requests were sent to the venue team. You can review them in My bookings.`
            : "Your request was sent to the venue team."}
        </p>
      ) : null}
      <div className="space-y-5">
        <Card>
          <CardBody>
            <h2 className="mb-4 text-sm font-semibold text-slate-900">
              Booking details
            </h2>
            <DetailList
              items={[
                {
                  label: "Venue",
                  value: (
                    <Link
                      href={`/venues/${booking.venue_slug}`}
                      className="inline-flex items-center gap-1 text-brand-700 hover:text-brand-800"
                    >
                      <MapPin className="h-3.5 w-3.5" aria-hidden />
                      {booking.venue_name}
                    </Link>
                  ),
                },
                {
                  label: "Date and time",
                  value: `${formatStamp(booking.effective_start)} · ${formatTimeRange(booking.effective_start, booking.effective_end)}`,
                },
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
                  label: "Attendees",
                  value: `${booking.attendee_count} people`,
                },
                { label: "Department", value: booking.department },
                {
                  label: "Contact",
                  value: `${booking.contact_name} · ${booking.contact_email} · ${booking.contact_phone || "No phone provided"}`,
                },
                { label: "Requested", value: formatStamp(booking.created_at) },
                {
                  label: "Equipment / setup",
                  value: booking.requirements || "None specified",
                },
                { label: "Notes", value: booking.notes || "None" },
              ]}
            />
            {booking.decision_reason ? (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="text-xs font-medium uppercase text-slate-500">
                  Review note
                </p>
                <p className="mt-1 text-sm text-slate-800">
                  {booking.decision_reason}
                </p>
              </div>
            ) : null}
            {booking.status === "APPROVED" ? (
              <a
                href={`/api/bookings/${booking.id}/pass.pdf`}
                className={`${buttonClass({ variant: "outline", size: "sm" })} mt-5`}
              >
                <Download className="h-4 w-4" aria-hidden /> Download booking
                pass
              </a>
            ) : null}
            {canEdit ? (
              <Link
                href={`/bookings/${booking.id}/edit`}
                className={`${buttonClass({ variant: "outline", size: "sm" })} mt-5`}
              >
                Edit request
              </Link>
            ) : null}
            {canCancel ? <CancelBookingForm bookingId={booking.id} /> : null}
          </CardBody>
        </Card>
        <section>
          <h2 className="mb-3 text-base font-semibold text-slate-900">
            Activity
          </h2>
          <ol className="space-y-0 border-l border-slate-200 pl-5">
            {history.map((entry) => (
              <li
                key={entry.id}
                className="relative border-b border-slate-100 py-3 last:border-0"
              >
                <span className="absolute -left-[1.58rem] top-4 h-2 w-2 rounded-full bg-brand-500 ring-4 ring-background" />
                <p className="text-sm font-medium text-slate-900">
                  {entry.summary}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {entry.actor_name ?? "System"} ·{" "}
                  {formatStamp(entry.created_at)}
                </p>
                {entry.note ? (
                  <p className="mt-2 text-sm text-slate-600">{entry.note}</p>
                ) : null}
                {entry.changes.length ? (
                  <ul className="mt-2 space-y-1 text-xs text-slate-600">
                    {entry.changes.map((change) => (
                      <li key={change.field}>
                        {change.label}: {change.from} → {change.to}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </PageShell>
  );
}

function first(
  params: Record<string, string | string[] | undefined>,
  key: string,
): string | undefined {
  const value = params[key];
  return Array.isArray(value) ? value[0] : value;
}
