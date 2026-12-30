import type { Metadata } from "next";
import Link from "next/link";
import {
  CalendarCheck,
  CalendarDays,
  Search,
} from "lucide-react";

import { PageHeader, PageShell } from "@/components/layout/shell";
import { Card } from "@/components/ui/card";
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
        <FeatureCard
          href="/bookings/new"
          title="Book a venue"
          icon={<CalendarCheck className="h-5 w-5" aria-hidden />}
        />
        <FeatureCard
          href="/bookings"
          title="View my bookings"
          icon={<CalendarDays className="h-5 w-5" aria-hidden />}
        />
        <FeatureCard
          href="/venues"
          title="Browse venues"
          icon={<Search className="h-5 w-5" aria-hidden />}
        />
      </div>
    </PageShell>
  );
}

function FeatureCard({
  href,
  title,
  icon,
}: {
  href: string;
  title: string;
  icon: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group rounded-2xl outline-offset-2 focus-visible:outline-2 focus-visible:outline-brand-600"
    >
      <Card className="flex aspect-square flex-col items-center justify-center gap-5 p-4 text-center transition-shadow group-hover:shadow-md sm:p-6">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
          {icon}
        </span>
        <h2 className="font-semibold text-slate-900">{title}</h2>
      </Card>
    </Link>
  );
}
