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
  fetchBooking,
} from "@/features/bookings/service";
import type { Booking } from "@/features/bookings/types";
import { InvoicePreviewDialog } from "@/features/invoices/InvoicePreviewDialog";
import {
  fetchInvoiceByBookingId,
  fetchInvoiceHtml,
  type Invoice,
} from "@/features/invoices/service";
import {
  approveProof,
  fetchProofs,
  type PaymentProof,
  rejectProof,
} from "@/features/payment/service";
import { api } from "@/lib/api";
import { formatDateTime, formatIDR } from "@/lib/format";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Dialog } from "@/shared/Dialog";
import { FilterDropdown } from "@/shared/FilterDropdown";
import { Field, Input, Textarea } from "@/shared/Input";
import {
  IconCalendar,
  IconCheck,
  IconClose,
  IconDownload,
  IconExternal,
  IconPrinter,
} from "@/shared/icons";
import { SidePanel } from "@/shared/SidePanel";
import { EmptyState, ErrorState, LoadingState } from "@/shared/States";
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

  const detailQ = useQuery({
    queryKey: ["booking", kind, b?.id],
    queryFn: () => fetchBooking(kind, b?.id ?? ""),
    enabled: open && kind === "tenant" && Boolean(b?.id),
    staleTime: 15_000,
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

  const [settleOpen, setSettleOpen] = React.useState(false);
  const [settleMethod, setSettleMethod] = React.useState("cash");
  const [settleNote, setSettleNote] = React.useState("");
  const [rejectOpen, setRejectOpen] = React.useState(false);
  const [rejectNote, setRejectNote] = React.useState("");
  const [lightboxUrl, setLightboxUrl] = React.useState<string | null>(null);
  const [downloadingProof, setDownloadingProof] = React.useState(false);
  const [failedProofUrl, setFailedProofUrl] = React.useState<string | null>(null);
  const [invoiceOpen, setInvoiceOpen] = React.useState(false);
  const [invoiceLoading, setInvoiceLoading] = React.useState(false);
  const [invoiceError, setInvoiceError] = React.useState<string | null>(null);
  const [invoiceDoc, setInvoiceDoc] = React.useState<{ invoice: Invoice; html: string } | null>(
    null,
  );

  const openBookingInvoice = async (bookingId: string) => {
    setInvoiceOpen(true);
    setInvoiceLoading(true);
    setInvoiceError(null);
    setInvoiceDoc(null);
    try {
      const inv = await fetchInvoiceByBookingId(bookingId);
      if (!inv) {
        setInvoiceOpen(false);
        toast({ title: "Invoice untuk booking ini belum tersedia", tone: "warn" });
        return;
      }
      const html = await fetchInvoiceHtml(inv.id);
      setInvoiceDoc({ invoice: inv, html });
    } catch {
      setInvoiceError("Gagal memuat invoice. Silakan coba lagi.");
    } finally {
      setInvoiceLoading(false);
    }
  };

  const proofsQ = useQuery({
    queryKey: ["payment-proofs", "booking", b?.id],
    queryFn: () => fetchProofs("semua", b?.id),
    enabled: open && kind === "tenant" && Boolean(b?.id),
    staleTime: 15_000,
  });

  const approveM = useMutation({
    mutationFn: (proofId: string) => approveProof(proofId),
    onSuccess: (res) => {
      toast({
        title: "Bukti bayar disetujui",
        description: res.qr_token
          ? `Kode check-in: ${res.qr_token}`
          : "Status booking menjadi paid.",
        tone: "ok",
      });
      void qc.invalidateQueries({ queryKey: ["payment-proofs"] });
      void qc.invalidateQueries({ queryKey: ["booking", kind, b?.id] });
      void qc.invalidateQueries({ queryKey: [bookingsKey(kind)] });
      void qc.invalidateQueries({ queryKey: [bookingStatsKey(kind)] });
      onClose();
    },
    onError: () => toast({ title: "Gagal menyetujui bukti bayar", tone: "danger" }),
  });

  const rejectM = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) => rejectProof(id, note),
    onSuccess: () => {
      toast({
        title: "Bukti bayar ditolak",
        description: "Booking dibatalkan dan kuota slot dikembalikan.",
        tone: "warn",
      });
      setRejectOpen(false);
      setRejectNote("");
      void qc.invalidateQueries({ queryKey: ["payment-proofs"] });
      void qc.invalidateQueries({ queryKey: ["booking", kind, b?.id] });
      void qc.invalidateQueries({ queryKey: [bookingsKey(kind)] });
      void qc.invalidateQueries({ queryKey: [bookingStatsKey(kind)] });
    },
    onError: () => toast({ title: "Gagal menolak bukti bayar", tone: "danger" }),
  });

  const settle = useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/api/tenant/v1/bookings/${id}/settle-balance`, {
        method: settleMethod,
        note: settleNote.trim(),
      });
    },
    onSuccess: () => {
      toast({ title: "Sisa pembayaran dilunasi", tone: "ok" });
      setSettleOpen(false);
      setSettleNote("");
      onClose();
      void qc.invalidateQueries({ queryKey: [bookingsKey(kind)] });
      void qc.invalidateQueries({ queryKey: [bookingStatsKey(kind)] });
    },
    onError: () => toast({ title: "Gagal mencatat pelunasan", tone: "danger" }),
  });

  const confirmManual = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.post(`/api/tenant/v1/bookings/${id}/confirm-manual`, {});
      return res.data as { qr_token?: string };
    },
    onSuccess: (data) => {
      toast({
        title: "Booking dikonfirmasi lunas",
        description: data?.qr_token ? `Kode check-in: ${data.qr_token}` : undefined,
        tone: "ok",
      });
      void qc.invalidateQueries({ queryKey: [bookingsKey(kind)] });
      void qc.invalidateQueries({ queryKey: [bookingStatsKey(kind)] });
      onClose();
    },
    onError: () => toast({ title: "Gagal mengonfirmasi booking", tone: "danger" }),
  });

  const cancelPending = useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/api/tenant/v1/bookings/${id}/cancel`, {});
    },
    onSuccess: () => {
      toast({ title: "Booking dibatalkan", tone: "warn" });
      void qc.invalidateQueries({ queryKey: [bookingsKey(kind)] });
      void qc.invalidateQueries({ queryKey: [bookingStatsKey(kind)] });
      onClose();
    },
    onError: () => toast({ title: "Gagal membatalkan booking", tone: "danger" }),
  });

  if (!b) return <SidePanel open={open} onClose={onClose} title="Detail booking" />;

  const view: Booking = detailQ.data ? { ...b, ...detailQ.data } : b;
  const rescheduleCount = view.reschedule_count ?? 0;
  const refundAmount = view.refund_amount ?? 0;
  const refundMethod = view.refund_method ?? "none";
  const changeLogs = view.change_logs ?? [];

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

  const proof: PaymentProof | null = kind === "tenant" ? (proofsQ.data?.[0] ?? null) : null;
  const imgFailed = Boolean(proof?.image_url && failedProofUrl === proof.image_url);
  const downloadProof = async () => {
    if (!lightboxUrl || downloadingProof) return;
    setDownloadingProof(true);
    try {
      const response = await fetch(lightboxUrl);
      if (!response.ok) throw new Error("Gagal mengunduh gambar");
      const blob = await response.blob();
      const extension = (
        {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp",
          "image/gif": "gif",
        } as Record<string, string>
      )[blob.type.split(";")[0]];
      if (!extension) throw new Error("Format gambar tidak didukung");
      const name =
        (b.customer_name || "pelanggan")
          .normalize("NFKD")
          .replace(/[^a-zA-Z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .toLowerCase()
          .slice(0, 60) || "pelanggan";
      const date = proof?.created_at?.slice(0, 10) || b.created_at?.slice(0, 10);
      const filename = ["bukti-pembayaran", name, date].filter(Boolean).join("-");
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `${filename}.${extension}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      toast({
        title: "Gagal mengunduh bukti pembayaran",
        description: "Coba lagi atau buka gambar di tab baru.",
        tone: "danger",
      });
    } finally {
      setDownloadingProof(false);
    }
  };
  const proofStatusBadge =
    proof?.status === "approved" ? (
      <Badge tone="ok">Disetujui</Badge>
    ) : proof?.status === "rejected" ? (
      <Badge tone="danger">Ditolak</Badge>
    ) : proof ? (
      <Badge tone="warn">Menunggu</Badge>
    ) : null;
  const isPdfProof = Boolean(
    proof?.content_type?.includes("pdf") || proof?.image_url?.toLowerCase().endsWith(".pdf"),
  );

  const canCheckin = kind === "tenant" && b.status === "paid";
  const canViewInvoice = kind === "tenant" && (b.status === "paid" || b.status === "checked_in");
  const hasUnpaidBalance =
    kind === "tenant" &&
    (b.remaining_amount ?? 0) > 0 &&
    !b.balance_paid_at &&
    (b.status === "paid" || b.status === "checked_in");

  return (
    <SidePanel
      open={open}
      onClose={onClose}
      title={b.customer_name ?? "Pelanggan"}
      description={b.site_name ?? b.tenant_name ?? "Booking"}
      footer={
        canCheckin || canViewInvoice || (kind === "tenant" && b.status !== "cancelled") ? (
          <>
            {canViewInvoice ? (
              <Button
                variant="secondary"
                leadingIcon={<IconPrinter size={14} />}
                onClick={() => void openBookingInvoice(b.id)}
              >
                Lihat Invoice
              </Button>
            ) : null}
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
              <Button
                onClick={() => checkin.mutate(b.id)}
                disabled={checkin.isPending}
                loading={checkin.isPending}
                loadingLabel="Memproses"
              >
                Check-in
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
        <div className="flex flex-col items-end gap-1.5">
          <BookingBadge status={view.status} />
          {rescheduleCount > 0 ? (
            <Badge tone="info" dot={false}>
              Rescheduled ({rescheduleCount}x)
            </Badge>
          ) : null}
        </div>
      </div>

      {(b.remaining_amount ?? 0) > 0 ? (
        <div className="rounded-[16px] border border-hairline dark:border-darkHairline bg-canvas/60 dark:bg-darkCanvas/60 px-4 py-3 flex items-center justify-between gap-2">
          <div className="text-[12.5px]">
            {b.balance_paid_at ? (
              <Badge tone="ok">Lunas (DP + {b.balance_method || "tempat"})</Badge>
            ) : (
              <Badge tone="warn">DP · Sisa {formatIDR(b.remaining_amount ?? 0)}</Badge>
            )}
          </div>
          {hasUnpaidBalance ? (
            <Button size="xs" variant="secondary" onClick={() => setSettleOpen(true)}>
              Lunasi Sisa
            </Button>
          ) : null}
        </div>
      ) : null}

      <p className="break-all font-mono text-[11px] text-inkSecondary dark:text-darkSecondary">
        ID booking: {b.id}
      </p>
      <div className="space-y-2">
        <Row label="Venue">{view.site_name ?? view.tenant_name ?? "—"}</Row>
        <Row label="Resource">{view.resource_name ?? "—"}</Row>
        <Row label="Jadwal">
          <span className="tabular-nums">
            {view.start_at ? formatDateTime(view.start_at) : "—"}
          </span>
        </Row>
        {refundAmount > 0 ? (
          <Row label="Refund">
            <span className="tabular-nums">
              {formatIDR(refundAmount)}
              {refundMethod !== "none" ? ` · ${refundMethod}` : ""}
            </span>
          </Row>
        ) : null}
        {view.cancelled_at ? (
          <Row label="Dibatalkan">
            <span className="tabular-nums">{formatDateTime(view.cancelled_at)}</span>
          </Row>
        ) : null}
        {view.cancel_reason ? <Row label="Alasan batal">{view.cancel_reason}</Row> : null}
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

      {kind === "tenant" && (b.payment_mode === "manual" || proof || proofsQ.isError) ? (
        <div className="rounded-[16px] border border-hairline dark:border-darkHairline bg-canvas/60 dark:bg-darkCanvas/60 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-semibold uppercase tracking-wider text-inkMuted">
              Bukti Pembayaran
            </span>
            {proofStatusBadge}
          </div>

          {proofsQ.isLoading ? (
            <LoadingState rows={2} />
          ) : proofsQ.isError ? (
            <ErrorState
              error={proofsQ.error}
              title="Bukti pembayaran gagal dimuat"
              onRetry={() => void proofsQ.refetch()}
            />
          ) : !proof ? (
            <div className="space-y-2.5">
              <EmptyState
                title={
                  view.status === "paid" || view.status === "checked_in"
                    ? "Dikonfirmasi tanpa lampiran bukti"
                    : "Belum ada bukti pembayaran"
                }
                hint={
                  view.status === "paid" || view.status === "checked_in"
                    ? "Booking lunas melalui konfirmasi manual atau data demo tanpa unggahan bukti."
                    : "Tamu belum mengunggah bukti pembayaran."
                }
              />
              {view.status === "pending" ? (
                <div className="flex items-center gap-2">
                  <Button
                    size="xs"
                    className="flex-1"
                    leadingIcon={<IconCheck size={13} />}
                    loading={confirmManual.isPending}
                    loadingLabel="Memproses"
                    disabled={confirmManual.isPending || cancelPending.isPending}
                    onClick={() => confirmManual.mutate(b.id)}
                  >
                    Konfirmasi Lunas
                  </Button>
                  <Button
                    size="xs"
                    variant="danger"
                    leadingIcon={<IconClose size={13} />}
                    disabled={confirmManual.isPending || cancelPending.isPending}
                    onClick={() => cancelPending.mutate(b.id)}
                  >
                    Batalkan
                  </Button>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="space-y-3">
              {!isPdfProof && !imgFailed ? (
                <button
                  type="button"
                  onClick={() => setLightboxUrl(proof.image_url)}
                  className="group relative block w-full overflow-hidden rounded-[12px] border border-hairline dark:border-darkHairline"
                >
                  <img
                    src={proof.image_url}
                    alt="Bukti pembayaran tamu"
                    onError={() => setFailedProofUrl(proof.image_url)}
                    className="h-40 w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                  />
                  <span className="absolute bottom-2 right-2 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-medium text-white">
                    Perbesar
                  </span>
                </button>
              ) : (
                <a
                  href={proof.image_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-[12.5px] font-medium underline underline-offset-2 text-tealAccent"
                >
                  <IconExternal size={13} />
                  Buka lampiran di tab baru
                </a>
              )}

              <div className="space-y-1 text-[12.5px]">
                <div className="flex justify-between gap-2">
                  <span className="text-inkSecondary dark:text-darkSecondary">Nominal bukti</span>
                  <span className="font-semibold tabular-nums">{formatIDR(proof.amount)}</span>
                </div>
                {(b.dp_amount ?? 0) > 0 && b.payment_option === "dp" ? (
                  <div className="flex justify-between gap-2 text-[12px]">
                    <span className="text-inkSecondary dark:text-darkSecondary">Tagihan DP</span>
                    <span className="tabular-nums">{formatIDR(b.dp_amount ?? 0)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between gap-2 text-[12px]">
                  <span className="text-inkSecondary dark:text-darkSecondary">Diunggah</span>
                  <span className="tabular-nums">{formatDateTime(proof.created_at)}</span>
                </div>
                {proof.guest_note ? (
                  <p className="pt-1 text-[12px] text-inkSecondary dark:text-darkSecondary">
                    Catatan tamu: “{proof.guest_note}”
                  </p>
                ) : null}
                {proof.review_note ? (
                  <p className="pt-1 text-[12px] text-[var(--status-danger-fg)]">
                    Catatan review: {proof.review_note}
                  </p>
                ) : null}
              </div>

              {proof.status === "pending" ? (
                <div className="flex items-center gap-2 pt-1">
                  <Button
                    size="xs"
                    className="flex-1"
                    leadingIcon={<IconCheck size={13} />}
                    loading={approveM.isPending}
                    loadingLabel="Menyetujui"
                    disabled={approveM.isPending || rejectM.isPending}
                    onClick={() => approveM.mutate(proof.id)}
                  >
                    Setujui
                  </Button>
                  <Button
                    size="xs"
                    variant="danger"
                    className="flex-1"
                    leadingIcon={<IconClose size={13} />}
                    disabled={approveM.isPending || rejectM.isPending}
                    onClick={() => setRejectOpen(true)}
                  >
                    Tolak
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      ) : null}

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

      {changeLogs.length > 0 ? (
        <div className="rounded-[16px] border border-hairline dark:border-darkHairline bg-canvas/60 dark:bg-darkCanvas/60 p-4 space-y-2.5">
          <div className="text-[11.5px] font-semibold uppercase tracking-wider text-inkMuted">
            Riwayat Perubahan
          </div>
          <ul className="space-y-2">
            {changeLogs.map((log) => (
              <li
                key={log.id}
                className="flex flex-col gap-1 border-b border-hairline dark:border-darkHairline pb-2 last:border-b-0 last:pb-0 text-[12px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge tone={log.action === "reschedule" ? "info" : "danger"} dot={false}>
                    {log.action === "reschedule" ? "Reschedule" : "Batal"}
                  </Badge>
                  <span className="tabular-nums text-[11.5px] text-inkSecondary dark:text-darkSecondary">
                    {formatDateTime(log.created_at)}
                  </span>
                </div>
                {log.refund_amount > 0 ? (
                  <div className="text-inkSecondary dark:text-darkSecondary">
                    Refund:{" "}
                    <span className="font-semibold tabular-nums text-inkPrimary dark:text-darkInk">
                      {formatIDR(log.refund_amount)}
                    </span>
                  </div>
                ) : null}
                {log.old_slot_id && log.new_slot_id ? (
                  <div className="font-mono text-[11px] text-inkSecondary dark:text-darkSecondary">
                    {log.old_slot_id.slice(0, 8)} → {log.new_slot_id.slice(0, 8)}
                  </div>
                ) : null}
                {log.note ? (
                  <p className="text-inkSecondary dark:text-darkSecondary">{log.note}</p>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <Dialog
        open={settleOpen}
        onClose={() => setSettleOpen(false)}
        title="Lunasi sisa DP di tempat"
        description={`Sisa pembayaran: ${formatIDR(b.remaining_amount ?? 0)}`}
        footer={
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="secondary" onClick={() => setSettleOpen(false)}>
              Batal
            </Button>
            <Button
              size="sm"
              disabled={settle.isPending}
              loading={settle.isPending}
              loadingLabel="Menyimpan"
              onClick={() => settle.mutate(b.id)}
            >
              Konfirmasi Lunas
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <Field label="Metode pelunasan">
            <FilterDropdown
              fullWidth
              hideEmptyOption
              ariaLabel="Metode pelunasan"
              placeholder="Pilih metode"
              value={settleMethod}
              onChange={setSettleMethod}
              options={[
                { value: "cash", label: "Tunai (Cash)" },
                { value: "qris", label: "QRIS" },
                { value: "transfer", label: "Transfer Bank" },
              ]}
            />
          </Field>
          <Field label="Catatan (opsional)">
            <Input
              value={settleNote}
              onChange={(e) => setSettleNote(e.target.value)}
              placeholder="Mis. Diterima kasir Shift Sore"
            />
          </Field>
        </div>
      </Dialog>
      <Dialog
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Tolak bukti pembayaran"
        description="Penolakan akan membatalkan booking dan mengembalikan kuota slot. Tamu perlu membuat booking baru."
        footer={
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="secondary" onClick={() => setRejectOpen(false)}>
              Batal
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={rejectM.isPending || !proof}
              loading={rejectM.isPending}
              loadingLabel="Menolak"
              onClick={() => proof && rejectM.mutate({ id: proof.id, note: rejectNote.trim() })}
            >
              Konfirmasi Tolak
            </Button>
          </div>
        }
      >
        <Field label="Alasan penolakan">
          <Textarea
            rows={3}
            value={rejectNote}
            onChange={(e) => setRejectNote(e.target.value)}
            placeholder="Mis. Nominal transfer belum sesuai atau gambar buram."
          />
        </Field>
      </Dialog>

      <Dialog
        open={Boolean(lightboxUrl)}
        onClose={() => setLightboxUrl(null)}
        title="Bukti pembayaran"
        description={b.customer_name || "Pelanggan"}
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setLightboxUrl(null)}>
              Tutup
            </Button>
            <Button
              leadingIcon={<IconDownload size={14} />}
              loading={downloadingProof}
              loadingLabel="Mengunduh bukti"
              onClick={() => void downloadProof()}
            >
              Unduh gambar
            </Button>
          </>
        }
      >
        {lightboxUrl ? (
          <div className="flex max-h-[60dvh] items-center justify-center overflow-auto rounded-[16px] bg-subtle p-2 dark:bg-darkSubtle sm:p-4">
            <img
              src={lightboxUrl}
              alt="Pratinjau penuh bukti pembayaran"
              className="max-h-[55dvh] max-w-full rounded-[8px] object-contain"
            />
          </div>
        ) : null}
      </Dialog>

      <InvoicePreviewDialog
        open={invoiceOpen}
        title={invoiceDoc ? `Invoice ${invoiceDoc.invoice.invoice_number}` : "Pratinjau Invoice"}
        html={invoiceDoc?.html ?? null}
        loading={invoiceLoading}
        error={invoiceError}
        onClose={() => {
          setInvoiceOpen(false);
          setInvoiceDoc(null);
          setInvoiceError(null);
        }}
      />
    </SidePanel>
  );
}
