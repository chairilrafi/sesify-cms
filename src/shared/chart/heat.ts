/**
 * Skala warna okupansi bersama (heatmap & timeline kalender).
 *
 * Intensitas mengikuti kepadatan; warna mengikuti token grafik sesuai accent.
 */
const HEAT_ALPHA_MIN = 0.06;
const HEAT_ALPHA_MAX = 0.83;

export function heatColor(pct: number): string {
  if (pct <= 0) return "var(--control-bg)";
  const clamped = Math.min(1, pct);
  const alpha = HEAT_ALPHA_MIN + clamped * (HEAT_ALPHA_MAX - HEAT_ALPHA_MIN);
  return `color-mix(in srgb, var(--chart-1) ${(alpha * 100).toFixed(1)}%, transparent)`;
}

/** Label tingkat kepadatan untuk legend. */
export const HEAT_STEPS = [0, 30, 60, 85, 100] as const;

export function heatLabel(pct: number): string {
  if (pct <= 0) return "kosong";
  if (pct >= 0.85) return "hampir penuh";
  if (pct >= 0.6) return "ramai";
  if (pct >= 0.3) return "sedang";
  return "sepi";
}
