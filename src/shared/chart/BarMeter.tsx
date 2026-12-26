export function BarMeter({
  value,
  max = 100,
  label,
  showValue = true,
  tone = "primary",
}: {
  value: number;
  max?: number;
  label?: string;
  showValue?: boolean;
  tone?: "primary" | "ok" | "warn";
}) {
  const pct = Math.max(0, Math.min(100, max > 0 ? (value / max) * 100 : 0));
  const color =
    tone === "ok"
      ? "var(--color-sageInk)"
      : tone === "warn"
        ? "var(--color-limeAccent)"
        : "var(--color-tealAccent)";

  return (
    <div className="flex flex-col gap-1">
      {label || showValue ? (
        <div className="flex items-center justify-between text-[11px]">
          {label ? (
            <span className="text-inkSecondary dark:text-darkSecondary">{label}</span>
          ) : (
            <span />
          )}
          {showValue ? (
            <span className="font-tabular text-inkPrimary dark:text-darkInk">
              {value}
              {max === 100 ? "%" : ` / ${max}`}
            </span>
          ) : null}
        </div>
      ) : null}
      <div className="h-1.5 w-full overflow-hidden rounded-[9999px] bg-subtle dark:bg-darkSubtle">
        <div
          className="h-full rounded-[9999px] transition-[width] duration-500 ease-soft"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
    </div>
  );
}
