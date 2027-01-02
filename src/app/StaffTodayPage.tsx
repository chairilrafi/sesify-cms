import { useQuery } from "@tanstack/react-query";
import { BookingBadge, type BookingStatus } from "@/features/bookings/BookingBadge";
import { api } from "@/lib/api";
import { formatTime } from "@/lib/format";
import { Card } from "@/shared/Card";
import { DataTable } from "@/shared/DataTable";
import { IconCalendar } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { StatCard } from "@/shared/StatCard";
import { StatSkeleton } from "@/shared/States";

interface Booking {
  id: string;
  status: BookingStatus;
  start_at?: string | null;
  end_at?: string | null;
  resource_name?: string | null;
  customer_name?: string | null;
}

function isToday(iso?: string | null): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

async function fetchToday(): Promise<Booking[]> {
  const res = await api.get("/api/tenant/v1/bookings?limit=200");
  const data = res.data as Booking[] | { items?: Booking[] } | null;
  const all = Array.isArray(data) ? data : (data?.items ?? []);
  return all
    .filter((b) => isToday(b.start_at))
    .sort((a, b) => String(a.start_at).localeCompare(String(b.start_at)));
}

export default function StaffTodayPage() {
  const query = useQuery({ queryKey: ["staff-today"], queryFn: fetchToday });
  const items = query.data ?? [];

  const upcoming = items.filter(
    (b) => b.status === "paid" || b.status === "pending" || b.status === "held",
  ).length;
  const arrived = items.filter((b) => b.status === "checked_in").length;

  return (
    <div className="animate-page space-y-6">
      <PageHeader title="Jadwal hari ini" description="Cabang dikunci dari sesi Anda." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {query.isLoading ? (
          <>
            <StatSkeleton />
            <StatSkeleton />
            <StatSkeleton />
          </>
        ) : query.isError ? null : (
          <>
            <StatCard label="Total booking" value={items.length} />
            <StatCard label="Belum check-in" value={upcoming} />
            <StatCard label="Sudah check-in" value={arrived} />
          </>
        )}
      </div>

      <Card>
        <Card.Header
          title="Daftar jadwal"
          meta={query.isLoading || query.isError ? undefined : `${items.length} booking`}
        />
        <Card.Body className="p-0">
          <DataTable
            columns={[
              {
                key: "time",
                header: "Jam",
                cell: (t) => (
                  <span className="font-mono text-xs">
                    {t.start_at
                      ? `${formatTime(t.start_at)}${t.end_at ? `–${formatTime(t.end_at)}` : ""}`
                      : "-"}
                  </span>
                ),
              },
              { key: "resource", header: "Resource", cell: (t) => t.resource_name ?? "-" },
              { key: "customer", header: "Pelanggan", cell: (t) => t.customer_name ?? "-" },
              {
                key: "status",
                header: "Status",
                cell: (t) => (
                  <BookingBadge status={t.status} endAt={t.end_at} startAt={t.start_at} />
                ),
              },
            ]}
            rows={items}
            isLoading={query.isLoading}
            error={query.isError}
            errorDetail={query.error}
            onRetry={() => void query.refetch()}
            empty={{
              icon: <IconCalendar size={16} />,
              title: "Tidak ada jadwal",
              hint: "Belum ada booking untuk hari ini.",
            }}
          />
        </Card.Body>
      </Card>
    </div>
  );
}
