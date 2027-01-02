import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams, useRouterState } from "@tanstack/react-router";
import * as React from "react";
import { BookingBadge } from "@/features/bookings/BookingBadge";
import { fetchBookings, fetchResourceSlots, fetchResources } from "@/features/bookings/service";
import { fetchTenantSlug } from "@/features/content/service";
import { fetchOnboardingStatus } from "@/features/onboarding/service";
import { type ResourceItem, ResourceSidePanel } from "@/features/resources/ResourceSidePanel";
import { SiteSummaryCards } from "@/features/site/SiteSummaryCards";
import { fetchSites, type Site } from "@/features/site/service";
import type { SiteEditSection } from "@/features/site/site-edit";
import { formatDateTime, formatIDR } from "@/lib/format";
import { publicSiteUrl } from "@/lib/public-site";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable } from "@/shared/DataTable";
import { IconBuilding, IconExternal, IconPlus, IconSliders, IconTicket } from "@/shared/icons";
import { StatCard } from "@/shared/StatCard";
import { EmptyState, ErrorState, LoadingState, StatSkeleton } from "@/shared/States";
import { Tabs } from "@/shared/Tabs";
import { useToast } from "@/shared/Toast";

type DisplayStatus = "active" | "disabled" | "pending";

function displayStatus(s: Site, onboardingLoaded: boolean, onboardingDone: boolean): DisplayStatus {
  if (s.status === "disabled") return "disabled";
  if (onboardingLoaded && !onboardingDone) return "pending";
  return "active";
}

function resourceTypeLabel(type?: string): string {
  if (!type) return "Layanan";
  const map: Record<string, string> = {
    court: "Lapangan",
    room: "Ruangan",
    studio: "Studio",
    table: "Meja",
    therapist: "Terapis",
  };
  return map[type] ?? type.charAt(0).toUpperCase() + type.slice(1);
}

function todayBoundsIso(): { from: string; to: string } {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { from: start.toISOString(), to: end.toISOString() };
}

export default function SiteDetailPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const navigate = useNavigate();
  const { toast } = useToast();
  const editRequested = useRouterState({
    select: (state) => new URLSearchParams(state.location.searchStr).get("edit") === "identity",
  });
  const [editing, setEditing] = React.useState<SiteEditSection | null>(() =>
    editRequested ? "identity" : null,
  );
  const [tab, setTab] = React.useState("summary");
  const [resPanelOpen, setResPanelOpen] = React.useState(false);
  const [resTarget, setResTarget] = React.useState<ResourceItem | null>(null);

  const sitesQ = useQuery({ queryKey: ["sites"], queryFn: fetchSites });
  const site = React.useMemo(() => (sitesQ.data ?? []).find((s) => s.id === id), [sitesQ.data, id]);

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

  const resourcesQ = useQuery({
    queryKey: ["site-detail-resources"],
    queryFn: fetchResources,
    enabled: Boolean(site),
  });

  const bookingsQ = useQuery({
    queryKey: ["site-detail-bookings", id],
    queryFn: () => fetchBookings({ kind: "tenant", page: 1, pageSize: 5, siteId: id }),
    enabled: Boolean(id),
  });

  const todayBounds = React.useMemo(() => todayBoundsIso(), []);
  const slotsQ = useQuery({
    queryKey: ["site-detail-slots", id, todayBounds.from],
    queryFn: () => fetchResourceSlots({ from: todayBounds.from, to: todayBounds.to }),
    enabled: Boolean(site),
  });

  if (sitesQ.isError) {
    return (
      <div className="animate-page flex w-full flex-col gap-6">
        <Card>
          <Card.Body>
            <ErrorState
              error={sitesQ.error}
              title="Gagal memuat cabang"
              hint="Data cabang tidak dapat diambil saat ini."
              onRetry={() => void sitesQ.refetch()}
            />
          </Card.Body>
        </Card>
      </div>
    );
  }

  if (sitesQ.isLoading) {
    return (
      <div className="animate-page flex w-full flex-col gap-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <StatSkeleton key={i} />
          ))}
        </div>
        <Card>
          <Card.Body>
            <LoadingState rows={6} />
          </Card.Body>
        </Card>
      </div>
    );
  }

  if (!site) {
    return (
      <div className="animate-page flex w-full flex-col gap-6">
        <Card>
          <Card.Body>
            <EmptyState
              icon={<IconBuilding size={16} />}
              title="Cabang tidak ditemukan"
              hint="Data mungkin sudah dihapus atau tautan tidak valid."
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void navigate({ to: "/sites" })}
                >
                  Kembali ke daftar
                </Button>
              }
            />
          </Card.Body>
        </Card>
      </div>
    );
  }

  const status = displayStatus(site, Boolean(onboardingQ.data), onboardingDone);
  const tenantSlug = tenantSlugQ.data ?? "";
  const publicUrl = tenantSlug ? publicSiteUrl(tenantSlug, site.slug) : null;

  const siteResources = (resourcesQ.data ?? []).filter((r) => r.site_id === site.id);
  const activeResources = siteResources.filter((r) => r.is_active !== false).length;

  const siteSlotsToday = (slotsQ.data ?? []).filter((s) => s.site_id === site.id);
  const openSlotsToday = siteSlotsToday.filter((s) => s.status === "open").length;
  const capTotal = siteSlotsToday.reduce((acc, s) => acc + (s.cap_total ?? 0), 0);
  const capBooked = siteSlotsToday.reduce((acc, s) => acc + (s.cap_booked ?? 0), 0);

  const recentBookings = bookingsQ.data?.items ?? [];
  const totalBookings = bookingsQ.data?.total ?? 0;

  return (
    <div className="animate-page flex w-full flex-col gap-6">
      {/* Header bersih */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <h1 className="truncate text-[26px] font-bold leading-tight tracking-[-0.025em] text-inkPrimary dark:text-darkInk">
              {site.name}
            </h1>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {publicUrl ? (
              <a
                href={publicUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-hairline dark:border-darkHairline bg-surface dark:bg-darkCard px-3.5 text-xs font-medium text-inkPrimary dark:text-darkInk transition-[border-color,color] ease-soft hover:border-tealAccent hover:text-tealAccent"
              >
                <IconExternal size={14} />
                Pratinjau
              </a>
            ) : null}
          </div>
        </div>
      </div>

      <Tabs
        value={tab}
        onChange={(next) => {
          if (editing && next !== tab) {
            toast({ title: "Simpan atau batalkan perubahan terlebih dahulu", tone: "warn" });
            return;
          }
          setTab(next);
        }}
        items={[
          {
            value: "summary",
            label: "Ringkasan",
            content: (
              <div className="space-y-4">
                {slotsQ.isError ? (
                  <ErrorState
                    error={slotsQ.error}
                    title="Slot gagal dimuat"
                    onRetry={() => void slotsQ.refetch()}
                  />
                ) : null}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <StatCard
                    label="Resources"
                    value={resourcesQ.isLoading || resourcesQ.isError ? "—" : siteResources.length}
                    pill={
                      siteResources.length > 0 && !resourcesQ.isError
                        ? `${activeResources} aktif`
                        : undefined
                    }
                  />
                  <StatCard
                    label="Total booking"
                    value={bookingsQ.isLoading || bookingsQ.isError ? "—" : totalBookings}
                    pill="seluruh periode"
                  />
                  <StatCard
                    label="Slot hari ini"
                    value={slotsQ.isLoading || slotsQ.isError ? "—" : openSlotsToday}
                    pill={
                      !slotsQ.isError && capTotal > 0
                        ? `${capBooked}/${capTotal} kapasitas`
                        : undefined
                    }
                  />
                </div>
                <SiteSummaryCards
                  site={site}
                  displayStatus={
                    status === "active"
                      ? "Aktif"
                      : status === "disabled"
                        ? "Nonaktif"
                        : "Belum siap tayang"
                  }
                  publicUrl={publicUrl}
                  editing={editing}
                  onEditingChange={(section) => {
                    setEditing(section);
                    if (!section && editRequested) {
                      void navigate({
                        to: "/sites/$id",
                        params: { id },
                        search: {} as never,
                        replace: true,
                      });
                    }
                  }}
                />
              </div>
            ),
          },
          {
            value: "resources",
            label: "Resource",
            content: (
              <Card>
                <Card.Header
                  title="Resources di cabang ini"
                  meta={`${siteResources.length} item`}
                  action={
                    <Button
                      size="xs"
                      variant="secondary"
                      leadingIcon={<IconPlus size={12} />}
                      onClick={() => {
                        setResTarget(null);
                        setResPanelOpen(true);
                      }}
                    >
                      Tambah
                    </Button>
                  }
                />
                <Card.Body className="p-0">
                  <DataTable
                    columns={[
                      {
                        key: "name",
                        header: "Nama",
                        cell: (r) => (
                          <span className="font-medium text-inkPrimary dark:text-darkInk">
                            {r.name}
                          </span>
                        ),
                      },
                      {
                        key: "type",
                        header: "Tipe",
                        cell: (r) => (
                          <span className="text-inkSecondary dark:text-darkSecondary">
                            {resourceTypeLabel(r.type)}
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
                        key: "capacity",
                        header: "Kapasitas",
                        align: "right",
                        cell: (r) => (
                          <span className="font-tabular text-inkSecondary dark:text-darkSecondary">
                            {r.capacity ?? 1}
                          </span>
                        ),
                      },
                      {
                        key: "price",
                        header: "Harga",
                        align: "right",
                        cell: (r) => (
                          <span className="font-medium font-tabular text-inkPrimary dark:text-darkInk">
                            {formatIDR(r.price)}
                          </span>
                        ),
                      },
                      {
                        key: "status",
                        header: "Status",
                        cell: (r) =>
                          r.is_active === false ? (
                            <Badge tone="neutral">Nonaktif</Badge>
                          ) : (
                            <Badge tone="ok">Aktif</Badge>
                          ),
                      },
                    ]}
                    rows={siteResources}
                    isLoading={resourcesQ.isLoading}
                    error={resourcesQ.isError}
                    errorDetail={resourcesQ.error}
                    onRetry={() => void resourcesQ.refetch()}
                    onRowClick={(r) => {
                      setResTarget({
                        id: r.id,
                        site_id: r.site_id ?? site.id,
                        type: r.type ?? "court",
                        name: r.name,
                        capacity: r.capacity ?? 1,
                        duration_min: r.duration_min,
                        price: r.price,
                        is_active: r.is_active,
                      });
                      setResPanelOpen(true);
                    }}
                    empty={{
                      icon: <IconSliders size={16} />,
                      title: "Belum ada resource",
                      hint: "Tambahkan lapangan, studio, atau ruangan untuk cabang ini.",
                      action: (
                        <Button
                          size="xs"
                          variant="secondary"
                          onClick={() => void navigate({ to: "/resources" })}
                        >
                          Ke Resources
                        </Button>
                      ),
                    }}
                  />
                </Card.Body>
              </Card>
            ),
          },
          {
            value: "bookings",
            label: "Booking",
            content: (
              <Card>
                <Card.Header
                  title="Booking terbaru"
                  meta={`${totalBookings} total`}
                  action={
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => void navigate({ to: "/bookings" })}
                    >
                      Semua booking
                    </Button>
                  }
                />
                <Card.Body className="p-0">
                  <DataTable
                    columns={[
                      {
                        key: "customer",
                        header: "Pelanggan",
                        cell: (b) => (
                          <span className="font-medium text-inkPrimary dark:text-darkInk">
                            {b.customer_name ?? "—"}
                          </span>
                        ),
                      },
                      {
                        key: "service",
                        header: "Layanan",
                        cell: (b) => (
                          <span className="text-inkSecondary dark:text-darkSecondary">
                            {b.resource_name ?? "—"}
                          </span>
                        ),
                      },
                      {
                        key: "schedule",
                        header: "Jadwal",
                        cell: (b) => (
                          <span className="text-xs font-tabular text-inkSecondary dark:text-darkSecondary">
                            {b.start_at ? formatDateTime(b.start_at) : "—"}
                          </span>
                        ),
                      },
                      {
                        key: "status",
                        header: "Status",
                        cell: (b) => (
                          <BookingBadge status={b.status} endAt={b.end_at} startAt={b.start_at} />
                        ),
                      },
                      {
                        key: "total",
                        header: "Total",
                        align: "right",
                        cell: (b) => (
                          <span className="font-medium font-tabular text-inkPrimary dark:text-darkInk">
                            {formatIDR(b.total ?? 0)}
                          </span>
                        ),
                      },
                    ]}
                    rows={recentBookings}
                    isLoading={bookingsQ.isLoading}
                    error={bookingsQ.isError}
                    errorDetail={bookingsQ.error}
                    onRetry={() => void bookingsQ.refetch()}
                    onRowClick={(b) =>
                      void navigate({ to: "/bookings", search: { booking: b.id } })
                    }
                    empty={{
                      icon: <IconTicket size={16} />,
                      title: "Belum ada booking",
                      hint: "Booking pelanggan untuk cabang ini akan tampil di sini.",
                    }}
                  />
                </Card.Body>
              </Card>
            ),
          },
        ]}
      />
      <ResourceSidePanel
        open={resPanelOpen}
        target={resTarget}
        defaultSiteId={site.id}
        sites={(sitesQ.data ?? []).map((s) => ({ id: s.id, name: s.name, slug: s.slug }))}
        onClose={() => setResPanelOpen(false)}
      />
    </div>
  );
}
