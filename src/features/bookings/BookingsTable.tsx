import { keepPreviousData, useQuery } from "@tanstack/react-query";
import * as React from "react";
import { BookingBadge, isBookingPast, STATUS_LABELS } from "@/features/bookings/BookingBadge";
import { BookingSidePanel } from "@/features/bookings/BookingSidePanel";
import {
  type BookingKind,
  bookingsKey,
  fetchBooking,
  fetchBookings,
} from "@/features/bookings/service";
import type { Booking, BookingStatus } from "@/features/bookings/types";
import { fetchSites } from "@/features/site/service";
import { api } from "@/lib/api";
import { formatDateTime, formatIDR } from "@/lib/format";
import { useDebounced } from "@/lib/use-debounced";
import { type DataColumn, DataTable, type RowAction } from "@/shared/DataTable";
import { type DateRangeValue, rangeToIso } from "@/shared/DateRangePicker";
import { IconBuilding, IconEdit, IconScan } from "@/shared/icons";
import { ErrorState } from "@/shared/States";

type StatusFilter = BookingStatus | "completed" | "";

const STATUS_PILLS: { value: StatusFilter; label: string }[] = [
  { value: "", label: "Semua" },
  { value: "pending", label: STATUS_LABELS.pending },
  { value: "paid", label: STATUS_LABELS.paid },
  { value: "checked_in", label: STATUS_LABELS.checked_in },
  { value: "completed", label: "Selesai" },
];

/**
 * Tabel booking (tenant/console) gaya kova: toolbar (venue, search, pill
 * status) + tabel + pagination di dalam satu Card. Klik baris membuka
 * sidepanel detail (SSOT), baris punya aksi hover ubah/check-in.
 */
export function BookingsTable({
  kind,
  dateRange,
  openBookingId,
  onClearBookingId,
}: {
  kind: BookingKind;
  dateRange: DateRangeValue;
  openBookingId?: string;
  onClearBookingId?: () => void;
}) {
  const [siteId, setSiteId] = React.useState("");
  const [status, setStatus] = React.useState<StatusFilter>("");
  const [searchInput, setSearchInput] = React.useState("");
  const search = useDebounced(searchInput);
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(10);
  const [selected, setSelected] = React.useState<Booking | null>(null);

  const isTenant = kind === "tenant";
  const range = rangeToIso(dateRange.from, dateRange.to);

  const queryKey = bookingsKey(kind);
  const query = useQuery({
    queryKey: [
      queryKey,
      page,
      pageSize,
      status || "semua",
      search,
      isTenant ? siteId : null,
      range.from ?? null,
      range.to ?? null,
    ],
    queryFn: () =>
      fetchBookings({
        kind,
        page,
        pageSize,
        status: status || undefined,
        search,
        siteId: isTenant ? siteId || undefined : undefined,
        from: range.from,
        to: range.to,
      }),
    placeholderData: keepPreviousData,
  });

  const changeSite = (next: string) => {
    setSiteId(next);
    setPage(1);
  };
  const changeStatus = (next: StatusFilter) => {
    setStatus(next);
    setPage(1);
  };
  const changeSearch = (next: string) => {
    setSearchInput(next);
    setPage(1);
  };
  const changePageSize = (n: number) => {
    setPageSize(n);
    setPage(1);
  };

  const tenantsQ = useQuery({
    queryKey: ["booking-tenant-names"],
    queryFn: async () => {
      const data = (await api.get("/api/console/v1/tenants")).data as
        | { id: string; name: string }[]
        | { items?: { id: string; name: string }[] }
        | null;
      return Array.isArray(data) ? data : (data?.items ?? []);
    },
    enabled: kind === "console",
  });
  const names = React.useMemo(
    () => new Map((tenantsQ.data ?? []).map((t) => [t.id, t.name])),
    [tenantsQ.data],
  );

  const sitesQ = useQuery({
    queryKey: ["booking-sites"],
    queryFn: fetchSites,
    enabled: isTenant,
  });
  const siteOptions = React.useMemo(
    () => [
      { value: "", label: "Semua venue" },
      ...(sitesQ.data ?? []).map((s) => ({ value: s.id, label: s.name })),
    ],
    [sitesQ.data],
  );

  const items = query.data?.items ?? [];
  const total = query.data?.total ?? 0;
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  const deepLinkMatch = openBookingId ? items.find((i) => i.id === openBookingId) : undefined;
  const deepLinkQ = useQuery({
    queryKey: ["booking", kind, openBookingId],
    queryFn: () => fetchBooking(kind, openBookingId as string),
    enabled: Boolean(openBookingId) && !deepLinkMatch,
    staleTime: 15_000,
  });
  const activeBooking =
    selected ?? (openBookingId ? (deepLinkMatch ?? deepLinkQ.data ?? null) : null);

  const columns: DataColumn<Booking>[] = [
    {
      key: "customer",
      header: "Pelanggan",
      cell: (b) => (
        <span className="block">
          <span className="block font-semibold text-[13px]">{b.customer_name ?? "—"}</span>
        </span>
      ),
    },
    ...(kind === "console"
      ? [
          {
            key: "tenant",
            header: "Tenant",
            cell: (b: Booking) => (
              <span className="text-inkSecondary dark:text-darkSecondary">
                {names.get(b.tenant_id ?? "") ?? (b.tenant_id ? b.tenant_id.slice(0, 8) : "—")}
              </span>
            ),
          },
        ]
      : []),
    {
      key: "venue",
      header: "Venue",
      cell: (b) => (
        <span className="text-inkSecondary dark:text-darkSecondary">{b.site_name ?? "—"}</span>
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
      cell: (b) => <BookingBadge status={b.status} endAt={b.end_at} startAt={b.start_at} />,
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      cell: (b) => (
        <span className="font-bold font-tabular text-inkPrimary dark:text-darkInk">
          {formatIDR(b.total ?? 0)}
        </span>
      ),
    },
  ];

  const actions = (b: Booking): RowAction[] => [
    {
      label: "Ubah",
      icon: <IconEdit size={14} />,
      onClick: () => setSelected(b),
      hidden: !isTenant,
    },
    {
      label: "Check-in",
      icon: <IconScan size={14} />,
      onClick: () => setSelected(b),
      disabled: b.status !== "paid",
      hidden: isBookingPast(b.end_at, b.start_at),
    },
  ];

  return (
    <div
      className={
        query.isFetching && !query.isLoading
          ? "opacity-65 transition-opacity duration-200 ease-out"
          : "opacity-100 transition-opacity duration-200 ease-out"
      }
    >
      {sitesQ.isError ? (
        <ErrorState
          error={sitesQ.error}
          title="Daftar venue gagal dimuat"
          onRetry={() => void sitesQ.refetch()}
        />
      ) : null}
      {tenantsQ.isError ? (
        <ErrorState
          error={tenantsQ.error}
          title="Nama tenant gagal dimuat"
          onRetry={() => void tenantsQ.refetch()}
        />
      ) : null}
      {query.isFetching && !query.isLoading ? (
        <p role="status" className="sr-only">
          Memperbarui booking…
        </p>
      ) : null}
      <DataTable<Booking>
        columns={columns}
        rows={items}
        isLoading={query.isLoading}
        error={query.isError}
        errorDetail={query.error}
        onRetry={() => void query.refetch()}
        getRowId={(row) => row.id}
        search={{
          value: searchInput,
          onChange: changeSearch,
          placeholder: "Cari pelanggan, ID, resource…",
          ariaLabel: "Cari booking",
        }}
        filters={[
          ...(isTenant && !sitesQ.isError && !sitesQ.isLoading
            ? [
                {
                  kind: "dropdown" as const,
                  ariaLabel: "Filter venue",
                  placeholder: "Semua venue",
                  icon: <IconBuilding size={13} />,
                  value: siteId,
                  onChange: changeSite,
                  options: siteOptions,
                },
              ]
            : []),
          {
            kind: "pills" as const,
            ariaLabel: "Filter status booking",
            value: status,
            onChange: (v: string) => changeStatus(v as StatusFilter),
            options: STATUS_PILLS,
          },
        ]}
        onReset={
          siteId || status || searchInput
            ? () => {
                setSiteId("");
                setStatus("");
                setSearchInput("");
                setPage(1);
              }
            : undefined
        }
        actions={actions}
        onRowClick={(b) => setSelected(b)}
        pagination={{
          page,
          pageSize,
          total,
          onPageChange: setPage,
          onPageSizeChange: changePageSize,
          info: `${from} – ${to} dari ${total} booking`,
        }}
        empty={{
          icon: <IconScan size={16} />,
          title: "Belum ada booking",
          hint: "Booking dari landing (hold 12 menit → bayar → QR) akan muncul di sini.",
        }}
      />

      <BookingSidePanel
        kind={kind}
        booking={activeBooking}
        onClose={() => {
          setSelected(null);
          if (openBookingId) onClearBookingId?.();
        }}
      />
    </div>
  );
}
