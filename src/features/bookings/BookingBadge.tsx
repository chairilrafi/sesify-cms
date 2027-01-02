import type { BookingStatus } from "@/features/bookings/types";
import { Badge, type BadgeTone } from "@/shared/Badge";

export type { BookingStatus };

/** SSOT tone badge status booking (dipakai tabel, detail, overview). */
export const STATUS_TONES: Record<BookingStatus, BadgeTone> = {
  held: "warn",
  pending: "warn",
  paid: "ok",
  checked_in: "primary",
  cancelled: "danger",
  no_show: "neutral",
};

/** SSOT warna chart status booking — `checked_in` (selesai) memakai lime brand, `paid` hijau. */
export const STATUS_CHART_COLORS: Record<BookingStatus, string> = {
  checked_in: "var(--accent)",
  paid: "var(--color-success)",
  pending: "var(--color-periwinkle)",
  held: "var(--color-inkSecondary)",
  cancelled: "var(--status-danger-fg)",
  no_show: "var(--color-inkMuted)",
};

export const STATUS_LABELS: Record<BookingStatus, string> = {
  held: "Menunggu bayar",
  pending: "Pending Approval",
  paid: "Lunas",
  cancelled: "Dibatalkan",
  checked_in: "Check-in",
  no_show: "Tidak hadir",
};

/** Cek apakah jadwal booking sudah lewat (pakai end_at, fallback start_at). */
export function isBookingPast(endAt?: string | null, startAt?: string | null): boolean {
  const ref = endAt ?? startAt;
  if (!ref) return false;
  const ts = new Date(ref).getTime();
  return Number.isFinite(ts) && ts < Date.now();
}

export function BookingBadge({
  status,
  endAt,
  startAt,
}: {
  status: BookingStatus;
  endAt?: string | null;
  startAt?: string | null;
}) {
  if ((status === "paid" || status === "checked_in") && isBookingPast(endAt, startAt)) {
    return <Badge tone="neutral">Selesai</Badge>;
  }
  return <Badge tone={STATUS_TONES[status]}>{STATUS_LABELS[status]}</Badge>;
}
