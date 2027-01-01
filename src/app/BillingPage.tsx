import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { apiErrorMessage } from "@/features/content/service";
import {
  fetchOrderInvoiceHtml,
  getTenantBilling,
  type SubscriptionOrder,
} from "@/features/subscription/service";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { PageHeader } from "@/shared/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/shared/States";

function formatRupiah(amount: number): string {
  return `Rp${new Intl.NumberFormat("id-ID").format(amount)}`;
}

function formatDate(iso?: string): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function daysRemaining(iso?: string): number {
  if (!iso) return 0;
  const diff = new Date(iso).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

function statusBadgeTone(
  status: SubscriptionOrder["status"],
): "ok" | "warn" | "danger" | "neutral" {
  switch (status) {
    case "active":
      return "ok";
    case "pending":
      return "warn";
    case "rejected":
    case "expired":
      return "danger";
    default:
      return "neutral";
  }
}

export default function BillingPage() {
  const navigate = useNavigate();
  const billingQuery = useQuery({ queryKey: ["tenant-billing"], queryFn: getTenantBilling });

  if (billingQuery.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Langganan & Tagihan" description="Kelola paket dan invoice Sesify." />
        <LoadingState rows={4} />
      </div>
    );
  }

  if (billingQuery.isError) {
    return (
      <div className="space-y-6">
        <PageHeader title="Langganan & Tagihan" description="Kelola paket dan invoice Sesify." />
        <ErrorState
          error={billingQuery.error}
          title="Gagal memuat data langganan"
          hint={apiErrorMessage(billingQuery.error, "Coba muat ulang halaman.")}
          onRetry={() => void billingQuery.refetch()}
        />
      </div>
    );
  }

  const billing = billingQuery.data;
  const active = billing?.active_subscription;
  const orders = billing?.orders ?? [];
  const pendingApproval =
    orders.find((o) => o.status === "pending" && Boolean(o.proof_url)) ?? null;
  const isLocked = billing?.tenant.status === "suspended";
  const endDateIso = active?.ends_at ?? billing?.tenant.trial_ends_at;
  const daysLeft = daysRemaining(endDateIso);
  const progressPct = isLocked
    ? 0
    : endDateIso
      ? Math.min(100, Math.round((daysLeft / 30) * 100))
      : 50;

  const openInvoice = async (orderId: string) => {
    const html = await fetchOrderInvoiceHtml(orderId);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Langganan & Tagihan"
        description="Pantau status paket aktif, selesaikan tagihan pending, dan kelola riwayat invoice bisnis Anda."
        actions={
          <Button type="button" onClick={() => void navigate({ to: "/billing/portal" })}>
            {active ? "Ganti / Perpanjang Paket" : "Pilih Paket"}
          </Button>
        }
      />

      {/* Surface A — Card 1: Paket Saat Ini */}
      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
              Paket Saat Ini
            </p>
            <div className="flex items-center gap-2.5">
              <h2 className="text-2xl font-extrabold capitalize tracking-tight text-fg">
                {active?.plan_snapshot.name || billing?.tenant.plan || "Trial"}
              </h2>
              <Badge tone={isLocked ? "danger" : "ok"}>
                {isLocked
                  ? "Terkunci"
                  : billing?.tenant.status === "active"
                    ? "Aktif"
                    : billing?.tenant.status}
              </Badge>
            </div>
            <p className="text-xs text-muted">
              {active?.ends_at
                ? `Berlaku hingga ${formatDate(active.ends_at)} · Snapshot harga: ${formatRupiah(active.total_amount)}`
                : billing?.tenant.trial_ends_at
                  ? `Masa trial berakhir ${formatDate(billing.tenant.trial_ends_at)}`
                  : "Subdomain gratis aktif — upgrade ke Pro untuk custom domain & fitur lanjutan."}
            </p>
          </div>

          <div className="w-full max-w-[280px] space-y-2">
            <div className="flex justify-between text-xs text-muted">
              <span>Sisa masa aktif</span>
              <strong className="tabular-nums text-fg">
                {endDateIso ? `${daysLeft} hari` : "Aktif"}
              </strong>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-hairline">
              <div
                className="h-full rounded-full bg-fg transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {isLocked && (
          <div className="mt-4 rounded-xl border border-status-danger-border bg-status-danger-bg px-4 py-3 text-xs text-status-danger-fg">
            Website direct booking sedang terkunci. Buka portal paket untuk menyelesaikan pembayaran
            agar website kembali aktif.
          </div>
        )}
      </Card>

      {/* Surface A — Info ringkas hanya bila bukti transfer sedang diverifikasi admin */}
      {pendingApproval && (
        <Card className="border-amber-200 bg-amber-50/70 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Badge tone="warn">Pending Approval</Badge>
                <span className="text-xs font-semibold text-fg">
                  {pendingApproval.plan_snapshot.name || pendingApproval.plan_code} ·{" "}
                  {formatRupiah(pendingApproval.total_amount)}
                </span>
              </div>
              <p className="text-xs text-muted">
                Bukti transfer sudah diterima — menunggu verifikasi admin Sesify.
              </p>
            </div>
            {pendingApproval.proof_url && (
              <a
                href={pendingApproval.proof_url}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-accent hover:underline"
              >
                Lihat bukti
              </a>
            )}
          </div>
        </Card>
      )}

      {/* Surface A — Card 3: Riwayat Order & Invoice */}
      <Card className="overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-hairline px-6 py-4">
          <h3 className="text-base font-bold text-fg">Riwayat Order &amp; Invoice</h3>
          <Badge tone="neutral">{orders.length} order</Badge>
        </div>

        {orders.length === 0 ? (
          <EmptyState
            title="Belum ada riwayat order langganan"
            hint="Pilih paket di Billing Portal untuk mulai berlangganan."
            action={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void navigate({ to: "/billing/portal" })}
              >
                Buka Billing Portal
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-hairline bg-elevated text-xs text-muted">
                <tr>
                  <th className="px-6 py-3">Tanggal</th>
                  <th className="px-6 py-3">Paket</th>
                  <th className="px-6 py-3">Siklus</th>
                  <th className="px-6 py-3">Metode</th>
                  <th className="px-6 py-3">Total (Snapshot)</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {orders.map((order) => (
                  <tr key={order.id} className="transition hover:bg-bg/60">
                    <td className="px-6 py-3.5 text-xs text-muted">
                      {formatDate(order.created_at)}
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="font-semibold text-fg">
                        {order.plan_snapshot.name || order.plan_code}
                      </div>
                      {order.promo_code && (
                        <div className="text-[11px] font-medium text-accent">
                          Promo {order.promo_code} (-{formatRupiah(order.discount_amount)})
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-muted">
                      {order.billing_cycle === "annual" ? "Tahunan" : "Bulanan"}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-muted">
                      {order.payment_method === "gateway" ? "Otomatis" : "Manual"}
                    </td>
                    <td className="px-6 py-3.5 font-bold tabular-nums text-fg">
                      {formatRupiah(order.total_amount)}
                    </td>
                    <td className="px-6 py-3.5">
                      <Badge tone={statusBadgeTone(order.status)}>{order.status}</Badge>
                      {order.review_note && (
                        <p className="mt-1 text-[11px] text-muted">{order.review_note}</p>
                      )}
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {order.status === "pending" &&
                          order.payment_method === "gateway" &&
                          order.gateway_pay_url && (
                            <a
                              href={order.gateway_pay_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center rounded-full bg-accent px-3 py-1 text-xs font-bold text-on-accent hover:opacity-90"
                            >
                              Bayar
                            </a>
                          )}
                        {(order.status === "active" || order.status === "expired") && (
                          <button
                            type="button"
                            onClick={() => void openInvoice(order.id)}
                            className="cursor-pointer rounded-full border border-hairline px-3 py-1 text-xs font-semibold text-fg hover:bg-bg"
                          >
                            Invoice
                          </button>
                        )}
                        {order.proof_url && (
                          <a
                            href={order.proof_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-semibold text-accent hover:underline"
                          >
                            Lihat bukti
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
