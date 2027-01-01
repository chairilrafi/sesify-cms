import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { apiErrorMessage } from "@/features/content/service";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { LineChart } from "@/shared/chart/LineChart";
import { DataTable, type RowAction } from "@/shared/DataTable";
import { ConfirmDialog, Dialog } from "@/shared/Dialog";
import { Field, Input } from "@/shared/Input";
import {
  IconArrowLeft,
  IconCheck,
  IconChevronRight,
  IconClock,
  IconCopy,
  IconEdit,
  IconPlus,
  IconShield,
  IconTrash,
} from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { SegmentedControl } from "@/shared/SegmentedControl";
import { SidePanel } from "@/shared/SidePanel";
import { StatCard } from "@/shared/StatCard";
import { EmptyState, ErrorState, LoadingState, StatSkeleton } from "@/shared/States";
import { useToast } from "@/shared/Toast";

interface WebhookEndpoint {
  id: string;
  url: string;
  secret?: string;
  events: string[];
  is_active: boolean;
  created_at: string;
}

interface WebhookDelivery {
  id: string;
  endpoint_id: string;
  event_type: string;
  request_headers: Record<string, unknown>;
  payload: Record<string, unknown>;
  response_status?: number | null;
  response_headers: Record<string, unknown>;
  response_body: string;
  latency_ms: number;
  status: "pending" | "success" | "failed";
  attempts: number;
  last_error: string;
  created_at: string;
}

interface MetricsResponse {
  range: "24h" | "7d";
  summary: {
    total: number;
    success: number;
    failed: number;
    success_rate: number;
    avg_latency_ms: number;
    p95_latency_ms: number;
  };
  series: {
    bucket: string;
    total: number;
    success: number;
    failed: number;
    avg_latency_ms: number;
  }[];
}

const ALL_EVENTS = [
  { key: "booking.paid", label: "Booking dibayar / disetujui" },
  { key: "booking.cancelled", label: "Booking dibatalkan" },
  { key: "event.registered", label: "Peserta event mendaftar" },
  { key: "openmatch.joined", label: "Pemain gabung open match" },
];

function bucketLabel(iso: string, range: "24h" | "7d"): string {
  const d = new Date(iso);
  if (range === "7d") {
    return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
  }
  return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

function formatJsonBlock(value: unknown): string {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return "";
    try {
      return JSON.stringify(JSON.parse(trimmed), null, 2);
    } catch {
      return trimmed;
    }
  }
  try {
    return JSON.stringify(value ?? {}, null, 2);
  } catch {
    return String(value ?? "");
  }
}

export default function WebhooksPage() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const [range, setRange] = React.useState<"24h" | "7d">("24h");
  const [panelOpen, setPanelOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<WebhookEndpoint | null>(null);
  const [url, setUrl] = React.useState("");
  const [events, setEvents] = React.useState<string[]>(["booking.paid"]);
  const [isActive, setIsActive] = React.useState(true);
  const [secretModal, setSecretModal] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<WebhookEndpoint | null>(null);
  const [logsEndpoint, setLogsEndpoint] = React.useState<WebhookEndpoint | null>(null);
  const [inspectDelivery, setInspectDelivery] = React.useState<WebhookDelivery | null>(null);

  const metricsQ = useQuery({
    queryKey: ["webhook-metrics", range],
    queryFn: async () => {
      const res = await api.get(`/api/tenant/v1/webhooks/metrics?range=${range}`);
      return res.data as MetricsResponse;
    },
  });

  const endpointsQ = useQuery({
    queryKey: ["webhooks"],
    queryFn: async () => {
      const res = await api.get("/api/tenant/v1/webhooks");
      const data = res.data as { items?: WebhookEndpoint[] } | WebhookEndpoint[] | null;
      return Array.isArray(data) ? data : (data?.items ?? []);
    },
  });

  const deliveriesQ = useQuery({
    queryKey: ["webhook-deliveries", logsEndpoint?.id],
    queryFn: async () => {
      if (!logsEndpoint) return [];
      const res = await api.get(`/api/tenant/v1/webhooks/${logsEndpoint.id}/deliveries`);
      const data = res.data as { items?: WebhookDelivery[] } | WebhookDelivery[] | null;
      return Array.isArray(data) ? data : (data?.items ?? []);
    },
    enabled: Boolean(logsEndpoint),
  });

  const openCreate = () => {
    setEditing(null);
    setUrl("");
    setEvents(["booking.paid"]);
    setIsActive(true);
    setPanelOpen(true);
  };

  const openEdit = (ep: WebhookEndpoint) => {
    setEditing(ep);
    setUrl(ep.url);
    setEvents(ep.events);
    setIsActive(ep.is_active);
    setPanelOpen(true);
  };

  const toggleEvent = (key: string) => {
    setEvents((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const save = useMutation({
    mutationFn: async () => {
      if (editing) {
        const res = await api.put(`/api/tenant/v1/webhooks/${editing.id}`, {
          url: url.trim(),
          events,
          is_active: isActive,
        });
        return res.data as WebhookEndpoint;
      }
      const res = await api.post("/api/tenant/v1/webhooks", {
        url: url.trim(),
        events,
      });
      return res.data as WebhookEndpoint;
    },
    onSuccess: (ep) => {
      toast({ title: editing ? "Webhook diperbarui" : "Webhook dibuat", tone: "ok" });
      setPanelOpen(false);
      if (!editing && ep?.secret) {
        setSecretModal(ep.secret);
      }
      void qc.invalidateQueries({ queryKey: ["webhooks"] });
    },
    onError: (err) =>
      toast({
        title: "Gagal menyimpan webhook",
        description: apiErrorMessage(err, "Pastikan URL https valid dan bukan IP internal."),
        tone: "danger",
      }),
  });

  const rotate = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.post(`/api/tenant/v1/webhooks/${id}/rotate-secret`, {});
      return res.data as WebhookEndpoint;
    },
    onSuccess: (ep) => {
      if (ep?.secret) setSecretModal(ep.secret);
      toast({ title: "Secret dirotasi", tone: "ok" });
    },
    onError: () => toast({ title: "Gagal merotasi secret", tone: "danger" }),
  });

  const ping = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.post(`/api/tenant/v1/webhooks/${id}/test`, {});
      return res.data as WebhookDelivery;
    },
    onSuccess: (d) => {
      toast({
        title: d.status === "success" ? "Tes ping berhasil" : "Tes ping gagal",
        description: `${d.response_status ? `HTTP ${d.response_status} · ` : ""}${d.latency_ms} ms${d.last_error ? ` · ${d.last_error}` : ""}`,
        tone: d.status === "success" ? "ok" : "warn",
      });
      void qc.invalidateQueries({ queryKey: ["webhook-metrics"] });
      void qc.invalidateQueries({ queryKey: ["webhook-deliveries"] });
    },
    onError: (err) =>
      toast({
        title: "Tes ping gagal",
        description: apiErrorMessage(err, "Cek batas rate limit (10/menit)."),
        tone: "danger",
      }),
  });

  const retry = useMutation({
    mutationFn: async (deliveryId: string) => {
      const res = await api.post(`/api/tenant/v1/webhooks/deliveries/${deliveryId}/retry`, {});
      return res.data as WebhookDelivery;
    },
    onSuccess: (d) => {
      toast({
        title: d.status === "success" ? "Retry berhasil" : "Retry gagal",
        description: `${d.latency_ms} ms${d.last_error ? ` · ${d.last_error}` : ""}`,
        tone: d.status === "success" ? "ok" : "warn",
      });
      setInspectDelivery((prev) => (prev && prev.id === d.id ? d : prev));
      void qc.invalidateQueries({ queryKey: ["webhook-deliveries"] });
      void qc.invalidateQueries({ queryKey: ["webhook-metrics"] });
    },
    onError: (err) =>
      toast({
        title: "Retry gagal",
        description: apiErrorMessage(err, "Cek rate limit (20/menit)."),
        tone: "danger",
      }),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/api/tenant/v1/webhooks/${id}`);
    },
    onSuccess: () => {
      toast({ title: "Webhook dihapus", tone: "ok" });
      setDeleteTarget(null);
      void qc.invalidateQueries({ queryKey: ["webhooks"] });
      void qc.invalidateQueries({ queryKey: ["webhook-metrics"] });
    },
    onError: () => toast({ title: "Gagal menghapus webhook", tone: "danger" }),
  });

  const endpoints = endpointsQ.data ?? [];
  const metrics = metricsQ.data;
  const series = metrics?.series ?? [];
  const volumeSeries = [
    {
      name: "Success",
      color: "var(--status-ok-fg)",
      data: series.map((pt) => ({ label: bucketLabel(pt.bucket, range), value: pt.success })),
    },
    {
      name: "Failed",
      color: "var(--status-danger-fg)",
      dashed: true,
      data: series.map((pt) => ({ label: bucketLabel(pt.bucket, range), value: pt.failed })),
    },
  ];
  const latencySeries = [
    {
      name: "Avg Latency (ms)",
      color: "var(--color-tealAccent)",
      data: series.map((pt) => ({
        label: bucketLabel(pt.bucket, range),
        value: pt.avg_latency_ms,
      })),
    },
  ];

  const actionsFor = (ep: WebhookEndpoint): RowAction[] => [
    {
      label: "Tes Ping",
      icon: <IconClock size={14} />,
      onClick: () => ping.mutate(ep.id),
    },
    {
      label: "Rotate Secret",
      icon: <IconShield size={14} />,
      onClick: () => rotate.mutate(ep.id),
    },
    {
      label: "Ubah",
      icon: <IconEdit size={14} />,
      onClick: () => openEdit(ep),
    },
    {
      label: "Hapus",
      tone: "danger",
      icon: <IconTrash size={14} />,
      onClick: () => setDeleteTarget(ep),
    },
  ];

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Webhook"
        description="Kirim event real-time ke n8n, Zapier, bot WA, atau pintu pintar dengan HMAC-SHA256 & rate limit."
        actions={
          <div className="flex items-center gap-2">
            <SegmentedControl<"24h" | "7d">
              ariaLabel="Rentang waktu metrik webhook"
              value={range}
              onChange={setRange}
              options={[
                { value: "24h", label: "24 Jam" },
                { value: "7d", label: "7 Hari" },
              ]}
            />
            <Button size="sm" leadingIcon={<IconPlus size={14} />} onClick={openCreate}>
              Tambah Webhook
            </Button>
          </div>
        }
      />

      {metricsQ.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <StatSkeleton key={i} />
          ))}
        </div>
      ) : metricsQ.isError || !metrics ? (
        <ErrorState
          error={metricsQ.error}
          title="Statistik webhook gagal dimuat"
          onRetry={() => void metricsQ.refetch()}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total Request" value={metrics.summary.total} />
          <StatCard
            label="Success Rate"
            value={`${metrics.summary.success_rate.toFixed(1)}%`}
            pill={`${metrics.summary.success} ok`}
            pillTone="sage"
          />
          <StatCard label="Failed" value={metrics.summary.failed} />
          <StatCard
            label="Avg Latency"
            value={`${metrics.summary.avg_latency_ms} ms`}
            pill={`p95 ${metrics.summary.p95_latency_ms} ms`}
          />
        </div>
      )}

      {series.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <Card.Header title="Volume Request" meta="Success vs Failed" />
            <Card.Body>
              <LineChart series={volumeSeries} height={190} />
            </Card.Body>
          </Card>
          <Card>
            <Card.Header title="Latency Pengiriman" meta="Rata-rata milidetik (ms)" />
            <Card.Body>
              <LineChart
                series={latencySeries}
                height={190}
                formatValue={(v) => `${Math.round(v)} ms`}
              />
            </Card.Body>
          </Card>
        </div>
      ) : null}

      <Card>
        <Card.Header title="Endpoint Webhook" meta="Rate limit: 60 req/mnt per endpoint" />
        <Card.Body className="p-0">
          {endpointsQ.isLoading ? (
            <div className="p-4">
              <LoadingState rows={3} />
            </div>
          ) : endpointsQ.isError ? (
            <ErrorState error={endpointsQ.error} onRetry={() => void endpointsQ.refetch()} />
          ) : endpoints.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="Belum ada webhook endpoint"
                hint="Tambahkan endpoint https:// untuk mulai menerima event Sesify."
              />
            </div>
          ) : (
            <DataTable<WebhookEndpoint>
              getRowId={(ep) => ep.id}
              rows={endpoints}
              actions={actionsFor}
              onRowClick={setLogsEndpoint}
              columns={[
                {
                  key: "url",
                  header: "Endpoint URL",
                  cell: (ep) => (
                    <span className="font-mono text-xs text-inkPrimary dark:text-darkInk">
                      {ep.url}
                    </span>
                  ),
                },
                {
                  key: "events",
                  header: "Events",
                  cell: (ep) => (
                    <div className="flex flex-wrap gap-1">
                      {ep.events.map((ev) => (
                        <Badge key={ev} tone="neutral" dot={false}>
                          {ev}
                        </Badge>
                      ))}
                    </div>
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  cell: (ep) =>
                    ep.is_active ? (
                      <Badge tone="ok">Aktif</Badge>
                    ) : (
                      <Badge tone="neutral">Nonaktif</Badge>
                    ),
                },
              ]}
            />
          )}
        </Card.Body>
      </Card>

      {/* SidePanel Create / Edit */}
      <SidePanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        title={editing ? "Ubah Webhook" : "Tambah Webhook"}
        description="Gunakan URL https:// publik (IP privat & metadata diblokir otomatis)."
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button size="sm" variant="secondary" onClick={() => setPanelOpen(false)}>
              Batal
            </Button>
            <Button
              size="sm"
              disabled={save.isPending || !url.trim() || events.length === 0}
              loading={save.isPending}
              loadingLabel="Menyimpan"
              onClick={() => save.mutate()}
            >
              Simpan
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Field label="Target URL" required>
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://n8n.domainanda.com/webhook/sesify"
              className="font-mono text-xs"
            />
          </Field>
          <div className="space-y-2">
            <p className="text-[13px] font-medium text-inkPrimary dark:text-darkInk">Pilih Event</p>
            <div className="space-y-1.5">
              {ALL_EVENTS.map((ev) => {
                const checked = events.includes(ev.key);
                return (
                  <button
                    key={ev.key}
                    type="button"
                    aria-pressed={checked}
                    onClick={() => toggleEvent(ev.key)}
                    className="flex w-full items-center justify-between rounded-[12px] border border-hairline px-3 py-2 text-left text-xs transition hover:bg-subtle/60 dark:border-darkHairline dark:hover:bg-darkSubtle/50"
                  >
                    <span>
                      <span className="font-mono font-semibold">{ev.key}</span>
                      <span className="ml-2 text-inkSecondary dark:text-darkSecondary">
                        {ev.label}
                      </span>
                    </span>
                    {checked ? (
                      <IconCheck size={14} className="text-[var(--status-ok-fg)]" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
          {editing ? (
            <div className="flex items-center justify-between rounded-[12px] border border-hairline px-3 py-2.5 dark:border-darkHairline">
              <span className="text-xs font-medium">Status Endpoint</span>
              <Button
                type="button"
                size="xs"
                variant={isActive ? "primary" : "secondary"}
                onClick={() => setIsActive((v) => !v)}
              >
                {isActive ? "Aktif" : "Nonaktif"}
              </Button>
            </div>
          ) : null}
        </div>
      </SidePanel>

      {/* SidePanel Log Pengiriman & Detail Request/Response */}
      <SidePanel
        open={logsEndpoint !== null}
        onClose={() => {
          setInspectDelivery(null);
          setLogsEndpoint(null);
        }}
        width="w-full sm:w-[580px]"
        title={inspectDelivery ? `Detail: ${inspectDelivery.event_type}` : "Log Pengiriman Webhook"}
        description={
          inspectDelivery
            ? `${inspectDelivery.response_status ? `HTTP ${inspectDelivery.response_status} · ` : ""}${inspectDelivery.latency_ms} ms · ${formatDateTime(inspectDelivery.created_at)}`
            : logsEndpoint?.url
        }
        footer={
          inspectDelivery ? (
            <div className="flex w-full items-center justify-between gap-2">
              <Button
                size="sm"
                variant="secondary"
                leadingIcon={<IconArrowLeft size={14} />}
                onClick={() => setInspectDelivery(null)}
              >
                Kembali
              </Button>
              {inspectDelivery.status === "failed" ? (
                <Button
                  size="sm"
                  disabled={retry.isPending}
                  loading={retry.isPending}
                  loadingLabel="Mengirim"
                  onClick={() => retry.mutate(inspectDelivery.id)}
                >
                  Retry Pengiriman
                </Button>
              ) : null}
            </div>
          ) : undefined
        }
      >
        {inspectDelivery ? (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                tone={
                  inspectDelivery.status === "success"
                    ? "ok"
                    : inspectDelivery.status === "failed"
                      ? "danger"
                      : "warn"
                }
              >
                {inspectDelivery.status}
              </Badge>
              {inspectDelivery.response_status ? (
                <Badge tone="neutral" dot={false}>
                  HTTP {inspectDelivery.response_status}
                </Badge>
              ) : null}
              <Badge tone="neutral" dot={false}>
                {inspectDelivery.latency_ms} ms
              </Badge>
              <span className="text-[11px] text-inkSecondary dark:text-darkSecondary">
                Percobaan ke-{inspectDelivery.attempts}
              </span>
            </div>

            {inspectDelivery.last_error ? (
              <div className="rounded-[12px] border border-red-200 bg-red-50 px-3 py-2 text-[11.5px] text-danger dark:border-red-900/60 dark:bg-red-950/40">
                <p className="font-semibold">Error</p>
                <p className="mt-0.5 break-words">{inspectDelivery.last_error}</p>
              </div>
            ) : null}

            {(
              [
                {
                  key: "req-headers",
                  label: "Request Headers",
                  content: formatJsonBlock(inspectDelivery.request_headers),
                },
                {
                  key: "req-payload",
                  label: "Request Payload",
                  content: formatJsonBlock(inspectDelivery.payload),
                },
                {
                  key: "res-headers",
                  label: "Response Headers",
                  content: formatJsonBlock(inspectDelivery.response_headers),
                },
                {
                  key: "res-body",
                  label: "Response Body (max 1 KB)",
                  content:
                    formatJsonBlock(inspectDelivery.response_body) ||
                    inspectDelivery.last_error ||
                    "(kosong)",
                },
              ] as const
            ).map((section) => (
              <div key={section.key} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-inkPrimary dark:text-darkInk">{section.label}</p>
                  <Button
                    size="xs"
                    variant="ghost"
                    leadingIcon={<IconCopy size={12} />}
                    onClick={() => {
                      void navigator.clipboard.writeText(section.content);
                      toast({ title: `${section.label} disalin`, tone: "ok" });
                    }}
                  >
                    Salin
                  </Button>
                </div>
                <pre className="max-h-56 overflow-auto rounded-[12px] border border-hairline bg-subtle p-3 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap break-all dark:border-darkHairline dark:bg-darkSubtle">
                  {section.content}
                </pre>
              </div>
            ))}
          </div>
        ) : deliveriesQ.isLoading ? (
          <LoadingState rows={4} />
        ) : deliveriesQ.isError ? (
          <ErrorState error={deliveriesQ.error} onRetry={() => void deliveriesQ.refetch()} />
        ) : (deliveriesQ.data ?? []).length === 0 ? (
          <EmptyState title="Belum ada pengiriman" hint="Pengiriman webhook akan muncul di sini." />
        ) : (
          <ul className="divide-y divide-hairline dark:divide-darkHairline">
            {(deliveriesQ.data ?? []).map((d) => (
              <li key={d.id} className="py-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setInspectDelivery(d)}
                    className="group flex min-w-0 flex-1 items-center justify-between gap-3 rounded-[12px] px-2 py-2 text-left transition hover:bg-subtle/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inkPrimary/20 dark:hover:bg-darkSubtle/60"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          tone={
                            d.status === "success"
                              ? "ok"
                              : d.status === "failed"
                                ? "danger"
                                : "warn"
                          }
                        >
                          {d.status}
                        </Badge>
                        <span className="font-mono font-semibold text-inkPrimary dark:text-darkInk">
                          {d.event_type}
                        </span>
                        {d.response_status ? (
                          <span className="font-tabular text-inkSecondary dark:text-darkSecondary">
                            HTTP {d.response_status}
                          </span>
                        ) : null}
                      </div>
                      <p className="truncate text-[11px] text-inkSecondary dark:text-darkSecondary">
                        {formatDateTime(d.created_at)} · percobaan {d.attempts} · {d.latency_ms} ms
                        {d.last_error ? ` · ${d.last_error}` : ""}
                      </p>
                    </div>
                    <IconChevronRight
                      size={16}
                      className="shrink-0 text-inkSecondary transition-transform group-hover:translate-x-0.5 dark:text-darkSecondary"
                    />
                  </button>
                  {d.status === "failed" ? (
                    <Button
                      size="xs"
                      variant="secondary"
                      disabled={retry.isPending}
                      onClick={() => retry.mutate(d.id)}
                    >
                      Retry
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </SidePanel>

      {/* Dialog Secret sekali tampil */}
      <Dialog
        open={secretModal !== null}
        onClose={() => setSecretModal(null)}
        title="Simpan Signing Secret Ini"
        description="Secret ini hanya ditampilkan sekali. Gunakan untuk memverifikasi header X-Sesify-Signature (HMAC-SHA256)."
        footer={
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                if (secretModal) void navigator.clipboard.writeText(secretModal);
                toast({ title: "Secret disalin", tone: "ok" });
              }}
            >
              Salin
            </Button>
            <Button size="sm" onClick={() => setSecretModal(null)}>
              Sudah Disimpan
            </Button>
          </div>
        }
      >
        <div className="rounded-[12px] bg-subtle p-3 font-mono text-xs break-all dark:bg-darkSubtle">
          {secretModal}
        </div>
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Hapus webhook?"
        description={
          deleteTarget
            ? `Endpoint ${deleteTarget.url} dan seluruh log-nya akan dihapus.`
            : undefined
        }
        confirmLabel="Hapus"
        destructive
        busy={remove.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && remove.mutate(deleteTarget.id)}
      />
    </div>
  );
}
