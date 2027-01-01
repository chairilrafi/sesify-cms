import { clsx } from "clsx";
import type * as React from "react";
import { twMerge } from "tailwind-merge";

export type BadgeTone = "primary" | "ok" | "warn" | "info" | "danger" | "neutral";

const toneClass: Record<BadgeTone, string> = {
  primary:
    "bg-limeAccent text-inkPrimary ring-1 ring-inset ring-inkPrimary/10 dark:ring-transparent",
  ok: "bg-green-100 text-green-800 dark:bg-green-950/50 dark:text-green-300",
  warn: "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
  info: "bg-promoLight dark:bg-promoDark text-indigo-600 dark:text-periwinkle",
  danger: "bg-red-50 dark:bg-red-950/40 text-danger",
  neutral: "bg-subtle dark:bg-darkSubtle text-inkSecondary dark:text-darkSecondary",
};

export function Badge({
  tone = "neutral",
  children,
  dot = true,
  className,
}: {
  tone?: BadgeTone;
  children: React.ReactNode;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={twMerge(
        clsx(
          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold leading-tight",
          toneClass[tone],
          className,
        ),
      )}
    >
      {dot ? <span className="h-1.5 w-1.5 rounded-full bg-current opacity-85" /> : null}
      {children}
    </span>
  );
}
