import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  CalendarClock,
  ListChecks,
  Users,
} from "lucide-react";

import { PageHeader } from "@/components/layout/shell";
import { buttonClass } from "@/components/ui/button";
import { ActionCard } from "@/components/ui/action-card";

export const metadata: Metadata = { title: "Admin" };

export default function AdminPage() {
  return (
    <>
      <Link
        href="/dashboard"
        className={`mb-4 ${buttonClass({ variant: "outline", size: "sm" })}`}
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> Dashboard
      </Link>
      <PageHeader title="Admin" description="Choose an area to manage." />
      <div className="mx-auto grid w-full max-w-4xl grid-cols-2 gap-4 sm:gap-5">
        <ActionCard
          href="/admin/bookings"
          title="Booking requests"
          icon={<CalendarClock className="h-5 w-5" aria-hidden />}
        />
        <ActionCard
          href="/admin/venues"
          title="Venues"
          icon={<Building2 className="h-5 w-5" aria-hidden />}
        />
        <ActionCard
          href="/admin/event-options"
          title="Event options"
          icon={<ListChecks className="h-5 w-5" aria-hidden />}
        />
        <ActionCard
          href="/admin/users"
          title="Users"
          icon={<Users className="h-5 w-5" aria-hidden />}
        />
      </div>
    </>
  );
}
