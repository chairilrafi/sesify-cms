import { clsx } from "clsx";
import * as React from "react";
import { DateCalendar } from "@/shared/DateCalendar";
import { IconCalendar, IconChevronDown } from "@/shared/icons";

export interface DateRangeValue {
  from: string | null;
  to: string | null;
}

export type DateRangePreset = "today" | "7d" | "30d" | "month" | "quarter";

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function toKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

function shiftKey(key: string, days: number): string {
  const d = parseKey(key);
  d.setDate(d.getDate() + days);
  return toKey(d);
}

function formatShort(key: string): string {
  return parseKey(key).toLocaleDateString("id-ID", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function presetRange(preset: DateRangePreset): { from: string; to: string } {
  const today = toKey(new Date());
  if (preset === "today") return { from: today, to: today };
  if (preset === "7d") return { from: shiftKey(today, -6), to: today };
  if (preset === "30d") return { from: shiftKey(today, -29), to: today };
  if (preset === "month") {
    const d = new Date();
    const first = toKey(new Date(d.getFullYear(), d.getMonth(), 1));
    const last = toKey(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    return { from: first, to: last };
  }
  const d = new Date();
  const qStart = Math.floor(d.getMonth() / 3) * 3;
  return {
    from: toKey(new Date(d.getFullYear(), qStart, 1)),
    to: toKey(new Date(d.getFullYear(), qStart + 3, 0)),
  };
}

/** Rentang presets bersama; default daftar = 30 hari terakhir. */
export function defaultDateRange(): DateRangeValue {
  return presetRange("30d");
}

const PRESETS: { id: DateRangePreset; label: string }[] = [
  { id: "today", label: "Hari ini" },
  { id: "7d", label: "7 hari terakhir" },
  { id: "30d", label: "30 hari terakhir" },
  { id: "month", label: "Bulan ini" },
  { id: "quarter", label: "Kuartal ini" },
];

/** Awal hari lokal → RFC3339; `to` = awal hari setelah tanggal akhir (eksklusif). */
export function rangeToIso(from: string | null, to: string | null): { from?: string; to?: string } {
  const start = (key: string | null, plusDays = 0) => {
    if (!key) return undefined;
    const d = parseKey(key);
    d.setDate(d.getDate() + plusDays);
    return d.toISOString();
  };
  return { from: start(from), to: start(to, 1) };
}

/**
 * Pemilih rentang tanggal kova: pill trigger + popover 2 kolom (preset kiri,
 * kalender kanan). SSOT untuk semua filter tanggal di daftar.
 */
export function DateRangePicker({
  from,
  to,
  onChange,
  align = "right",
}: {
  from: string | null;
  to: string | null;
  onChange: (next: DateRangeValue) => void;
  align?: "left" | "right";
}) {
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const hasValue = Boolean(from || to);

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const activePreset = PRESETS.find((p) => {
    const r = presetRange(p.id);
    return r.from === from && r.to === to;
  })?.id;

  const label = !hasValue
    ? "Semua tanggal"
    : from && to
      ? from === to
        ? formatShort(from)
        : `${formatShort(from)} – ${formatShort(to)}`
      : from
        ? `Mulai ${formatShort(from)}`
        : `Sampai ${formatShort(to as string)}`;

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="inline-flex items-center gap-2 bg-surface dark:bg-darkCard border border-hairline dark:border-darkHairline hover:border-inkMuted text-[12.5px] font-medium px-3.5 py-2 rounded-full shadow-card transition-all tabular-nums"
      >
        <IconCalendar
          size={14}
          className={
            hasValue ? "text-[var(--focus-accent)]" : "text-inkSecondary dark:text-darkSecondary"
          }
        />
        <span>{label}</span>
        <IconChevronDown
          size={13}
          className={clsx(
            "text-inkSecondary dark:text-darkSecondary transition-transform duration-[var(--dur-fast)] ease-soft",
            open && "rotate-180",
          )}
        />
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Pilih rentang tanggal"
          className={clsx(
            "animate-pop absolute mt-2 w-[310px] sm:w-[420px] bg-surface dark:bg-darkCard border border-hairline dark:border-darkHairline rounded-[20px] shadow-popover p-4 z-40",
            align === "left" ? "left-0" : "right-0",
          )}
        >
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-5 space-y-1 border-b sm:border-b-0 sm:border-r border-hairline dark:border-darkHairline pb-3 sm:pb-0 sm:pr-3">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-inkMuted mb-2">
                Quick Presets
              </div>
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onChange(presetRange(p.id))}
                  className={clsx(
                    "w-full text-left px-3 py-1.5 rounded-[10px] text-[12px] font-medium transition-colors",
                    activePreset === p.id
                      ? "bg-inkPrimary dark:bg-limeAccent text-white dark:text-inkPrimary"
                      : "hover:bg-subtle dark:hover:bg-darkSubtle",
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="sm:col-span-7">
              <DateCalendar
                value={from}
                rangeEnd={to}
                onRangeChange={(nextFrom, nextTo) => onChange({ from: nextFrom, to: nextTo })}
                ariaLabel="Pilih rentang tanggal"
                weekStartsOn="sunday"
              />
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-hairline dark:border-darkHairline pt-2.5">
                <p className="min-w-0 truncate text-[12px] text-inkSecondary dark:text-darkSecondary">
                  {from
                    ? `${formatShort(from)}${to ? ` – ${formatShort(to)}` : " – pilih akhir"}`
                    : "Klik mulai, lalu akhir."}
                </p>
                {hasValue ? (
                  <button
                    type="button"
                    onClick={() => onChange({ from: null, to: null })}
                    className="shrink-0 text-[11.5px] font-semibold text-[var(--focus-accent)] hover:underline"
                  >
                    Bersihkan
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
