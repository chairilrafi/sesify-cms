import type * as React from "react";
import { Sparkline } from "@/shared/chart/Sparkline";

export type StatPillTone = "sage" | "lime" | "info" | "neutral";

const PILL_TONE: Record<StatPillTone, string> = {
  sage: "text-[var(--status-ok-fg)]",
  lime: "text-inkSecondary dark:text-darkSecondary",
  info: "text-inkSecondary dark:text-darkSecondary",
  neutral: "text-inkSecondary dark:text-darkSecondary",
};

/**
 * KPI card kova-admin: kartu surface rounded 22px p-5, label kiri + pill
 * kanan, angka tabular + sparkline kanan bawah. Tanpa deskripsi/ikon.
 */
export function StatCard({
  label,
  value,
  pill,
  pillTone = "neutral",
  spark,
  sparkColor = "var(--chart-1)",
}: {
  label: string;
  value: React.ReactNode;
  pill?: string;
  pillTone?: StatPillTone;
  spark?: number[];
  sparkColor?: string;
}) {
  return (
    <div className="bg-surface dark:bg-darkCard rounded-[22px] p-5 border border-hairline dark:border-darkHairline shadow-card dark:shadow-cardDark hover:-translate-y-0.5 transition-all">
      <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
        <span className="min-w-0 text-[12px] font-medium text-inkSecondary dark:text-darkSecondary">
          {label}
        </span>
        {pill ? (
          <span
            className={`text-[11px] font-medium tabular-nums ${pill.startsWith("-") ? "text-[var(--status-danger-fg)]" : PILL_TONE[pillTone]}`}
          >
            {pill}
          </span>
        ) : null}
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <div className="min-w-0 break-words text-[22px] font-bold tracking-[-0.025em] tabular-nums text-inkPrimary dark:text-darkInk">
          {value}
        </div>
        {spark && spark.length > 1 ? (
          <Sparkline data={spark} width={64} height={32} stroke={sparkColor} />
        ) : null}
      </div>
    </div>
  );
}
