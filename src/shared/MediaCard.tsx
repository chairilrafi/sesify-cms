import type * as React from "react";
import { Card } from "@/shared/Card";
import { HoverActions } from "@/shared/HoverActions";

/**
 * Kartu koleksi bergambar: cover + judul + meta, aksi muncul saat hover.
 * SSOT untuk tampilan grid di halaman list (sites, resources, promos, dst).
 */
export function MediaCard({
  cover,
  badge,
  title,
  subtitle,
  meta,
  actions,
  className,
}: {
  cover: React.ReactNode;
  badge?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <Card
      className={`group overflow-hidden transition-all duration-200 ease-soft hover:-translate-y-0.5 ${className ?? ""}`}
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-t-[24px] bg-subtle dark:bg-darkSubtle">
        {cover}
        {badge ? <div className="absolute left-2 top-2">{badge}</div> : null}
        {actions ? (
          <HoverActions className="absolute right-1.5 top-1.5">{actions}</HoverActions>
        ) : null}
      </div>
      <div className="flex flex-col gap-1 px-4 pb-4 pt-3">
        <h3 className="truncate text-[13px] font-bold text-inkPrimary dark:text-darkInk">
          {title}
        </h3>
        {subtitle ? (
          <p className="truncate text-[12px] text-inkSecondary dark:text-darkSecondary">
            {subtitle}
          </p>
        ) : null}
        {meta ? <div className="mt-0.5">{meta}</div> : null}
      </div>
    </Card>
  );
}
