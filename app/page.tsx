import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CalendarDays } from "lucide-react";

import { LoginForm } from "@/components/auth/login-form";
import { PageShell } from "@/components/layout/shell";
import { getCurrentUser } from "@/lib/auth/session";
import { COLLEGE } from "@/lib/config";

export const metadata: Metadata = { title: "Staff sign in" };

export default async function Home() {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "ADMIN" ? "/admin" : "/dashboard");

  return (
    <PageShell
      size="narrow"
      className="flex flex-1 items-center py-10 sm:py-16"
    >
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-brand-700 text-white">
            <CalendarDays className="h-6 w-6" aria-hidden />
          </span>
          <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-brand-700">
            {COLLEGE.shortName} staff portal
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-slate-950">
            Sign in
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Use your assigned username and password.
          </p>
        </div>
        <div className="border-y border-slate-200 bg-white px-5 py-6 sm:px-7">
          <LoginForm nextPath="/dashboard" signedOut={false} />
        </div>
      </div>
    </PageShell>
  );
}
