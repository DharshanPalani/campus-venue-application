import type { Metadata } from "next";
import {
  CalendarCheck,
  CalendarDays,
  Search,
  ShieldCheck,
  Ticket,
} from "lucide-react";

import { PageHeader, PageShell } from "@/components/layout/shell";
import { ActionCard } from "@/components/ui/action-card";
import { requireUser } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");

  return (
    <PageShell>
      <PageHeader
        title={`Good day, ${user.full_name.split(" ")[0]}`}
        description="Your campus venue requests, all in one place."
      />
      <div className="mx-auto grid w-full max-w-3xl grid-cols-2 gap-4 sm:gap-5">
        <ActionCard
          href="/bookings/new"
          title="Book a venue"
          icon={<CalendarCheck className="h-5 w-5" aria-hidden />}
        />
        <ActionCard
          href="/bookings"
          title="View my bookings"
          icon={<CalendarDays className="h-5 w-5" aria-hidden />}
        />
        <ActionCard
          href="/venues"
          title="Browse venues"
          icon={<Search className="h-5 w-5" aria-hidden />}
        />
        <ActionCard
          href="/bookings/track"
          title="Track a pass"
          icon={<Ticket className="h-5 w-5" aria-hidden />}
        />
        {user.role === "ADMIN" ? (
          <ActionCard
            href="/admin"
            title="Admin"
            icon={<ShieldCheck className="h-5 w-5" aria-hidden />}
          />
        ) : null}
      </div>
    </PageShell>
  );
}
