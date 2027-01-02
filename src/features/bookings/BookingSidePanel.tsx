import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { EVENT_CATEGORY_LABEL, type EventRecord, eventStatusBadge } from "@/app/EventsPage";
import { BookingBadge, isBookingPast } from "@/features/bookings/BookingBadge";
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
import { Tabs } from "@/shared/Tabs";
import { useToast } from "@/shared/Toast";

function waHref(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  const normalized = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}`;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 py-2 border-b border-hairline dark:border-darkHairline last:border-b-0 text-[13px]">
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
    enabled: open && Boolean(b?.id),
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

  const [tab, setTab] = React.useState("ringkasan");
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

  const activeBookingId = b?.id ?? null;
  React.useEffect(() => {
    if (activeBookingId) setTab("ringkasan");
  }, [activeBookingId]);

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

  const past = isBookingPast(view.end_at, view.start_at);
  const canCheckin = kind === "tenant" && b.status === "paid" && !past;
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
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          {
            value: "ringkasan",
            label: "Ringkasan",
            content: (
              <div className="space-y-4">
                <div className="bg-subtle dark:bg-darkSubtle rounded-[18px] p-5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[11.5px] text-inkSecondary dark:text-darkSecondary">
                      Total
                    </div>
                    <div className="text-[24px] font-bold tabular-nums">
                      {formatIDR(view.total ?? 0)}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <BookingBadge
                      status={view.status}
                      endAt={view.end_at}
                      startAt={view.start_at}
                    />
                    {past && view.status === "paid" ? (
                      <span className="text-[11px] text-inkSecondary dark:text-darkSecondary">
                        Tanpa check-in
                      </span>
                    ) : null}
                    {rescheduleCount > 0 ? (
                      <Badge tone="info" dot={false}>
                        Rescheduled ({rescheduleCount}x)
                      </Badge>
                    ) : null}
                  </div>
                </div>

                {(view.remaining_amount ?? 0) > 0 ? (
                  <div className="rounded-[16px] border border-hairline dark:border-darkHairline bg-canvas/60 dark:bg-darkCanvas/60 px-4 py-3 flex items-center justify-between gap-2">
                    <div className="text-[12.5px]">
                      {view.balance_paid_at ? (
                        <Badge tone="ok">Lunas (DP + {view.balance_method || "tempat"})</Badge>
                      ) : (
                        <Badge tone="warn">DP · Sisa {formatIDR(view.remaining_amount ?? 0)}</Badge>
                      )}
                    </div>
                    {hasUnpaidBalance ? (
                      <Button size="xs" variant="secondary" onClick={() => setSettleOpen(true)}>
                        Lunasi Sisa
                      </Button>
                    ) : null}
                  </div>
                ) : null}

                <div className="rounded-[16px] border border-hairline dark:border-darkHairline bg-canvas/60 dark:bg-darkCanvas/60 px-4 py-1">
                  <Row label="Venue">
                    {kind === "tenant" && view.site_id ? (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          void navigate({
                            to: "/sites/$id",
                            params: { id: view.site_id as string },
                          });
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-inkPrimary dark:text-darkInk hover:underline underline-offset-2"
                      >
                        <span className="truncate">{view.site_name ?? "Lihat cabang"}</span>
                        <IconExternal size={12} className="shrink-0" />
                      </button>
                    ) : (
                      (view.site_name ?? view.tenant_name ?? "—")
                    )}
                  </Row>
                  <Row label="Resource">
                    {kind === "tenant" && view.resource_name ? (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          void navigate({ to: "/resources" });
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-inkPrimary dark:text-darkInk hover:underline underline-offset-2"
                      >
                        <span className="truncate">{view.resource_name}</span>
                        <IconExternal size={12} className="shrink-0" />
                      </button>
                    ) : (
                      (view.resource_name ?? "—")
                    )}
                  </Row>
                  <Row label="Jadwal">
                    <span className="tabular-nums">
                      {view.start_at ? formatDateTime(view.start_at) : "—"}
                    </span>
                  </Row>
                  {view.qty ? (
                    <Row label="Peserta">
                      <span className="tabular-nums">{view.qty} peserta</span>
                    </Row>
                  ) : null}
                  {view.qr_token ? (
                    <Row label="Kode check-in">
                      <span className="font-mono text-[12px]">{view.qr_token}</span>
                    </Row>
                  ) : null}
                </div>

                <div className="rounded-[16px] border border-hairline dark:border-darkHairline bg-canvas/60 dark:bg-darkCanvas/60 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[11.5px] font-semibold uppercase tracking-wider text-inkMuted">
                        Pelanggan
                      </span>
                      {view.customer_package_id ? (
                        <Badge tone="info" dot={false}>
                          Member
                        </Badge>
                      ) : null}
                    </div>
                    {kind === "tenant" ? (
                      <button
                        type="button"
                        onClick={() => {
                          const q =
                            view.customer_email ||
                            view.customer_phone ||
                            view.customer_name ||
                            undefined;
                          onClose();
                          void navigate({
                            to: "/customers",
                            search: q ? { q } : {},
                          });
                        }}
                        className="inline-flex items-center gap-1 text-[11.5px] font-medium text-inkPrimary dark:text-darkInk hover:underline underline-offset-2"
                      >
                        Daftar pelanggan
                        <IconExternal size={11} />
                      </button>
                    ) : null}
                  </div>
                  <div className="space-y-1">
                    <Row label="Nama">{view.customer_name ?? "—"}</Row>
                    <Row label="WhatsApp">
                      {view.customer_phone ? (
                        <a
                          href={waHref(view.customer_phone)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold tabular-nums text-inkPrimary dark:text-darkInk hover:underline underline-offset-2"
                        >
                          {view.customer_phone}
                          <IconExternal size={11} className="shrink-0" />
                        </a>
                      ) : (
                        <span className="font-normal text-inkSecondary dark:text-darkSecondary">
                          —
                        </span>
                      )}
                    </Row>
                    <Row label="Email">
                      {view.customer_email ? (
                        <a
                          href={`mailto:${view.customer_email}`}
                          className="font-semibold text-inkPrimary dark:text-darkInk hover:underline underline-offset-2 truncate"
                        >
                          {view.customer_email}
                        </a>
                      ) : (
                        <span className="font-normal text-inkSecondary dark:text-darkSecondary">
                          —
                        </span>
                      )}
                    </Row>
                    {view.notes ? (
                      <div className="pt-2 border-t border-hairline dark:border-darkHairline">
                        <div className="text-[11.5px] text-inkSecondary dark:text-darkSecondary mb-0.5">
                          Catatan
                        </div>
                        <p className="text-[12.5px] text-inkPrimary dark:text-darkInk">
                          {view.notes}
                        </p>
                      </div>
                    ) : null}
                  </div>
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
                          void navigate({
                            to: "/events/$id/edit",
                            params: { id: matchingEvent.id },
                          });
                        }}
                      >
                        Kelola
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            ),
          },
          {
            value: "pembayaran",
            label: (
              <span className="inline-flex items-center gap-1.5">
                Pembayaran
                {proof?.status === "pending" ? (
                  <span className="h-2 w-2 rounded-full bg-status-warn-fg" />
                ) : null}
              </span>
            ),
            content: (
              <div className="space-y-4">
                <div className="rounded-[16px] border border-hairline dark:border-darkHairline bg-canvas/60 dark:bg-darkCanvas/60 p-4 space-y-1">
                  <div className="text-[11.5px] font-semibold uppercase tracking-wider text-inkMuted mb-1.5">
                    Rincian Biaya
                  </div>
                  {view.session_subtotal !== undefined ? (
                    <Row label="Subtotal sesi">
                      <span className="tabular-nums">{formatIDR(view.session_subtotal)}</span>
                    </Row>
                  ) : null}
                  {view.addons?.map((addon, idx) => (
                    <Row
                      key={addon.addon_id ?? `${addon.name}-${idx}`}
                      label={`${addon.name} × ${addon.qty}`}
                    >
                      <span className="tabular-nums">{formatIDR(addon.subtotal)}</span>
                    </Row>
                  ))}
                  {(view.addons_total ?? 0) > 0 && !view.addons?.length ? (
                    <Row label="Add-ons">
                      <span className="tabular-nums">{formatIDR(view.addons_total ?? 0)}</span>
                    </Row>
                  ) : null}
                  {(view.discount ?? 0) > 0 ? (
                    <Row label={view.promo_code ? `Diskon (${view.promo_code})` : "Diskon"}>
                      <span className="tabular-nums text-[var(--status-ok-fg)]">
                        -{formatIDR(view.discount ?? 0)}
                      </span>
                    </Row>
                  ) : null}
                  {(view.package_credits_used ?? 0) > 0 ? (
                    <Row label="Kredit paket">
                      <span className="tabular-nums">{view.package_credits_used} kredit</span>
                    </Row>
                  ) : null}
                  {view.payment_mode ? (
                    <Row label="Metode bayar">
                      <span className="capitalize">{view.payment_mode}</span>
                    </Row>
                  ) : null}
                  {(view.dp_amount ?? 0) > 0 && view.payment_option === "dp" ? (
                    <Row label="Nominal DP">
                      <span className="tabular-nums">{formatIDR(view.dp_amount ?? 0)}</span>
                    </Row>
                  ) : null}
                  {(view.remaining_amount ?? 0) > 0 ? (
                    <Row label="Sisa tagihan">
                      <span className="tabular-nums">
                        {view.balance_paid_at ? "Lunas" : formatIDR(view.remaining_amount ?? 0)}
                      </span>
                    </Row>
                  ) : null}
                  <Row label="Total">
                    <span className="tabular-nums">{formatIDR(view.total ?? 0)}</span>
                  </Row>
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
                            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium underline underline-offset-2 text-inkPrimary dark:text-darkInk"
                          >
                            <IconExternal size={13} />
                            Buka lampiran di tab baru
                          </a>
                        )}

                        <div className="space-y-1 text-[12.5px]">
                          <div className="flex justify-between gap-2">
                            <span className="text-inkSecondary dark:text-darkSecondary">
                              Nominal bukti
                            </span>
                            <span className="font-semibold tabular-nums">
                              {formatIDR(proof.amount)}
                            </span>
                          </div>
                          {(b.dp_amount ?? 0) > 0 && b.payment_option === "dp" ? (
                            <div className="flex justify-between gap-2 text-[12px]">
                              <span className="text-inkSecondary dark:text-darkSecondary">
                                Tagihan DP
                              </span>
                              <span className="tabular-nums">{formatIDR(b.dp_amount ?? 0)}</span>
                            </div>
                          ) : null}
                          <div className="flex justify-between gap-2 text-[12px]">
                            <span className="text-inkSecondary dark:text-darkSecondary">
                              Diunggah
                            </span>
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
              </div>
            ),
          },
          {
            value: "riwayat",
            label: "Riwayat",
            content: (
              <div className="space-y-4">
                <div className="rounded-[16px] border border-hairline dark:border-darkHairline bg-canvas/60 dark:bg-darkCanvas/60 p-4 space-y-1">
                  <div className="text-[11.5px] font-semibold uppercase tracking-wider text-inkMuted mb-1.5">
                    Metadata Booking
                  </div>
                  <Row label="ID booking">
                    <span className="font-mono text-[11px]">{view.id}</span>
                  </Row>
                  {view.created_at ? (
                    <Row label="Dibuat">
                      <span className="tabular-nums">{formatDateTime(view.created_at)}</span>
                    </Row>
                  ) : null}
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

                <div className="rounded-[16px] border border-hairline dark:border-darkHairline bg-canvas/60 dark:bg-darkCanvas/60 p-4 space-y-3">
                  <div className="text-[11.5px] font-semibold uppercase tracking-wider text-inkMuted">
                    Timeline Audit
                  </div>
                  {(() => {
                    const ACTION_META: Record<
                      string,
                      { label: string; tone: "ok" | "info" | "warn" | "danger" | "neutral" }
                    > = {
                      created: { label: "Booking dibuat", tone: "neutral" },
                      paid: { label: "Pembayaran lunas", tone: "ok" },
                      approved: { label: "Disetujui", tone: "ok" },
                      rejected: { label: "Ditolak", tone: "danger" },
                      balance_settled: { label: "Sisa DP dilunasi", tone: "ok" },
                      checked_in: { label: "Check-in", tone: "primary" as "info" },
                      reschedule: { label: "Reschedule", tone: "info" },
                      cancel: { label: "Dibatalkan", tone: "danger" },
                      reminder: { label: "Reminder terkirim", tone: "neutral" },
                      completed: { label: "Selesai", tone: "neutral" },
                    };
                    const timeline: {
                      key: string;
                      at: string;
                      action: string;
                      actor?: string | null;
                      note?: string | null;
                      refund?: number;
                    }[] = [];
                    if (view.created_at) {
                      timeline.push({
                        key: "created",
                        at: view.created_at,
                        action: "created",
                        actor: view.customer_name || "Pelanggan",
                      });
                    }
                    for (const log of changeLogs) {
                      timeline.push({
                        key: log.id,
                        at: log.created_at,
                        action: log.action,
                        actor: log.actor_name || log.actor_email || null,
                        note:
                          log.note ||
                          (log.old_slot_id && log.new_slot_id
                            ? `${log.old_slot_id.slice(0, 8)} → ${log.new_slot_id.slice(0, 8)}`
                            : null),
                        refund: log.refund_amount,
                      });
                    }
                    if (view.reminder_sent_at) {
                      timeline.push({
                        key: "reminder",
                        at: view.reminder_sent_at,
                        action: "reminder",
                        actor: "Sistem",
                      });
                    }
                    if (
                      past &&
                      (view.status === "paid" || view.status === "checked_in") &&
                      (view.end_at || view.start_at)
                    ) {
                      timeline.push({
                        key: "completed",
                        at: (view.end_at || view.start_at) as string,
                        action: "completed",
                        actor: "Sistem",
                        note:
                          view.status === "paid" ? "Jadwal lewat tanpa check-in manual" : undefined,
                      });
                    }
                    timeline.sort(
                      (a, bItem) => new Date(a.at).getTime() - new Date(bItem.at).getTime(),
                    );
                    if (timeline.length === 0) {
                      return (
                        <p className="text-[12.5px] text-inkSecondary dark:text-darkSecondary">
                          Belum ada aktivitas tercatat.
                        </p>
                      );
                    }
                    return (
                      <ol className="relative space-y-3 border-l border-hairline dark:border-darkHairline pl-4">
                        {timeline.map((ev) => {
                          const meta = ACTION_META[ev.action] ?? {
                            label: ev.action,
                            tone: "neutral" as const,
                          };
                          return (
                            <li key={ev.key} className="relative space-y-1 text-[12px]">
                              <span
                                aria-hidden="true"
                                className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface dark:border-darkCard bg-inkPrimary dark:bg-white"
                              />
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <Badge tone={meta.tone} dot={false}>
                                  {meta.label}
                                </Badge>
                                <span className="tabular-nums text-[11px] text-inkSecondary dark:text-darkSecondary">
                                  {formatDateTime(ev.at)}
                                </span>
                              </div>
                              {ev.actor ? (
                                <div className="text-[11.5px] text-inkSecondary dark:text-darkSecondary">
                                  Oleh:{" "}
                                  <span className="font-medium text-inkPrimary dark:text-darkInk">
                                    {ev.actor}
                                  </span>
                                </div>
                              ) : null}
                              {ev.refund && ev.refund > 0 ? (
                                <div className="text-inkSecondary dark:text-darkSecondary">
                                  Refund:{" "}
                                  <span className="font-semibold tabular-nums text-inkPrimary dark:text-darkInk">
                                    {formatIDR(ev.refund)}
                                  </span>
                                </div>
                              ) : null}
                              {ev.note ? (
                                <p className="text-inkSecondary dark:text-darkSecondary">
                                  {ev.note}
                                </p>
                              ) : null}
                            </li>
                          );
                        })}
                      </ol>
                    );
                  })()}
                </div>
              </div>
            ),
          },
        ]}
      />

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
