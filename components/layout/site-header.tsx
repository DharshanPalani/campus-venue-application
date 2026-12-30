import Link from "next/link";
import {
  CalendarDays,
  LayoutDashboard,
  ShieldCheck,
} from "lucide-react";

import { logoutAction } from "@/app/actions/auth";
import { getCurrentUser } from "@/lib/auth/session";
import { COLLEGE } from "@/lib/config";
import { initials } from "@/lib/utils";

export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-700 text-white">
            <CalendarDays className="h-5 w-5" aria-hidden />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-semibold text-slate-900">
              {COLLEGE.shortName} Venue Booking
            </span>
            <span className="block truncate text-xs text-slate-500">
              {COLLEGE.name}
            </span>
          </span>
        </Link>

        {user ? (
          <div className="ml-auto sm:ml-0">
            <details className="group relative">
              <summary
                aria-label={`${user.full_name} account menu`}
                className="flex h-10 w-10 cursor-pointer select-none list-none items-center justify-center rounded-lg border border-slate-200 bg-white text-sm hover:bg-slate-50 sm:h-auto sm:w-auto sm:gap-2 sm:px-2 sm:py-1.5"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700">
                  {initials(user.full_name)}
                </span>
                <span className="hidden max-w-32 truncate text-sm font-medium text-slate-700 sm:block">
                  {user.full_name}
                </span>
              </summary>
              <div className="absolute right-0 z-40 mt-2 w-60 rounded-lg border border-slate-200 bg-white p-2 shadow-lg">
                <div className="px-2 py-2">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {user.full_name}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {user.email}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {user.role === "ADMIN"
                      ? "Administrator"
                      : "Staff / student"}{" "}
                    · {user.department}
                  </p>
                </div>
                <div className="my-1 h-px bg-slate-100" />
                <Link
                  href="/dashboard"
                  className="flex min-h-10 items-center gap-2 rounded-md px-2 py-2 text-sm text-slate-700 hover:bg-slate-50"
                >
                  <LayoutDashboard className="h-4 w-4" aria-hidden /> Dashboard
                </Link>
                <Link
                  href="/profile"
                  className="flex min-h-10 items-center gap-2 rounded-md px-2 py-2 text-sm text-slate-700 hover:bg-slate-50"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden /> Profile &amp;
                  password
                </Link>
                <form action={logoutAction}>
                  <button
                    type="submit"
                    className="min-h-10 w-full rounded-md px-2 py-2 text-left text-sm text-rose-600 hover:bg-rose-50"
                  >
                    Sign out
                  </button>
                </form>
              </div>
            </details>
          </div>
        ) : null}
      </div>
    </header>
  );
}
