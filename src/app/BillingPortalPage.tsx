import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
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
import { classifyPlanChange, estimateUpgradeProration } from "@/features/billing-portal/proration";
import { useBillingPortalReturn } from "@/features/billing-portal/useBillingPortalReturn";
import { fetchTenantSettings } from "@/features/settings/service";
import {
  type BillingSummary,
  cancelSubscriptionOrder,
  createSubscriptionOrder,
  getTenantBilling,
  listPublicPlans,
  type PublicPlanOption,
  previewBillingPromo,
  type SubscriptionOrder,
  uploadSubscriptionProof,
} from "@/features/subscription/service";
import { useAuth } from "@/lib/auth";
import { ConfirmDialog } from "@/shared/Dialog";
import { EmptyState, ErrorState, LoadingState } from "@/shared/States";
import { useToast } from "@/shared/Toast";

type Promo = { code: string; unit: number; discount: number; total: number };

const LAST_GATEWAY_ORDER_KEY = "sesify.billing.last_order_id";

function readLastOrderId(): string | null {
  try {
    return window.sessionStorage.getItem(LAST_GATEWAY_ORDER_KEY);
  } catch {
    return null;
  }
}

function writeLastOrderId(orderId: string | null) {
  try {
    if (orderId) window.sessionStorage.setItem(LAST_GATEWAY_ORDER_KEY, orderId);
    else window.sessionStorage.removeItem(LAST_GATEWAY_ORDER_KEY);
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
}

function findTrackedOrder(
  fresh: BillingSummary,
  targetId: string | null,
): SubscriptionOrder | undefined {
  if (targetId) {
    const byId = fresh.orders.find((item) => item.id === targetId);
    if (byId) return byId;
    if (fresh.active_subscription?.id === targetId) return fresh.active_subscription;
  }
  return fresh.orders.find((item) => item.status === "pending");
}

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
      kind: "uncertain",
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
        kind: "expired",
        title: "Order Kedaluwarsa",
        description:
          "Batas waktu pembayaran sudah habis. Silakan buat order baru untuk melanjutkan.",
      };
    case "cancelled":
      return {
        kind: "cancelled",
        title: "Order Dibatalkan",
        description: "Order telah dibatalkan. Anda dapat memilih paket kembali kapan saja.",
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
  const { user, refreshMe, logout } = useAuth();
  const wasPendingPaymentRef = React.useRef(user?.tenant_status === "pending_payment");
  if (user?.tenant_status === "pending_payment") {
    wasPendingPaymentRef.current = true;
  }
  const search = useSearch({ strict: false }) as { plan?: string; cycle?: BillingCycle };
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const plansQuery = useQuery({ queryKey: ["public-plans"], queryFn: listPublicPlans });
  const billingQuery = useQuery({
    queryKey: ["tenant-billing"],
    queryFn: getTenantBilling,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });
  const settingsQuery = useQuery({ queryKey: ["tenant-settings"], queryFn: fetchTenantSettings });
  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [cycle, setCycle] = React.useState<BillingCycle>("monthly");
  const [selectedPlan, setSelectedPlan] = React.useState<PublicPlanOption | null>(null);
  const [method, setMethod] = React.useState<BillingMethod>("manual");
  const [promoInput, setPromoInputState] = React.useState("");
  const [promo, setPromo] = React.useState<Promo | null>(null);
  const [proofFile, setProofFile] = React.useState<File | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [redirecting, setRedirecting] = React.useState(false);
  const [autoBackSec, setAutoBackSec] = React.useState<number | null>(null);
  const [cancelTarget, setCancelTarget] = React.useState<SubscriptionOrder | null>(null);
  const [cancelling, setCancelling] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const [attempt, dispatch] = React.useReducer(billingAttemptReducer, initialBillingAttempt);
  const locked = React.useRef(false);
  const promoRevision = React.useRef(0);
  const appliedUrlPlan = React.useRef(false);
  const billing = billingQuery.data;
  const plans = React.useMemo(
    () => (plansQuery.data ?? []).filter((p) => p.is_active),
    [plansQuery.data],
  );

  const applyFreshBilling = React.useCallback(
    (fresh: BillingSummary) => {
      queryClient.setQueryData(["tenant-billing"], fresh);
      const targetId = attempt.order?.id ?? readLastOrderId();
      const order = findTrackedOrder(fresh, targetId);
      if (!order) return;
      if (attempt.phase === "idle") {
        dispatch({ type: "creating" });
        dispatch({ type: "created", order });
      } else if (attempt.phase === "reconcile") {
        dispatch({ type: "reconciled", order });
      } else {
        dispatch({ type: "refreshed", order });
      }
      setSelectedPlan(plans.find((item) => item.code === order.plan_code) ?? null);
      setCycle(order.billing_cycle);
      setMethod(order.payment_method);
      setStep(3);
      if (billingOrderState(order) !== "pending_gateway") {
        setRedirecting(false);
        setMessage("");
        if (billingOrderState(order) !== "proof_required") {
          writeLastOrderId(null);
        }
      }
    },
    [attempt.order, attempt.phase, plans, queryClient],
  );

  const shouldPoll =
    step === 3 &&
    !redirecting &&
    (attempt.phase === "reconcile" ||
      (attempt.order !== null && billingOrderState(attempt.order) === "pending_gateway"));

  const isPaid =
    step === 3 && attempt.order !== null && billingOrderState(attempt.order) === "active";

  React.useEffect(() => {
    if (!isPaid) {
      setAutoBackSec(null);
      return;
    }
    void refreshMe();
    setAutoBackSec(3);
    let left = 3;
    const timer = window.setInterval(() => {
      left -= 1;
      if (left <= 0) {
        window.clearInterval(timer);
        writeLastOrderId(null);
        void navigate({
          to: wasPendingPaymentRef.current ? "/onboarding" : "/billing",
          replace: true,
        });
      } else {
        setAutoBackSec(left);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPaid, navigate, refreshMe]);

  useBillingPortalReturn({
    active: shouldPoll,
    onFresh: applyFreshBilling,
    onPageShow: () => {
      // Browser Back from external gateway (bfcache): never stay stuck or auto-redirect again.
      setRedirecting(false);
      locked.current = false;
      setSubmitting(false);
      setStep(3);
      void getTenantBilling()
        .then(applyFreshBilling)
        .catch(() => {});
    },
  });

  // Only auto-jump to Step 3 when returning from Tripay / tracked gateway order.
  // Otherwise keep Step 1 visible with the locked plan grid + pending order banner.
  React.useEffect(() => {
    if (!billing || !plansQuery.isSuccess || attempt.phase !== "idle" || locked.current) return;
    const params = new URLSearchParams(window.location.search);
    const hasTripayReturn = params.has("tripay_reference") || params.has("tripay_merchant_ref");
    const lastId = readLastOrderId();
    if (!hasTripayReturn && !lastId) return;
    const tracked = findTrackedOrder(billing, lastId);
    if (!tracked) {
      if (hasTripayReturn) {
        void navigate({ to: "/billing", replace: true });
      }
      return;
    }
    dispatch({ type: "creating" });
    dispatch({ type: "created", order: tracked });
    setSelectedPlan(plans.find((plan) => plan.code === tracked.plan_code) ?? null);
    setCycle(tracked.billing_cycle);
    setMethod(tracked.payment_method);
    setStep(3);
    if (
      billingOrderState(tracked) !== "pending_gateway" &&
      billingOrderState(tracked) !== "proof_required"
    ) {
      writeLastOrderId(null);
    }
  }, [billing, plans, plansQuery.isSuccess, attempt.phase, navigate]);

  const existingPending = billing?.orders.find((item) => item.status === "pending") ?? null;

  // Deep-link from landing pricing (/billing/portal?plan=pro&cycle=annual).
  React.useEffect(() => {
    if (appliedUrlPlan.current || !billing || !plansQuery.isSuccess || attempt.phase !== "idle") {
      return;
    }
    const urlPlanCode = search.plan?.trim().toLowerCase();
    if (!urlPlanCode) {
      appliedUrlPlan.current = true;
      return;
    }
    const urlCycle: BillingCycle = search.cycle === "annual" ? "annual" : "monthly";
    const params = new URLSearchParams(window.location.search);
    if (params.has("tripay_reference") || params.has("tripay_merchant_ref") || existingPending) {
      appliedUrlPlan.current = true;
      setCycle(urlCycle);
      return;
    }
    const target = plans.find((p) => p.code.toLowerCase() === urlPlanCode && !p.is_custom);
    appliedUrlPlan.current = true;
    if (!target) return;
    const change = classifyPlanChange(billing.active_subscription ?? null, target);
    if (change === "downgrade") {
      setCycle(urlCycle);
      return;
    }
    setCycle(urlCycle);
    setSelectedPlan(target);
    setMethod(billing.gateway_available ? "gateway" : "manual");
    setStep(2);
  }, [
    billing,
    existingPending,
    plans,
    plansQuery.isSuccess,
    attempt.phase,
    search.plan,
    search.cycle,
  ]);

  const clearPromo = React.useCallback(() => {
    promoRevision.current += 1;
    setPromo(null);
  }, []);

  async function confirmCancelPending() {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      await cancelSubscriptionOrder(cancelTarget.id);
      toast({
        title: "Order pending dibatalkan",
        description: "Anda sekarang dapat memilih paket kembali.",
      });
      writeLastOrderId(null);
      setCancelTarget(null);
      dispatch({ type: "reset" });
      setStep(1);
      const fresh = await getTenantBilling();
      queryClient.setQueryData(["tenant-billing"], fresh);
    } catch {
      toast({
        title: "Gagal membatalkan order",
        description: "Silakan perbarui status terlebih dahulu.",
        tone: "danger",
      });
    } finally {
      setCancelling(false);
    }
  }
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
      const order = findTrackedOrder(fresh, attempt.order?.id ?? readLastOrderId());
      if (order) {
        if (attempt.phase === "idle") {
          dispatch({ type: "creating" });
          dispatch({ type: "created", order });
        } else if (attempt.phase === "reconcile") {
          dispatch({ type: "reconciled", order });
        } else {
          dispatch({ type: "refreshed", order });
        }
        setSelectedPlan(plans.find((item) => item.code === order.plan_code) ?? null);
        setCycle(order.billing_cycle);
        setMethod(order.payment_method);
        setStep(3);
        const nextState = billingOrderState(order);
        if (nextState !== "pending_gateway" && nextState !== "proof_required") {
          writeLastOrderId(null);
        }
        setMessage(
          attempt.phase === "upload_failed" && nextState === "proof_required"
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
        } catch (err: unknown) {
          const maybeStatus = (err as { response?: { status?: number } })?.response?.status;
          const maybeMsg = (err as { response?: { data?: { message?: string } } })?.response?.data
            ?.message;
          if (maybeStatus === 409) {
            dispatch({ type: "reset" });
            toast({
              title: "Order tidak dapat dibuat",
              description: maybeMsg || "Periksa order aktif/pending Anda terlebih dahulu.",
              tone: "danger",
            });
            void queryClient.invalidateQueries({ queryKey: ["tenant-billing"] });
            setStep(1);
            return;
          }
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
      const redirectUrl =
        order.payment_method === "gateway" && billingOrderState(order) === "pending_gateway"
          ? safeGatewayUrl(order.gateway_pay_url)
          : null;
      setStep(3);
      if (redirectUrl) {
        writeLastOrderId(order.id);
        setRedirecting(true);
        setMessage("Mengalihkan ke halaman pembayaran…");
        window.location.assign(redirectUrl);
      }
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
  const netAfterPromo = attempt.order
    ? attempt.order.unit_price - attempt.order.discount_amount
    : (promo?.total ?? unit);
  const changeKind =
    !attempt.order && selectedPlan
      ? classifyPlanChange(billing.active_subscription, selectedPlan)
      : "new";
  const prorataEstimate =
    !attempt.order && changeKind === "upgrade"
      ? estimateUpgradeProration(billing.active_subscription, netAfterPromo)
      : { credit: 0, note: "" };
  const prorationCredit = attempt.order?.proration_credit_amount ?? prorataEstimate.credit;
  const prorationNote = attempt.order?.proration_note ?? prorataEstimate.note;
  const total = attempt.order?.total_amount ?? Math.max(0, netAfterPromo - prorationCredit);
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
  const rows: BillingResultRow[] = attempt.order
    ? [
        { label: "ID Pengajuan", value: attempt.order.id, mono: true },
        {
          label: "Paket",
          value: `${attempt.order.plan_snapshot?.name || attempt.order.plan_code} (${attempt.order.billing_cycle === "annual" ? "Tahunan" : "Bulanan"})`,
        },
        { label: "Total", value: formatBillingIDR(attempt.order.total_amount) },
      ]
    : [];
  const isFinal =
    state === "active" || state === "rejected" || state === "expired" || state === "cancelled";
  const checkAction = {
    label: "Cek transaksi",
    loading: submitting,
    loadingLabel: "Memeriksa…",
    onClick: () => void refreshStatus(),
  };
  const backAction = {
    label: "Kembali ke CMS Langganan",
    onClick: () => {
      writeLastOrderId(null);
      void navigate({ to: "/billing", replace: true });
    },
  };
  const primary = redirecting
    ? {
        label: "Mengalihkan…",
        loading: true,
        loadingLabel: "Mengalihkan…",
        onClick: () => {},
      }
    : attempt.phase === "reconcile" || state === "pending_gateway" || state === "pending_approval"
      ? checkAction
      : state === "proof_required" && selectedPlan && attempt.phase !== "upload_failed"
        ? { label: "Unggah bukti transfer", onClick: () => setStep(2) }
        : backAction;
  const secondary = redirecting
    ? {
        label: "Tetap di halaman ini",
        onClick: () => {
          setRedirecting(false);
          setMessage("");
        },
      }
    : isFinal ||
        attempt.phase === "reconcile" ||
        state === "pending_gateway" ||
        state === "pending_approval"
      ? undefined
      : checkAction;

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-inkPrimary dark:bg-darkCanvas dark:text-darkInk">
      <BillingPortalHeader
        name={settingsQuery.data?.name}
        backLabel={billing.tenant.status === "pending_payment" ? "Ganti akun" : "Kembali"}
        onBack={() => {
          if (billing.tenant.status === "pending_payment") {
            logout();
            void navigate({ to: "/login", replace: true });
            return;
          }
          void navigate({ to: "/billing" });
        }}
      />
      {step === 1 && plans.length === 0 && (
        <EmptyState title="Paket belum tersedia" hint="Silakan periksa kembali nanti." />
      )}
      {step === 1 && plans.length > 0 && (
        <div key="step-1" className="auth-screen-enter">
          <BillingPlanViews
            plans={plans}
            billing={billing}
            cycle={cycle}
            onCycle={changeCycle}
            onSelect={selectPlan}
            pendingOrder={existingPending}
            cancellingPending={cancelling}
            onResumePending={(order) => {
              setSelectedPlan(plans.find((item) => item.code === order.plan_code) ?? null);
              setCycle(order.billing_cycle);
              setMethod(order.payment_method);
              dispatch({ type: "creating" });
              dispatch({ type: "created", order });
              setStep(3);
            }}
            onCancelPending={(order) => setCancelTarget(order)}
          />
        </div>
      )}
      {step === 2 && selectedPlan && (
        <div key="step-2" className="auth-screen-enter">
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
            prorationCredit={prorationCredit}
            prorationNote={prorationNote}
            applyPromo={() => void applyPromo()}
            proofFile={proofFile}
            setProofFile={setProofFile}
            submitting={submitting}
            canSubmit={canSubmit}
            unit={unit}
            total={total}
            lockedOrder={Boolean(attempt.order)}
            changeLabel={
              changeKind === "upgrade"
                ? "Upgrade ke"
                : changeKind === "renewal"
                  ? "Perpanjang"
                  : undefined
            }
            timingLabel={
              changeKind === "upgrade"
                ? "Aktif segera setelah pembayaran berhasil — sisa hari paket lama memotong tagihan."
                : changeKind === "renewal"
                  ? "Periode baru disambung setelah masa aktif saat ini berakhir."
                  : undefined
            }
            onSubmit={() => void submit()}
            onBack={() => {
              if (attempt.order) {
                setStep(3);
                return;
              }
              setStep(1);
              if (search.plan || search.cycle) {
                void navigate({ to: "/billing/portal", search: {}, replace: true });
              }
            }}
          />
        </div>
      )}
      {step === 3 && (
        <div key="step-3" className="auth-screen-enter">
          <BillingResultView
            kind={status.kind}
            title={redirecting ? "Mengalihkan ke Pembayaran" : status.title}
            description={
              message ||
              (state === "pending_gateway"
                ? "Menunggu konfirmasi pembayaran otomatis. Halaman ini memperbarui status secara berkala."
                : state === "active" && autoBackSec !== null
                  ? `${status.description} Kembali otomatis dalam ${autoBackSec} detik…`
                  : status.description)
            }
            rows={rows}
            primaryAction={primary}
            secondaryAction={
              secondary ??
              (attempt.order && attempt.order.status === "pending"
                ? {
                    label: "Batalkan order ini",
                    onClick: () => setCancelTarget(attempt.order),
                  }
                : undefined)
            }
          />
        </div>
      )}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Batalkan order langganan?"
        description={
          cancelTarget
            ? `Order ${cancelTarget.plan_snapshot?.name || cancelTarget.plan_code} (${formatBillingIDR(cancelTarget.total_amount)}) akan dibatalkan sehingga Anda dapat memilih paket kembali.`
            : undefined
        }
        confirmLabel="Ya, batalkan order"
        cancelLabel="Kembali"
        destructive
        busy={cancelling}
        onConfirm={() => void confirmCancelPending()}
        onClose={() => setCancelTarget(null)}
      />
    </div>
  );
}
