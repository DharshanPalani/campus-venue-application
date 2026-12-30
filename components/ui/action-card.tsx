import Link from "next/link";
import type { ReactNode } from "react";

import { Card } from "@/components/ui/card";

export function ActionCard({
  href,
  title,
  icon,
}: {
  href: string;
  title: string;
  icon: ReactNode;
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
