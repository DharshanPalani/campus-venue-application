import Link from "next/link";

import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Numbered pagination that works without JavaScript: every control is a link
 * built from the current query string, so filters stay applied.
 */
export function Pagination({
  page,
  totalPages,
  makeHref,
  className,
}: {
  page: number;
  totalPages: number;
  makeHref: (page: number) => string;
  className?: string;
}) {
  if (totalPages <= 1) return null;

  const window = 1;
  const pages: number[] = [];
  for (let candidate = 1; candidate <= totalPages; candidate += 1) {
    const nearCurrent = Math.abs(candidate - page) <= window;
    const edge = candidate === 1 || candidate === totalPages;
    if (nearCurrent || edge) pages.push(candidate);
  }

  const withGaps: Array<number | "gap"> = [];
  pages.forEach((value, index) => {
    if (index > 0 && value - pages[index - 1]! > 1) withGaps.push("gap");
    withGaps.push(value);
  });

  return (
    <nav className={cn("flex flex-wrap items-center justify-center gap-1.5", className)} aria-label="Pagination">
      <PageLink href={makeHref(Math.max(1, page - 1))} disabled={page <= 1} label="Previous" />
      {withGaps.map((entry, index) =>
        entry === "gap" ? (
          <span key={`gap-${index}`} className="px-1 text-sm text-slate-400">
            …
          </span>
        ) : (
          <Link
            key={entry}
            href={makeHref(entry)}
            aria-current={entry === page ? "page" : undefined}
            className={buttonClass({
              size: "sm",
              variant: entry === page ? "primary" : "outline",
              className: "min-w-9 justify-center",
            })}
          >
            {entry}
          </Link>
        ),
      )}
      <PageLink href={makeHref(Math.min(totalPages, page + 1))} disabled={page >= totalPages} label="Next" />
    </nav>
  );
}

function PageLink({ href, disabled, label }: { href: string; disabled: boolean; label: string }) {
  if (disabled) {
    return (
      <span className={buttonClass({ size: "sm", variant: "outline", className: "opacity-40" })} aria-disabled="true">
        {label}
      </span>
    );
  }
  return (
    <Link href={href} className={buttonClass({ size: "sm", variant: "outline" })}>
      {label}
    </Link>
  );
}
