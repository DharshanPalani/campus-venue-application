import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";

import { PageHeader } from "@/components/layout/shell";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { UserStatusButton } from "@/components/admin/user-status-button";
import { requireAdmin } from "@/lib/auth/guards";
import { listUsers } from "@/services/user.service";

export const metadata: Metadata = { title: "Manage users" };
type SearchParams = Record<string, string | string[] | undefined>;
function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const [admin, query] = await Promise.all([
    requireAdmin("/admin/users"),
    searchParams,
  ]);
  const search = first(query.q)?.trim() ?? "";
  const roleParam = first(query.role);
  const role =
    roleParam === "ADMIN" || roleParam === "USER" ? roleParam : "ALL";
  const statusParam = first(query.status);
  const status =
    statusParam === "ACTIVE" || statusParam === "INACTIVE"
      ? statusParam
      : "ALL";
  const page = Math.max(1, Number(first(query.page)) || 1);
  const result = await listUsers({ search, role, status, page, pageSize: 10 });
  const makeHref = (nextPage: number) => {
    const params = new URLSearchParams();
    if (search) params.set("q", search);
    if (role !== "ALL") params.set("role", role);
    if (status !== "ALL") params.set("status", status);
    params.set("page", String(nextPage));
    return `/admin/users?${params.toString()}`;
  };

  return (
    <>
      <PageHeader
        title="Users"
        description="Manage campus accounts, roles, access, and sessions."
        actions={
          <Link href="/admin/users/new" className={buttonClass()}>
            <Plus className="h-4 w-4" aria-hidden /> Add user
          </Link>
        }
      />
      <form
        method="get"
        className="grid gap-3 border-y border-slate-200 py-4 sm:grid-cols-[1fr_180px_180px_auto]"
      >
        <label htmlFor="q" className="sr-only">
          Search accounts
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={search}
          placeholder="Name, email, department"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <label htmlFor="role" className="sr-only">
          Role
        </label>
        <select
          id="role"
          name="role"
          defaultValue={role}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="ALL">All roles</option>
          <option value="USER">Staff / student</option>
          <option value="ADMIN">Administrator</option>
        </select>
        <label htmlFor="status" className="sr-only">
          Account status
        </label>
        <select
          id="status"
          name="status"
          defaultValue={status}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="ALL">All accounts</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
        <button className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
          Filter
        </button>
      </form>
      <div className="divide-y divide-slate-200 border-y border-slate-200">
        {result.items.map((user) => (
          <article
            key={user.id}
            className="grid gap-3 py-4 sm:grid-cols-[1fr_auto] sm:items-center"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/admin/users/${user.id}/edit`}
                  className="text-sm font-semibold text-slate-900 hover:text-brand-700"
                >
                  {user.full_name}
                </Link>
                <Badge tone={user.is_active ? "emerald" : "slate"}>
                  {user.is_active ? "Active" : "Inactive"}
                </Badge>
                <Badge tone={user.role === "ADMIN" ? "brand" : "slate"}>
                  {user.role === "ADMIN" ? "Administrator" : "User"}
                </Badge>
              </div>
              <p className="mt-1 truncate text-sm text-slate-600">
                {user.email} · {user.department}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {user.booking_count} bookings · {user.pending_count} pending
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/admin/users/${user.id}/edit`}
                className={buttonClass({ variant: "outline", size: "sm" })}
              >
                Manage
              </Link>
              <UserStatusButton
                userId={user.id}
                isActive={user.is_active}
                disabled={user.id === admin.id}
              />
            </div>
          </article>
        ))}
      </div>
      {!result.items.length ? (
        <EmptyState
          className="mt-4"
          title="No accounts found"
          description="Try changing the search or account filters."
        />
      ) : null}
      <Pagination
        page={result.page}
        totalPages={result.totalPages}
        makeHref={makeHref}
        className="mt-7"
      />
    </>
  );
}
