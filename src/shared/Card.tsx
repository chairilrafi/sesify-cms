import { clsx } from "clsx";
import type * as React from "react";
import { twMerge } from "tailwind-merge";

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <section
      className={twMerge(
        clsx(
          "bg-surface dark:bg-darkCard rounded-[24px] border border-hairline dark:border-darkHairline shadow-card dark:shadow-cardDark",
          className,
        ),
      )}
    >
      {children}
    </section>
  );
}

export function CardHeader({
  title,
  meta,
  action,
  className,
}: {
  title: React.ReactNode;
  meta?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <header
      className={twMerge(
        clsx(
          "flex items-center justify-between gap-3 border-b border-hairline dark:border-darkHairline px-6 py-4",
          className,
        ),
      )}
    >
      <h2 className="text-[14px] font-bold tracking-[-0.012em] text-inkPrimary dark:text-darkInk">
        {title}
      </h2>
      {action ??
        (meta ? (
          <span className="tabular-nums text-[11.5px] text-inkSecondary dark:text-darkSecondary">
            {meta}
          </span>
        ) : null)}
    </header>
  );
}

export function CardBody({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={twMerge(clsx("p-6", className))}>{children}</div>;
}

Card.Header = CardHeader;
Card.Body = CardBody;

/**
 * @deprecated Pakai `Card.Header`. Dipertahankan agar halaman yang belum
 * dimigrasikan tetap berjalan.
 */
export function CardTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-[14px] font-bold tracking-[-0.012em] text-inkPrimary dark:text-darkInk">
      {children}
    </h2>
  );
}
