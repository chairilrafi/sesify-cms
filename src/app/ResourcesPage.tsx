import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { type ResourceItem, ResourceSidePanel } from "@/features/resources/ResourceSidePanel";
import { api } from "@/lib/api";
import { formatIDR } from "@/lib/format";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable, type RowAction } from "@/shared/DataTable";
import { ConfirmDialog } from "@/shared/Dialog";
import type { FilterDropdownOption } from "@/shared/FilterDropdown";
import {
  IconBuilding,
  IconClock,
  IconEdit,
  IconLayers,
  IconPlus,
  IconSliders,
  IconTag,
  IconTrash,
  IconUsers,
} from "@/shared/icons";
import { ListCard } from "@/shared/ListCard";
import { PageHeader } from "@/shared/PageHeader";
import { StatCard } from "@/shared/StatCard";
import { ErrorState, StatSkeleton } from "@/shared/States";
import { Thumbnail } from "@/shared/Thumbnail";
import { useToast } from "@/shared/Toast";
import type { ViewMode } from "@/shared/ViewToggle";

interface Resource {
  id: string;
  site_id: string;
  type: string;
  name: string;
  capacity: number;
  duration_min: number;
  price: number;
  is_active?: boolean;
}

interface Site {
  id: string;
  name: string;
  slug: string;
}

const TYPE_LABEL: Record<string, string> = {
  court: "Lapangan",
  doctor: "Dokter",
  room: "Ruangan",
  class: "Kelas",
};

const TYPE_OPTIONS: FilterDropdownOption[] = [
  { value: "court", label: "Lapangan" },
  { value: "doctor", label: "Dokter" },
  { value: "room", label: "Ruangan" },
  { value: "class", label: "Kelas" },
];

const STATUS_OPTIONS: FilterDropdownOption[] = [
  { value: "active", label: "Aktif", dotColor: "var(--status-ok-fg)" },
  { value: "inactive", label: "Nonaktif", dotColor: "var(--status-neutral-fg)" },
];

function resourceBadgeText(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0] ?? ""}${words[1][0] ?? ""}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

async function fetchResources(): Promise<Resource[]> {
  const res = await api.get("/api/tenant/v1/resources");
  return (res.data?.items ?? res.data ?? []) as Resource[];
}

async function fetchSites(): Promise<Site[]> {
  const res = await api.get("/api/tenant/v1/sites");
  return (res.data?.items ?? res.data ?? []) as Site[];
}

export default function ResourcesPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({ queryKey: ["resources"], queryFn: fetchResources });
  const sitesQ = useQuery({ queryKey: ["resource-sites"], queryFn: fetchSites });

  const [view, setView] = React.useState<ViewMode>("list");
  const [siteFilter, setSiteFilter] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [panelOpen, setPanelOpen] = React.useState(false);
  const [editTarget, setEditTarget] = React.useState<ResourceItem | null>(null);
  const [pendingDelete, setPendingDelete] = React.useState<Resource | null>(null);

  const items = query.data ?? [];
  const sites = sitesQ.data ?? [];
  const siteName = React.useMemo(() => new Map(sites.map((s) => [s.id, s.name])), [sites]);

  const activeCount = items.filter((r) => r.is_active !== false).length;
  const inactiveCount = items.length - activeCount;
  const activePct = items.length > 0 ? Math.round((activeCount / items.length) * 100) : 0;
  const avgPrice =
    items.length > 0
      ? Math.round(items.reduce((sum, r) => sum + (r.price ?? 0), 0) / items.length)
      : 0;

  const filtered = React.useMemo(() => {
    const needle = search.trim().toLowerCase();
    return items.filter((r) => {
      if (siteFilter && r.site_id !== siteFilter) return false;
      if (typeFilter && r.type !== typeFilter) return false;
      if (statusFilter === "active" && r.is_active === false) return false;
      if (statusFilter === "inactive" && r.is_active !== false) return false;
      if (!needle) return true;
      const sName = siteName.get(r.site_id) ?? "";
      return [r.name, sName, TYPE_LABEL[r.type] ?? r.type].some((v) =>
        v.toLowerCase().includes(needle),
      );
    });
  }, [items, siteFilter, typeFilter, statusFilter, search, siteName]);

  const hasFilters = Boolean(siteFilter || typeFilter || statusFilter || search.trim());
  const resetFilters = () => {
    setSiteFilter("");
    setTypeFilter("");
    setStatusFilter("");
    setSearch("");
  };

  const openCreate = () => {
    if (sitesQ.isLoading || sitesQ.isError) return;
    setEditTarget(null);
    setPanelOpen(true);
  };

  const openEdit = (r: Resource) => {
    setEditTarget(r);
    setPanelOpen(true);
  };

  const remove = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/api/tenant/v1/resources/${id}`);
    },
    onSuccess: () => {
      toast({ title: "Resource dihapus", tone: "ok" });
      setPendingDelete(null);
      void qc.invalidateQueries({ queryKey: ["resources"] });
    },
    onError: () => toast({ title: "Gagal menghapus resource", tone: "danger" }),
  });

  const actionsFor = (r: Resource): RowAction[] => [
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
  ];

  const showEmpty = !query.isLoading && !query.isError && items.length === 0;

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Resources"
        description="Lapangan, dokter, ruangan, atau kelas yang bisa dipesan lintas cabang."
        actions={
          <Button size="sm" leadingIcon={<IconPlus size={14} />} onClick={openCreate}>
            Tambah resource
          </Button>
        }
      />
      {sitesQ.isError ? (
        <ErrorState
          error={sitesQ.error}
          title="Daftar cabang gagal dimuat"
          onRetry={() => void sitesQ.refetch()}
        />
      ) : null}

      {/* KPI SSOT SESIFY */}
      {query.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <StatSkeleton key={i} />
          ))}
        </div>
      ) : query.isError ? null : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total resource"
            value={items.length}
            pill={sitesQ.isLoading || sitesQ.isError ? undefined : `${sites.length} cabang`}
          />
          <StatCard
            label="Aktif"
            value={activeCount}
            pill={items.length > 0 ? `${activePct}%` : undefined}
            pillTone="sage"
          />
          <StatCard label="Rata-rata harga" value={formatIDR(avgPrice)} pill="per sesi" />
          <StatCard label="Nonaktif" value={inactiveCount} />
        </div>
      )}

      {/* Satu container Card — toolbar + grid/list */}
      <Card>
        <Card.Body className="p-0">
          <DataTable<Resource>
            columns={[
              {
                key: "name",
                header: "Nama",
                cell: (r) => (
                  <div className="flex items-center gap-2.5">
                    <Thumbnail
                      seed={`${r.name}-${r.site_id}`}
                      label={resourceBadgeText(r.name)}
                      size="sm"
                    />
                    <span className="truncate font-medium text-inkPrimary dark:text-darkInk">
                      {r.name}
                    </span>
                  </div>
                ),
              },
              {
                key: "site",
                header: "Cabang",
                cell: (r) => (
                  <span className="text-inkSecondary dark:text-darkSecondary">
                    {siteName.get(r.site_id) ?? "—"}
                  </span>
                ),
              },
              {
                key: "type",
                header: "Tipe",
                cell: (r) => (
                  <Badge tone="neutral" dot={false}>
                    {TYPE_LABEL[r.type] ?? r.type}
                  </Badge>
                ),
              },
              {
                key: "capacity",
                header: "Kapasitas",
                align: "right",
                cell: (r) => (
                  <span className="font-tabular text-inkSecondary dark:text-darkSecondary">
                    {r.capacity}
                  </span>
                ),
              },
              {
                key: "duration",
                header: "Durasi",
                align: "right",
                cell: (r) => (
                  <span className="font-tabular text-inkSecondary dark:text-darkSecondary">
                    {r.duration_min} mnt
                  </span>
                ),
              },
              {
                key: "price",
                header: "Harga",
                align: "right",
                className: "pr-6",
                cell: (r) => (
                  <span className="font-medium font-tabular text-inkPrimary dark:text-darkInk">
                    {formatIDR(r.price)}
                  </span>
                ),
              },
              {
                key: "status",
                header: "Status",
                className: "pl-6",
                cell: (r) =>
                  r.is_active === false ? <Badge>Nonaktif</Badge> : <Badge tone="ok">Aktif</Badge>,
              },
            ]}
            rows={filtered}
            isLoading={query.isLoading}
            error={query.isError}
            errorDetail={query.error}
            onRetry={() => void query.refetch()}
            search={{
              value: search,
              onChange: setSearch,
              placeholder: "Cari nama atau cabang…",
              ariaLabel: "Cari resource",
            }}
            filters={[
              {
                kind: "dropdown",
                ariaLabel: "Filter cabang",
                placeholder: "Semua cabang",
                icon: <IconBuilding size={13} />,
                value: siteFilter,
                onChange: setSiteFilter,
                options: sites.map((s) => ({ value: s.id, label: s.name })),
              },
              {
                kind: "dropdown",
                ariaLabel: "Filter tipe",
                placeholder: "Semua tipe",
                icon: <IconSliders size={13} />,
                value: typeFilter,
                onChange: setTypeFilter,
                options: TYPE_OPTIONS,
              },
              {
                kind: "dropdown",
                ariaLabel: "Filter status",
                placeholder: "Semua status",
                icon: <IconTag size={13} />,
                value: statusFilter,
                onChange: setStatusFilter,
                options: STATUS_OPTIONS,
              },
            ]}
            onReset={hasFilters ? resetFilters : undefined}
            view={{ value: view, onChange: setView }}
            grid={{
              render: (r) => {
                const isActive = r.is_active !== false;
                return (
                  <ListCard
                    onClick={() => openEdit(r)}
                    cover={
                      <Thumbnail
                        seed={`${r.name}-${r.site_id}`}
                        label={resourceBadgeText(r.name)}
                        size="sm"
                      />
                    }
                    title={r.name}
                    subtitle={`${TYPE_LABEL[r.type] ?? r.type} · ${siteName.get(r.site_id) ?? "—"}`}
                    description={
                      <>
                        <span className="inline-flex items-center gap-1.5">
                          <IconClock size={13} className="shrink-0" />
                          {r.duration_min} menit
                        </span>
                        <span className="ml-4 inline-flex items-center gap-1.5">
                          <IconUsers size={13} className="shrink-0" />
                          Kapasitas {r.capacity}
                        </span>
                        <span className="mt-2 block text-[14px] font-bold text-inkPrimary dark:text-darkInk">
                          {formatIDR(r.price)}
                          <span className="ml-1 text-[12px] font-normal text-inkSecondary dark:text-darkSecondary">
                            / sesi
                          </span>
                        </span>
                      </>
                    }
                    badge={
                      isActive ? (
                        <Badge tone="ok">Aktif</Badge>
                      ) : (
                        <Badge tone="danger">Nonaktif</Badge>
                      )
                    }
                    actions={actionsFor(r)}
                  />
                );
              },
            }}
            actions={actionsFor}
            onRowClick={(r) => openEdit(r)}
            empty={
              showEmpty
                ? {
                    icon: <IconLayers size={16} />,
                    title: "Belum ada resource",
                    hint: "Tambahkan lapangan, dokter, ruangan, atau kelas.",
                    action: (
                      <Button size="sm" leadingIcon={<IconPlus size={14} />} onClick={openCreate}>
                        Tambah resource
                      </Button>
                    ),
                  }
                : {
                    title: "Tidak ada resource cocok",
                    hint: "Ubah kata kunci atau filter yang dipilih.",
                    action: (
                      <Button size="sm" variant="ghost" onClick={resetFilters}>
                        Reset filter
                      </Button>
                    ),
                  }
            }
          />
        </Card.Body>
      </Card>

      <ResourceSidePanel
        open={panelOpen}
        target={editTarget}
        defaultSiteId={siteFilter || undefined}
        sites={sites}
        onClose={() => setPanelOpen(false)}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Hapus resource?"
        description={
          pendingDelete ? `${pendingDelete.name} tidak akan tampil lagi di landing.` : undefined
        }
        confirmLabel="Hapus"
        destructive
        busy={remove.isPending}
        onConfirm={() => pendingDelete && remove.mutate(pendingDelete.id)}
        onClose={() => setPendingDelete(null)}
      />
    </div>
  );
}
