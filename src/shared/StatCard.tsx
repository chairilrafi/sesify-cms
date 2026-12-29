import type * as React from "react";
import { Sparkline } from "@/shared/chart/Sparkline";
import { IconTrendDown, IconTrendUp } from "@/shared/icons";

/**
 * KPI card gaya kova (dashboard KPI): kartu surface rounded 22px, label
 * kecil inkSecondary, angka tabular besar, pill delta.
 */
export function StatCard({
  label,
  value,
  pill,
  pillTone = "neutral",
  sparkColor = "var(--chart-1)",
  unit,
  delta,
  hint,
  icon,
  progress,
  dots,
  bars,
  spark,
  tone = "default",
}: {
  label: string;
  value: React.ReactNode;
  pill?: string;
  pillTone?: "sage" | "lime" | "info" | "neutral";
  sparkColor?: string;
  unit?: string;
  delta?: { value: number; label?: string };
  hint?: string;
  /** Ikon garis tipis di pojok kanan atas. */
  icon?: React.ReactNode;
  /** Rasio jujur 0–100 untuk bar kalibrasi tipis di bawah kartu. */
  progress?: number;
  /** Matrix dot 2 baris (default 12 dot) untuk hitungan / rasio hidup. */
  dots?: { filled: number; total?: number; color?: string };
  /** 5 mini bar vertikal (nilai 0–100) untuk distribusi harga/nilai. */
  bars?: number[];
  spark?: number[];
  tone?: "default" | "primary";
}) {
  if (pill !== undefined) {
    const tones = {
      sage: "bg-sageCard dark:bg-sageDark text-sageInk dark:text-sageInkDark",
      lime: "bg-limeAccent text-inkPrimary",
      info: "bg-promoLight dark:bg-promoDark text-indigo-600 dark:text-periwinkle",
      neutral: "bg-subtle dark:bg-darkSubtle text-inkSecondary dark:text-darkSecondary",
    };
    return (
      <div className="bg-surface dark:bg-darkCard rounded-[22px] p-5 border border-hairline dark:border-darkHairline shadow-card dark:shadow-cardDark hover:-translate-y-0.5 transition-all">
        <div className="flex items-center justify-between">
          <span className="truncate text-[12px] font-medium text-inkSecondary dark:text-darkSecondary">
            {label}
          </span>
          <span
            className={`shrink-0 text-[10.5px] font-bold px-2 py-0.5 rounded-full tabular-nums ${tones[pillTone]}`}
          >
            {pill}
          </span>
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
  const up = (delta?.value ?? 0) >= 0;
  const pct =
    typeof progress === "number" && Number.isFinite(progress)
      ? Math.max(0, Math.min(100, progress))
      : null;

  const dotTotal = Math.max(1, Math.min(12, dots?.total ?? 12));
  const dotFilled = dots ? Math.max(0, Math.min(dotTotal, Math.round(dots.filled))) : 0;
  const dotColor =
    dots?.color ?? (tone === "primary" ? "var(--color-tealAccent)" : "var(--color-limeAccent)");

  return (
    <section className="relative flex min-h-[118px] flex-col justify-between overflow-hidden rounded-[22px] border border-hairline dark:border-darkHairline bg-surface dark:bg-darkCard p-5 shadow-card dark:shadow-cardDark transition-all hover:-translate-y-0.5">
      {/* Head: label + icon chip */}
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[12px] font-medium text-inkSecondary dark:text-darkSecondary">
          {label}
        </span>
        {icon ? (
          <span
            className={
              tone === "primary"
                ? "flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[8px] bg-promoLight dark:bg-promoDark text-tealAccent"
                : "flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[8px] bg-subtle dark:bg-darkSubtle text-inkSecondary dark:text-darkSecondary"
            }
            aria-hidden="true"
          >
            {icon}
          </span>
        ) : null}
      </div>

      {/* Value row */}
      <p className="mt-3 flex items-end gap-2 text-[22px] font-bold leading-none tracking-[-0.025em] tabular-nums text-inkPrimary dark:text-darkInk">
        <span>
          {value}
          {unit ? (
            <span className="ml-1.5 text-[13px] font-normal tracking-normal text-inkSecondary dark:text-darkSecondary">
              {unit}
            </span>
          ) : null}
        </span>
      </p>

      {/* Foot: hint / delta + micro-visual */}
      <div className="mt-2.5 flex items-end justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-inkSecondary dark:text-darkSecondary">
          {delta ? (
            <span
              className={
                up
                  ? "inline-flex items-center gap-1 rounded-full bg-sageCard dark:bg-sageDark px-2 py-0.5 text-[10.5px] font-bold text-sageInk dark:text-sageInkDark tabular-nums"
                  : "inline-flex items-center gap-1 rounded-full bg-red-50 dark:bg-red-950/40 px-2 py-0.5 text-[10.5px] font-bold text-danger tabular-nums"
              }
            >
              {up ? <IconTrendUp size={11} /> : <IconTrendDown size={11} />}
              {up ? "+" : ""}
              {delta.value}%
            </span>
          ) : null}
          {hint ? <span className="truncate tabular-nums">{hint}</span> : null}
        </div>

        {dots ? (
          <div className="grid shrink-0 grid-cols-6 gap-[3px]" aria-hidden="true">
            {Array.from({ length: dotTotal }).map((_, i) => (
              <span
                key={i}
                className="h-[5px] w-[5px] rounded-full transition-colors duration-[var(--dur-base)] ease-soft"
                style={{
                  backgroundColor: i < dotFilled ? dotColor : "var(--color-hairline)",
                }}
              />
            ))}
          </div>
        ) : bars && bars.length > 0 ? (
          <div className="flex h-[20px] shrink-0 items-end gap-[3px]" aria-hidden="true">
            {bars.slice(0, 5).map((h, i) => (
              <span
                key={i}
                className="w-[4px] rounded-[2px]"
                style={{
                  height: `${Math.max(20, Math.min(100, h))}%`,
                  backgroundColor:
                    i === bars.length - 1 ? "var(--color-tealAccent)" : "var(--color-hairline)",
                }}
              />
            ))}
          </div>
        ) : null}
      </div>

      {spark && spark.length > 1 ? (
        <div className="pointer-events-none absolute bottom-0 right-0 opacity-60">
          <Sparkline data={spark} width={68} height={30} stroke="var(--color-tealAccent)" />
        </div>
      ) : null}

      {pct !== null && !dots && !bars ? (
        <div
          className="absolute inset-x-0 bottom-0 h-[2px] bg-subtle dark:bg-darkSubtle"
          aria-hidden="true"
        >
          <span
            className="block h-full transition-[width] duration-[var(--dur-base)] ease-soft"
            style={{
              width: `${pct}%`,
              background:
                tone === "primary" ? "var(--color-tealAccent)" : "var(--color-limeAccent)",
            }}
          />
        </div>
      ) : null}
    </section>
  );
}
