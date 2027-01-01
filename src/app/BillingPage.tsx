import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { apiErrorMessage } from "@/features/content/service";
import { OrderDetailSidePanel } from "@/features/subscription/OrderDetailSidePanel";
import {
  cancelSubscriptionOrder,
  formatInvoiceNumber,
  getTenantBilling,
  type SubscriptionOrder,
} from "@/features/subscription/service";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { ConfirmDialog } from "@/shared/Dialog";
import { ActionIconButton } from "@/shared/HoverActions";
import { IconEye } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/shared/States";
import { useToast } from "@/shared/Toast";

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
  const qc = useQueryClient();
  const { toast } = useToast();
  const [selectedOrder, setSelectedOrder] = React.useState<SubscriptionOrder | null>(null);
  const [cancelTarget, setCancelTarget] = React.useState<SubscriptionOrder | null>(null);
  const billingQuery = useQuery({ queryKey: ["tenant-billing"], queryFn: getTenantBilling });
  const cancelMutation = useMutation({
    mutationFn: (id: string) => cancelSubscriptionOrder(id),
    onSuccess: () => {
      toast({ title: "Order pending dibatalkan" });
      setCancelTarget(null);
      setSelectedOrder(null);
      void qc.invalidateQueries({ queryKey: ["tenant-billing"] });
    },
    onError: (err) => {
      toast({
        title: "Gagal membatalkan order",
        description: apiErrorMessage(err, "Silakan coba lagi."),
        tone: "danger",
      });
    },
  });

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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Langganan & Tagihan"
        description="Pantau status paket aktif, selesaikan tagihan pending, dan kelola riwayat invoice bisnis Anda."
      />

      {/* Surface A — Card 1: Paket Saat Ini */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
          <div className="min-w-0 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
              Paket Saat Ini
            </p>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-extrabold capitalize tracking-tight text-fg">
                {active?.plan_snapshot.name || billing?.tenant.plan || "Trial"}
              </h2>
            </div>
          </div>

          {endDateIso ? (
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-xs sm:border-l sm:border-hairline sm:pl-8 dark:sm:border-darkHairline">
              <span className="text-muted">{active ? "Berlaku hingga" : "Trial berakhir"}</span>
              <span className="font-semibold text-fg">{formatDate(endDateIso)}</span>
              {!isLocked ? <span className="text-muted">· {daysLeft} hari tersisa</span> : null}
            </div>
          ) : null}
          <Button
            type="button"
            className="sm:ml-auto"
            onClick={() => void navigate({ to: "/billing/portal" })}
          >
            {active ? "Ganti / Perpanjang Paket" : "Pilih Paket"}
          </Button>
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
                  <tr
                    key={order.id}
                    onClick={() => setSelectedOrder(order)}
                    className="cursor-pointer transition hover:bg-bg/60"
                  >
                    <td className="px-6 py-3.5 text-xs text-muted">
                      <div>{formatDate(order.created_at)}</div>
                      <div className="font-mono text-[11px] text-muted/80">
                        {formatInvoiceNumber(order)}
                      </div>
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
                    </td>
                    <td className="px-6 py-3.5">
                      <ActionIconButton
                        label="Lihat detail order"
                        icon={<IconEye size={14} />}
                        onClick={() => setSelectedOrder(order)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <OrderDetailSidePanel
        order={selectedOrder}
        mode="tenant"
        cancelling={cancelMutation.isPending && cancelMutation.variables === selectedOrder?.id}
        onClose={() => setSelectedOrder(null)}
        onCancel={(order) => setCancelTarget(order)}
        onGoToPortal={() => {
          setSelectedOrder(null);
          void navigate({ to: "/billing/portal" });
        }}
      />
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Batalkan order langganan?"
        description={
          cancelTarget
            ? `Order ${formatInvoiceNumber(cancelTarget)} (${formatRupiah(cancelTarget.total_amount)}) akan dibatalkan sehingga Anda dapat memilih paket kembali.`
            : undefined
        }
        confirmLabel="Ya, batalkan order"
        cancelLabel="Kembali"
        destructive
        busy={cancelMutation.isPending}
        onConfirm={() => cancelTarget && cancelMutation.mutate(cancelTarget.id)}
        onClose={() => setCancelTarget(null)}
      />
    </div>
  );
}
