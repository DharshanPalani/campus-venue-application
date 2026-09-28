import { COLLEGE } from "@/lib/config";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:px-6">
        <span className="font-medium text-slate-700">{COLLEGE.name}</span>
        <span>Venue booking · {COLLEGE.timeZone}</span>
      </div>
    </footer>
  );
}
