import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams } from "@tanstack/react-router";
import * as React from "react";
import { BookingBadge } from "@/features/bookings/BookingBadge";
import { fetchBookings, fetchResourceSlots, fetchResources } from "@/features/bookings/service";
import { fetchTenantSlug } from "@/features/content/service";
import { fetchOnboardingStatus } from "@/features/onboarding/service";
import { type ResourceItem, ResourceSidePanel } from "@/features/resources/ResourceSidePanel";
import { fetchSites, type Site } from "@/features/site/service";
import { formatDateTime, formatIDR } from "@/lib/format";
import { publicSiteUrl } from "@/lib/public-site";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable } from "@/shared/DataTable";
import {
  IconArrowLeft,
  IconBuilding,
  IconCalendar,
  IconCheck,
  IconChevronRight,
  IconCopy,
  IconEdit,
  IconExternal,
  IconMapPin,
  IconPlus,
  IconSliders,
  IconTicket,
} from "@/shared/icons";
import { StatCard } from "@/shared/StatCard";
import { StateArtwork } from "@/shared/StateArtwork";
import { EmptyState, ErrorState, LoadingState, StatSkeleton } from "@/shared/States";
import { useToast } from "@/shared/Toast";

type DisplayStatus = "active" | "disabled" | "pending";

function displayStatus(s: Site, onboardingLoaded: boolean, onboardingDone: boolean): DisplayStatus {
  if (s.status === "disabled") return "disabled";
  if (onboardingLoaded && !onboardingDone) return "pending";
  return "active";
}

function statusBadge(status: DisplayStatus) {
  if (status === "disabled") return <Badge tone="danger">Nonaktif</Badge>;
  if (status === "pending") return <Badge tone="warn">Pending</Badge>;
  return <Badge tone="ok">Aktif</Badge>;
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

function CopyButton({
  value,
  label,
  onCopied,
}: {
  value: string;
  label: string;
  onCopied?: () => void;
}) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      onCopied?.();
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={copied ? `${label} disalin` : `Salin ${label}`}
      title={copied ? "Disalin" : `Salin ${label}`}
      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-inkSecondary dark:text-darkSecondary transition-colors ease-soft hover:bg-subtle dark:hover:bg-darkSubtle hover:text-inkPrimary dark:hover:text-darkInk focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent/30"
    >
      {copied ? (
        <IconCheck size={13} className="text-[var(--status-ok-fg)]" />
      ) : (
        <IconCopy size={13} />
      )}
    </button>
  );
}

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
      <dt className="shrink-0 text-[12px] text-inkSecondary dark:text-darkSecondary">{label}</dt>
      <dd className="min-w-0 break-words text-right text-xs text-inkPrimary dark:text-darkInk">
        {children}
      </dd>
    </div>
  );
}

function QuickLink({
  icon,
  label,
  hint,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ease-soft hover:bg-subtle/55 dark:hover:bg-darkSubtle/55 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-accent/30"
    >
      <span className="shrink-0 text-inkSecondary dark:text-darkSecondary transition-colors ease-soft group-hover:text-tealAccent">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-medium text-inkPrimary dark:text-darkInk">{label}</span>
        <span className="block truncate text-[12px] text-inkSecondary dark:text-darkSecondary">
          {hint}
        </span>
      </span>
      <IconChevronRight
        size={14}
        className="shrink-0 text-inkSecondary dark:text-darkSecondary transition-transform ease-soft group-hover:translate-x-0.5 group-hover:text-inkPrimary dark:group-hover:text-darkInk"
      />
    </button>
  );
}

export default function SiteDetailPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const navigate = useNavigate();
  const { toast } = useToast();
  const [activePhotoIdx, setActivePhotoIdx] = React.useState(0);
  const [failedSrcs, setFailedSrcs] = React.useState<Record<string, boolean>>({});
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
      <div className="animate-page mx-auto flex w-full max-w-[1040px] flex-col gap-6">
        <button
          type="button"
          onClick={() => void navigate({ to: "/sites" })}
          className="inline-flex w-fit items-center gap-1.5 text-xs text-inkSecondary dark:text-darkSecondary transition-colors ease-soft hover:text-inkPrimary dark:hover:text-darkInk"
        >
          <IconArrowLeft size={14} />
          Semua cabang
        </button>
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
      <div className="animate-page mx-auto flex w-full max-w-[1040px] flex-col gap-6">
        <div className="h-4 w-28 shimmer-bg rounded-[14px]" />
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
      <div className="animate-page mx-auto flex w-full max-w-[1040px] flex-col gap-6">
        <button
          type="button"
          onClick={() => void navigate({ to: "/sites" })}
          className="inline-flex w-fit items-center gap-1.5 text-xs text-inkSecondary dark:text-darkSecondary transition-colors ease-soft hover:text-inkPrimary dark:hover:text-darkInk"
        >
          <IconArrowLeft size={14} />
          Semua cabang
        </button>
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
  const photos = site.photos ?? [];
  const safeIdx = activePhotoIdx < photos.length ? activePhotoIdx : 0;
  const activePhoto = photos[safeIdx];
  const venueAddress = [site.address, site.city].filter(Boolean).join(", ");

  const siteResources = (resourcesQ.data ?? []).filter((r) => r.site_id === site.id);
  const activeResources = siteResources.filter((r) => r.is_active !== false).length;

  const siteSlotsToday = (slotsQ.data ?? []).filter((s) => s.site_id === site.id);
  const openSlotsToday = siteSlotsToday.filter((s) => s.status === "open").length;
  const capTotal = siteSlotsToday.reduce((acc, s) => acc + (s.cap_total ?? 0), 0);
  const capBooked = siteSlotsToday.reduce((acc, s) => acc + (s.cap_booked ?? 0), 0);

  const recentBookings = bookingsQ.data?.items ?? [];
  const totalBookings = bookingsQ.data?.total ?? 0;

  const markFailed = (src: string) => {
    setFailedSrcs((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  return (
    <div className="animate-page mx-auto flex w-full max-w-[1040px] flex-col gap-6">
      {/* Header bersih */}
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={() => void navigate({ to: "/sites" })}
          className="inline-flex w-fit items-center gap-1.5 text-xs text-inkSecondary dark:text-darkSecondary transition-colors ease-soft hover:text-inkPrimary dark:hover:text-darkInk focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent/30"
        >
          <IconArrowLeft size={14} />
          Semua cabang
        </button>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <h1 className="truncate text-[26px] font-bold leading-tight tracking-[-0.025em] text-inkPrimary dark:text-darkInk">
              {site.name}
            </h1>
            {statusBadge(status)}
            {site.is_primary ? (
              <Badge tone="info" dot={false}>
                Utama
              </Badge>
            ) : null}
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
            <Button
              size="sm"
              leadingIcon={<IconEdit size={14} />}
              onClick={() => void navigate({ to: "/sites/$id/edit", params: { id: site.id } })}
            >
              Ubah cabang
            </Button>
          </div>
        </div>
      </div>

      {/* KPI ringkasan cabang — SSOT StatCard */}
      {resourcesQ.isError ? (
        <ErrorState
          error={resourcesQ.error}
          title="Resource gagal dimuat"
          onRetry={() => void resourcesQ.refetch()}
        />
      ) : null}
      {slotsQ.isError ? (
        <ErrorState
          error={slotsQ.error}
          title="Slot gagal dimuat"
          onRetry={() => void slotsQ.refetch()}
        />
      ) : null}
      {bookingsQ.isError ? (
        <ErrorState
          error={bookingsQ.error}
          title="Booking gagal dimuat"
          onRetry={() => void bookingsQ.refetch()}
        />
      ) : null}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Resources"
          value={resourcesQ.isLoading || resourcesQ.isError ? "—" : siteResources.length}
          pill={
            resourcesQ.isLoading || resourcesQ.isError
              ? undefined
              : siteResources.length > 0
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
          pill={!slotsQ.isError && capTotal > 0 ? `${capBooked}/${capTotal} kapasitas` : undefined}
        />
        <StatCard
          label="Foto galeri"
          value={photos.length}
          pill={photos.length > 0 ? "siap tampil" : undefined}
        />
      </div>

      {/* Konten utama 2 kolom */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_304px]">
        <div className="flex flex-col gap-4">
          {/* Galeri Foto */}
          <Card>
            <Card.Header title="Galeri cabang" meta={`${photos.length} foto`} />
            {activePhoto && !failedSrcs[activePhoto.src] ? (
              <div className="mt-4 flex flex-col gap-2.5">
                <div className="aspect-[16/9] w-full overflow-hidden rounded-[14px] border border-hairline dark:border-darkHairline bg-canvas dark:bg-darkCanvas">
                  <img
                    src={activePhoto.src}
                    alt={activePhoto.alt || site.name}
                    onError={() => markFailed(activePhoto.src)}
                    className="h-full w-full object-cover"
                  />
                </div>
                {photos.length > 1 ? (
                  <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                    {photos.map((p, idx) => {
                      const active = idx === safeIdx;
                      return (
                        <button
                          key={`${p.src}-${idx}`}
                          type="button"
                          onClick={() => setActivePhotoIdx(idx)}
                          aria-label={`Lihat foto ${idx + 1}`}
                          aria-pressed={active}
                          className={
                            active
                              ? "h-12 w-18 shrink-0 overflow-hidden rounded-[8px] border-2 border-tealAccent"
                              : "h-12 w-18 shrink-0 overflow-hidden rounded-[8px] border border-hairline dark:border-darkHairline opacity-70 transition-opacity ease-soft hover:opacity-100"
                          }
                        >
                          {!failedSrcs[p.src] ? (
                            <img
                              src={p.src}
                              alt={p.alt || `${site.name} ${idx + 1}`}
                              onError={() => markFailed(p.src)}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center bg-canvas dark:bg-darkCanvas text-inkSecondary dark:text-darkSecondary">
                              <IconBuilding size={14} />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="p-4">
                <div className="flex flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed border-hairline dark:border-darkHairline bg-canvas dark:bg-darkCanvas px-4 py-10 text-center">
                  <StateArtwork kind="empty" compact />
                  <p className="text-xs font-medium text-inkPrimary dark:text-darkInk">
                    Belum ada foto cabang
                  </p>
                  <p className="text-[12px] text-inkSecondary dark:text-darkSecondary">
                    Tambahkan foto agar tampilan booking & halaman publik lebih meyakinkan.
                  </p>
                  <Button
                    size="xs"
                    variant="secondary"
                    className="mt-1"
                    leadingIcon={<IconPlus size={12} />}
                    onClick={() =>
                      void navigate({ to: "/sites/$id/edit", params: { id: site.id } })
                    }
                  >
                    Tambah foto
                  </Button>
                </div>
              </div>
            )}
          </Card>

          {/* Resources cabang */}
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

          {/* Booking terbaru cabang */}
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
                  Lihat semua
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
                    cell: (b) => <BookingBadge status={b.status} />,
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
                onRowClick={(b) => void navigate({ to: "/bookings/$id", params: { id: b.id } })}
                empty={{
                  icon: <IconTicket size={16} />,
                  title: "Belum ada booking",
                  hint: "Booking pelanggan untuk cabang ini akan tampil di sini.",
                }}
              />
            </Card.Body>
          </Card>
        </div>

        {/* Kolom kanan sticky */}
        <div className="flex flex-col gap-4 lg:sticky lg:top-20">
          {/* Informasi lokasi */}
          <Card>
            <Card.Header title="Informasi lokasi" />
            <div className="mt-4 flex flex-col gap-3">
              <div className="flex items-start gap-2.5 text-xs">
                <IconMapPin
                  size={14}
                  className="mt-0.5 shrink-0 text-inkSecondary dark:text-darkSecondary"
                />
                <div className="min-w-0">
                  <p className="font-medium text-inkPrimary dark:text-darkInk">
                    {venueAddress || "Alamat belum dilengkapi"}
                  </p>
                  {site.phone ? (
                    <p className="mt-0.5 font-tabular text-inkSecondary dark:text-darkSecondary">
                      {site.phone}
                    </p>
                  ) : (
                    <p className="mt-0.5 text-inkSecondary dark:text-darkSecondary">
                      Nomor telepon belum diisi
                    </p>
                  )}
                </div>
              </div>

              <dl className="divide-y divide-hairline dark:divide-darkHairline border-t border-hairline dark:border-darkHairline pt-2.5">
                <MetaRow label="Slug">
                  <span className="inline-flex items-center gap-1 font-mono text-[12px] text-inkPrimary dark:text-darkInk">
                    /{site.slug}
                    <CopyButton
                      value={site.slug}
                      label="slug"
                      onCopied={() => toast({ title: "Slug disalin", tone: "ok" })}
                    />
                  </span>
                </MetaRow>
                {publicUrl ? (
                  <MetaRow label="Halaman publik">
                    <span className="inline-flex max-w-[180px] items-center gap-1">
                      <a
                        href={publicUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="truncate text-xs text-tealAccent hover:underline"
                      >
                        {publicUrl.replace(/^https?:\/\//, "")}
                      </a>
                      <CopyButton
                        value={publicUrl}
                        label="URL publik"
                        onCopied={() => toast({ title: "URL publik disalin", tone: "ok" })}
                      />
                    </span>
                  </MetaRow>
                ) : null}
              </dl>
            </div>
          </Card>

          {/* Aksi cepat */}
          <Card>
            <Card.Header title="Aksi cepat" />
            <div className="mt-4 divide-y divide-hairline dark:divide-darkHairline">
              <QuickLink
                icon={<IconCalendar size={15} />}
                label="Kelola jadwal"
                hint="Buka atau tutup slot cabang"
                onClick={() => void navigate({ to: "/calendar" })}
              />
              <QuickLink
                icon={<IconSliders size={15} />}
                label="Kelola resources"
                hint="Atur lapangan, harga & durasi"
                onClick={() => void navigate({ to: "/resources" })}
              />
              <QuickLink
                icon={<IconPlus size={15} />}
                label="Buat booking walk-in"
                hint="Catat reservasi langsung lunas"
                onClick={() => void navigate({ to: "/bookings/new" })}
              />
            </div>
          </Card>

          {/* Referensi */}
          <Card>
            <Card.Header title="Referensi" />
            <dl className="mt-4 divide-y divide-hairline dark:divide-darkHairline">
              <MetaRow label="Site ID">
                <span className="inline-flex items-center gap-1 font-mono text-[12px] text-inkSecondary dark:text-darkSecondary">
                  <span>{site.id.slice(0, 12)}…</span>
                  <CopyButton
                    value={site.id}
                    label="Site ID"
                    onCopied={() => toast({ title: "Site ID disalin", tone: "ok" })}
                  />
                </span>
              </MetaRow>
              <MetaRow label="Cabang utama">{site.is_primary ? "Ya" : "Tidak"}</MetaRow>
              <MetaRow label="Kota">{site.city || "—"}</MetaRow>
            </dl>
          </Card>
        </div>
      </div>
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
