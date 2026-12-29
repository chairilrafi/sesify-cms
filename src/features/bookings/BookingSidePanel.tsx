import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { EVENT_CATEGORY_LABEL, type EventRecord, eventStatusBadge } from "@/app/EventsPage";
import { BookingBadge } from "@/features/bookings/BookingBadge";
import {
  type BookingKind,
  bookingStatsKey,
  bookingsKey,
  checkinById,
} from "@/features/bookings/service";
import type { Booking } from "@/features/bookings/types";
import { api } from "@/lib/api";
import { formatDateTime, formatIDR } from "@/lib/format";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { IconCalendar } from "@/shared/icons";
import { SidePanel } from "@/shared/SidePanel";
import { useToast } from "@/shared/Toast";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 py-2 border-b border-hairline dark:border-darkHairline text-[13px]">
      <span className="text-inkSecondary dark:text-darkSecondary shrink-0">{label}</span>
      <span className="font-semibold text-right min-w-0 truncate">{children}</span>
    </div>
  );
}

/** Panel samping detail booking gaya kova (pengganti navigasi ke halaman detail). */
export function BookingSidePanel({
  kind,
  booking,
  onClose,
}: {
  kind: BookingKind;
  booking: Booking | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToast();
  const open = booking !== null;
  // Simpan booking terakhir agar isi panel tidak hilang saat animasi tutup.
  const shown = React.useRef<Booking | null>(booking);
  if (booking) shown.current = booking;
  const b = booking ?? shown.current;

  const checkin = useMutation({
    mutationFn: (id: string) => checkinById(id),
    onSuccess: (data) => {
      toast({
        title: "Check-in berhasil",
        description: data?.customer_name ?? undefined,
        tone: "ok",
      });
      onClose();
      void qc.invalidateQueries({ queryKey: [bookingsKey(kind)] });
      void qc.invalidateQueries({ queryKey: [bookingStatsKey(kind)] });
    },
    onError: () => toast({ title: "Check-in gagal", tone: "danger" }),
  });

  const eventsQ = useQuery({
    queryKey: ["events"],
    queryFn: async () => {
      const res = await api.get("/api/tenant/v1/events");
      const data = res.data as { items?: EventRecord[] } | EventRecord[] | null;
      return Array.isArray(data) ? data : (data?.items ?? []);
    },
    enabled: open && kind === "tenant",
    staleTime: 60_000,
  });

  if (!b) return <SidePanel open={open} onClose={onClose} title="Detail booking" />;

  const matchingEvent = (() => {
    if (kind !== "tenant" || !b.start_at || !eventsQ.data?.length) return null;
    const bStart = new Date(b.start_at).getTime();
    const bEnd = b.end_at ? new Date(b.end_at).getTime() : bStart + 60 * 60_000;
    return (
      eventsQ.data.find((ev) => {
        if (ev.status === "cancelled") return false;
        if (ev.site_id && b.site_id && ev.site_id !== b.site_id) return false;
        const eStart = new Date(ev.start_at).getTime();
        const eEnd = new Date(ev.end_at).getTime();
        return bStart < eEnd && bEnd > eStart;
      }) ?? null
    );
  })();

  const canCheckin = kind === "tenant" && b.status === "paid";

  return (
    <SidePanel
      open={open}
      onClose={onClose}
      title={b.customer_name ?? "Pelanggan"}
      description={`${b.id.slice(0, 8)} · ${b.site_name ?? b.tenant_name ?? "Booking"}`}
      footer={
        canCheckin || (kind === "tenant" && b.status !== "cancelled") ? (
          <>
            {kind === "tenant" && b.status !== "cancelled" ? (
              <Button
                variant="secondary"
                onClick={() => {
                  onClose();
                  void navigate({ to: "/bookings/$id/edit", params: { id: b.id } });
                }}
              >
                Ubah booking
              </Button>
            ) : null}
            {canCheckin ? (
              <Button onClick={() => checkin.mutate(b.id)} disabled={checkin.isPending}>
                {checkin.isPending ? "Memproses…" : "Check-in"}
              </Button>
            ) : null}
          </>
        ) : undefined
      }
    >
      <div className="bg-subtle dark:bg-darkSubtle rounded-[18px] p-5 flex items-center justify-between">
        <div>
          <div className="text-[11.5px] text-inkSecondary dark:text-darkSecondary">Total</div>
          <div className="text-[24px] font-bold tabular-nums">{formatIDR(b.total ?? 0)}</div>
        </div>
        <BookingBadge status={b.status} />
      </div>

      <div className="space-y-2">
        <Row label="Venue">{b.site_name ?? b.tenant_name ?? "—"}</Row>
        <Row label="Resource">{b.resource_name ?? "—"}</Row>
        <Row label="Jadwal">
          <span className="tabular-nums">{b.start_at ? formatDateTime(b.start_at) : "—"}</span>
        </Row>
      </div>

      <div className="space-y-1 text-[13px]">
        <div className="text-[11.5px] font-semibold uppercase tracking-wider text-inkMuted">
          Pelanggan
        </div>
        <p className="text-inkSecondary dark:text-darkSecondary">
          {b.customer_phone ?? "Tanpa nomor WA"}
          {b.customer_email ? ` · ${b.customer_email}` : ""}
        </p>
        {b.notes ? (
          <p className="pt-1 text-inkSecondary dark:text-darkSecondary">{b.notes}</p>
        ) : null}
      </div>

      {matchingEvent ? (
        <div className="rounded-[16px] border border-hairline dark:border-darkHairline bg-canvas/60 dark:bg-darkCanvas/60 p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wider text-inkMuted">
              <IconCalendar size={12} />
              Event Terkait
            </div>
            {eventStatusBadge(matchingEvent.status)}
          </div>
          <div>
            <p className="text-[13.5px] font-semibold text-inkPrimary dark:text-darkInk">
              {matchingEvent.title}
            </p>
            <p className="mt-0.5 text-[12px] text-inkSecondary dark:text-darkSecondary">
              {formatDateTime(matchingEvent.start_at)}
              {matchingEvent.location_label ? ` · ${matchingEvent.location_label}` : ""}
            </p>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              <Badge tone="neutral" dot={false}>
                {EVENT_CATEGORY_LABEL[matchingEvent.category] ?? matchingEvent.category}
              </Badge>
              <span className="text-[12px] font-tabular text-inkSecondary dark:text-darkSecondary">
                {matchingEvent.registered_count}/{matchingEvent.capacity} peserta
              </span>
            </div>
            <Button
              size="xs"
              variant="secondary"
              onClick={() => {
                onClose();
                void navigate({ to: "/events/$id/edit", params: { id: matchingEvent.id } });
              }}
            >
              Kelola
            </Button>
          </div>
        </div>
      ) : null}

      {b.qr_token ? (
        <div className="rounded-[16px] border border-hairline dark:border-darkHairline px-4 py-3 text-[12px]">
          <span className="text-inkSecondary dark:text-darkSecondary">Kode check-in</span>
          <span className="ml-2 font-mono font-semibold">{b.qr_token}</span>
        </div>
      ) : null}
    </SidePanel>
  );
}
