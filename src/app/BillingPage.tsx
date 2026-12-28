import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { apiErrorMessage } from "@/features/content/service";
import {
  createSubscriptionOrder,
  getTenantBilling,
  listPublicPlans,
  type SubscriptionOrder,
  uploadSubscriptionProof,
} from "@/features/subscription/service";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { Field, Input } from "@/shared/Input";
import { IconCheck, IconUpload } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { SegmentedControl } from "@/shared/SegmentedControl";
import { ErrorState, LoadingState } from "@/shared/States";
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
  const qc = useQueryClient();
  const { toast } = useToast();
  const billingQuery = useQuery({ queryKey: ["tenant-billing"], queryFn: getTenantBilling });
  const plansQuery = useQuery({ queryKey: ["public-plans"], queryFn: listPublicPlans });

  const [selectedPlan, setSelectedPlan] = React.useState("");
  const [cycle, setCycle] = React.useState<"monthly" | "annual">("monthly");
  const [method, setMethod] = React.useState<"manual" | "gateway">("manual");
  const [promoCode, setPromoCode] = React.useState("");

  const availablePlans = (plansQuery.data ?? []).filter((p) => !p.is_custom && p.is_active);
  React.useEffect(() => {
    if (!selectedPlan && availablePlans.length > 0) {
      const featured = availablePlans.find((p) => p.is_featured) ?? availablePlans[0];
      setSelectedPlan(featured.code);
    }
  }, [availablePlans, selectedPlan]);

  const createOrder = useMutation({
    mutationFn: () =>
      createSubscriptionOrder({
        plan_code: selectedPlan,
        billing_cycle: cycle,
        payment_method: method,
        promo_code: promoCode.trim() || undefined,
      }),
    onSuccess: () => {
      toast({
        title: "Order langganan dibuat",
        description:
          method === "manual"
            ? "Silakan transfer dan unggah bukti bayar di bawah."
            : "Order siap diproses melalui pembayaran otomatis.",
      });
      setPromoCode("");
      void qc.invalidateQueries({ queryKey: ["tenant-billing"] });
    },
    onError: (err) => {
      toast({
        title: "Gagal membuat order",
        description: apiErrorMessage(err, "Periksa pilihan paket dan kode promo."),
        tone: "danger",
      });
    },
  });

  const uploadProof = useMutation({
    mutationFn: ({ orderId, file }: { orderId: string; file: File }) =>
      uploadSubscriptionProof(orderId, file),
    onSuccess: () => {
      toast({ title: "Bukti transfer terunggah", description: "Menunggu verifikasi admin." });
      void qc.invalidateQueries({ queryKey: ["tenant-billing"] });
    },
    onError: (err) => {
      toast({
        title: "Gagal mengunggah bukti",
        description: apiErrorMessage(err, "Gunakan JPG/PNG/WebP maksimal 5 MB."),
        tone: "danger",
      });
    },
  });

  if (billingQuery.isLoading || plansQuery.isLoading) {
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
          title="Gagal memuat data langganan"
          hint={apiErrorMessage(billingQuery.error, "Coba muat ulang halaman.")}
          onRetry={() => void billingQuery.refetch()}
        />
      </div>
    );
  }

  const billing = billingQuery.data;
  const active = billing?.active_subscription;
  const isLocked = billing?.tenant.status === "suspended";
  const currentPlanObj = availablePlans.find((p) => p.code === selectedPlan);
  const estimateUnit = currentPlanObj
    ? cycle === "annual"
      ? currentPlanObj.price_annual * 12
      : currentPlanObj.price_monthly
    : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Langganan & Tagihan"
        description="Pilih paket Sesify, unggah bukti pembayaran, dan pantau status aktif website Anda."
      />

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
              Status Langganan Saat Ini
            </p>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-bold capitalize text-ink">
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
            <p className="text-xs text-ink-muted">
              {active?.ends_at
                ? `Berlaku hingga ${formatDate(active.ends_at)} (harga snapshot: ${formatRupiah(active.total_amount)})`
                : billing?.tenant.trial_ends_at
                  ? `Masa trial berakhir ${formatDate(billing.tenant.trial_ends_at)}`
                  : "Belum ada periode langganan aktif."}
            </p>
          </div>
          {isLocked && (
            <p className="max-w-sm rounded-xl border border-status-danger-border bg-status-danger-bg px-3 py-2 text-xs text-status-danger-fg">
              Website direct booking sedang terkunci. Buat order dan unggah bukti transfer agar akun
              segera aktif kembali.
            </p>
          )}
        </div>
      </Card>

      <Card className="space-y-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-ink">Buat Order / Perpanjang Paket</h3>
            <p className="text-xs text-ink-muted">
              Harga dikunci sebagai snapshot saat order dibuat (tidak berubah meski master harga
              diperbarui).
            </p>
          </div>
          <SegmentedControl
            value={cycle}
            onChange={(v) => setCycle(v as "monthly" | "annual")}
            options={[
              { value: "monthly", label: "Bulanan" },
              { value: "annual", label: "Tahunan" },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {availablePlans.map((plan) => {
            const activeSel = selectedPlan === plan.code;
            const displayPrice = cycle === "annual" ? plan.price_annual : plan.price_monthly;
            return (
              <button
                key={plan.code}
                type="button"
                onClick={() => setSelectedPlan(plan.code)}
                className={`rounded-2xl border p-4 text-left transition ${
                  activeSel
                    ? "border-accent bg-surface-muted ring-1 ring-accent"
                    : "border-line bg-surface hover:border-line-strong"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-ink">{plan.name}</span>
                  {plan.is_featured && <Badge tone="info">Populer</Badge>}
                </div>
                <p className="mt-2 text-xl font-bold tabular-nums text-ink">
                  {formatRupiah(displayPrice)}
                  <span className="text-xs font-normal text-ink-muted"> /bln</span>
                </p>
                <p className="mt-1 text-xs text-ink-muted">{plan.description}</p>
                <ul className="mt-3 space-y-1 text-xs text-ink-muted">
                  {plan.features.slice(0, 3).map((f) => (
                    <li key={f} className="flex items-start gap-1.5">
                      <IconCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field label="Kode promo (opsional)" hint="Contoh: SESIFY20 untuk diskon 20%.">
            <Input
              value={promoCode}
              placeholder="SESIFY20"
              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
            />
          </Field>
          <Field
            label="Metode pembayaran"
            hint={
              billing?.gateway_enabled
                ? "Pilih transfer manual atau pembayaran otomatis."
                : "Gateway belum aktif di environment ini; gunakan transfer manual."
            }
          >
            <SegmentedControl
              value={method}
              onChange={(v) => setMethod(v as "manual" | "gateway")}
              options={[
                { value: "manual", label: "Transfer Manual" },
                {
                  value: "gateway",
                  label: billing?.gateway_enabled ? "Otomatis" : "Otomatis (Off)",
                },
              ]}
            />
          </Field>
          <div className="flex flex-col justify-end gap-2">
            <p className="text-xs tabular-nums text-ink-muted">
              Estimasi tagihan ({cycle === "annual" ? "12 bln" : "1 bln"}):{" "}
              <strong className="text-ink">{formatRupiah(estimateUnit)}</strong>
            </p>
            <Button
              type="button"
              disabled={createOrder.isPending || !selectedPlan}
              onClick={() => createOrder.mutate()}
            >
              {createOrder.isPending ? "Membuat order…" : "Buat Order"}
            </Button>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="border-b border-line px-5 py-4">
          <h3 className="text-base font-bold text-ink">Riwayat Order & Invoice</h3>
        </div>
        {(billing?.orders ?? []).length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-ink-muted">Belum ada order langganan.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-surface-muted text-xs text-ink-muted">
                <tr>
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-5 py-3">Paket</th>
                  <th className="px-5 py-3">Siklus</th>
                  <th className="px-5 py-3">Total (Snapshot)</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Aksi / Bukti</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {(billing?.orders ?? []).map((order) => (
                  <tr key={order.id}>
                    <td className="px-5 py-3 text-xs text-ink-muted">
                      {formatDate(order.created_at)}
                    </td>
                    <td className="px-5 py-3">
                      <div className="font-medium text-ink">
                        {order.plan_snapshot.name || order.plan_code}
                      </div>
                      {order.promo_code && (
                        <div className="text-[11px] text-accent">
                          Promo {order.promo_code} (-{formatRupiah(order.discount_amount)})
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3 text-xs capitalize text-ink-muted">
                      {order.billing_cycle === "annual" ? "Tahunan" : "Bulanan"}
                    </td>
                    <td className="px-5 py-3 font-medium tabular-nums text-ink">
                      {formatRupiah(order.total_amount)}
                    </td>
                    <td className="px-5 py-3">
                      <Badge tone={statusBadgeTone(order.status)}>{order.status}</Badge>
                      {order.review_note && (
                        <p className="mt-1 text-[11px] text-ink-muted">{order.review_note}</p>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {order.proof_url && (
                          <a
                            href={order.proof_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-medium text-accent hover:underline"
                          >
                            Lihat bukti
                          </a>
                        )}
                        {order.status === "pending" && order.payment_method === "manual" && (
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink hover:bg-surface-muted">
                            <IconUpload className="h-3.5 w-3.5" />
                            {order.proof_url ? "Ganti bukti" : "Unggah bukti"}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) uploadProof.mutate({ orderId: order.id, file });
                              }}
                            />
                          </label>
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
