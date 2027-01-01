import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { api } from "@/lib/api";
import { formatIDR } from "@/lib/format";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable, type RowAction } from "@/shared/DataTable";
import type { FilterDropdownOption } from "@/shared/FilterDropdown";
import { IconCalendar, IconEdit, IconPlus, IconTag } from "@/shared/icons";
import { ListCard } from "@/shared/ListCard";
import { PageHeader } from "@/shared/PageHeader";
import { StatCard } from "@/shared/StatCard";
import { StatSkeleton } from "@/shared/States";
import { Thumbnail } from "@/shared/Thumbnail";
import type { ViewMode } from "@/shared/ViewToggle";

export interface EventRecord {
  id: string;
  site_id?: string | null;
  slug: string;
  title: string;
  category: "workshop" | "tournament" | "clinic" | "community" | "other";
  description_md: string;
  cover_url: string;
  location_label: string;
  start_at: string;
  end_at: string;
  capacity: number;
  registered_count: number;
  remain: number;
  price: number;
  revenue_paid: number;
  status: "draft" | "published" | "closed" | "cancelled";
}

type StatusFilter = "" | "draft" | "published" | "closed" | "cancelled";

export const EVENT_CATEGORY_LABEL: Record<string, string> = {
  workshop: "Workshop",
  tournament: "Turnamen",
  clinic: "Clinic",
  community: "Komunitas",
  other: "Lainnya",
};

const STATUS_OPTIONS: FilterDropdownOption[] = [
  { value: "published", label: "Tayang", dotColor: "var(--status-ok-fg)" },
  { value: "draft", label: "Draft", dotColor: "var(--status-neutral-fg)" },
  { value: "closed", label: "Ditutup", dotColor: "var(--status-warn-fg)" },
  { value: "cancelled", label: "Dibatalkan", dotColor: "var(--status-danger-fg)" },
];

export function eventStatusBadge(status: EventRecord["status"]) {
  if (status === "published") return <Badge tone="ok">Tayang</Badge>;
  if (status === "closed") return <Badge tone="warn">Ditutup</Badge>;
  if (status === "cancelled") return <Badge tone="danger">Dibatalkan</Badge>;
  return <Badge tone="neutral">Draft</Badge>;
}

function EventCover({ ev, size = "card" }: { ev: EventRecord; size?: "card" | "sm" }) {
  const [failed, setFailed] = React.useState(false);
  if (ev.cover_url && !failed) {
    return (
      <img
        src={ev.cover_url}
        alt={ev.title}
        onError={() => setFailed(true)}
        className={
          size === "sm"
            ? "h-8 w-11 shrink-0 rounded-[6px] border border-hairline dark:border-darkHairline object-cover"
            : "h-full w-full object-cover transition-transform duration-300 ease-soft group-hover:scale-[1.03]"
        }
      />
    );
  }
  return size === "sm" ? <Thumbnail seed={ev.title} size="sm" /> : <Thumbnail seed={ev.title} />;
}

export default function EventsPage() {
  const navigate = useNavigate();
  const [view, setView] = React.useState<ViewMode>("grid");
  const [q, setQ] = React.useState("");
  const [filter, setFilter] = React.useState<StatusFilter>("");

  const query = useQuery({
    queryKey: ["events"],
    queryFn: async () => {
      const res = await api.get("/api/tenant/v1/events");
      const data = res.data as { items?: EventRecord[] } | EventRecord[] | null;
      return Array.isArray(data) ? data : (data?.items ?? []);
    },
  });

  const items = query.data ?? [];
  const publishedCount = items.filter((e) => e.status === "published").length;
  const totalParticipants = items.reduce((sum, e) => sum + (e.registered_count ?? 0), 0);

  const filtered = React.useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items.filter((e) => {
      if (filter && e.status !== filter) return false;
      if (!needle) return true;
      return [
        e.title,
        e.slug,
        e.location_label,
        EVENT_CATEGORY_LABEL[e.category] ?? e.category,
      ].some((v) => (v ?? "").toLowerCase().includes(needle));
    });
  }, [items, q, filter]);

  const hasFilters = Boolean(filter) || Boolean(q.trim());
  const resetFilters = () => {
    setQ("");
    setFilter("");
  };

  const openEdit = (ev: EventRecord) => {
    void navigate({ to: "/events/$id/edit", params: { id: ev.id } });
  };

  const actionsFor = (ev: EventRecord): RowAction[] => [
    {
      label: "Kelola",
      icon: <IconEdit size={14} />,
      onClick: () => openEdit(ev),
    },
  ];

  const showEmpty = !query.isLoading && !query.isError && items.length === 0;

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Event & Turnamen"
        description="Kelola workshop, turnamen Americano/Mexicano, clinic, dan pendaftaran peserta."
        actions={
          <Button
            size="sm"
            leadingIcon={<IconPlus size={14} />}
            onClick={() => void navigate({ to: "/events/new" })}
          >
            Buat Event
          </Button>
        }
      />

      {query.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <StatSkeleton key={i} />
          ))}
        </div>
      ) : query.isError ? null : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard label="Total event" value={items.length} />
          <StatCard label="Tayang" value={publishedCount} pillTone="sage" />
          <StatCard label="Total peserta" value={totalParticipants} />
        </div>
      )}

      <Card>
        <Card.Body className="p-0">
          <DataTable<EventRecord>
            getRowId={(e) => e.id}
            columns={[
              {
                key: "title",
                header: "Event",
                cell: (e) => (
                  <div className="flex items-center gap-2.5">
                    <EventCover ev={e} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-inkPrimary dark:text-darkInk">
                        {e.title}
                      </p>
                      <p className="text-xs text-inkSecondary dark:text-darkSecondary">
                        {EVENT_CATEGORY_LABEL[e.category] ?? e.category}
                      </p>
                    </div>
                  </div>
                ),
              },
              {
                key: "date",
                header: "Jadwal",
                cell: (e) => (
                  <span className="text-xs font-tabular text-inkSecondary dark:text-darkSecondary">
                    {new Date(e.start_at).toLocaleDateString("id-ID", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                ),
              },
              {
                key: "players",
                header: "Peserta",
                align: "right",
                className: "pr-6",
                cell: (e) => (
                  <span className="font-tabular text-inkPrimary dark:text-darkInk">
                    {e.registered_count} / {e.capacity}
                  </span>
                ),
              },
              {
                key: "price",
                header: "Tiket",
                align: "right",
                className: "pr-6",
                cell: (e) => (
                  <span className="font-tabular text-inkSecondary dark:text-darkSecondary">
                    {e.price <= 0 ? "Gratis" : formatIDR(e.price)}
                  </span>
                ),
              },
              {
                key: "status",
                header: "Status",
                className: "pl-4",
                cell: (e) => eventStatusBadge(e.status),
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
              placeholder: "Cari judul, kategori, atau lokasi…",
              ariaLabel: "Cari event",
            }}
            filters={[
              {
                kind: "dropdown",
                ariaLabel: "Filter status event",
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
              render: (e) => (
                <ListCard
                  onClick={() => openEdit(e)}
                  media={<EventCover ev={e} />}
                  badge={eventStatusBadge(e.status)}
                  title={e.title}
                  subtitle={`${EVENT_CATEGORY_LABEL[e.category] ?? e.category} · ${e.registered_count}/${e.capacity} peserta`}
                  description={
                    <span className="text-xs font-tabular text-inkSecondary dark:text-darkSecondary">
                      {new Date(e.start_at).toLocaleDateString("id-ID", {
                        day: "2-digit",
                        month: "short",
                      })}{" "}
                      · {e.price <= 0 ? "Gratis" : formatIDR(e.price)}
                    </span>
                  }
                  actions={actionsFor(e)}
                />
              ),
            }}
            actions={actionsFor}
            onRowClick={openEdit}
            empty={
              showEmpty
                ? {
                    icon: <IconCalendar size={16} />,
                    title: "Belum ada event",
                    hint: "Buat turnamen, workshop, atau clinic pertama Anda.",
                    action: (
                      <Button
                        size="sm"
                        leadingIcon={<IconPlus size={14} />}
                        onClick={() => void navigate({ to: "/events/new" })}
                      >
                        Buat Event
                      </Button>
                    ),
                  }
                : {
                    title: "Tidak ada event cocok",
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
