import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import * as React from "react";
import { api } from "@/lib/api";
import { formatIDR } from "@/lib/format";
import { Badge, type BadgeTone } from "@/shared/Badge";
import { buttonClass } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { BarChart, DonutChart, LineChart } from "@/shared/chart";
import { PageHeader } from "@/shared/PageHeader";
import { SegmentedControl } from "@/shared/SegmentedControl";
import { StatCard } from "@/shared/StatCard";
import { ErrorState, LoadingState, StatSkeleton } from "@/shared/States";

type Range = "7" | "30" | "90";
type Status = "held" | "pending" | "paid" | "checked_in" | "cancelled" | "no_show";

interface Overview {
  range: { from: string; to: string; timezone: string };
  tenants: { total: number; active: number; trial: number; suspended: number };
  bookings: { total: number; paid_created_today: number; status: Record<Status, number> };
  booking_value: number;
  trend: { date: string; bookings: number; booking_value: number }[];
  top_tenants: { tenant_id: string; name: string; bookings: number; booking_value: number }[];
}

interface RecentBooking {
  id: string;
  tenant_id: string;
  tenant_name: string | null;
  status: string;
  total: number;
  created_at: string;
}

const STATUS: { key: Status; label: string; tone: BadgeTone }[] = [
  { key: "paid", label: "Lunas", tone: "ok" },
  { key: "checked_in", label: "Check-in", tone: "info" },
  { key: "pending", label: "Menunggu", tone: "warn" },
  { key: "held", label: "Hold", tone: "neutral" },
  { key: "cancelled", label: "Dibatalkan", tone: "danger" },
  { key: "no_show", label: "Tidak hadir", tone: "neutral" },
];

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

function formatCreatedAt(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }).format(date);
}

function EmptyMessage({ children }: { children: React.ReactNode }) {
  return (
    <p className="py-8 text-center text-[13px] text-inkSecondary dark:text-darkSecondary">
      {children}
    </p>
  );
}

export default function ConsoleOverviewPage() {
  const [range, setRange] = React.useState<Range>("7");
  const statsQ = useQuery({
    queryKey: ["console-overview", range],
    queryFn: async () =>
      (await api.get("/api/console/v1/stats/overview", { params: { days: range } }))
        .data as Overview,
  });
  const recentQ = useQuery({
    queryKey: ["console-overview-recent"],
    queryFn: async () =>
      (await api.get("/api/console/v1/stats/overview/recent")).data as { items: RecentBooking[] },
  });
  const stats = statsQ.data;
  const tenantSlices = stats
    ? [
        { label: "Aktif", value: stats.tenants.active },
        { label: "Trial", value: stats.tenants.trial },
        { label: "Suspended", value: stats.tenants.suspended },
        {
          label: "Lainnya",
          value: Math.max(
            0,
            stats.tenants.total -
              stats.tenants.active -
              stats.tenants.trial -
              stats.tenants.suspended,
          ),
        },
      ].filter((slice) => slice.label !== "Lainnya" || slice.value > 0)
    : [];
  const trend = (stats?.trend ?? []).map((point) => ({
    label: formatDate(point.date),
    value: point.booking_value,
  }));
  const statsError = <ErrorState onRetry={() => void statsQ.refetch()} />;

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Status platform"
        description="Pantau tenant dan aktivitas booking lintas bisnis · WIB"
        actions={
          <SegmentedControl<Range>
            ariaLabel="Periode statistik"
            value={range}
            onChange={setRange}
            options={[
              { value: "7", label: "7 hari" },
              { value: "30", label: "30 hari" },
              { value: "90", label: "90 hari" },
            ]}
          />
        }
      />

      {statsQ.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <StatSkeleton key={i} />
          ))}
        </div>
      ) : statsQ.isError ? (
        statsError
      ) : stats ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total tenant"
            value={stats.tenants.total}
            pill={`${stats.tenants.active} aktif`}
          />
          <StatCard label="Tenant trial" value={stats.tenants.trial} pill="saat ini" />
          <StatCard
            label="Booking dibuat hari ini · lunas"
            value={stats.bookings.paid_created_today}
            pill="WIB"
          />
          <StatCard
            label={`Nilai booking · ${range} hari`}
            value={formatIDR(stats.booking_value)}
            pill="lunas"
          />
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Card className="p-6">
          <Card.Header
            className="border-0 px-0 pt-0 pb-4"
            title="Tren nilai booking"
            meta={`${range} hari · WIB`}
          />
          <p className="mb-4 text-xs text-inkSecondary dark:text-darkSecondary">
            Booking dibuat dalam periode, dengan status lunas atau check-in saat ini.
          </p>
          {statsQ.isLoading ? (
            <LoadingState />
          ) : statsQ.isError ? (
            statsError
          ) : !stats?.bookings.total ? (
            <EmptyMessage>Belum ada booking pada periode ini.</EmptyMessage>
          ) : (
            <LineChart series={[{ name: "Nilai booking", data: trend }]} height={220} showGrid />
          )}
        </Card>
        <Card className="p-6">
          <Card.Header
            className="border-0 px-0 pt-0 pb-4"
            title="Kondisi tenant"
            meta="Status saat ini"
          />
          {statsQ.isLoading ? (
            <LoadingState />
          ) : statsQ.isError ? (
            statsError
          ) : stats && stats.tenants.total > 0 ? (
            <>
              <DonutChart
                slices={tenantSlices}
                centerValue={String(stats.tenants.total)}
                centerLabel="tenant"
              />
              <Link
                to="/console/tenants"
                className={buttonClass({
                  variant: "secondary",
                  size: "sm",
                  block: true,
                  className: "mt-4",
                })}
              >
                Lihat tenant
              </Link>
            </>
          ) : (
            <EmptyMessage>Belum ada tenant.</EmptyMessage>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Card className="p-6">
          <Card.Header
            className="border-0 px-0 pt-0 pb-4"
            title="Tenant dengan booking terbanyak"
            meta={`${range} hari`}
          />
          {statsQ.isLoading ? (
            <LoadingState />
          ) : statsQ.isError ? (
            statsError
          ) : !stats?.top_tenants.length ? (
            <EmptyMessage>Belum ada booking pada periode ini.</EmptyMessage>
          ) : (
            <ol className="divide-y divide-hairline dark:divide-darkHairline">
              {stats.top_tenants.map((tenant, index) => (
                <li key={tenant.tenant_id} className="flex items-center gap-3 py-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-subtle text-xs font-semibold text-inkSecondary dark:bg-darkSubtle dark:text-darkSecondary">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-inkPrimary dark:text-darkInk">
                      {tenant.name || "Tenant"}
                    </span>
                    <span className="text-xs text-inkSecondary dark:text-darkSecondary">
                      {tenant.bookings} booking
                    </span>
                  </span>
                  <span className="text-right text-xs font-semibold tabular-nums text-inkPrimary dark:text-darkInk">
                    {formatIDR(tenant.booking_value)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Card>
        <Card className="p-6">
          <Card.Header
            className="border-0 px-0 pt-0 pb-4"
            title="Status booking"
            meta={`${range} hari`}
          />
          {statsQ.isLoading ? (
            <LoadingState />
          ) : statsQ.isError ? (
            statsError
          ) : !stats?.bookings.total ? (
            <EmptyMessage>Belum ada booking pada periode ini.</EmptyMessage>
          ) : (
            <BarChart
              horizontal
              data={STATUS.map(({ key, label }) => ({ label, value: stats.bookings.status[key] }))}
            />
          )}
        </Card>
      </div>

      <Card className="p-6">
        <Card.Header
          className="border-0 px-0 pt-0 pb-4"
          title="Booking terbaru"
          meta="Semua periode · WIB"
          action={
            <Link to="/console/bookings" className={buttonClass({ variant: "ghost", size: "sm" })}>
              Lihat semua
            </Link>
          }
        />
        <p className="-mt-2 mb-3 text-xs text-inkSecondary dark:text-darkSecondary">
          Semua periode · diurutkan dari waktu booking dibuat (WIB).
        </p>
        {recentQ.isLoading ? (
          <LoadingState />
        ) : recentQ.isError ? (
          <ErrorState onRetry={() => void recentQ.refetch()} />
        ) : !recentQ.data?.items.length ? (
          <EmptyMessage>Belum ada booking.</EmptyMessage>
        ) : (
          <ul className="divide-y divide-hairline dark:divide-darkHairline">
            {recentQ.data.items.map((booking) => {
              const status = STATUS.find((item) => item.key === booking.status);
              return (
                <li key={booking.id}>
                  <Link
                    to="/console/bookings/$id"
                    params={{ id: booking.id }}
                    className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[10px] py-3 hover:bg-subtle/60 dark:hover:bg-darkSubtle/60"
                  >
                    <span className="min-w-[130px] flex-1">
                      <span className="block truncate text-[13px] font-semibold text-inkPrimary dark:text-darkInk">
                        {booking.tenant_name || "Tenant"}
                      </span>
                      <span className="text-xs text-inkSecondary dark:text-darkSecondary">
                        #{booking.id.slice(0, 8)} · {formatCreatedAt(booking.created_at)}
                      </span>
                    </span>
                    <Badge tone={status?.tone ?? "neutral"}>
                      {status?.label ?? booking.status}
                    </Badge>
                    <span className="ml-auto text-[13px] font-semibold tabular-nums text-inkPrimary dark:text-darkInk">
                      {formatIDR(booking.total)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
