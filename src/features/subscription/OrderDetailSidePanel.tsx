import * as React from "react";
import { apiErrorMessage } from "@/features/content/service";
import {
  downloadConsoleInvoicePdf,
  downloadTenantInvoicePdf,
  formatInvoiceNumber,
  type SubscriptionOrder,
} from "@/features/subscription/service";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { SidePanel } from "@/shared/SidePanel";
import { useToast } from "@/shared/Toast";

function formatRupiah(amount: number): string {
  return `Rp${new Intl.NumberFormat("id-ID").format(amount)}`;
}

function formatDateTime(iso?: string): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDate(iso?: string): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function statusMeta(status: SubscriptionOrder["status"]): {
  label: string;
  tone: "ok" | "warn" | "danger" | "neutral";
} {
  switch (status) {
    case "active":
      return { label: "Aktif · Lunas", tone: "ok" };
    case "pending":
      return { label: "Menunggu", tone: "warn" };
    case "rejected":
      return { label: "Ditolak", tone: "danger" };
    case "expired":
      return { label: "Kedaluwarsa", tone: "danger" };
    default:
      return { label: status, tone: "neutral" };
  }
}

export interface OrderDetailSidePanelProps {
  order: SubscriptionOrder | null;
  mode: "tenant" | "console";
  onClose: () => void;
  onApprove?: (order: SubscriptionOrder) => void;
  onReject?: (order: SubscriptionOrder) => void;
  onGoToPortal?: () => void;
  approving?: boolean;
}

export function OrderDetailSidePanel({
  order,
  mode,
  onClose,
  onApprove,
  onReject,
  onGoToPortal,
  approving = false,
}: OrderDetailSidePanelProps) {
  const { toast } = useToast();
  const [downloading, setDownloading] = React.useState(false);
  const [failedProofId, setFailedProofId] = React.useState<string | null>(null);
  const proofFailed = Boolean(order && failedProofId === order.id);

  const canDownloadInvoice = order?.status === "active" || order?.status === "expired";
  const status = order ? statusMeta(order.status) : null;
  const invNo = order ? formatInvoiceNumber(order) : "";

  const handleDownloadPdf = async () => {
    if (!order || downloading) return;
    setDownloading(true);
    try {
      if (mode === "console") {
        await downloadConsoleInvoicePdf(order.id);
      } else {
        await downloadTenantInvoicePdf(order.id);
      }
      toast({
        title: "Invoice PDF berhasil diunduh",
        description: invNo,
      });
    } catch (err) {
      toast({
        title: "Gagal mengunduh invoice PDF",
        description: apiErrorMessage(err, "Silakan coba beberapa saat lagi."),
        tone: "danger",
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <SidePanel
      open={Boolean(order)}
      onClose={onClose}
      width="max-w-[500px]"
      title={order ? invNo : "Detail Transaksi"}
      description={
        order
          ? `${order.plan_snapshot.name || order.plan_code} · ${formatDate(order.created_at)}`
          : undefined
      }
      footer={
        order ? (
          <div className="flex w-full flex-wrap items-center justify-end gap-2">
            {mode === "tenant" &&
              order.status === "pending" &&
              order.payment_method === "gateway" &&
              order.gateway_pay_url && (
                <a
                  href={order.gateway_pay_url}
                  className="inline-flex h-9 items-center justify-center rounded-full bg-accent px-4 text-xs font-bold text-on-accent transition hover:opacity-90"
                >
                  Lanjutkan Pembayaran
                </a>
              )}
            {mode === "tenant" &&
              (order.status === "pending" || order.status === "rejected") &&
              onGoToPortal && (
                <Button type="button" variant="secondary" size="sm" onClick={onGoToPortal}>
                  {order.status === "rejected" ? "Unggah Ulang di Portal" : "Buka Portal"}
                </Button>
              )}
            {mode === "console" && order.status === "pending" && onReject && (
              <Button type="button" variant="outline" size="sm" onClick={() => onReject(order)}>
                Reject
              </Button>
            )}
            {mode === "console" && order.status === "pending" && onApprove && (
              <Button
                type="button"
                size="sm"
                loading={approving}
                loadingLabel="Menyetujui..."
                onClick={() => onApprove(order)}
              >
                Approve
              </Button>
            )}
            {canDownloadInvoice && (
              <Button
                type="button"
                size="sm"
                loading={downloading}
                loadingLabel="Mengunduh PDF..."
                onClick={() => void handleDownloadPdf()}
              >
                Download Invoice (PDF)
              </Button>
            )}
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              Tutup
            </Button>
          </div>
        ) : undefined
      }
    >
      {order && status && (
        <div className="space-y-5 text-sm">
          {/* Ringkasan Status */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-hairline bg-elevated p-4 dark:border-darkHairline">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                Total Pembayaran
              </p>
              <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-fg">
                {formatRupiah(order.total_amount)}
              </p>
            </div>
            <Badge tone={status.tone}>{status.label}</Badge>
          </div>

          {/* Info Transaksi */}
          <section className="space-y-2.5">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
              Informasi Transaksi
            </h4>
            <dl className="divide-y divide-hairline rounded-2xl border border-hairline px-4 dark:divide-darkHairline dark:border-darkHairline">
              {mode === "console" && (
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-xs text-muted">Tenant</dt>
                  <dd className="text-right text-xs font-semibold text-fg">
                    {order.tenant_name || order.tenant_id}
                    {order.tenant_slug ? ` (${order.tenant_slug})` : ""}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-xs text-muted">Nomor Invoice</dt>
                <dd className="font-mono text-xs font-semibold text-fg">{invNo}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-xs text-muted">Metode Bayar</dt>
                <dd className="text-xs font-semibold text-fg">
                  {order.payment_method === "gateway"
                    ? "Otomatis (Payment Gateway)"
                    : "Transfer Manual"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-xs text-muted">Referensi / ID Order</dt>
                <dd className="max-w-[230px] truncate font-mono text-[11px] text-fg">
                  {order.gateway_ref || order.id}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-xs text-muted">Tanggal Order</dt>
                <dd className="text-xs text-fg">{formatDateTime(order.created_at)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-xs text-muted">Periode Aktif</dt>
                <dd className="text-xs font-medium text-fg">
                  {order.starts_at && order.ends_at
                    ? `${formatDate(order.starts_at)} – ${formatDate(order.ends_at)}`
                    : "—"}
                </dd>
              </div>
            </dl>
          </section>

          {/* Snapshot Paket & Rincian Harga */}
          <section className="space-y-2.5">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
              Paket &amp; Rincian Harga (Snapshot)
            </h4>
            <div className="space-y-3 rounded-2xl border border-hairline p-4 dark:border-darkHairline">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-fg">{order.plan_snapshot.name || order.plan_code}</p>
                  <p className="text-xs text-muted">
                    Siklus {order.billing_cycle === "annual" ? "Tahunan (12 bulan)" : "Bulanan"}
                  </p>
                </div>
                <span className="text-xs font-semibold tabular-nums text-fg">
                  {formatRupiah(order.unit_price)}
                </span>
              </div>

              {order.discount_amount > 0 && (
                <div className="flex items-center justify-between border-t border-hairline pt-2.5 text-xs dark:border-darkHairline">
                  <span className="text-muted">
                    Diskon Promo{order.promo_code ? ` (${order.promo_code})` : ""}
                  </span>
                  <span className="font-semibold tabular-nums text-accent">
                    -{formatRupiah(order.discount_amount)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-hairline pt-2.5 text-sm font-bold dark:border-darkHairline">
                <span className="text-fg">Total Dibayar</span>
                <span className="tabular-nums text-fg">{formatRupiah(order.total_amount)}</span>
              </div>

              {order.plan_snapshot.features?.length > 0 && (
                <div className="border-t border-hairline pt-3 dark:border-darkHairline">
                  <p className="mb-1.5 text-[11px] font-semibold text-muted">Fitur dalam paket</p>
                  <ul className="space-y-1 text-xs text-muted">
                    {order.plan_snapshot.features.slice(0, 6).map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <span className="mt-1 size-1.5 shrink-0 rounded-full bg-accent" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>

          {/* Catatan Admin */}
          {order.review_note && (
            <section className="rounded-2xl border border-status-danger-border bg-status-danger-bg px-4 py-3 text-xs text-status-danger-fg">
              <p className="font-semibold">Catatan Verifikasi Admin</p>
              <p className="mt-0.5">{order.review_note}</p>
            </section>
          )}

          {/* Bukti Transfer */}
          {order.proof_url && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                  Bukti Transfer
                </h4>
                <a
                  href={order.proof_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  Buka ukuran penuh
                </a>
              </div>
              {proofFailed ? (
                <div className="rounded-2xl border border-hairline bg-elevated p-4 text-xs text-muted dark:border-darkHairline">
                  Pratinjau gambar tidak dapat dimuat. Gunakan tautan &ldquo;Buka ukuran
                  penuh&rdquo; di atas.
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-hairline bg-elevated dark:border-darkHairline">
                  <img
                    src={order.proof_url}
                    alt={`Bukti transfer ${invNo}`}
                    className="max-h-72 w-full object-contain"
                    onError={() => setFailedProofId(order.id)}
                  />
                </div>
              )}
            </section>
          )}

          {!canDownloadInvoice && order.status === "pending" && (
            <p className="text-xs text-muted">
              Invoice PDF resmi akan tersedia dan dikirim otomatis ke email owner setelah pembayaran
              berhasil diverifikasi.
            </p>
          )}
        </div>
      )}
    </SidePanel>
  );
}
