import type * as React from "react";
import type { RowAction } from "@/shared/DataTable";
import { ActionIconButton, HoverActions } from "@/shared/HoverActions";

/**
 * Kartu koleksi gaya kova (SSOT tampilan grid): card `rounded-[24px] p-5`
 * dengan hover lift, thumbnail opsional, judul + subjudul, deskripsi, dan
 * badge opsional dan aksi cepat di pojok kanan atas.
 */
export function ListCard({
  title,
  subtitle,
  description,
  badge,
  cover,
  media,
  actions,
  onClick,
  className,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  description?: React.ReactNode;
  badge?: React.ReactNode;
  /** Elemen visual kiri (Thumbnail / gambar). */
  cover?: React.ReactNode;
  /** Media penuh di atas konten (gambar 16/10 ala kartu kova). */
  media?: React.ReactNode;
  actions?: RowAction[];
  onClick?: () => void;
  className?: string;
}) {
  const shownActions = actions?.filter((a) => !a.hidden) ?? [];

  return (
    <article
      className={`group relative flex cursor-pointer flex-col gap-4 rounded-[24px] border border-hairline dark:border-darkHairline bg-surface dark:bg-darkCard p-5 shadow-card dark:shadow-cardDark transition-all hover:-translate-y-0.5 ${className ?? ""}`}
    >
      {shownActions.length > 0 ? (
        <div className="absolute right-7 top-7 z-10 rounded-full border border-hairline bg-surface p-1 shadow-card transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100 dark:border-darkHairline dark:bg-darkCard">
          <HoverActions className="!opacity-100">
            {shownActions.map((a) => (
              <ActionIconButton
                key={a.label}
                label={a.label}
                icon={a.icon}
                tone={a.tone}
                disabled={a.disabled}
                href={a.href}
                onClick={a.onClick}
              />
            ))}
          </HoverActions>
        </div>
      ) : null}
      {media ? (
        <div className="aspect-[16/10] w-full overflow-hidden rounded-[18px] bg-subtle dark:bg-darkSubtle">
          {media}
        </div>
      ) : null}
      <div
        className={`flex items-start justify-between gap-3 ${!media && shownActions.length ? "pr-12" : ""}`}
      >
        <button
          type="button"
          onClick={onClick}
          className="flex min-w-0 flex-1 items-center gap-3 text-left outline-none after:absolute after:inset-0 after:rounded-[24px] focus-visible:text-[var(--chart-1)] focus-visible:after:ring-[3px] focus-visible:after:ring-accent/30"
        >
          {cover ? <span className="shrink-0">{cover}</span> : null}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-bold tracking-[-0.015em] text-inkPrimary dark:text-darkInk transition-colors ease-soft group-hover:text-[var(--focus-accent)]">
              {title}
            </span>
            {subtitle ? (
              <span className="mt-0.5 block truncate text-[12px] text-inkSecondary dark:text-darkSecondary">
                {subtitle}
              </span>
            ) : null}
          </span>
        </button>
      </div>

      {description ? (
        <p className="text-[12px] leading-relaxed text-inkSecondary dark:text-darkSecondary">
          {description}
        </p>
      ) : null}

      {badge ? (
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-hairline dark:border-darkHairline pt-3">
          {badge}
        </div>
      ) : null}
    </article>
  );
}
