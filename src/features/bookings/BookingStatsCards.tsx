import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { type BookingKind, bookingStatsKey, fetchBookingStats } from "@/features/bookings/service";
import { formatIDR } from "@/lib/format";
import { rangeToIso } from "@/shared/DateRangePicker";
import { StatCard } from "@/shared/StatCard";
import { ErrorState, StatSkeleton } from "@/shared/States";

/**
 * Empat kartu ringkasan booking — dirender terpisah di atas kartu tabel
 * (bukan di dalam container tabel) agar tiap KPI berdiri sendiri.
 */
export function BookingStatsCards({
  kind,
  from,
  to,
}: {
  kind: BookingKind;
  from?: string | null;
  to?: string | null;
}) {
  const range = rangeToIso(from ?? null, to ?? null);
  const statsQ = useQuery({
    queryKey: [bookingStatsKey(kind), range.from ?? null, range.to ?? null],
    queryFn: () => fetchBookingStats(kind, range),
    placeholderData: keepPreviousData,
  });

  if (statsQ.isError) {
    return (
      <ErrorState
        error={statsQ.error}
        title="Gagal memuat ringkasan booking"
        hint="Data statistik tidak dapat diambil saat ini."
        onRetry={() => void statsQ.refetch()}
      />
    );
  }

  if (statsQ.isLoading || !statsQ.data) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <StatSkeleton key={i} />
        ))}
      </div>
    );
  }

  const { total, paid, pending, revenue } = statsQ.data;

  return (
    <div
      className={
        statsQ.isFetching && !statsQ.isLoading
          ? "grid grid-cols-1 gap-4 opacity-70 transition-opacity duration-200 sm:grid-cols-2 xl:grid-cols-4"
          : "grid grid-cols-1 gap-4 opacity-100 transition-opacity duration-200 sm:grid-cols-2 xl:grid-cols-4"
      }
    >
      <StatCard label="Total booking" value={total} />
      <StatCard
        label="Lunas / check-in"
        value={paid}
        pill={total > 0 ? `${Math.round((paid / total) * 100)}%` : undefined}
        pillTone="sage"
      />
      <StatCard
        label="Pending Approval"
        value={pending}
        pill={total > 0 ? `${Math.round((pending / total) * 100)}%` : undefined}
      />
      <StatCard label="Omset" value={formatIDR(revenue)} pill={`${paid} lunas`} pillTone="lime" />
    </div>
  );
}
