import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Standard page width and gutters. */
export function PageShell({
  children,
  className,
  size = "default",
}: {
  children: ReactNode;
  className?: string;
  size?: "default" | "narrow" | "wide";
}) {
  const widths = {
    narrow: "max-w-3xl",
    default: "max-w-7xl",
    wide: "max-w-[96rem]",
  } as const;
  return (
    <div className={cn("mx-auto w-full px-4 py-8 sm:px-6", widths[size], className)}>{children}</div>
  );
}

export function PageHeader({
  title,
  description,
  backHref,
  backLabel = "Back",
  breadcrumbs,
  actions,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  backHref?: string;
  backLabel?: string;
  breadcrumbs?: Array<{ href: string; label: string }>;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-6", className)}>
      {backHref ? (
        <Link
          href={backHref}
          className={buttonClass({
            variant: "outline",
            size: "sm",
            className: "mb-3",
          })}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden /> {backLabel}
        </Link>
      ) : null}
      {breadcrumbs?.length ? (
        <nav className="mb-2 flex flex-wrap items-center gap-1 text-xs text-slate-500">
          {breadcrumbs.map((crumb, index) => (
            <span key={crumb.href} className="flex items-center gap-1">
              {index > 0 ? <span aria-hidden>/</span> : null}
              <Link href={crumb.href} className="hover:text-brand-700">
                {crumb.label}
              </Link>
            </span>
          ))}
        </nav>
      ) : null}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
          {description ? <p className="mt-1 max-w-3xl text-sm text-slate-600">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children ? <div className="mt-4">{children}</div> : null}
    </div>
  );
}
