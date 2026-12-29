import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import * as React from "react";
import { fetchResources } from "@/features/bookings/service";
import type { BookingStatus } from "@/features/bookings/types";
import { WebsiteReadinessCard } from "@/features/content/WebsiteReadiness";
import { fetchOnboardingStatus } from "@/features/onboarding/service";
import { fetchTenantSettings } from "@/features/settings/service";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatIDR, formatTime } from "@/lib/format";
import { Badge, type BadgeTone } from "@/shared/Badge";
import { Banner } from "@/shared/Banner";
import { buttonClass } from "@/shared/Button";
import { Card } from "@/shared/Card";
import type { HeatCell, Point } from "@/shared/chart";
import { LineChart, OccupancyHeatmap } from "@/shared/chart";
import { IconInbox } from "@/shared/icons";
import { SegmentedControl } from "@/shared/SegmentedControl";
import { StatCard } from "@/shared/StatCard";
import { ErrorState, StatSkeleton } from "@/shared/States";

interface Booking {
  id: string;
  status: BookingStatus;
  total: number;
  customer_name?: string | null;
  start_at?: string | null;
  resource_name?: string | null;
  resource_id?: string | null;
  hold_expires_at?: string | null;
}

interface Site {
  id: string;
  name: string;
  is_primary?: boolean;
}

interface Slot {
  id: string;
  resource_id: string;
  start_at: string;
  cap_total: number;
  cap_booked: number;
  status?: string;
}

interface TenantStats {
  revenue: { total: number; today: number };
  occupancy: { percent: number; booked: number; capacity: number };
  bookings: { total: number; paid: number; pending: number; held: number };
  trend: { label: string; revenue: number; bookings: number }[];
}

type Range = "7" | "30";

const DAY_NAMES = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const OPEN_HOURS = [8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21];

function dayStart(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function isToday(iso?: string | null): boolean {
  return !!iso && dayKey(new Date(iso)) === dayKey(new Date());
}

/** Menit tersisa sampai hold kedaluwarsa; null bila tidak relevan. */
function holdMinutesLeft(iso?: string | null): number | null {
  if (!iso) return null;
  const diff = new Date(iso).getTime() - Date.now();
  if (Number.isNaN(diff)) return null;
  return Math.round(diff / 60_000);
}

async function fetchList<T>(url: string): Promise<T[]> {
  const res = await api.get(url);
  const data = res.data as T[] | { items?: T[] } | null;
  return Array.isArray(data) ? data : (data?.items ?? []);
}

function windowRange(days: number): { from: string; to: string } {
  const start = dayStart(new Date());
  start.setDate(start.getDate() - days * 2);

  const end = dayStart(new Date());
  end.setDate(end.getDate() + 1);

  return { from: start.toISOString(), to: end.toISOString() };
}

function greetingLabel(): string {
  const hour = new Date().getHours();
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 18) return "Selamat sore";
  return "Selamat malam";
}

function displayNameFromEmail(email?: string): string {
  if (!email) return "Owner";
  const local = email.split("@")[0] ?? "";
  const words = local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1));
  return words.join(" ") || "Owner";
}

function ResourceRing({ name, booked, total }: { name: string; booked: number; total: number }) {
  const pct = total > 0 ? Math.round((booked / total) * 100) : 0;
  const size = 46;
  const stroke = 4;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = (Math.max(0, Math.min(100, pct)) / 100) * c;
  const color =
    pct >= 70
      ? "var(--status-ok-fg)"
      : pct >= 35
        ? "var(--color-tealAccent)"
        : "var(--status-warn-fg)";

  return (
    <div className="flex items-center gap-3 rounded-[14px] border border-hairline dark:border-darkHairline bg-canvas/60 dark:bg-darkCanvas/60 p-2.5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--color-hairline)"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeDasharray={`${dash} ${c - dash}`}
            strokeLinecap="round"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-[10px] font-semibold font-tabular text-inkPrimary dark:text-darkInk">
          {pct}%
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium text-inkPrimary dark:text-darkInk">{name}</p>
        <p className="mt-0.5 text-[12px] font-tabular text-inkSecondary dark:text-darkSecondary">
          {booked}/{total} terisi
        </p>
      </div>
    </div>
  );
}

export default function OwnerOverviewPage() {
  const { user } = useAuth();
  const [range, setRange] = React.useState<Range>("7");
  const days = Number(range);
  const win = React.useMemo(() => windowRange(days), [days]);

  const tenantQ = useQuery({
    queryKey: ["overview-tenant"],
    queryFn: fetchTenantSettings,
    staleTime: 5 * 60_000,
  });
  const sitesQ = useQuery({
    queryKey: ["overview-sites"],
    queryFn: () => fetchList<Site>("/api/tenant/v1/sites"),
  });
  const resourcesQ = useQuery({
    queryKey: ["overview-resources"],
    queryFn: fetchResources,
  });
  const statsQ = useQuery({
    queryKey: ["overview-stats", days],
    queryFn: async () => {
      const from = dayStart(new Date());
      from.setDate(from.getDate() - (days - 1));
      const res = await api.get("/api/tenant/v1/stats", {
        params: { from: from.toISOString(), granularity: "day" },
      });
      return res.data as TenantStats;
    },
  });
  const prevStatsQ = useQuery({
    queryKey: ["overview-stats-prev", days],
    queryFn: async () => {
      const to = dayStart(new Date());
      to.setDate(to.getDate() - days);
      const from = new Date(to);
      from.setDate(from.getDate() - (days - 1));
      const res = await api.get("/api/tenant/v1/stats", {
        params: { from: from.toISOString(), to: to.toISOString(), granularity: "day" },
      });
      return res.data as TenantStats;
    },
  });
  const booksQ = useQuery({
    queryKey: ["overview-bookings", win.from, win.to],
    queryFn: () =>
      fetchList<Booking>(
        `/api/tenant/v1/bookings?limit=200&from=${encodeURIComponent(win.from)}&to=${encodeURIComponent(win.to)}`,
      ),
  });
  const slotsQ = useQuery({
    queryKey: ["overview-slots", win.from, win.to],
    queryFn: () =>
      fetchList<Slot>(
        `/api/tenant/v1/slots?from=${encodeURIComponent(win.from)}&to=${encodeURIComponent(win.to)}`,
      ),
  });
  const onboardingQ = useQuery({
    queryKey: ["onboarding"],
    queryFn: fetchOnboardingStatus,
  });

  const sites = sitesQ.data ?? [];
  const resources = resourcesQ.data ?? [];
  const stats = statsQ.data;
  const bookings = booksQ.data ?? [];
  const slots = slotsQ.data ?? [];

  const loading = sitesQ.isLoading || statsQ.isLoading || booksQ.isLoading || slotsQ.isLoading;
  const failed = sitesQ.isError || statsQ.isError || booksQ.isError || slotsQ.isError;

  const trend = React.useMemo<Point[]>(
    () =>
      (stats?.trend ?? []).map((t) => ({
        label: new Date(t.label).toLocaleDateString("id-ID", { day: "numeric", month: "short" }),
        value: t.revenue,
      })),
    [stats],
  );

  const revenue = stats?.revenue.total ?? 0;
  const transactions = stats?.bookings.paid ?? 0;
  const prevRevenue = prevStatsQ.data?.revenue.total ?? 0;
  const deltaPct =
    prevRevenue > 0 ? Math.round(((revenue - prevRevenue) / prevRevenue) * 100) : null;

  const today = React.useMemo(
    () =>
      bookings
        .filter((b) => isToday(b.start_at))
        .sort((a, b) => String(a.start_at).localeCompare(String(b.start_at))),
    [bookings],
  );
  const todayPaid = today.filter((b) => b.status === "paid" || b.status === "checked_in").length;
  const awaitingToday = (stats?.bookings.pending ?? 0) + (stats?.bookings.held ?? 0);

  const booked = stats?.occupancy.booked ?? 0;
  const capacity = stats?.occupancy.capacity ?? 0;
  const occupancySlot = stats?.occupancy.percent ?? 0;

  /* ---------- antrian tindakan ---------- */
  const queue = React.useMemo(() => {
    type Item = { booking: Booking; kind: "expiring" | "pending" | "checkin"; sort: number };
    const items: Item[] = [];
    for (const b of bookings) {
      const mins = holdMinutesLeft(b.hold_expires_at);
      if (b.status === "held" && mins !== null && mins <= 30) {
        items.push({ booking: b, kind: "expiring", sort: mins });
      } else if (b.status === "pending") {
        items.push({ booking: b, kind: "pending", sort: 10_000 });
      } else if (b.status === "paid" && isToday(b.start_at)) {
        items.push({ booking: b, kind: "checkin", sort: 20_000 });
      }
    }
    return items.sort((a, b) => a.sort - b.sort).slice(0, 5);
  }, [bookings]);

  /* ---------- heatmap: jam × 7 hari terakhir ---------- */
  const heat = React.useMemo(() => {
    const cols: string[] = [];
    const keys: string[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      keys.push(dayKey(d));
      cols.push(`${DAY_NAMES[d.getDay()]} ${d.getDate()}`);
    }

    const agg = new Map<string, { booked: number; total: number }>();
    for (const s of slots) {
      if (s.status === "closed") continue;
      const at = new Date(s.start_at);
      const col = keys.indexOf(dayKey(at));
      if (col < 0) continue;
      const key = `${at.getHours()}|${col}`;
      const cur = agg.get(key) ?? { booked: 0, total: 0 };
      cur.booked += s.cap_booked ?? 0;
      cur.total += s.cap_total ?? 0;
      agg.set(key, cur);
    }

    const cells: HeatCell[] = [];
    for (const h of OPEN_HOURS) {
      for (let c = 0; c < keys.length; c += 1) {
        const hit = agg.get(`${h}|${c}`);
        cells.push({
          row: String(h).padStart(2, "0"),
          col: cols[c] ?? "",
          value: hit?.booked ?? 0,
          max: hit?.total ?? 0,
        });
      }
    }
    return { cells, rows: OPEN_HOURS.map((h) => String(h).padStart(2, "0")), cols };
  }, [slots]);

  /* ---------- okupansi per resource (nama asli dari resources endpoint) ---------- */
  const perResource = React.useMemo(() => {
    const agg = new Map<string, { booked: number; total: number }>();
    for (const s of slots) {
      if (s.status === "closed") continue;
      const cur = agg.get(s.resource_id) ?? { booked: 0, total: 0 };
      cur.booked += s.cap_booked ?? 0;
      cur.total += s.cap_total ?? 0;
      agg.set(s.resource_id, cur);
    }
    const nameOf = new Map<string, string>();
    for (const r of resources) nameOf.set(r.id, r.name);
    for (const b of bookings) {
      if (b.resource_id && b.resource_name && !nameOf.has(b.resource_id)) {
        nameOf.set(b.resource_id, b.resource_name);
      }
    }
    return [...agg.entries()]
      .map(([id, v]) => ({
        id,
        name: nameOf.get(id) ?? `Resource ${id.slice(0, 6)}`,
        booked: v.booked,
        total: v.total,
        pct: v.total > 0 ? v.booked / v.total : 0,
      }))
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 6);
  }, [slots, bookings, resources]);

  const sources = [sitesQ, resourcesQ, statsQ, booksQ, slotsQ];
  const tenant = tenantQ.data;
  const userName = displayNameFromEmail(user?.email);
  const todayLabel = React.useMemo(
    () =>
      new Date().toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
    [],
  );

  const metaParts = [
    tenant?.name ?? null,
    sites.length > 0 ? `${sites.length} cabang` : null,
    todayLabel,
  ].filter(Boolean);

  const revenueSpark = React.useMemo(() => {
    const series = (stats?.trend ?? []).map((t) => t.revenue);
    return series.slice(-7);
  }, [stats]);

  const bookingSpark = React.useMemo(() => {
    const counts = new Array(7).fill(0) as number[];
    const keys: string[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      keys.push(dayKey(d));
    }
    for (const b of bookings) {
      const idx = b.start_at ? keys.indexOf(dayKey(new Date(b.start_at))) : -1;
      if (idx >= 0) counts[idx] += 1;
    }
    return counts;
  }, [bookings]);

  const occupancySpark = React.useMemo(() => {
    const out: number[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const day = new Date();
      day.setDate(day.getDate() - i);
      const key = dayKey(day);
      const daySlots = slots.filter(
        (s) => s.status !== "closed" && dayKey(new Date(s.start_at)) === key,
      );
      const cap = daySlots.reduce((sum, s) => sum + s.cap_total, 0);
      const bk = daySlots.reduce((sum, s) => sum + s.cap_booked, 0);
      out.push(cap > 0 ? Math.round((bk / cap) * 100) : 0);
    }
    return out;
  }, [slots]);

  const pendingSpark = React.useMemo(() => {
    const out: number[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const day = new Date();
      day.setDate(day.getDate() - i);
      const key = dayKey(day);
      out.push(
        bookings.filter(
          (b) =>
            (b.status === "pending" || b.status === "held") &&
            b.start_at &&
            dayKey(new Date(b.start_at)) === key,
        ).length,
      );
    }
    return out;
  }, [bookings]);

  return (
    <div className="animate-page space-y-6">
      {/* Header: judul halaman kova (26px bold) + aksi kanan */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate text-[26px] font-bold leading-tight tracking-[-0.025em] text-inkPrimary dark:text-darkInk">
            {greetingLabel()}, {userName}
          </h1>
          <p className="mt-1 text-[13px] text-inkSecondary dark:text-darkSecondary">
            {metaParts.join(" · ")}
          </p>
        </div>

        <SegmentedControl<Range>
          ariaLabel="Rentang waktu"
          value={range}
          onChange={setRange}
          options={[
            { value: "7", label: "7 hari" },
            { value: "30", label: "30 hari" },
          ]}
        />
      </div>

      {failed ? (
        <ErrorState onRetry={() => void Promise.all(sources.map((q) => q.refetch()))} />
      ) : null}

      <SetupBanner status={onboardingQ.data} />

      <WebsiteReadinessCard />

      {/* Empat KPI: grid sm 2 / xl 4, gap-4, sparkline */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <StatSkeleton key={i} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={`Omset ${days} hari`}
            value={formatIDR(revenue)}
            pill={
              deltaPct !== null
                ? `${deltaPct > 0 ? "+" : ""}${deltaPct}%`
                : days === 7
                  ? "+7d"
                  : `+${days}d`
            }
            pillTone="sage"
            spark={revenueSpark}
            sparkColor="var(--color-tealAccent)"
          />
          <StatCard
            label="Booking hari ini"
            value={today.length}
            pill={`${todayPaid} lunas`}
            pillTone="lime"
            spark={bookingSpark}
            sparkColor="var(--color-limeAccent)"
          />
          <StatCard
            label="Pending Approval"
            value={awaitingToday}
            pill={awaitingToday > 0 ? "perlu aksi" : "aman"}
            pillTone={awaitingToday > 0 ? "info" : "neutral"}
            spark={pendingSpark}
            sparkColor="var(--color-periwinkle)"
          />
          <StatCard
            label="Okupansi slot"
            value={`${booked}/${capacity}`}
            pill={`${occupancySlot}% util`}
            pillTone="neutral"
            spark={occupancySpark}
            sparkColor="var(--color-softMint)"
          />
        </div>
      )}

      {/* Grid bento 12 kolom, gap-5 */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        <Card className="flex flex-col lg:col-span-8">
          <Card.Header
            title="Tren omset"
            action={
              <div className="hidden items-center gap-4 text-[12px] sm:flex">
                <span className="text-inkSecondary dark:text-darkSecondary">
                  Transaksi{" "}
                  <strong className="font-semibold font-tabular text-inkPrimary dark:text-darkInk">
                    {loading ? "—" : transactions}
                  </strong>
                </span>
                <span className="text-inkSecondary dark:text-darkSecondary">
                  Rata-rata{" "}
                  <strong className="font-semibold font-tabular text-inkPrimary dark:text-darkInk">
                    {loading || transactions === 0
                      ? "—"
                      : formatIDR(Math.round(revenue / transactions))}
                  </strong>
                </span>
              </div>
            }
          />
          <Card.Body className="flex-1">
            {loading ? (
              <div className="h-[220px] rounded-[14px] shimmer-bg" />
            ) : (
              <LineChart series={[{ name: "Omset", data: trend }]} height={220} showGrid />
            )}
          </Card.Body>
        </Card>

        <ActionQueue items={queue} loading={loading} />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <Card.Header title="Okupansi per jam" meta="7 hari terakhir" />
          <Card.Body>
            {slotsQ.isLoading ? (
              <div className="h-[240px] rounded-[14px] shimmer-bg" />
            ) : slots.length === 0 ? (
              <p className="text-[12px] text-inkSecondary dark:text-darkSecondary">
                Belum ada slot.
              </p>
            ) : (
              <OccupancyHeatmap cells={heat.cells} rows={heat.rows} cols={heat.cols} />
            )}
          </Card.Body>
        </Card>

        <Card className="lg:col-span-6">
          <Card.Header title="Okupansi per resource" meta={`${perResource.length} teratas`} />
          <Card.Body>
            {slotsQ.isLoading ? (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-16 rounded-[14px] shimmer-bg" />
                ))}
              </div>
            ) : perResource.length === 0 ? (
              <p className="text-[12px] text-inkSecondary dark:text-darkSecondary">
                Belum ada data resource.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {perResource.map((r) => (
                  <ResourceRing key={r.id} name={r.name} booked={r.booked} total={r.total} />
                ))}
              </div>
            )}
          </Card.Body>
        </Card>
      </div>
    </div>
  );
}

function ActionQueue({
  items,
  loading,
}: {
  items: { booking: Booking; kind: "expiring" | "pending" | "checkin" }[];
  loading: boolean;
}) {
  const meta: Record<string, { label: string; tone: BadgeTone }> = {
    expiring: { label: "Segera habis", tone: "danger" },
    pending: { label: "Menunggu", tone: "warn" },
    checkin: { label: "Check-in", tone: "info" },
  };

  return (
    <Card className="flex flex-col lg:col-span-4">
      <Card.Header
        title="Perlu tindakan"
        meta={items.length > 0 ? `${items.length} item` : undefined}
      />
      <Card.Body className="flex flex-1 flex-col p-0">
        {loading ? (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-10 rounded-[12px] shimmer-bg" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1.5 py-8 text-center">
            <span className="text-inkSecondary dark:text-darkSecondary">
              <IconInbox size={18} />
            </span>
            <p className="text-[12px] font-medium text-inkPrimary dark:text-darkInk">
              Tidak ada yang menunggu
            </p>
            <p className="text-[12px] text-inkSecondary dark:text-darkSecondary">
              Semua booking sudah tertangani.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-hairline dark:divide-darkHairline">
            {items.map(({ booking, kind }) => {
              const m = meta[kind];
              const mins = holdMinutesLeft(booking.hold_expires_at);
              return (
                <li key={booking.id}>
                  <Link
                    to="/bookings/$id"
                    params={{ id: booking.id }}
                    className="group flex items-center gap-3 py-3 transition-colors ease-soft hover:bg-subtle/60 dark:hover:bg-darkSubtle/60"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-medium text-inkPrimary dark:text-darkInk">
                        {booking.customer_name ?? "Pelanggan"}
                      </span>
                      <span className="block truncate text-[12px] font-tabular text-inkSecondary dark:text-darkSecondary">
                        {booking.resource_name ?? "—"}
                        {booking.start_at ? ` · ${formatTime(booking.start_at)}` : ""}
                        {kind === "expiring" && mins !== null
                          ? mins > 0
                            ? ` · ${mins} mnt lagi`
                            : " · kedaluwarsa"
                          : ""}
                      </span>
                    </span>
                    <Badge tone={m.tone} className="shrink-0">
                      {m.label}
                    </Badge>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card.Body>

      <div className="border-t border-hairline dark:border-darkHairline pt-4">
        <Link
          to="/bookings"
          className={buttonClass({ variant: "secondary", size: "sm", block: true })}
        >
          Lihat semua booking
        </Link>
      </div>
    </Card>
  );
}

/** Banner "Selesaikan setup" selama wizard onboarding belum tuntas. */
function SetupBanner({
  status,
}: {
  status: Awaited<ReturnType<typeof fetchOnboardingStatus>> | undefined;
}) {
  if (!status) return null;
  const c = status.checklist;
  const pending = [
    !c.resource ? "resource" : null,
    !c.slot ? "slot" : null,
    !c.payment ? "instruksi pembayaran" : null,
  ].filter(Boolean);
  if (status.step >= 4 && pending.length === 0) return null;
  if (pending.length === 0) return null;

  return (
    <Banner tone="info" title="Selesaikan setup venue Anda">
      <span>
        Tinggal {pending.join(", ")}.{" "}
        <Link to="/onboarding" className="font-medium underline underline-offset-2">
          Lanjutkan wizard
        </Link>
      </span>
    </Banner>
  );
}
