import { clsx } from "clsx";
import type * as React from "react";
import { twMerge } from "tailwind-merge";

export interface SegmentedOption<T extends string> {
  value: T;
  label: React.ReactNode;
  title?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = "sm",
  className,
  ariaLabel,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: "sm" | "md";
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={twMerge(
        clsx(
          "inline-flex items-center gap-1 rounded-full border border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle p-1",
          className,
        ),
      )}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={clsx(
              "inline-flex items-center justify-center gap-1.5 rounded-full font-semibold transition-all",
              size === "sm" ? "h-7 px-3 text-[12px]" : "h-8 px-3.5 text-[13px]",
              active
                ? "bg-inkPrimary dark:bg-limeAccent text-white dark:text-inkPrimary"
                : "text-inkSecondary dark:text-darkSecondary hover:text-inkPrimary dark:hover:text-white",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
