import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { fetchTenantSlug } from "@/features/content/service";
import { fetchOnboardingStatus } from "@/features/onboarding/service";
import { fetchSites, type Site } from "@/features/site/service";
import { publicSiteUrl } from "@/lib/public-site";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable, type RowAction } from "@/shared/DataTable";
import type { FilterDropdownOption } from "@/shared/FilterDropdown";
import { IconBuilding, IconEdit, IconExternal, IconEye, IconPlus, IconTag } from "@/shared/icons";
import { ListCard } from "@/shared/ListCard";
import { PageHeader } from "@/shared/PageHeader";
import { StatCard } from "@/shared/StatCard";
import { StatSkeleton } from "@/shared/States";
import { Thumbnail } from "@/shared/Thumbnail";
import type { ViewMode } from "@/shared/ViewToggle";

type StatusFilter = "" | "active" | "disabled" | "pending";
type DisplayStatus = "active" | "disabled" | "pending";

// Nonaktif menang atas pending; pending hanya bila onboarding sudah termuat.
function displayStatus(s: Site, onboardingLoaded: boolean, onboardingDone: boolean): DisplayStatus {
  if (s.status === "disabled") return "disabled";
  if (onboardingLoaded && !onboardingDone) return "pending";
  return "active";
}

const statusBadge = (status: DisplayStatus) =>
  status === "disabled" ? (
    <Badge tone="danger">Nonaktif</Badge>
  ) : status === "pending" ? (
    <Badge tone="warn">Pending</Badge>
  ) : (
    <Badge tone="ok">Aktif</Badge>
  );

const STATUS_OPTIONS: FilterDropdownOption[] = [
  { value: "active", label: "Aktif", dotColor: "var(--status-ok-fg)" },
  { value: "pending", label: "Pending", dotColor: "var(--status-warn-fg)" },
  { value: "disabled", label: "Nonaktif", dotColor: "var(--status-danger-fg)" },
];

function SiteCover({ site, size = "card" }: { site: Site; size?: "card" | "sm" }) {
  const src = site.photos?.[0]?.src;
  const [failed, setFailed] = React.useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={site.photos?.[0]?.alt || site.name}
        onError={() => setFailed(true)}
        className={
          size === "sm"
            ? "h-8 w-11 shrink-0 rounded-[6px] border border-hairline dark:border-darkHairline object-cover"
            : "h-full w-full object-cover transition-transform duration-300 ease-soft group-hover:scale-[1.03]"
        }
      />
    );
  }

  return size === "sm" ? (
    <Thumbnail seed={site.name} size="sm" />
  ) : (
    <Thumbnail
      seed={site.name}
      className="transition-transform duration-300 ease-soft group-hover:scale-[1.03]"
    />
  );
}

export default function SitesPage() {
  const navigate = useNavigate();
  const query = useQuery({ queryKey: ["sites"], queryFn: fetchSites });
  const tenantSlugQ = useQuery({
    queryKey: ["tenant-slug"],
    queryFn: fetchTenantSlug,
    staleTime: 5 * 60_000,
  });
  const onboardingQ = useQuery({ queryKey: ["onboarding"], queryFn: fetchOnboardingStatus });
  const onboardingDone =
    !!onboardingQ.data &&
    onboardingQ.data.checklist.resource &&
    onboardingQ.data.checklist.slot &&
    onboardingQ.data.checklist.payment;
  const tenantSlug = tenantSlugQ.data ?? "";
  const [view, setView] = React.useState<ViewMode>("grid");
  const [q, setQ] = React.useState("");
  const [filter, setFilter] = React.useState<StatusFilter>("");

  const items = query.data ?? [];
  const onboardingLoaded = Boolean(onboardingQ.data);
  const statusOf = (s: Site) => displayStatus(s, onboardingLoaded, onboardingDone);

  const counts = React.useMemo(() => {
    const c = { active: 0, disabled: 0, pending: 0 };
    for (const s of items) c[displayStatus(s, onboardingLoaded, onboardingDone)] += 1;
    return c;
  }, [items, onboardingLoaded, onboardingDone]);

  const filtered = React.useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items.filter((s) => {
      if (filter && displayStatus(s, onboardingLoaded, onboardingDone) !== filter) return false;
      if (!needle) return true;
      return [s.name, s.slug, s.city, s.address].some((v) =>
        (v ?? "").toLowerCase().includes(needle),
      );
    });
  }, [items, q, filter, onboardingLoaded, onboardingDone]);

  const openDetail = (s: Site) => {
    void navigate({ to: "/sites/$id", params: { id: s.id } });
  };

  const openEdit = (s: Site) => {
    void navigate({ to: "/sites/$id/edit", params: { id: s.id } });
  };

  const resetFilters = () => {
    setQ("");
    setFilter("");
  };

  const hasFilters = Boolean(filter) || Boolean(q.trim());

  const actionsFor = (s: Site): RowAction[] => {
    const url = tenantSlug ? publicSiteUrl(tenantSlug, s.slug) : null;
    return [
      {
        label: "Lihat detail",
        icon: <IconEye size={14} />,
        onClick: () => openDetail(s),
      },
      {
        label: url ? "Pratinjau" : "Pratinjau (slug tenant belum ada)",
        icon: <IconExternal size={14} />,
        href: url ?? undefined,
        disabled: !url,
      },
      {
        label: "Ubah",
        icon: <IconEdit size={14} />,
        onClick: () => openEdit(s),
      },
    ];
  };

  const activePct = items.length > 0 ? Math.round((counts.active / items.length) * 100) : 0;
  const pendingPct = items.length > 0 ? Math.round((counts.pending / items.length) * 100) : 0;
  const showEmpty = !query.isLoading && !query.isError && items.length === 0;

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Cabang"
        description="Kelola cabang, alamat, foto, dan status tayang publik."
        actions={
          <Button
            size="sm"
            leadingIcon={<IconPlus size={14} />}
            onClick={() => void navigate({ to: "/sites/new" })}
          >
            Tambah cabang
          </Button>
        }
      />

      {/* Ringkasan KPI — SSOT seperti halaman Booking */}
      {query.isLoading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <StatSkeleton key={i} />
          ))}
        </div>
      ) : query.isError ? null : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total cabang" value={items.length} />
          <StatCard
            label="Aktif"
            value={counts.active}
            pill={items.length > 0 ? `${activePct}%` : undefined}
            pillTone="sage"
          />
          <StatCard
            label="Pending"
            value={counts.pending}
            pill={items.length > 0 ? `${pendingPct}%` : undefined}
          />
          <StatCard label="Nonaktif" value={counts.disabled} />
        </div>
      )}

      {/* Satu container Card — toolbar di atas, grid/list di bawah */}
      <Card>
        <Card.Body className="p-0">
          <DataTable<Site>
            columns={[
              {
                key: "name",
                header: "Cabang",
                cell: (s) => (
                  <div className="flex items-center gap-2.5">
                    <SiteCover site={s} size="sm" />
                    <span className="truncate font-medium text-inkPrimary dark:text-darkInk">
                      {s.name}
                    </span>
                  </div>
                ),
              },
              {
                key: "slug",
                header: "Slug",
                cell: (s) => <span className="font-mono text-xs">{s.slug}</span>,
              },
              { key: "city", header: "Kota", cell: (s) => s.city || "—" },
              {
                key: "address",
                header: "Alamat",
                cell: (s) => (
                  <span className="text-inkSecondary dark:text-darkSecondary">
                    {s.address || "—"}
                  </span>
                ),
              },
              {
                key: "status",
                header: "Status",
                cell: (s) => (
                  <div className="flex items-center gap-1">
                    {statusBadge(statusOf(s))}
                    {s.is_primary ? (
                      <Badge tone="info" dot={false}>
                        Utama
                      </Badge>
                    ) : null}
                  </div>
                ),
              },
            ]}
            rows={filtered}
            isLoading={query.isLoading}
            error={query.isError}
            errorDetail={query.error}
            onRetry={() => void query.refetch()}
            search={{
              value: q,
              onChange: setQ,
              placeholder: "Cari nama, slug, atau kota…",
              ariaLabel: "Cari cabang",
            }}
            filters={[
              {
                kind: "dropdown",
                ariaLabel: "Filter status cabang",
                placeholder: "Semua status",
                icon: <IconTag size={13} />,
                value: filter,
                onChange: (v) => setFilter(v as StatusFilter),
                options: STATUS_OPTIONS,
              },
            ]}
            onReset={hasFilters ? resetFilters : undefined}
            view={{ value: view, onChange: setView }}
            grid={{
              render: (s) => (
                <ListCard
                  onClick={() => openDetail(s)}
                  media={<SiteCover site={s} />}
                  badge={
                    <div className="flex items-center gap-1">
                      {statusBadge(statusOf(s))}
                      {s.is_primary ? (
                        <Badge tone="info" dot={false}>
                          Utama
                        </Badge>
                      ) : null}
                    </div>
                  }
                  title={s.name}
                  subtitle={[s.city, s.address].filter(Boolean).join(" · ") || "Alamat belum diisi"}
                  description={
                    <span className="inline-flex rounded-[6px] bg-subtle dark:bg-darkSubtle px-1.5 py-0.5 font-mono text-[12px] text-inkSecondary dark:text-darkSecondary">
                      /{s.slug}
                    </span>
                  }
                  actions={actionsFor(s)}
                />
              ),
            }}
            actions={actionsFor}
            onRowClick={(s) => openDetail(s)}
            empty={
              showEmpty
                ? {
                    icon: <IconBuilding size={16} />,
                    title: "Belum ada cabang",
                    hint: "Contoh: Kuningan dan Senopati untuk Padel A.",
                    action: (
                      <Button
                        size="sm"
                        leadingIcon={<IconPlus size={14} />}
                        onClick={() => void navigate({ to: "/sites/new" })}
                      >
                        Tambah cabang
                      </Button>
                    ),
                  }
                : {
                    title: "Tidak ada cabang cocok",
                    hint: "Ubah kata kunci atau filter status.",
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
    </div>
  );
}
