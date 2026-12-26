import { clsx } from "clsx";
import type * as React from "react";
import { twMerge } from "tailwind-merge";
import { Card } from "@/shared/Card";

export function EmptyState({
  title,
  hint,
  icon,
  action,
  className,
}: {
  title: string;
  hint?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={twMerge(
        clsx(
          "flex flex-col items-center gap-2 rounded-[24px] border border-dashed border-hairline dark:border-darkHairline bg-subtle/50 dark:bg-darkSubtle/40 px-6 py-10 text-center",
          className,
        ),
      )}
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-subtle dark:bg-darkSubtle text-inkSecondary dark:text-darkSecondary">
        {icon ?? <span className="block h-3 w-3 rotate-45 rounded-[2px] border border-current" />}
      </span>
      <p className="text-[13px] font-bold text-inkPrimary dark:text-darkInk">{title}</p>
      {hint ? (
        <p className="max-w-md text-xs leading-relaxed text-inkSecondary dark:text-darkSecondary">
          {hint}
        </p>
      ) : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}

export function LoadingState({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div
      className={twMerge(clsx("flex flex-col gap-2", className))}
      aria-busy="true"
      aria-live="polite"
    >
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-9 rounded-full shimmer-bg"
          style={{ animationDelay: `${i * 90}ms` }}
        />
      ))}
    </div>
  );
}

export function ErrorState({
  title = "Gagal memuat data",
  hint = "Cek koneksi ke API lalu coba lagi.",
  onRetry,
  className,
}: {
  title?: string;
  hint?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      className={twMerge(
        clsx(
          "flex flex-col items-center gap-2 rounded-[24px] bg-red-50 dark:bg-red-950/40 px-6 py-8 text-center",
          className,
        ),
      )}
    >
      <p className="text-[13px] font-bold text-danger">{title}</p>
      <p className="text-xs text-danger opacity-80">{hint}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 text-xs font-semibold text-danger underline underline-offset-4"
        >
          Coba lagi
        </button>
      ) : null}
    </div>
  );
}

export function StatSkeleton() {
  return (
    <Card>
      <div className="flex flex-col gap-3 p-5">
        <div className="h-3 w-24 rounded-full shimmer-bg" />
        <div className="h-7 w-32 rounded-lg shimmer-bg" />
        <div className="h-2 w-20 rounded-full shimmer-bg" />
      </div>
    </Card>
  );
}
