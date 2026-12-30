import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { updateUserAction } from "@/app/actions/users";
import { RevokeSessionsButton } from "@/components/admin/revoke-sessions-button";
import { UserForm, UserPasswordResetForm } from "@/components/admin/user-forms";
import { PageHeader } from "@/components/layout/shell";
import { Card, CardBody } from "@/components/ui/card";
import { getUserById } from "@/services/user.service";

export const metadata: Metadata = { title: "Manage user" };

export default async function EditAdminUserPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let user;
  try {
    user = await getUserById(id);
  } catch {
    notFound();
  }
  return (
    <>
      <PageHeader
        title={user.full_name}
        description="Update account access and credentials."
        backHref="/admin/users"
        backLabel="Users"
        breadcrumbs={[{ href: "/admin/users", label: "Users" }]}
      />
      <div className="grid max-w-5xl gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardBody>
            <h2 className="mb-4 text-base font-semibold text-slate-900">
              Account details
            </h2>
            <UserForm user={user} action={updateUserAction} />
          </CardBody>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardBody>
              <h2 className="mb-4 text-base font-semibold text-slate-900">
                Reset password
              </h2>
              <UserPasswordResetForm userId={user.id} />
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h2 className="mb-2 text-base font-semibold text-slate-900">
                Active sessions
              </h2>
              <p className="mb-4 text-sm text-slate-600">
                Sign out every device using this account without disabling it.
              </p>
              <RevokeSessionsButton userId={user.id} />
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
