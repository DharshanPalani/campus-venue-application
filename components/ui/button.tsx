import type { ButtonHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

/**
 * The single button style source of truth.
 *
 * `buttonClass` is exported so `<Link>`, `<a>` and `<button>` all render the
 * same pill without duplicating Tailwind strings, and it stays a plain module
 * (no `"use client"`) so server components can use it too.
 */
export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "success";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-600 text-white shadow-sm hover:bg-brand-700 focus-visible:outline-brand-600 disabled:bg-brand-300",
  secondary:
    "bg-slate-900 text-white shadow-sm hover:bg-slate-800 focus-visible:outline-slate-900 disabled:bg-slate-400",
  outline:
    "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-slate-400",
  ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-slate-400",
  danger: "bg-rose-600 text-white shadow-sm hover:bg-rose-700 focus-visible:outline-rose-600",
  success: "bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 focus-visible:outline-emerald-600",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 px-3 text-xs",
  md: "h-10 gap-2 px-4 text-sm",
  lg: "h-12 gap-2 px-6 text-base",
  icon: "h-9 w-9",
};

export function buttonClass(
  options: {
    variant?: ButtonVariant;
    size?: ButtonSize;
    className?: string;
    full?: boolean;
  } = {},
): string {
  const { variant = "primary", size = "md", className, full } = options;
  return cn(
    "inline-flex select-none items-center justify-center rounded-lg font-medium transition-colors",
    "focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-70",
    VARIANTS[variant],
    SIZES[size],
    full && "w-full",
    className,
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  full?: boolean;
}

/**
 * Defaults to `type="button"` so a button dropped inside a form never submits
 * it by accident; pass `type="submit"` explicitly when that is the intent.
 */
export function Button({
  variant,
  size,
  full,
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return <button type={type} className={buttonClass({ variant, size, full, className })} {...props} />;
}
