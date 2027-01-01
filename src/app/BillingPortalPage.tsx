import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { BillingCheckoutView } from "@/features/billing-portal/BillingCheckoutView";
import {
  type BillingCycle,
  type BillingMethod,
  BillingPlanViews,
  BillingPortalHeader,
  formatBillingIDR,
} from "@/features/billing-portal/BillingPlanViews";
import {
  type BillingResultKind,
  type BillingResultRow,
  BillingResultView,
} from "@/features/billing-portal/BillingResultView";
import {
  billingAttemptReducer,
  billingOrderState,
  initialBillingAttempt,
} from "@/features/billing-portal/billing-flow";
import { fetchTenantSettings } from "@/features/settings/service";
import {
  type BillingSummary,
  createSubscriptionOrder,
  getTenantBilling,
  listPublicPlans,
  type PublicPlanOption,
  previewBillingPromo,
  type SubscriptionOrder,
  uploadSubscriptionProof,
} from "@/features/subscription/service";
import { EmptyState, ErrorState, LoadingState } from "@/shared/States";
import { useToast } from "@/shared/Toast";

type Promo = { code: string; unit: number; discount: number; total: number };

function safeGatewayUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || (url.protocol === "http:" && url.hostname === "localhost")
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function resultFor(
  order: SubscriptionOrder | null,
  reconcile: boolean,
): { kind: BillingResultKind; title: string; description: string } {
  if (reconcile)
    return {
      kind: "pending",
      title: "Status order belum dapat dipastikan",
      description: "Periksa status sebelum mencoba membuat order baru.",
    };
  if (!order)
    return {
      kind: "failed",
      title: "Order tidak ditemukan",
      description: "Kembali ke halaman langganan untuk memeriksa riwayat.",
    };
  switch (billingOrderState(order)) {
    case "active":
      return {
        kind: "paid",
        title: "Pembayaran Berhasil",
        description: "Paket telah aktif sesuai status langganan Anda.",
      };
    case "pending_approval":
      return {
        kind: "verifying",
        title: "Menunggu Persetujuan Admin",
        description: "Bukti transfer diterima dan sedang menunggu verifikasi.",
      };
    case "proof_required":
      return {
        kind: "pending",
        title: "Bukti transfer diperlukan",
        description: "Order sudah dibuat. Unggah bukti untuk melanjutkan verifikasi.",
      };
    case "pending_gateway":
      return {
        kind: "pending",
        title: "Menunggu Pembayaran",
        description: "Selesaikan pembayaran dan perbarui status setelahnya.",
      };
    case "rejected":
      return {
        kind: "failed",
        title: "Pembayaran Ditolak",
        description: "Periksa detail order sebelum mencoba kembali.",
      };
    case "expired":
      return {
        kind: "failed",
        title: "Order Kedaluwarsa",
        description: "Periksa riwayat langganan untuk melanjutkan.",
      };
    case "cancelled":
      return {
        kind: "failed",
        title: "Order Dibatalkan",
        description: "Periksa riwayat langganan untuk melanjutkan.",
      };
    default:
      return {
        kind: "pending",
        title: "Status sedang diperiksa",
        description: "Perbarui status atau lihat riwayat langganan.",
      };
  }
}

export default function BillingPortalPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const plansQuery = useQuery({ queryKey: ["public-plans"], queryFn: listPublicPlans });
  const billingQuery = useQuery({ queryKey: ["tenant-billing"], queryFn: getTenantBilling });
  const settingsQuery = useQuery({ queryKey: ["tenant-settings"], queryFn: fetchTenantSettings });
  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [cycle, setCycle] = React.useState<BillingCycle>("monthly");
  const [selectedPlan, setSelectedPlan] = React.useState<PublicPlanOption | null>(null);
  const [method, setMethod] = React.useState<BillingMethod>("manual");
  const [promoInput, setPromoInputState] = React.useState("");
  const [promo, setPromo] = React.useState<Promo | null>(null);
  const [proofFile, setProofFile] = React.useState<File | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const [attempt, dispatch] = React.useReducer(billingAttemptReducer, initialBillingAttempt);
  const locked = React.useRef(false);
  const promoRevision = React.useRef(0);
  const billing = billingQuery.data;
  const plans = React.useMemo(
    () => (plansQuery.data ?? []).filter((p) => p.is_active),
    [plansQuery.data],
  );

  // Existing pending order is authoritative on reload; do not offer a second order.
  React.useEffect(() => {
    if (!billing || !plansQuery.isSuccess || attempt.phase !== "idle" || locked.current) return;
    const pending = billing.orders.find((order) => order.status === "pending");
    if (!pending) return;
    dispatch({ type: "creating" });
    dispatch({ type: "created", order: pending });
    setSelectedPlan(plans.find((plan) => plan.code === pending.plan_code) ?? null);
    setCycle(pending.billing_cycle);
    setMethod(pending.payment_method);
    setStep(3);
  }, [billing, plans, plansQuery.isSuccess, attempt.phase]);

  const clearPromo = React.useCallback(() => {
    promoRevision.current += 1;
    setPromo(null);
  }, []);
  function changeCycle(value: BillingCycle) {
    if (value !== cycle) {
      clearPromo();
      setCycle(value);
    }
  }
  function changePromo(value: string) {
    clearPromo();
    setPromoInputState(value);
  }
  function selectPlan(plan: PublicPlanOption) {
    if (plan.is_custom) {
      toast({
        title: "Hubungi tim sales",
        description: "Silakan kontak tim Sesify untuk paket Enterprise.",
      });
      return;
    }
    clearPromo();
    setPromoInputState("");
    setProofFile(null);
    setSelectedPlan(plan);
    setMethod(billing?.gateway_available ? "gateway" : "manual");
    setStep(2);
  }
  async function applyPromo() {
    if (!selectedPlan) return;
    const code = promoInput.trim().toUpperCase();
    clearPromo();
    if (!code) return;
    const revision = promoRevision.current;
    try {
      const result = await previewBillingPromo({ code, plan: selectedPlan.code, cycle });
      if (revision !== promoRevision.current) return;
      if (result.valid)
        setPromo({
          code: result.code,
          unit: result.unit_price,
          discount: result.discount_amount,
          total: result.total_amount,
        });
      else
        toast({
          title: "Promo tidak valid",
          description: result.message || "Coba kode lain.",
          tone: "danger",
        });
    } catch {
      if (revision === promoRevision.current)
        toast({ title: "Gagal cek promo", description: "Coba lagi.", tone: "danger" });
    }
  }
  async function refreshStatus() {
    if (locked.current) return;
    locked.current = true;
    setSubmitting(true);
    try {
      const fresh = await getTenantBilling();
      queryClient.setQueryData(["tenant-billing"], fresh);
      const order = attempt.order
        ? fresh.orders.find((item) => item.id === attempt.order?.id)
        : fresh.orders.find((item) => item.status === "pending");
      if (order) {
        if (attempt.phase === "reconcile") dispatch({ type: "reconciled", order });
        else dispatch({ type: "refreshed", order });
        setSelectedPlan(plans.find((item) => item.code === order.plan_code) ?? null);
        setCycle(order.billing_cycle);
        setMethod(order.payment_method);
        setMessage(
          attempt.phase === "upload_failed" && billingOrderState(order) === "proof_required"
            ? "Bukti belum tercatat. Anda dapat mengunggah ulang pada order ini."
            : "",
        );
      } else
        setMessage(
          "Status order belum tersedia. Periksa riwayat langganan sebelum membuat order baru.",
        );
    } catch {
      setMessage("Status belum bisa dimuat. Coba perbarui lagi.");
    } finally {
      locked.current = false;
      setSubmitting(false);
    }
  }
  async function submit() {
    if (locked.current || !selectedPlan || !billing || attempt.phase === "reconcile") return;
    if (method === "manual" && !proofFile) return;
    locked.current = true;
    setSubmitting(true);
    setMessage("");
    let order = attempt.order;
    try {
      if (!order) {
        // Preflight prevents repeating a known existing order before any new POST.
        let fresh: BillingSummary;
        try {
          fresh = await getTenantBilling();
        } catch {
          dispatch({ type: "creating" });
          dispatch({ type: "create_failed" });
          setMessage(
            "Status order tidak dapat diperiksa. Periksa kembali sebelum membuat order baru.",
          );
          setStep(3);
          return;
        }
        queryClient.setQueryData(["tenant-billing"], fresh);
        const existing = fresh.orders.find((item) => item.status === "pending");
        if (existing) {
          dispatch({ type: "creating" });
          dispatch({ type: "created", order: existing });
          setSelectedPlan(plans.find((item) => item.code === existing.plan_code) ?? null);
          setCycle(existing.billing_cycle);
          setMethod(existing.payment_method);
          setStep(3);
          return;
        }
        dispatch({ type: "creating" });
        try {
          order = await createSubscriptionOrder({
            plan_code: selectedPlan.code,
            billing_cycle: cycle,
            payment_method: method,
            promo_code: promo?.code || undefined,
          });
          dispatch({ type: "created", order });
        } catch {
          dispatch({ type: "create_failed" });
          setMessage(
            "Order belum dapat dipastikan. Perbarui status dan periksa riwayat sebelum mencoba lagi.",
          );
          setStep(3);
          return;
        }
      }
      if (
        order.payment_method === "manual" &&
        proofFile &&
        billingOrderState(order) === "proof_required"
      ) {
        dispatch({ type: "uploading" });
        try {
          const updated = await uploadSubscriptionProof(order.id, proofFile);
          dispatch({ type: "uploaded", order: updated });
          setProofFile(null);
        } catch {
          dispatch({ type: "upload_failed" });
          setMessage(
            "Bukti belum dapat dipastikan terkirim. Perbarui status sebelum mengunggah ulang.",
          );
        }
      }
      void queryClient.invalidateQueries({ queryKey: ["tenant-billing"] });
      setStep(3);
    } finally {
      locked.current = false;
      setSubmitting(false);
    }
  }

  if (plansQuery.isLoading || billingQuery.isLoading)
    return (
      <div className="mx-auto max-w-5xl p-8">
        <LoadingState rows={4} />
      </div>
    );
  if (plansQuery.isError || billingQuery.isError || !billing)
    return (
      <div className="mx-auto max-w-5xl p-8">
        <ErrorState
          error={plansQuery.error ?? billingQuery.error}
          title="Gagal memuat data paket"
          onRetry={() => {
            void plansQuery.refetch();
            void billingQuery.refetch();
          }}
        />
      </div>
    );

  const unit =
    attempt.order?.unit_price ??
    promo?.unit ??
    (selectedPlan
      ? cycle === "annual"
        ? selectedPlan.price_annual * 12
        : selectedPlan.price_monthly
      : 0);
  const total = attempt.order?.total_amount ?? promo?.total ?? unit;
  const methodAvailable =
    method === "gateway" ? billing.gateway_available : billing.manual_instructions?.available;
  const canSubmit =
    Boolean(methodAvailable) &&
    (method === "gateway" || Boolean(proofFile)) &&
    !submitting &&
    attempt.phase !== "reconcile" &&
    (!attempt.order || billingOrderState(attempt.order) === "proof_required");
  const status = resultFor(attempt.order, attempt.phase === "reconcile");
  const state = attempt.order ? billingOrderState(attempt.order) : "unknown";
  const gatewayUrl = safeGatewayUrl(attempt.order?.gateway_pay_url);
  const rows: BillingResultRow[] = attempt.order
    ? [
        { label: "ID Pengajuan", value: attempt.order.id, mono: true },
        {
          label: "Paket",
          value: `${attempt.order.plan_snapshot?.name || attempt.order.plan_code} (${attempt.order.billing_cycle === "annual" ? "Tahunan" : "Bulanan"})`,
        },
        { label: "Total", value: formatBillingIDR(attempt.order.total_amount), accent: true },
      ]
    : [];
  const primary =
    state === "pending_gateway" && gatewayUrl
      ? {
          label: "Lanjutkan pembayaran",
          onClick: () => window.open(gatewayUrl, "_blank", "noopener,noreferrer"),
        }
      : state === "proof_required" && selectedPlan && attempt.phase !== "upload_failed"
        ? { label: "Unggah bukti transfer", onClick: () => setStep(2) }
        : { label: "Kembali ke CMS Langganan", onClick: () => void navigate({ to: "/billing" }) };

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-inkPrimary dark:bg-darkCanvas dark:text-darkInk">
      <BillingPortalHeader
        name={settingsQuery.data?.name}
        onBack={() => void navigate({ to: "/billing" })}
      />
      {step === 1 && plans.length === 0 && (
        <EmptyState title="Paket belum tersedia" hint="Silakan periksa kembali nanti." />
      )}
      {step === 1 && plans.length > 0 && (
        <BillingPlanViews
          plans={plans}
          billing={billing}
          cycle={cycle}
          onCycle={changeCycle}
          onSelect={selectPlan}
        />
      )}
      {step === 2 && selectedPlan && (
        <BillingCheckoutView
          plan={selectedPlan}
          cycle={cycle}
          setCycle={changeCycle}
          method={method}
          setMethod={setMethod}
          gatewayAvailable={billing.gateway_available}
          gatewayReason={billing.gateway_unavailable_reason}
          manual={billing.manual_instructions}
          promoInput={promoInput}
          setPromoInput={changePromo}
          promoApplied={attempt.order?.promo_code ?? promo?.code ?? ""}
          promoDiscount={attempt.order?.discount_amount ?? promo?.discount ?? 0}
          applyPromo={() => void applyPromo()}
          proofFile={proofFile}
          setProofFile={setProofFile}
          submitting={submitting}
          canSubmit={canSubmit}
          unit={unit}
          total={total}
          lockedOrder={Boolean(attempt.order)}
          onSubmit={() => void submit()}
          onBack={() => (attempt.order ? setStep(3) : setStep(1))}
        />
      )}
      {step === 3 && (
        <BillingResultView
          kind={status.kind}
          title={status.title}
          description={message || status.description}
          rows={rows}
          primaryAction={primary}
          secondaryAction={{
            label: "Perbarui status",
            onClick: () => void refreshStatus(),
            loading: submitting,
          }}
        />
      )}
    </div>
  );
}
