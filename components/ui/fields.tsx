import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

/**
 * Form primitives shared by every server-action form.
 *
 * The components stay plain (no hooks) so they work inside both server
 * components and `"use client"` forms. Field level problems are passed down as
 * `error` strings — exactly the shape `ActionResult.fieldErrors` produces.
 */

const CONTROL =
  "w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition-colors " +
  "placeholder:text-slate-400 focus:outline-2 focus:outline-offset-0 disabled:cursor-not-allowed disabled:bg-slate-50";

export function Label({
  htmlFor,
  children,
  hint,
  required,
  className,
}: {
  htmlFor?: string;
  children: ReactNode;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
}) {
  return (
    <label htmlFor={htmlFor} className={cn("flex flex-wrap items-baseline gap-2 text-sm font-medium text-slate-700", className)}>
      <span>
        {children}
        {required ? <span className="ml-0.5 text-rose-600">*</span> : null}
      </span>
      {hint ? <span className="text-xs font-normal text-slate-400">{hint}</span> : null}
    </label>
  );
}

function controlClass(error?: string, className?: string) {
  return cn(
    CONTROL,
    error
      ? "border-rose-400 focus:outline-rose-500"
      : "border-slate-300 focus:outline-brand-600",
    className,
  );
}

export function Input({ error, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { error?: string }) {
  return <input className={controlClass(error, className)} aria-invalid={error ? true : undefined} {...props} />;
}

export function Textarea({
  error,
  className,
  rows = 3,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { error?: string }) {
  return (
    <textarea
      rows={rows}
      className={controlClass(error, cn("min-h-20 resize-y", className))}
      aria-invalid={error ? true : undefined}
      {...props}
    />
  );
}

export function Select({
  error,
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { error?: string }) {
  return (
    <select className={controlClass(error, cn("pr-8", className))} aria-invalid={error ? true : undefined} {...props}>
      {children}
    </select>
  );
}

export function Checkbox({
  label,
  hint,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; hint?: ReactNode }) {
  return (
    <label className={cn("flex items-start gap-3 text-sm text-slate-700", className)}>
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
        {...props}
      />
      <span>
        <span className="font-medium">{label}</span>
        {hint ? <span className="block text-xs text-slate-500">{hint}</span> : null}
      </span>
    </label>
  );
}

/** Wraps a control with its label, hint and field level error message. */
export function Field({
  name,
  label,
  hint,
  error,
  required,
  className,
  children,
}: {
  name?: string;
  label?: ReactNode;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      {label ? (
        <Label htmlFor={name} hint={hint} required={required}>
          {label}
        </Label>
      ) : null}
      {children}
      <FieldError message={error} />
    </div>
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-xs font-medium text-rose-600">
      {message}
    </p>
  );
}

/** Non-field specific problem, e.g. "the slot is no longer free". */
export function FormAlert({
  tone = "error",
  children,
}: {
  tone?: "error" | "success" | "info";
  children: ReactNode;
}) {
  const tones = {
    error: "border-rose-200 bg-rose-50 text-rose-800",
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    info: "border-sky-200 bg-sky-50 text-sky-800",
  } as const;
  return (
    <div role="status" className={cn("rounded-lg border px-4 py-3 text-sm", tones[tone])}>
      {children}
    </div>
  );
}
