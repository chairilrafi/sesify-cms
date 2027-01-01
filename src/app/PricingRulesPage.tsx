import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { clsx } from "clsx";
import * as React from "react";
import { PricingRuleDialog } from "@/features/pricing/PricingRuleDialog";
import {
  AUDIENCE_LABEL,
  deletePricingRule,
  fetchPricingRules,
  formatAdjustment,
  formatRuleDays,
  isDiscountRule,
  isMarkupRule,
  type PricingPreviewResult,
  type PricingRule,
  previewPricing,
} from "@/features/pricing/service";
import type { ResourceItem } from "@/features/resources/ResourceSidePanel";
import { fetchSites } from "@/features/site/service";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatIDR } from "@/lib/format";
import { Badge, type BadgeTone } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable, type DataTableFilter } from "@/shared/DataTable";
import { ConfirmDialog } from "@/shared/Dialog";
import { FilterDropdown } from "@/shared/FilterDropdown";
import { Field, Input } from "@/shared/Input";
import {
  IconBuilding,
  IconEdit,
  IconPlus,
  IconSliders,
  IconTag,
  IconTrash,
  IconTrendUp,
} from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { StatCard } from "@/shared/StatCard";
import { ErrorState, StatSkeleton } from "@/shared/States";
import { useToast } from "@/shared/Toast";

function defaultSimDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function toRfc3339Local(date: string, time: string): string {
  const safeTime = time || "18:00";
  const parsed = new Date(`${date}T${safeTime}:00`);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString();
  }
  return parsed.toISOString();
}

function trimTime(value: string | null | undefined): string {
  if (!value) return "";
  return value.length >= 5 ? value.slice(0, 5) : value;
}

function adjustmentTone(rule: PricingRule): BadgeTone {
  if (isMarkupRule(rule)) return "warn";
  if (isDiscountRule(rule)) return "ok";
  return "info";
}

function audienceTone(audience: PricingRule["audience"]): BadgeTone {
  if (audience === "member") return "info";
  if (audience === "guest") return "neutral";
  return "neutral";
}

export default function PricingRulesPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();
  const isOwner = user?.role === "owner";

  const [siteFilter, setSiteFilter] = React.useState("");
  const [resourceFilter, setResourceFilter] = React.useState("");
  const [activeFilter, setActiveFilter] = React.useState("");

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<PricingRule | null>(null);
  const [pendingDelete, setPendingDelete] = React.useState<PricingRule | null>(null);

  // Simulator state
  const [simResourceId, setSimResourceId] = React.useState("");
  const [simDate, setSimDate] = React.useState(defaultSimDate);
  const [simTime, setSimTime] = React.useState("19:00");
  const [simIsMember, setSimIsMember] = React.useState(false);
  const [simResult, setSimResult] = React.useState<PricingPreviewResult | null>(null);

  const sitesQuery = useQuery({
    queryKey: ["sites"],
    queryFn: fetchSites,
  });

  const resourcesQuery = useQuery({
    queryKey: ["resources"],
    queryFn: async () => {
      const res = await api.get("/api/tenant/v1/resources");
      const raw = res.data as ResourceItem[] | { items?: ResourceItem[] } | null;
      if (Array.isArray(raw)) return raw;
      return raw?.items ?? [];
    },
  });

  const rulesQuery = useQuery({
    queryKey: ["pricing-rules", siteFilter, resourceFilter, activeFilter],
    queryFn: () =>
      fetchPricingRules({
        site_id: siteFilter || undefined,
        resource_id: resourceFilter || undefined,
        active: activeFilter === "" ? undefined : activeFilter === "true",
      }),
  });

  const sites = sitesQuery.data ?? [];
  const resources = resourcesQuery.data ?? [];
  const rules = rulesQuery.data?.items ?? [];

  React.useEffect(() => {
    if (!simResourceId && resources.length > 0) {
      setSimResourceId(resources[0].id);
    }
  }, [simResourceId, resources]);

  const siteMap = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sites) map.set(s.id, s.name);
    return map;
  }, [sites]);

  const resourceMap = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const r of resources) map.set(r.id, r.name);
    return map;
  }, [resources]);

  const stats = React.useMemo(() => {
    let active = 0;
    let markup = 0;
    let discount = 0;
    for (const r of rules) {
      if (r.active) active += 1;
      if (isMarkupRule(r)) markup += 1;
      else if (isDiscountRule(r)) discount += 1;
    }
    return { total: rulesQuery.data?.total ?? rules.length, active, markup, discount };
  }, [rules, rulesQuery.data?.total]);

  const remove = useMutation({
    mutationFn: (id: string) => deletePricingRule(id),
    onSuccess: () => {
      toast({ title: "Aturan harga dihapus" });
      setPendingDelete(null);
      void qc.invalidateQueries({ queryKey: ["pricing-rules"] });
    },
    onError: (err: unknown) => {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        "Tidak dapat menghapus aturan harga.";
      toast({ title: "Gagal menghapus aturan", description: message, tone: "danger" });
    },
  });

  const simulate = useMutation({
    mutationFn: () =>
      previewPricing({
        resource_id: simResourceId,
        start_at: toRfc3339Local(simDate, simTime),
        is_member: simIsMember,
      }),
    onSuccess: (data) => {
      setSimResult(data);
    },
    onError: (err: unknown) => {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        "Periksa resource dan jadwal yang dipilih.";
      toast({ title: "Gagal simulasi harga", description: message, tone: "danger" });
    },
  });

  const siteOptions = React.useMemo(
    () => sites.map((s) => ({ value: s.id, label: s.name })),
    [sites],
  );
  const resourceOptions = React.useMemo(
    () => resources.map((r) => ({ value: r.id, label: r.name })),
    [resources],
  );

  const tableFilters: DataTableFilter[] = [
    {
      kind: "pills",
      ariaLabel: "Filter status aturan",
      value: activeFilter,
      onChange: setActiveFilter,
      options: [
        { value: "", label: "Semua" },
        { value: "true", label: "Aktif" },
        { value: "false", label: "Nonaktif" },
      ],
    },
    {
      kind: "dropdown",
      ariaLabel: "Filter cabang",
      placeholder: "Semua cabang",
      value: siteFilter,
      onChange: setSiteFilter,
      icon: <IconBuilding size={14} />,
      options: siteOptions,
    },
    {
      kind: "dropdown",
      ariaLabel: "Filter resource",
      placeholder: "Semua resource",
      value: resourceFilter,
      onChange: setResourceFilter,
      icon: <IconSliders size={14} />,
      options: resourceOptions,
    },
  ];

  function openCreate() {
    if (
      sitesQuery.isLoading ||
      sitesQuery.isError ||
      resourcesQuery.isLoading ||
      resourcesQuery.isError
    )
      return;
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(rule: PricingRule) {
    setEditing(rule);
    setDialogOpen(true);
  }

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Harga dinamis & peak-hour"
        description="Atur markup jam sibuk, diskon off-peak, tarif akhir pekan, tanggal spesial, atau harga khusus member."
        actions={
          isOwner ? (
            <Button
              leadingIcon={<IconPlus size={14} />}
              onClick={openCreate}
              disabled={
                sitesQuery.isLoading ||
                sitesQuery.isError ||
                resourcesQuery.isLoading ||
                resourcesQuery.isError
              }
            >
              Tambah aturan
            </Button>
          ) : (
            <Badge tone="neutral">Mode baca saja</Badge>
          )
        }
      />

      {sitesQuery.isError ? (
        <ErrorState
          error={sitesQuery.error}
          title="Daftar cabang gagal dimuat"
          onRetry={() => void sitesQuery.refetch()}
        />
      ) : null}
      {resourcesQuery.isError ? (
        <ErrorState
          error={resourcesQuery.error}
          title="Daftar resource gagal dimuat"
          onRetry={() => void resourcesQuery.refetch()}
        />
      ) : null}
      {/* Summary KPI */}
      {rulesQuery.isLoading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <StatSkeleton key={i} />
          ))}
        </div>
      ) : rulesQuery.isError ? null : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Total Aturan" value={stats.total} />
          <StatCard
            label="Aktif"
            value={stats.active}
            pill={
              stats.total > 0 ? `${Math.round((stats.active / stats.total) * 100)}%` : undefined
            }
            pillTone="sage"
          />
          <StatCard label="Peak / Markup" value={stats.markup} pill="Naik" pillTone="lime" />
          <StatCard label="Off-Peak / Diskon" value={stats.discount} pill="Hemat" pillTone="info" />
        </div>
      )}

      {/* Simulator Cek Harga */}
      <Card>
        <Card.Header
          title="Simulator cek harga"
          meta="Uji aturan yang cocok sebelum tayang ke publik"
        />
        <Card.Body className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-[1.6fr_1fr_0.8fr_auto_auto] lg:items-end">
            <Field label="Resource" required>
              <FilterDropdown
                fullWidth
                hideEmptyOption
                value={simResourceId}
                onChange={setSimResourceId}
                options={resourceOptions}
                placeholder="Pilih resource"
                icon={<IconSliders size={14} />}
                ariaLabel="Pilih resource untuk simulasi"
              />
            </Field>

            <Field label="Tanggal" required>
              <Input type="date" value={simDate} onChange={(e) => setSimDate(e.target.value)} />
            </Field>

            <Field label="Jam mulai" required>
              <Input type="time" value={simTime} onChange={(e) => setSimTime(e.target.value)} />
            </Field>

            <div className="flex h-10 items-center gap-2.5 rounded-[14px] border border-hairline bg-subtle px-3.5 dark:border-darkHairline dark:bg-darkSubtle">
              <button
                type="button"
                role="switch"
                aria-checked={simIsMember}
                aria-label="Simulasi sebagai member"
                onClick={() => setSimIsMember((v) => !v)}
                className={clsx(
                  "relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors",
                  simIsMember
                    ? "border-[var(--chart-1)] bg-[var(--chart-1)]"
                    : "border-hairline bg-surface dark:border-darkHairline dark:bg-darkCard",
                )}
              >
                <span
                  className={clsx(
                    "inline-block h-3.5 w-3.5 rounded-full bg-surface shadow-sm transition-transform dark:bg-darkCard",
                    simIsMember ? "translate-x-4" : "translate-x-0.5",
                  )}
                />
              </button>
              <span className="whitespace-nowrap text-[12.5px] font-semibold text-inkPrimary dark:text-darkInk">
                Member
              </span>
            </div>

            <Button
              onClick={() => simulate.mutate()}
              disabled={
                resourcesQuery.isLoading ||
                resourcesQuery.isError ||
                !simResourceId ||
                !simDate ||
                !simTime ||
                simulate.isPending
              }
              className="h-10"
            >
              {simulate.isPending ? "Mengecek…" : "Cek Harga"}
            </Button>
          </div>

          {simResult ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] border border-hairline bg-subtle px-4 py-3.5 dark:border-darkHairline dark:bg-darkSubtle">
              <div className="flex flex-wrap items-baseline gap-3">
                <div>
                  <div className="text-[11px] font-medium text-inkSecondary dark:text-darkSecondary">
                    Harga Dasar
                  </div>
                  <div
                    className={clsx(
                      "text-[15px] font-semibold tabular-nums",
                      simResult.final_price !== simResult.base_price
                        ? "text-inkSecondary line-through dark:text-darkSecondary"
                        : "text-inkPrimary dark:text-darkInk",
                    )}
                  >
                    {formatIDR(simResult.base_price)}
                  </div>
                </div>
                <span aria-hidden="true" className="text-inkSecondary dark:text-darkSecondary">
                  →
                </span>
                <div>
                  <div className="text-[11px] font-medium text-inkSecondary dark:text-darkSecondary">
                    Harga Efektif
                  </div>
                  <div className="text-[20px] font-bold tracking-[-0.02em] tabular-nums text-inkPrimary dark:text-darkInk">
                    {formatIDR(simResult.final_price)}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {simResult.badge_label ? (
                  <Badge
                    tone={
                      simResult.matched_rule ? adjustmentTone(simResult.matched_rule) : "neutral"
                    }
                  >
                    {simResult.badge_label}
                  </Badge>
                ) : null}
                <span className="text-[12.5px] font-medium text-inkSecondary dark:text-darkSecondary">
                  {simResult.matched_rule
                    ? `Aturan cocok: ${simResult.matched_rule.name}`
                    : "Tidak ada aturan yang cocok (harga dasar berlaku)"}
                </span>
              </div>
            </div>
          ) : null}
        </Card.Body>
      </Card>

      {/* Rules table */}
      <Card>
        <Card.Header
          title="Daftar aturan harga"
          meta={`${rules.length} aturan`}
          action={
            isOwner ? (
              <Button size="sm" leadingIcon={<IconPlus size={14} />} onClick={openCreate}>
                Tambah aturan
              </Button>
            ) : undefined
          }
        />
        <Card.Body className="p-0">
          <DataTable<PricingRule>
            rows={rules}
            getRowId={(r) => r.id}
            isLoading={rulesQuery.isLoading}
            error={rulesQuery.isError}
            errorDetail={rulesQuery.error}
            onRetry={() => void rulesQuery.refetch()}
            filters={tableFilters}
            onReset={
              siteFilter || resourceFilter || activeFilter
                ? () => {
                    setSiteFilter("");
                    setResourceFilter("");
                    setActiveFilter("");
                  }
                : undefined
            }
            columns={[
              {
                key: "name",
                header: "Aturan",
                cell: (r) => (
                  <div className="min-w-[160px] space-y-1">
                    <div className="font-semibold text-inkPrimary dark:text-darkInk">{r.name}</div>
                    {r.badge_label ? (
                      <Badge tone={adjustmentTone(r)} dot={false}>
                        <IconTag size={10} />
                        {r.badge_label}
                      </Badge>
                    ) : null}
                  </div>
                ),
              },
              {
                key: "scope",
                header: "Scope",
                cell: (r) => (
                  <div className="space-y-0.5 text-[12.5px]">
                    <div className="font-medium text-inkPrimary dark:text-darkInk">
                      {r.resource_id
                        ? (resourceMap.get(r.resource_id) ?? "Resource")
                        : "Semua resource"}
                    </div>
                    <div className="text-[11.5px] text-inkSecondary dark:text-darkSecondary">
                      {r.site_id ? (siteMap.get(r.site_id) ?? "Cabang") : "Semua cabang"}
                    </div>
                  </div>
                ),
              },
              {
                key: "schedule",
                header: "Jadwal / Tanggal",
                cell: (r) => {
                  const timeRange =
                    r.start_time && r.end_time
                      ? `${trimTime(r.start_time)} – ${trimTime(r.end_time)}`
                      : "Seharian";
                  return (
                    <div className="space-y-0.5 text-[12.5px]">
                      <div className="font-medium text-inkPrimary dark:text-darkInk">
                        {r.special_date
                          ? formatDate(r.special_date)
                          : formatRuleDays(r.days_of_week)}
                      </div>
                      <div className="text-[11.5px] tabular-nums text-inkSecondary dark:text-darkSecondary">
                        {timeRange}
                      </div>
                    </div>
                  );
                },
              },
              {
                key: "audience",
                header: "Audience",
                cell: (r) => (
                  <Badge tone={audienceTone(r.audience)} dot={false}>
                    {AUDIENCE_LABEL[r.audience] ?? r.audience}
                  </Badge>
                ),
              },
              {
                key: "adjustment",
                header: "Penyesuaian",
                align: "right",
                cell: (r) => (
                  <Badge tone={adjustmentTone(r)}>
                    <span className="tabular-nums">
                      {formatAdjustment(r.adjustment_type, r.adjustment_value)}
                    </span>
                  </Badge>
                ),
              },
              {
                key: "priority",
                header: "Prioritas",
                align: "right",
                cell: (r) => (
                  <span className="tabular-nums text-[12.5px] font-semibold text-inkPrimary dark:text-darkInk">
                    {r.priority}
                  </span>
                ),
              },
              {
                key: "status",
                header: "Status",
                cell: (r) => (
                  <Badge tone={r.active ? "ok" : "neutral"}>
                    {r.active ? "Aktif" : "Nonaktif"}
                  </Badge>
                ),
              },
            ]}
            actions={
              isOwner
                ? (r) => [
                    {
                      label: "Ubah",
                      icon: <IconEdit size={14} />,
                      onClick: () => openEdit(r),
                    },
                    {
                      label: "Hapus",
                      tone: "danger",
                      icon: <IconTrash size={14} />,
                      onClick: () => setPendingDelete(r),
                    },
                  ]
                : undefined
            }
            empty={{
              icon: <IconTrendUp size={16} />,
              title: "Belum ada aturan harga",
              hint: isOwner
                ? "Buat aturan peak-hour, diskon off-peak, atau harga khusus member."
                : "Owner belum menambahkan aturan harga dinamis.",
              action: isOwner ? (
                <Button size="sm" leadingIcon={<IconPlus size={14} />} onClick={openCreate}>
                  Tambah aturan
                </Button>
              ) : undefined,
            }}
          />
        </Card.Body>
      </Card>

      {isOwner ? (
        <>
          <PricingRuleDialog
            open={dialogOpen}
            target={editing}
            sites={sites}
            resources={resources}
            onClose={() => setDialogOpen(false)}
          />
          <ConfirmDialog
            open={pendingDelete !== null}
            title="Hapus aturan harga?"
            description={
              pendingDelete
                ? `Aturan "${pendingDelete.name}" akan dihapus dan tidak lagi memengaruhi kalkulasi harga slot.`
                : undefined
            }
            confirmLabel="Hapus"
            destructive
            busy={remove.isPending}
            onConfirm={() => pendingDelete && remove.mutate(pendingDelete.id)}
            onClose={() => setPendingDelete(null)}
          />
        </>
      ) : null}
    </div>
  );
}
