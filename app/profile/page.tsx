import type { Metadata } from "next";
import { PageHeader, PageShell } from "@/components/layout/shell";
import {
  ChangePasswordForm,
  ProfileForm,
} from "@/components/auth/profile-forms";
import { Card, CardBody } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Profile and password" };

export default async function ProfilePage() {
  const user = await requireUser("/profile");
  return (
    <PageShell size="narrow">
      <PageHeader
        title="Profile & password"
        description="Keep your contact details current so the venue team can reach you."
        backHref="/dashboard"
        backLabel="Dashboard"
      />
      <div className="space-y-6">
        <Card>
          <CardBody>
            <h2 className="mb-4 text-base font-semibold text-slate-900">
              Profile details
            </h2>
            <ProfileForm
              profile={{
                fullName: user.full_name,
                email: user.email,
                department: user.department,
                designation: user.designation,
                phone: user.phone,
              }}
            />
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <h2 className="mb-4 text-base font-semibold text-slate-900">
              Change password
            </h2>
            <ChangePasswordForm />
          </CardBody>
        </Card>
      </div>
    </PageShell>
  );
}
