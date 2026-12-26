import type * as React from "react";

/** Judul halaman. Breadcrumb ditangani topbar (`layout/Topbar.tsx`). */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[26px] font-bold leading-tight tracking-[-0.025em] text-inkPrimary dark:text-darkInk">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 text-[13px] text-inkSecondary dark:text-darkSecondary">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </header>
  );
}
