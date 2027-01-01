import type { ReactNode } from "react";
import { twMerge } from "tailwind-merge";
import { StateArtwork, type StateArtworkKind } from "@/shared/StateArtwork";

export function StatePanel({
  kind,
  title,
  description,
  action,
  compact = false,
  className,
  role,
  icon,
}: {
  kind: StateArtworkKind;
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
  className?: string;
  role?: "alert" | "status";
  icon?: ReactNode;
}) {
  return (
    <div
      role={role}
      className={twMerge(
        `flex flex-col items-center justify-center rounded-[24px] border border-hairline bg-surface text-center dark:border-darkHairline dark:bg-darkCard ${compact ? "gap-2 p-5" : "gap-3 p-8"}`,
        className,
      )}
    >
      <StateArtwork kind={kind} compact={compact} />
      {icon ? <span aria-hidden="true">{icon}</span> : null}
      <h3 className="text-[15px] font-bold text-inkPrimary dark:text-darkInk">{title}</h3>
      {description ? (
        <p className="max-w-sm text-[13px] leading-relaxed text-inkSecondary dark:text-darkSecondary">
          {description}
        </p>
      ) : null}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
