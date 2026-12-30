import type { Metadata } from "next";

import { createUserAction } from "@/app/actions/users";
import { UserForm } from "@/components/admin/user-forms";
import { PageHeader } from "@/components/layout/shell";

export const metadata: Metadata = { title: "Add user" };

export default function NewAdminUserPage() {
  return (
    <>
      <PageHeader
        title="Add user"
        description="Create a campus account and set its access role."
        backHref="/admin/users"
        backLabel="Users"
        breadcrumbs={[{ href: "/admin/users", label: "Users" }]}
      />
      <div className="max-w-3xl border-y border-slate-200 bg-white py-6">
        <UserForm action={createUserAction} />
      </div>
    </>
  );
}
