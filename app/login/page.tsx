import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CalendarDays } from "lucide-react";

import { PageShell } from "@/components/layout/shell";
import { LoginForm } from "@/components/auth/login-form";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Sign in" };

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const [query, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (user) redirect(user.role === "ADMIN" ? "/admin" : "/dashboard");
  const nextPath = first(query.next) ?? "/dashboard";

  return (
    <PageShell
      size="narrow"
      className="flex flex-1 items-center py-10 sm:py-16"
    >
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-brand-600 text-white">
            <CalendarDays className="h-6 w-6" aria-hidden />
          </span>
          <h1 className="mt-4 text-2xl font-semibold text-slate-950">
            Welcome back
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Sign in to manage your campus venue requests.
          </p>
        </div>
        <div className="border-y border-slate-200 bg-white px-5 py-6 sm:px-7">
          <LoginForm
            nextPath={nextPath}
            signedOut={first(query.signedOut) === "1"}
          />
        </div>
      </div>
    </PageShell>
  );
}
