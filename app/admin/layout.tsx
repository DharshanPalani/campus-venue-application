import type { ReactNode } from "react";

import { AdminNav } from "@/components/layout/admin-nav";
import { PageShell } from "@/components/layout/shell";
import { requireAdmin } from "@/lib/auth/guards";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireAdmin("/admin");
  return (
    <PageShell>
      <div className="mb-6">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-brand-700">
          Operations
        </p>
        <AdminNav />
      </div>
      {children}
    </PageShell>
  );
}
