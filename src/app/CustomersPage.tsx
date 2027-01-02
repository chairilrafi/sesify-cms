import { useQuery } from "@tanstack/react-query";
import { useSearch } from "@tanstack/react-router";
import * as React from "react";
import { api } from "@/lib/api";
import { formatDateTime, formatIDR } from "@/lib/format";
import { Badge, type BadgeTone } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable, type RowAction } from "@/shared/DataTable";
import { IconExternal, IconUsers } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { SidePanel } from "@/shared/SidePanel";
import { StatCard } from "@/shared/StatCard";
import { ErrorState, StatSkeleton } from "@/shared/States";

interface CustomerPackageSummary {
  id: string;
  name: string;
  remaining_credits: number;
  expired_at?: string | null;
}

interface CustomerSummary {
  key: string;
  name: string;
  email: string;
  phone: string;
  visits_count: number;
  total_spent: number;
  last_visit_at?: string;
  remaining_credits: number;
  active_packages?: CustomerPackageSummary[];
  segment: "first_timer" | "active" | "at_risk" | "inactive_new" | string;
}

interface CustomerStats {
  total: number;
  first_timer: number;
  active: number;
  at_risk: number;
}

const SEGMENT_META: Record<string, { label: string; tone: BadgeTone; message: string }> = {
  first_timer: {
    label: "First-timer",
    tone: "info",
    message: "Halo kak {name}, terima kasih sudah berkunjung! Yuk jadwalkan sesi berikutnya.",
  },
  active: {
    label: "Aktif",
    tone: "ok",
    message: "Halo kak {name}, terima kasih selalu rutin bersama kami! Ada promo minggu ini lho.",
  },
  at_risk: {
    label: "At-risk (30+ hari)",
    tone: "warn",
    message: "Halo kak {name}, kami kangen! Sudah lebih dari sebulan belum mampir, yuk main lagi.",
  },
  inactive_new: {
    label: "Baru",
    tone: "neutral",
    message: "Halo kak {name}, butuh bantuan untuk menjadwalkan sesi pertama?",
  },
};

const SEGMENT_PILLS = [
  { value: "", label: "Semua" },
  { value: "first_timer", label: "First-timer" },
  { value: "active", label: "Aktif" },
  { value: "at_risk", label: "At-risk" },
];

const TYPE_OPTIONS = [
  { value: "member", label: "Member" },
  { value: "regular", label: "Tamu biasa" },
];

function waHref(c: CustomerSummary): string | null {
  const digits = (c.phone || "").replace(/\D/g, "");
  if (!digits) return null;
  const intl = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  const tpl = SEGMENT_META[c.segment]?.message ?? SEGMENT_META.inactive_new.message;
  const text = tpl.replace("{name}", c.name || "");
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

export default function CustomersPage() {
  const { q: initialQ } = useSearch({ strict: false }) as { q?: string };
  const [segment, setSegment] = React.useState("");
  const [memberType, setMemberType] = React.useState("");
  const [search, setSearch] = React.useState(initialQ ?? "");
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(20);
  const [selected, setSelected] = React.useState<CustomerSummary | null>(null);
  const autoOpenedForRef = React.useRef<string | null>(null);

  const statsQ = useQuery({
    queryKey: ["crm-customers-stats"],
    queryFn: async () => {
      const res = await api.get("/api/tenant/v1/customers/stats");
      return res.data as CustomerStats;
    },
  });

  const listQ = useQuery({
    queryKey: ["crm-customers", segment, memberType, search, page, pageSize],
    queryFn: async () => {
      const qs = new URLSearchParams({ page: String(page), limit: String(pageSize) });
      if (segment) qs.set("segment", segment);
      if (memberType) qs.set("type", memberType);
      if (search.trim()) qs.set("q", search.trim());
      const res = await api.get(`/api/tenant/v1/customers?${qs.toString()}`);
      const items = (Array.isArray(res.data) ? res.data : []) as CustomerSummary[];
      const meta = (res as unknown as { meta?: { total?: number } }).meta;
      return { items, total: typeof meta?.total === "number" ? meta.total : items.length };
    },
  });

  const items = listQ.data?.items ?? [];
  const total = listQ.data?.total ?? 0;
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  React.useEffect(() => {
    if (!initialQ || autoOpenedForRef.current === initialQ || !listQ.isSuccess) return;
    const needle = initialQ.trim().toLowerCase();
    const needleDigits = needle.replace(/\D/g, "");
    const match =
      items.find(
        (c) =>
          (c.email && c.email.toLowerCase() === needle) ||
          (needleDigits && c.phone && c.phone.replace(/\D/g, "") === needleDigits),
      ) ?? (items.length === 1 ? items[0] : undefined);
    autoOpenedForRef.current = initialQ;
    if (match) setSelected(match);
  }, [initialQ, items, listQ.isSuccess]);

  const actionsFor = (c: CustomerSummary): RowAction[] => {
    const href = waHref(c);
    return [
      {
        label: "Follow-up WA",
        icon: <IconExternal size={14} />,
        href: href ?? undefined,
        disabled: !href,
      },
    ];
  };

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Member (CRM)"
        description="Daftar tamu & member aktif, segmen retensi, total belanja, dan follow-up WhatsApp."
      />

      {statsQ.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <StatSkeleton key={i} />
          ))}
        </div>
      ) : statsQ.isError || !statsQ.data ? (
        <ErrorState
          error={statsQ.error}
          title="Statistik member gagal dimuat"
          onRetry={() => void statsQ.refetch()}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total member" value={statsQ.data.total} />
          <StatCard label="First-timer" value={statsQ.data.first_timer} />
          <StatCard label="Aktif" value={statsQ.data.active} pillTone="sage" />
          <StatCard label="At-risk (30+ hari)" value={statsQ.data.at_risk} />
        </div>
      )}

      <Card>
        <Card.Body className="p-0">
          <div
            className={
              listQ.isFetching && !listQ.isLoading
                ? "opacity-65 transition-opacity duration-200"
                : "opacity-100 transition-opacity duration-200"
            }
          >
            {listQ.isFetching && !listQ.isLoading ? (
              <p role="status" className="sr-only">
                Memperbarui member…
              </p>
            ) : null}
            <DataTable<CustomerSummary>
              tableClassName="table-fixed"
              getRowId={(c) => c.key}
              rows={items}
              isLoading={listQ.isLoading}
              error={listQ.isError}
              errorDetail={listQ.error}
              onRetry={() => void listQ.refetch()}
              search={{
                value: search,
                onChange: (v) => {
                  setSearch(v);
                  setPage(1);
                },
                placeholder: "Cari nama, email, atau WA…",
                ariaLabel: "Cari member",
              }}
              filters={[
                {
                  kind: "dropdown",
                  ariaLabel: "Filter tipe pelanggan",
                  placeholder: "Semua tipe",
                  icon: <IconUsers size={13} />,
                  value: memberType,
                  onChange: (v) => {
                    setMemberType(v);
                    setPage(1);
                  },
                  options: TYPE_OPTIONS,
                },
                {
                  kind: "pills",
                  ariaLabel: "Filter segmen member",
                  value: segment,
                  onChange: (v) => {
                    setSegment(v);
                    setPage(1);
                  },
                  options: SEGMENT_PILLS,
                },
              ]}
              onReset={
                segment || memberType || search
                  ? () => {
                      setSegment("");
                      setMemberType("");
                      setSearch("");
                      setPage(1);
                    }
                  : undefined
              }
              columns={[
                {
                  key: "name",
                  header: "Member",
                  className: "w-[28%]",
                  cell: (c) => (
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <p className="truncate font-semibold text-inkPrimary dark:text-darkInk">
                          {c.name || "Tanpa nama"}
                        </p>
                        {c.remaining_credits > 0 ? (
                          <Badge tone="info" dot={false}>
                            Member
                          </Badge>
                        ) : null}
                      </div>
                      <p className="truncate text-xs text-inkSecondary dark:text-darkSecondary">
                        {c.email || c.phone || "—"}
                      </p>
                    </div>
                  ),
                },
                {
                  key: "segment",
                  header: "Segmen",
                  className: "w-[15%]",
                  cell: (c) => {
                    const meta = SEGMENT_META[c.segment] ?? SEGMENT_META.inactive_new;
                    return <Badge tone={meta.tone}>{meta.label}</Badge>;
                  },
                },
                {
                  key: "visits",
                  header: "Kunjungan",
                  align: "right",
                  className: "w-[11%]",
                  cell: (c) => <span className="font-tabular">{c.visits_count}×</span>,
                },
                {
                  key: "credits",
                  header: "Sisa Kredit",
                  align: "right",
                  className: "w-[13%]",
                  cell: (c) => (
                    <span className="font-tabular text-inkSecondary dark:text-darkSecondary">
                      {c.remaining_credits > 0 ? `${c.remaining_credits} kredit` : "—"}
                    </span>
                  ),
                },
                {
                  key: "spent",
                  header: "Total Belanja",
                  align: "right",
                  className: "w-[15%]",
                  cell: (c) => (
                    <span className="font-semibold font-tabular">{formatIDR(c.total_spent)}</span>
                  ),
                },
                {
                  key: "last",
                  header: "Terakhir Datang",
                  className: "w-[14%]",
                  cell: (c) => (
                    <span className="text-xs font-tabular text-inkSecondary dark:text-darkSecondary whitespace-nowrap">
                      {c.last_visit_at ? formatDateTime(c.last_visit_at) : "—"}
                    </span>
                  ),
                },
              ]}
              actions={actionsFor}
              onRowClick={setSelected}
              pagination={{
                page,
                pageSize,
                total,
                onPageChange: setPage,
                onPageSizeChange: (n) => {
                  setPageSize(n);
                  setPage(1);
                },
                info: `${from} – ${to} dari ${total} member`,
              }}
              empty={{
                icon: <IconUsers size={16} />,
                title: "Belum ada data member",
                hint: "Data member otomatis terkumpul dari booking yang masuk.",
              }}
            />
          </div>
        </Card.Body>
      </Card>

      <SidePanel
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.name || "Detail member"}
        description={selected?.email || selected?.phone || undefined}
        footer={
          selected && waHref(selected) ? (
            <Button
              size="sm"
              leadingIcon={<IconExternal size={14} />}
              onClick={() => {
                const url = waHref(selected);
                if (url) window.open(url, "_blank", "noreferrer");
              }}
            >
              Follow-up via WhatsApp
            </Button>
          ) : undefined
        }
      >
        {selected ? (
          <div className="space-y-4">
            <div className="rounded-[16px] bg-subtle p-4 dark:bg-darkSubtle flex items-center justify-between">
              <div>
                <p className="text-[11.5px] text-inkSecondary dark:text-darkSecondary">
                  Total belanja
                </p>
                <p className="text-xl font-bold font-tabular">{formatIDR(selected.total_spent)}</p>
              </div>
              <Badge tone={(SEGMENT_META[selected.segment] ?? SEGMENT_META.inactive_new).tone}>
                {(SEGMENT_META[selected.segment] ?? SEGMENT_META.inactive_new).label}
              </Badge>
            </div>
            <div className="space-y-2 text-[13px]">
              <div className="flex justify-between border-b border-hairline py-2 dark:border-darkHairline">
                <span className="text-inkSecondary dark:text-darkSecondary">Nomor WA</span>
                <span className="font-medium font-tabular">{selected.phone || "—"}</span>
              </div>
              <div className="flex justify-between border-b border-hairline py-2 dark:border-darkHairline">
                <span className="text-inkSecondary dark:text-darkSecondary">Email</span>
                <span className="font-medium">{selected.email || "—"}</span>
              </div>
              <div className="flex justify-between border-b border-hairline py-2 dark:border-darkHairline">
                <span className="text-inkSecondary dark:text-darkSecondary">Total kunjungan</span>
                <span className="font-medium font-tabular">{selected.visits_count}×</span>
              </div>
              <div className="flex justify-between border-b border-hairline py-2 dark:border-darkHairline">
                <span className="text-inkSecondary dark:text-darkSecondary">Sisa kredit</span>
                <span className="font-medium font-tabular">
                  {selected.remaining_credits > 0 ? `${selected.remaining_credits} kredit` : "—"}
                </span>
              </div>
              <div className="flex justify-between border-b border-hairline py-2 dark:border-darkHairline">
                <span className="text-inkSecondary dark:text-darkSecondary">Terakhir datang</span>
                <span className="font-medium font-tabular">
                  {selected.last_visit_at ? formatDateTime(selected.last_visit_at) : "—"}
                </span>
              </div>
            </div>
            {selected.active_packages && selected.active_packages.length > 0 ? (
              <div className="space-y-2">
                <div className="text-[11.5px] font-semibold uppercase tracking-wider text-inkMuted">
                  Paket Aktif
                </div>
                <div className="space-y-2">
                  {selected.active_packages.map((pkg) => (
                    <div
                      key={pkg.id}
                      className="rounded-[14px] border border-hairline dark:border-darkHairline bg-canvas/60 dark:bg-darkCanvas/60 px-3.5 py-2.5 flex items-center justify-between gap-2 text-[12.5px]"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold truncate text-inkPrimary dark:text-darkInk">
                          {pkg.name}
                        </p>
                        <p className="text-[11.5px] text-inkSecondary dark:text-darkSecondary">
                          {pkg.expired_at
                            ? `Berlaku s/d ${formatDateTime(pkg.expired_at)}`
                            : "Tanpa masa berlaku"}
                        </p>
                      </div>
                      <Badge tone="info" dot={false}>
                        {pkg.remaining_credits} kredit
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </SidePanel>
    </div>
  );
}
