import type { ReactNode } from "react";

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
      {children}
    </PageShell>
  );
}
