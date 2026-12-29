import type * as React from "react";
import { Sparkline } from "@/shared/chart/Sparkline";

export type StatPillTone = "sage" | "lime" | "info" | "neutral";

const PILL_TONE: Record<StatPillTone, string> = {
  sage: "bg-sageCard dark:bg-sageDark text-sageInk dark:text-sageInkDark",
  lime: "bg-limeAccent text-inkPrimary",
  info: "bg-promoLight dark:bg-promoDark text-indigo-600 dark:text-periwinkle",
  neutral: "bg-subtle dark:bg-darkSubtle text-inkSecondary dark:text-darkSecondary",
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
      <div className="flex items-center justify-between">
        <span className="truncate text-[12px] font-medium text-inkSecondary dark:text-darkSecondary">
          {label}
        </span>
        {pill ? (
          <span
            className={`shrink-0 text-[10.5px] font-bold px-2 py-0.5 rounded-full tabular-nums ${PILL_TONE[pillTone]}`}
          >
            {pill}
          </span>
        ) : null}
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <div className="min-w-0 truncate text-[22px] font-bold tracking-[-0.025em] tabular-nums text-inkPrimary dark:text-darkInk">
          {value}
        </div>
        {spark && spark.length > 1 ? (
          <Sparkline data={spark} width={64} height={32} stroke={sparkColor} />
        ) : null}
      </div>
    </div>
  );
}
