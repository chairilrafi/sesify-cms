import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import * as React from "react";
import { fetchResources } from "@/features/bookings/service";
import { GUIDE_DISMISSED_KEY, useWebsiteReadiness } from "@/features/content/WebsiteReadiness";
import { fetchOnboardingStatus } from "@/features/onboarding/service";
import { fetchTenantSettings } from "@/features/settings/service";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatIDR } from "@/lib/format";
import { publicSiteUrl } from "@/lib/public-site";
import { usePersistentFlag } from "@/lib/ui-state";
import { Badge, type BadgeTone } from "@/shared/Badge";
import { buttonClass } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { type HeatCell, LineChart, OccupancyHeatmap, type Point } from "@/shared/chart";
import { IconArrowUpRight } from "@/shared/icons";
import { SegmentedControl } from "@/shared/SegmentedControl";
import { StatCard } from "@/shared/StatCard";
import { EmptyState, ErrorState, LoadingState, StatSkeleton } from "@/shared/States";

interface Booking {
  id: string;
  status: string;
  customer_name: string | null;
  resource_name: string | null;
  start_at: string | null;
  hold_expires_at: string | null;
}

interface Dashboard {
  timezone: string;
  day_start: string;
  day_end: string;
  counts: { today: number; today_paid: number; pending: number; expiring: number; checkin: number };
  schedule: Booking[];
  queue: Booking[];
}

interface Slot {
  resource_id: string;
  start_at: string;
  cap_total: number;
  cap_booked: number;
  status?: string;
}

interface TenantStats {
  range: { from: string; to: string };
  revenue: { total: number };
  occupancy: { percent: number; booked: number; capacity: number };
  bookings: { paid: number };
  trend: { label: string; revenue: number }[];
}

type Range = "7" | "30";
const HOUR_ROWS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0"));
const dayMs = 24 * 60 * 60 * 1000;

function displayName(email?: string): string {
  return (
    email
      ?.split("@")[0]
      ?.split(/[._-]+/)
      .filter(Boolean)
      .map((part) => part[0]?.toUpperCase() + part.slice(1))
      .join(" ") || "Owner"
  );
}

function greeting(timeZone: string): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(
      new Date(),
    ),
  );
  return hour < 11
    ? "Selamat pagi"
    : hour < 15
      ? "Selamat siang"
      : hour < 18
        ? "Selamat sore"
        : "Selamat malam";
}

function dateKey(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function timeLabel(value: string | null, timeZone: string): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", { timeZone, hour: "2-digit", minute: "2-digit" }).format(
    date,
  );
}

function dateLabel(value: string | null, timeZone: string): string {
  if (!value || Number.isNaN(new Date(value).getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function bookingBadge(booking: Booking, queue: boolean): { label: string; tone: BadgeTone } {
  if (queue && booking.status === "held") return { label: "Segera habis", tone: "danger" };
  if (queue && booking.status === "paid") return { label: "Check-in", tone: "info" };
  if (booking.status === "pending") return { label: "Menunggu", tone: "warn" };
  if (booking.status === "paid") return { label: "Lunas", tone: "ok" };
  if (booking.status === "checked_in") return { label: "Check-in", tone: "info" };
  if (booking.status === "no_show") return { label: "Tidak hadir", tone: "neutral" };
  return { label: booking.status, tone: "neutral" };
}

export default function OwnerOverviewPage() {
  const { user } = useAuth();
  const [range, setRange] = React.useState<Range>("7");
  const [guideDismissed] = usePersistentFlag(GUIDE_DISMISSED_KEY, false);
  const readiness = useWebsiteReadiness(!guideDismissed);
  const tenantQ = useQuery({
    queryKey: ["overview-tenant"],
    queryFn: fetchTenantSettings,
    staleTime: 300_000,
  });
  const onboardingQ = useQuery({ queryKey: ["onboarding"], queryFn: fetchOnboardingStatus });
  const dashboardQ = useQuery({
    queryKey: ["overview-dashboard"],
    queryFn: async () => (await api.get("/api/tenant/v1/bookings/dashboard")).data as Dashboard,
  });
  const resourcesQ = useQuery({ queryKey: ["overview-resources"], queryFn: fetchResources });
  const statsQ = useQuery({
    queryKey: ["overview-stats", range],
    queryFn: async () => {
      // Stats saat ini memakai hari WIB pada backend.
      const now = new Date();
      const todayWib = dateKey(now, "Asia/Jakarta");
      const from = new Date(`${todayWib}T00:00:00+07:00`);
      from.setUTCDate(from.getUTCDate() - (Number(range) - 1));
      return (
        await api.get("/api/tenant/v1/stats", {
          params: { from: from.toISOString(), granularity: "day" },
        })
      ).data as TenantStats;
    },
  });
  const previousStatsQ = useQuery({
    queryKey: ["overview-stats-previous", range, statsQ.data?.range.from, statsQ.data?.range.to],
    enabled: Boolean(statsQ.data?.range.from && statsQ.data?.range.to),
    queryFn: async () => {
      const previous = (value: string) =>
        new Date(new Date(value).getTime() - Number(range) * dayMs).toISOString();
      return (
        await api.get("/api/tenant/v1/stats", {
          params: {
            from: previous(statsQ.data?.range.from ?? ""),
            to: previous(statsQ.data?.range.to ?? ""),
            granularity: "day",
          },
        })
      ).data as TenantStats;
    },
  });
  const slotWindow = dashboardQ.data
    ? {
        from: new Date(new Date(dashboardQ.data.day_start).getTime() - 6 * dayMs).toISOString(),
        to: dashboardQ.data.day_end,
      }
    : null;
  const slotsQ = useQuery({
    queryKey: ["overview-slots", slotWindow?.from, slotWindow?.to],
    enabled: Boolean(slotWindow),
    queryFn: async () => {
      const data = (await api.get("/api/tenant/v1/slots", { params: slotWindow })).data as
        | Slot[]
        | { items?: Slot[] };
      return Array.isArray(data) ? data : (data.items ?? []);
    },
  });
  const dashboard = dashboardQ.data;
  const timezone = dashboard?.timezone ?? "Asia/Jakarta";
  const slots = slotsQ.data ?? [];
  const timeKeys = React.useMemo(() => {
    if (!dashboard) return [];
    return Array.from(
      { length: 7 },
      (_, i) =>
        new Date(new Date(dashboard.day_start).getTime() - (6 - i) * dayMs + 12 * 60 * 60 * 1000),
    );
  }, [dashboard]);
  const heat = React.useMemo(() => {
    const keys = timeKeys.map((date) => dateKey(date, timezone));
    const cols = timeKeys.map((date) =>
      new Intl.DateTimeFormat("id-ID", {
        timeZone: timezone,
        weekday: "short",
        day: "numeric",
      }).format(date),
    );
    const values = new Map<string, { booked: number; total: number }>();
    for (const slot of slots) {
      if (slot.status === "closed") continue;
      const date = new Date(slot.start_at);
      const col = keys.indexOf(dateKey(date, timezone));
      if (col < 0) continue;
      const hour = new Intl.DateTimeFormat("en-GB", {
        timeZone: timezone,
        hour: "2-digit",
        hourCycle: "h23",
      }).format(date);
      const key = `${hour}|${col}`;
      const value = values.get(key) ?? { booked: 0, total: 0 };
      value.booked += slot.cap_booked;
      value.total += slot.cap_total;
      values.set(key, value);
    }
    const rows = HOUR_ROWS.filter((row) => cols.some((_, col) => values.has(`${row}|${col}`)));
    const cells: HeatCell[] = rows.flatMap((row) =>
      cols.map((col, index) => {
        const value = values.get(`${row}|${index}`);
        return { row, col, value: value?.booked ?? 0, max: value?.total ?? 0 };
      }),
    );
    return { rows, cols, cells };
  }, [slots, timeKeys, timezone]);
  const perResource = React.useMemo(() => {
    const names = new Map((resourcesQ.data ?? []).map((resource) => [resource.id, resource.name]));
    const values = new Map<string, { booked: number; total: number }>();
    for (const slot of slots) {
      if (slot.status === "closed") continue;
      const value = values.get(slot.resource_id) ?? { booked: 0, total: 0 };
      value.booked += slot.cap_booked;
      value.total += slot.cap_total;
      values.set(slot.resource_id, value);
    }
    return [...values]
      .map(([id, value]) => ({
        id,
        name: names.get(id) ?? "Resource",
        ...value,
        percent: value.total ? Math.round((value.booked / value.total) * 100) : 0,
      }))
      .sort((a, b) => b.percent - a.percent)
      .slice(0, 6);
  }, [slots, resourcesQ.data]);
  const trend: Point[] = (statsQ.data?.trend ?? []).map((item) => ({
    label: new Date(`${item.label.slice(0, 10)}T12:00:00Z`).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }),
    value: item.revenue,
  }));
  const setup = onboardingQ.data?.checklist;
  const setupItems = setup
    ? [
        !setup.resource ? "resource" : null,
        !setup.slot ? "jadwal" : null,
        !setup.payment ? "pembayaran" : null,
      ].filter(Boolean)
    : [];
  const siteUrl = tenantQ.data?.slug ? publicSiteUrl(tenantQ.data.slug) : null;
  const previousRevenue = previousStatsQ.data?.revenue.total;
  const change =
    statsQ.data &&
    previousStatsQ.isSuccess &&
    previousRevenue !== undefined &&
    Number.isFinite(previousRevenue) &&
    previousRevenue > 0 &&
    Number.isFinite(statsQ.data.revenue.total)
      ? Math.round(((statsQ.data.revenue.total - previousRevenue) / previousRevenue) * 100)
      : null;
  const todayLabel = new Intl.DateTimeFormat("id-ID", {
    timeZone: timezone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  return (
    <div className="animate-page space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-bold leading-tight tracking-[-0.025em] text-inkPrimary dark:text-darkInk">
            {greeting(timezone)}, {displayName(user?.email)}
          </h1>
          <p className="mt-1 text-[13px] text-inkSecondary dark:text-darkSecondary">
            {[tenantQ.data?.name, todayLabel].filter(Boolean).join(" · ")}
          </p>
        </div>
        {siteUrl ? (
          <a
            href={siteUrl}
            target="_blank"
            rel="noreferrer"
            className={buttonClass({ variant: "secondary", size: "sm" })}
          >
            Lihat website ↗
          </a>
        ) : null}
      </header>

      {onboardingQ.isError ? (
        <ErrorState
          error={onboardingQ.error}
          title="Status setup gagal dimuat"
          onRetry={() => void onboardingQ.refetch()}
        />
      ) : null}

      {setupItems.length || (readiness.ready && readiness.remaining > 0) ? (
        <Card className="p-6 border-accent/25 bg-[var(--status-info-bg)]/30">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-[15px] font-bold text-inkPrimary dark:text-darkInk">
                Lengkapi bisnis Anda
              </h2>
              <p className="mt-1 text-[13px] text-inkSecondary dark:text-darkSecondary">
                {setupItems.length
                  ? `Selesaikan ${setupItems.join(", ")}.`
                  : "Halaman booking Anda hampir siap."}
                {readiness.ready && readiness.remaining > 0
                  ? ` ${readiness.remaining} bagian website perlu dilengkapi.`
                  : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {setupItems.length ? (
                <Link
                  to="/onboarding"
                  className={buttonClass({ variant: "secondary", size: "sm" })}
                >
                  Lanjutkan setup
                </Link>
              ) : null}
              {readiness.ready && readiness.remaining > 0 ? (
                <Link
                  to="/content"
                  search={{ section: "tema" }}
                  className={buttonClass({ variant: "secondary", size: "sm" })}
                >
                  Lengkapi website
                </Link>
              ) : null}
            </div>
          </div>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statsQ.isLoading ? (
          <StatSkeleton />
        ) : statsQ.isError ? (
          <ErrorState
            error={statsQ.error}
            title="Omset gagal dimuat"
            onRetry={() => void statsQ.refetch()}
          />
        ) : (
          <StatCard
            label={`Omset ${range} hari · WIB`}
            value={formatIDR(statsQ.data?.revenue.total ?? 0)}
            pill={change === null ? undefined : `${change > 0 ? "+" : ""}${change}% vs lalu`}
            spark={trend.map((point) => point.value)}
          />
        )}
        {dashboardQ.isLoading ? (
          <StatSkeleton />
        ) : dashboardQ.isError ? (
          <ErrorState
            error={dashboardQ.error}
            title="Booking gagal dimuat"
            onRetry={() => void dashboardQ.refetch()}
          />
        ) : (
          <StatCard
            label="Booking hari ini"
            value={dashboard?.counts.today ?? 0}
            pill={`${dashboard?.counts.today_paid ?? 0} lunas`}
          />
        )}
        {dashboardQ.isLoading ? (
          <StatSkeleton />
        ) : dashboardQ.isError ? (
          <ErrorState
            error={dashboardQ.error}
            title="Antrean gagal dimuat"
            onRetry={() => void dashboardQ.refetch()}
          />
        ) : (
          <StatCard
            label="Perlu tindakan"
            value={
              (dashboard?.counts.pending ?? 0) +
              (dashboard?.counts.expiring ?? 0) +
              (dashboard?.counts.checkin ?? 0)
            }
            pill="lihat antrean"
            pillTone="info"
          />
        )}
        {statsQ.isLoading ? (
          <StatSkeleton />
        ) : statsQ.isError ? (
          <ErrorState
            error={statsQ.error}
            title="Okupansi gagal dimuat"
            onRetry={() => void statsQ.refetch()}
          />
        ) : (
          <StatCard
            label={`Okupansi ${range} hari · WIB`}
            value={`${statsQ.data?.occupancy.percent ?? 0}%`}
            pill={`${statsQ.data?.occupancy.booked ?? 0}/${statsQ.data?.occupancy.capacity ?? 0} slot`}
          />
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <BookingList
          title="Jadwal hari ini"
          description="Urutan berdasarkan waktu mulai"
          items={dashboard?.schedule ?? []}
          total={dashboard?.counts.today ?? 0}
          loading={dashboardQ.isLoading}
          failed={dashboardQ.isError}
          retry={() => void dashboardQ.refetch()}
          timezone={timezone}
        />
        <BookingList
          title="Perlu tindakan"
          description="Hold hampir habis, pembayaran, dan check-in"
          items={dashboard?.queue ?? []}
          total={
            (dashboard?.counts.pending ?? 0) +
            (dashboard?.counts.expiring ?? 0) +
            (dashboard?.counts.checkin ?? 0)
          }
          loading={dashboardQ.isLoading}
          failed={dashboardQ.isError}
          retry={() => void dashboardQ.refetch()}
          timezone={timezone}
          queue
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-8">
          <Card.Header
            className="border-0 px-0 pt-0 pb-4"
            title="Tren omset"
            action={
              <SegmentedControl<Range>
                ariaLabel="Rentang tren dan KPI"
                value={range}
                onChange={setRange}
                options={[
                  { value: "7", label: "7 hari" },
                  { value: "30", label: "30 hari" },
                ]}
              />
            }
          />
          <p className="mb-4 text-[12px] text-inkSecondary dark:text-darkSecondary">
            {range} hari terakhir termasuk hari ini · WIB
          </p>
          {statsQ.isLoading ? (
            <LoadingState />
          ) : statsQ.isError ? (
            <ErrorState error={statsQ.error} onRetry={() => void statsQ.refetch()} />
          ) : trend.length === 0 ? (
            <EmptyMessage>Belum ada data omset.</EmptyMessage>
          ) : (
            <LineChart series={[{ name: "Omset", data: trend }]} height={220} showGrid />
          )}
        </Card>
        <Card className="p-6 lg:col-span-4">
          <Card.Header
            className="border-0 px-0 pt-0 pb-4"
            title="Okupansi resource"
            meta="7 hari terakhir"
          />
          {slotsQ.isLoading || dashboardQ.isLoading || resourcesQ.isLoading ? (
            <LoadingState />
          ) : slotsQ.isError || dashboardQ.isError || resourcesQ.isError ? (
            <ErrorState
              onRetry={() => {
                void dashboardQ.refetch();
                void slotsQ.refetch();
                void resourcesQ.refetch();
              }}
            />
          ) : perResource.length === 0 ? (
            <EmptyMessage>Belum ada slot dalam 7 hari terakhir.</EmptyMessage>
          ) : (
            <ul className="space-y-4">
              {perResource.map((resource) => (
                <li key={resource.id}>
                  <div className="flex justify-between gap-3 text-[13px]">
                    <span className="truncate font-medium text-inkPrimary dark:text-darkInk">
                      {resource.name}
                    </span>
                    <span className="font-tabular text-inkSecondary dark:text-darkSecondary">
                      {resource.percent}% · {resource.booked}/{resource.total}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-subtle dark:bg-darkSubtle">
                    <div
                      className="h-full rounded-full bg-[var(--chart-1)]"
                      style={{ width: `${Math.max(0, Math.min(100, resource.percent))}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <Card className="p-6">
        <Card.Header
          className="border-0 px-0 pt-0 pb-4"
          title="Okupansi per jam"
          meta="7 hari terakhir · zona waktu bisnis"
        />
        {slotsQ.isLoading || dashboardQ.isLoading ? (
          <LoadingState />
        ) : slotsQ.isError || dashboardQ.isError ? (
          <ErrorState
            onRetry={() => {
              void dashboardQ.refetch();
              void slotsQ.refetch();
            }}
          />
        ) : heat.rows.length === 0 ? (
          <EmptyMessage>Belum ada slot dalam 7 hari terakhir.</EmptyMessage>
        ) : (
          <OccupancyHeatmap cells={heat.cells} rows={heat.rows} cols={heat.cols} />
        )}
      </Card>
    </div>
  );
}

function EmptyMessage({ children }: { children: string }) {
  return <EmptyState title={children} />;
}

function BookingList({
  title,
  description,
  items,
  total,
  loading,
  failed,
  retry,
  timezone,
  queue = false,
}: {
  title: string;
  description: string;
  items: Booking[];
  total: number;
  loading: boolean;
  failed: boolean;
  retry: () => void;
  timezone: string;
  queue?: boolean;
}) {
  return (
    <Card className="p-6 flex flex-col">
      <Card.Header
        className="flex-wrap border-0 px-0 pt-0 pb-4"
        title={title}
        action={
          <Link
            to={queue ? "/bookings" : "/calendar"}
            className={buttonClass({ variant: "ghost", size: "sm", className: "min-h-11 -mr-2" })}
          >
            {queue ? "Lihat semua booking" : "Lihat jadwal"}
            <IconArrowUpRight size={14} aria-hidden="true" />
          </Link>
        }
      />
      <p className="-mt-2 mb-3 text-[12px] text-inkSecondary dark:text-darkSecondary">
        {description}
        {!failed && !loading ? ` · ${total} booking` : ""}
      </p>
      <div className="flex-1">
        {loading ? (
          <LoadingState />
        ) : failed ? (
          <ErrorState onRetry={retry} />
        ) : items.length === 0 ? (
          <EmptyMessage>
            {queue ? "Tidak ada booking yang perlu tindakan." : "Belum ada jadwal hari ini."}
          </EmptyMessage>
        ) : (
          <ul className="divide-y divide-hairline dark:divide-darkHairline">
            {items.map((booking) => {
              const badge = bookingBadge(booking, queue);
              return (
                <li key={booking.id}>
                  <Link
                    to="/bookings/$id"
                    params={{ id: booking.id }}
                    className="flex items-center gap-3 py-3 hover:bg-subtle/60 dark:hover:bg-darkSubtle/60"
                  >
                    <span className="w-12 shrink-0 text-[13px] font-semibold font-tabular text-inkPrimary dark:text-darkInk">
                      {timeLabel(booking.start_at, timezone)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-inkPrimary dark:text-darkInk">
                        {booking.customer_name || "Pelanggan"}
                      </span>
                      <span className="block truncate text-[12px] text-inkSecondary dark:text-darkSecondary">
                        {booking.resource_name || "Resource"}
                        {queue && booking.start_at
                          ? ` · ${dateLabel(booking.start_at, timezone)}`
                          : ""}
                      </span>
                    </span>
                    <Badge tone={badge.tone}>{badge.label}</Badge>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}
