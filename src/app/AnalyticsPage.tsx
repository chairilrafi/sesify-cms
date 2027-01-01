import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import { STATUS_CHART_COLORS, STATUS_LABELS } from "@/features/bookings/BookingBadge";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatIDR } from "@/lib/format";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { BarChart } from "@/shared/chart/BarChart";
import { BarMeter } from "@/shared/chart/BarMeter";
import { DonutChart } from "@/shared/chart/DonutChart";
import { LineChart } from "@/shared/chart/LineChart";
import { type HeatCell, OccupancyHeatmap } from "@/shared/chart/OccupancyHeatmap";
import { DataTable } from "@/shared/DataTable";
import { DateRangePicker, type DateRangeValue, defaultDateRange } from "@/shared/DateRangePicker";
import { FilterDropdown } from "@/shared/FilterDropdown";
import { IconBuilding, IconChevronDown, IconDownload, IconPrinter } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { SegmentedControl } from "@/shared/SegmentedControl";
import { StatCard } from "@/shared/StatCard";
import { EmptyState, ErrorState, LoadingState, StatSkeleton } from "@/shared/States";
import { Tabs } from "@/shared/Tabs";
import { useToast } from "@/shared/Toast";

interface SiteItem {
  id: string;
  name: string;
}

interface AnalyticsDeltas {
  occupancy_pct: number | null;
  booked_pct: number | null;
  sessions_pct: number | null;
  revenue_pct: number | null;
}

interface AnalyticsSummary {
  avg_occupancy_pct: number;
  total_booked: number;
  total_capacity: number;
  total_sessions: number;
  total_revenue: number;
  peak_hour: string;
  peak_day: string;
  offpeak_hour: string;
  deltas: AnalyticsDeltas;
}

interface DailyTrendPoint {
  date: string;
  booked: number;
  capacity: number;
  fill_pct: number;
  revenue: number;
}

interface HourlyProfilePoint {
  hour: number;
  booked: number;
  capacity: number;
  fill_pct: number;
}

interface StatusBreakdown {
  paid: number;
  checked_in: number;
  pending: number;
  cancelled: number;
  no_show: number;
}

interface HeatmapCellRaw {
  dow: number;
  hour: number;
  booked: number;
  capacity: number;
  fill_pct: number;
}

interface ResourceUtil {
  resource_id: string;
  name: string;
  site_name: string;
  type: string;
  sessions: number;
  booked: number;
  capacity: number;
  fill_pct: number;
  revenue: number;
}

interface CoachPerf {
  instructor_id: string;
  name: string;
  is_active: boolean;
  sessions: number;
  substitute_sessions: number;
  booked: number;
  capacity: number;
  fill_pct: number;
  revenue: number;
}

interface AnalyticsResponse {
  range: { from: string; to: string };
  previous_range: { from: string; to: string };
  timezone: string;
  summary: AnalyticsSummary;
  daily_trend: DailyTrendPoint[];
  hourly_profile: HourlyProfilePoint[];
  status_breakdown: StatusBreakdown;
  heatmap: HeatmapCellRaw[];
  resources: ResourceUtil[];
  coaches: CoachPerf[];
}

type ExportType = "summary" | "resources" | "coaches" | "heatmap";

const DAY_LABELS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

const EXPORT_OPTIONS: { type: ExportType; label: string }[] = [
  { type: "summary", label: "Tren Harian (.csv)" },
  { type: "resources", label: "Utilisasi Resource (.csv)" },
  { type: "coaches", label: "Performa Coach (.csv)" },
  { type: "heatmap", label: "Heatmap Jam × Hari (.csv)" },
];

function shortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
}

function meterTone(pct: number): "ok" | "primary" | "warn" {
  if (pct >= 70) return "ok";
  if (pct >= 35) return "primary";
  return "warn";
}

function deltaPill(val: number | null): { pill?: string; pillTone?: "sage" | "neutral" } {
  if (val === null || val === undefined) return {};
  const sign = val > 0 ? "+" : "";
  return {
    pill: `${sign}${val}% vs lalu`,
    pillTone: val >= 0 ? "sage" : "neutral",
  };
}

export default function AnalyticsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isOwner = user?.role === "owner";

  const [range, setRange] = React.useState<DateRangeValue>(() => defaultDateRange());
  const [siteId, setSiteId] = React.useState("");
  const [activeTab, setActiveTab] = React.useState("overview");
  const [trendMode, setTrendMode] = React.useState<"occupancy" | "revenue">("occupancy");
  const [exportOpen, setExportOpen] = React.useState(false);
  const [exporting, setExporting] = React.useState(false);
  const exportRef = React.useRef<HTMLDivElement>(null);

  const from = range.from ?? "";
  const to = range.to ?? "";

  React.useEffect(() => {
    if (!exportOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExportOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [exportOpen]);

  const handleRangeChange = (next: DateRangeValue) => {
    if (!next.from && !next.to) {
      setRange(defaultDateRange());
      return;
    }
    setRange(next);
  };

  const sitesQ = useQuery({
    queryKey: ["analytics-sites"],
    queryFn: async () => {
      const res = await api.get("/api/tenant/v1/sites?limit=100");
      const data = res.data as { items?: SiteItem[] } | SiteItem[] | null;
      return Array.isArray(data) ? data : (data?.items ?? []);
    },
    enabled: isOwner,
  });

  const analyticsQ = useQuery({
    queryKey: ["stats-analytics", from, to, siteId],
    queryFn: async () => {
      const params = new URLSearchParams({ from, to });
      if (isOwner && siteId) params.set("site_id", siteId);
      const res = await api.get(`/api/tenant/v1/stats/analytics?${params.toString()}`);
      return res.data as AnalyticsResponse;
    },
    enabled: Boolean(from && to),
  });

  const handleExport = async (type: ExportType) => {
    setExportOpen(false);
    if (!from || !to) return;
    setExporting(true);
    try {
      const params = new URLSearchParams({ type, from, to });
      if (isOwner && siteId) params.set("site_id", siteId);
      const res = await api.get(`/api/tenant/v1/stats/analytics/export?${params.toString()}`, {
        responseType: "blob",
      });
      const blob = res.data as Blob;
      if (blob.type.includes("application/json")) {
        toast({
          title: "Gagal export CSV",
          description: "Server menolak permintaan.",
          tone: "danger",
        });
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `sesify-analytics-${type}-${from}-${to}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast({ title: "CSV berhasil diunduh", tone: "ok" });
    } catch {
      toast({
        title: "Gagal export CSV",
        description: "Periksa rentang tanggal (maksimal 90 hari) atau koneksi.",
        tone: "danger",
      });
    } finally {
      setExporting(false);
    }
  };

  const data = analyticsQ.data;

  const { heatRows, heatCells } = React.useMemo(() => {
    const raw = data?.heatmap ?? [];
    if (raw.length === 0) return { heatRows: [] as string[], heatCells: [] as HeatCell[] };
    let minH = 23;
    let maxH = 0;
    for (const c of raw) {
      if (c.hour < minH) minH = c.hour;
      if (c.hour > maxH) maxH = c.hour;
    }
    const startH = Math.min(minH, 7);
    const endH = Math.max(maxH, 21);
    const rows: string[] = [];
    for (let h = startH; h <= endH; h++) {
      rows.push(`${String(h).padStart(2, "0")}:00`);
    }
    const cells: HeatCell[] = raw.map((c) => ({
      row: `${String(c.hour).padStart(2, "0")}:00`,
      col: DAY_LABELS[c.dow - 1] ?? String(c.dow),
      value: c.booked,
      max: c.capacity,
    }));
    return { heatRows: rows, heatCells: cells };
  }, [data?.heatmap]);

  const trendSeries = React.useMemo(() => {
    const pts = data?.daily_trend ?? [];
    return [
      {
        name: trendMode === "occupancy" ? "Okupansi (%)" : "Omset (IDR)",
        color: "var(--chart-1)",
        data: pts.map((p) => ({
          label: shortDate(p.date),
          value: trendMode === "occupancy" ? p.fill_pct : p.revenue,
        })),
      },
    ];
  }, [data?.daily_trend, trendMode]);

  const statusSlices = React.useMemo(() => {
    const sb = data?.status_breakdown;
    if (!sb) return [];
    return [
      { label: STATUS_LABELS.paid, value: sb.paid, color: STATUS_CHART_COLORS.paid },
      {
        label: STATUS_LABELS.checked_in,
        value: sb.checked_in,
        color: STATUS_CHART_COLORS.checked_in,
      },
      { label: STATUS_LABELS.pending, value: sb.pending, color: STATUS_CHART_COLORS.pending },
      {
        label: STATUS_LABELS.cancelled,
        value: sb.cancelled,
        color: STATUS_CHART_COLORS.cancelled,
      },
      { label: STATUS_LABELS.no_show, value: sb.no_show, color: STATUS_CHART_COLORS.no_show },
    ].filter((s) => s.value > 0);
  }, [data?.status_breakdown]);

  const totalStatusBookings = statusSlices.reduce((sum, s) => sum + s.value, 0);

  const hourlyData = React.useMemo(
    () =>
      (data?.hourly_profile ?? []).map((h) => ({
        label: String(h.hour).padStart(2, "0"),
        value: h.fill_pct,
      })),
    [data?.hourly_profile],
  );

  const siteOptions = (sitesQ.data ?? []).map((s) => ({ value: s.id, label: s.name }));

  const occDelta = deltaPill(data?.summary.deltas?.occupancy_pct ?? null);
  const revDelta = deltaPill(data?.summary.deltas?.revenue_pct ?? null);
  const bookedDelta = deltaPill(data?.summary.deltas?.booked_pct ?? null);

  const overviewTab = (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <Card className="lg:col-span-8">
        <Card.Header
          title="Tren Harian"
          meta={trendMode === "occupancy" ? "Rata-rata okupansi (%)" : "Omset lunas (IDR)"}
          action={
            <div className="print:hidden">
              <SegmentedControl<"occupancy" | "revenue">
                ariaLabel="Mode grafik tren"
                value={trendMode}
                onChange={setTrendMode}
                options={[
                  { value: "occupancy", label: "Okupansi %" },
                  { value: "revenue", label: "Omset IDR" },
                ]}
              />
            </div>
          }
        />
        <Card.Body>
          {analyticsQ.isLoading ? (
            <LoadingState rows={4} />
          ) : (data?.daily_trend ?? []).length === 0 ? (
            <EmptyState
              title="Belum ada tren pada rentang ini"
              hint="Coba perpanjang rentang tanggal untuk melihat grafik tren harian."
            />
          ) : (
            <LineChart
              series={trendSeries}
              height={220}
              formatValue={(v) =>
                trendMode === "occupancy" ? `${Math.round(v)}%` : formatIDR(Math.round(v))
              }
            />
          )}
        </Card.Body>
      </Card>

      <Card className="flex flex-col lg:col-span-4">
        <Card.Header title="Status Booking" meta="Distribusi dalam rentang" />
        <Card.Body className="flex flex-1 items-center justify-center p-0">
          {analyticsQ.isLoading ? (
            <LoadingState rows={3} />
          ) : statusSlices.length === 0 ? (
            <EmptyState title="Belum ada booking" hint="Booking di rentang ini masih kosong." />
          ) : (
            <div className="flex justify-center py-4">
              <DonutChart
                slices={statusSlices}
                size={190}
                thickness={22}
                centerValue={String(totalStatusBookings)}
                centerLabel="booking"
              />
            </div>
          )}
        </Card.Body>
      </Card>
    </div>
  );

  const occupancyTab = (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <Card className="lg:col-span-8">
        <Card.Header
          title="Heatmap Okupansi (Hari × Jam)"
          meta="Hanya slot aktif · garis putus-putus = tidak ada jadwal"
        />
        <Card.Body>
          {analyticsQ.isLoading ? (
            <LoadingState rows={4} />
          ) : heatCells.length === 0 ? (
            <EmptyState
              title="Belum ada jadwal pada rentang ini"
              hint="Coba perpanjang rentang ke 30 atau 90 hari untuk melihat pola jam ramai."
            />
          ) : (
            <OccupancyHeatmap
              cells={heatCells}
              rows={heatRows}
              cols={DAY_LABELS}
              rowLabel="Jam lokal tenant"
            />
          )}
        </Card.Body>
      </Card>

      <Card className="lg:col-span-4">
        <Card.Header title="Profil Jam Ramai" meta="Rata-rata okupansi per jam (%)" />
        <Card.Body>
          {analyticsQ.isLoading ? (
            <LoadingState rows={4} />
          ) : hourlyData.length === 0 ? (
            <EmptyState title="Belum ada data jam" hint="Tambahkan slot untuk melihat profil." />
          ) : (
            <BarChart data={hourlyData} height={240} formatValue={(v) => `${Math.round(v)}%`} />
          )}
        </Card.Body>
      </Card>
    </div>
  );

  const resourceTab = (
    <Card>
      <Card.Header
        title="Utilisasi Resource (Court / Room / Kelas)"
        meta="Diurutkan dari okupansi tertinggi"
      />
      <Card.Body>
        {analyticsQ.isLoading ? (
          <LoadingState rows={4} />
        ) : (data?.resources ?? []).length === 0 ? (
          <EmptyState
            title="Belum ada data resource"
            hint="Tambahkan resource dan slot agar utilisasi tampil di sini."
          />
        ) : (
          <div className="space-y-4">
            {(data?.resources ?? []).map((r) => (
              <div key={r.resource_id} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-semibold text-inkPrimary dark:text-darkInk">
                      {r.name}
                    </span>
                    <Badge tone="neutral" dot={false}>
                      {r.type}
                    </Badge>
                    <span className="hidden truncate text-inkSecondary dark:text-darkSecondary sm:inline">
                      {r.site_name}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-tabular text-inkSecondary dark:text-darkSecondary">
                    <span>
                      {r.booked}/{r.capacity} ({r.sessions} sesi)
                    </span>
                    <span className="font-semibold text-inkPrimary dark:text-darkInk">
                      {formatIDR(r.revenue)}
                    </span>
                  </div>
                </div>
                <BarMeter value={r.fill_pct} max={100} tone={meterTone(r.fill_pct)} />
              </div>
            ))}
          </div>
        )}
      </Card.Body>
    </Card>
  );

  const coachTab = (
    <Card>
      <Card.Header
        title="Performa Coach / Instruktur"
        meta="Sesi pengganti (substitute) dikreditkan ke coach yang mengajar"
      />
      <Card.Body className="p-0">
        {analyticsQ.isLoading ? (
          <div className="p-4">
            <LoadingState rows={3} />
          </div>
        ) : (data?.coaches ?? []).length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="Belum ada data instruktur"
              hint="Assign instruktur ke jadwal di halaman Kalender untuk melacak performanya."
            />
          </div>
        ) : (
          <DataTable<CoachPerf>
            getRowId={(c) => c.instructor_id}
            rows={data?.coaches ?? []}
            columns={[
              {
                key: "name",
                header: "Coach",
                cell: (c) => (
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-inkPrimary dark:text-darkInk">
                      {c.name}
                    </span>
                    {!c.is_active ? (
                      <Badge tone="neutral" dot={false}>
                        Nonaktif
                      </Badge>
                    ) : null}
                  </div>
                ),
              },
              {
                key: "sessions",
                header: "Sesi",
                align: "right",
                cell: (c) => (
                  <div className="inline-flex items-center gap-1.5 font-tabular">
                    <span>{c.sessions}</span>
                    {c.substitute_sessions > 0 ? (
                      <Badge tone="warn" dot={false}>
                        +{c.substitute_sessions} ganti
                      </Badge>
                    ) : null}
                  </div>
                ),
              },
              {
                key: "participants",
                header: "Peserta",
                align: "right",
                cell: (c) => (
                  <span className="font-tabular text-inkSecondary dark:text-darkSecondary">
                    {c.booked} / {c.capacity}
                  </span>
                ),
              },
              {
                key: "fill",
                header: "Okupansi",
                className: "min-w-[140px]",
                cell: (c) => <BarMeter value={c.fill_pct} max={100} tone={meterTone(c.fill_pct)} />,
              },
              {
                key: "revenue",
                header: "Omset",
                align: "right",
                cell: (c) => (
                  <span className="font-tabular font-semibold text-inkPrimary dark:text-darkInk">
                    {formatIDR(c.revenue)}
                  </span>
                ),
              },
            ]}
          />
        )}
      </Card.Body>
    </Card>
  );

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Analitik Okupansi & Coach"
        description={
          data
            ? `Rentang ${data.range.from} s.d. ${data.range.to} (vs ${data.previous_range.from} – ${data.previous_range.to}) · ${data.timezone}`
            : "Pantau tren okupansi, jam ramai vs sepi, utilisasi resource, dan performa instruktur."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {isOwner ? (
              <FilterDropdown
                value={siteId}
                onChange={setSiteId}
                options={siteOptions}
                placeholder="Semua cabang"
                icon={<IconBuilding size={14} />}
                ariaLabel="Filter cabang"
                className="[&>button]:h-auto [&>button]:py-2 [&>button]:text-[12.5px] [&>button]:font-medium [&>button]:bg-surface dark:[&>button]:bg-darkCard [&>button]:border-hairline dark:[&>button]:border-darkHairline [&>button]:hover:border-inkMuted [&>button]:shadow-card"
              />
            ) : null}
            <DateRangePicker from={range.from} to={range.to} onChange={handleRangeChange} />
            <div ref={exportRef} className="relative">
              <Button
                size="sm"
                variant="outline"
                disabled={exporting || !data}
                leadingIcon={<IconDownload size={14} />}
                trailingIcon={<IconChevronDown size={13} />}
                onClick={() => setExportOpen((v) => !v)}
                className="h-auto py-2 px-3.5 text-[12.5px] font-medium bg-surface dark:bg-darkCard border border-hairline dark:border-darkHairline hover:border-inkMuted shadow-card"
              >
                {exporting ? "Export…" : "Export"}
              </Button>
              {exportOpen ? (
                <div className="animate-pop absolute right-0 top-[calc(100%+6px)] z-50 w-56 rounded-[16px] border border-hairline bg-surface p-1.5 shadow-popover dark:border-darkHairline dark:bg-darkCard">
                  {EXPORT_OPTIONS.map((opt) => (
                    <button
                      key={opt.type}
                      type="button"
                      onClick={() => void handleExport(opt.type)}
                      className="flex w-full items-center gap-2 rounded-[10px] px-2.5 py-2 text-left text-[12px] text-inkPrimary transition hover:bg-subtle dark:text-darkInk dark:hover:bg-darkSubtle"
                    >
                      <IconDownload
                        size={13}
                        className="text-inkSecondary dark:text-darkSecondary"
                      />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                  <div className="my-1 border-t border-hairline dark:border-darkHairline" />
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      window.print();
                    }}
                    className="flex w-full items-center gap-2 rounded-[10px] px-2.5 py-2 text-left text-[12px] text-inkPrimary transition hover:bg-subtle dark:text-darkInk dark:hover:bg-darkSubtle"
                  >
                    <IconPrinter size={13} className="text-inkSecondary dark:text-darkSecondary" />
                    <span>Cetak / PDF</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        }
      />

      {analyticsQ.isError ? (
        <ErrorState error={analyticsQ.error} onRetry={() => void analyticsQ.refetch()} />
      ) : analyticsQ.isLoading || !data ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <StatSkeleton key={i} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Rata-rata Okupansi"
            value={`${data.summary.avg_occupancy_pct}%`}
            pill={occDelta.pill ?? `${data.summary.total_sessions} sesi`}
            pillTone={occDelta.pillTone}
          />
          <StatCard
            label="Total Omset"
            value={formatIDR(data.summary.total_revenue)}
            pill={revDelta.pill}
            pillTone={revDelta.pillTone}
          />
          <StatCard
            label="Terisi / Kapasitas"
            value={`${data.summary.total_booked} / ${data.summary.total_capacity}`}
            pill={bookedDelta.pill ?? `${data.summary.total_sessions} sesi`}
            pillTone={bookedDelta.pillTone}
          />
          <StatCard
            label="Peak Window"
            value={
              data.summary.peak_day && data.summary.peak_hour
                ? `${data.summary.peak_day} · ${data.summary.peak_hour}`
                : "—"
            }
            pill={data.summary.offpeak_hour ? `Sepi ${data.summary.offpeak_hour}` : undefined}
          />
        </div>
      )}

      <Tabs
        value={activeTab}
        onChange={setActiveTab}
        items={[
          { value: "overview", label: "Ringkasan", content: overviewTab },
          { value: "occupancy", label: "Okupansi & Jam", content: occupancyTab },
          { value: "resources", label: "Resource", content: resourceTab },
          { value: "coaches", label: "Coach", content: coachTab },
        ]}
      />
    </div>
  );
}
