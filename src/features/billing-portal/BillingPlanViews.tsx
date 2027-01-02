import type {
  BillingSummary,
  PublicPlanOption,
  SubscriptionOrder,
} from "@/features/subscription/service";
import { Button } from "@/shared/Button";
import { IconCheck } from "@/shared/icons";
import { LogoBadge } from "@/shared/Logo";
import { EmptyState } from "@/shared/States";
import { classifyPlanChange, estimateUpgradeProration } from "./proration";

export type BillingCycle = "monthly" | "annual";
export type BillingMethod = "gateway" | "manual";
export const formatBillingIDR = (value: number) =>
  `Rp${new Intl.NumberFormat("id-ID").format(value)}`;

export function calcAnnualSavings(plan: Pick<PublicPlanOption, "price_monthly" | "price_annual">) {
  const yearlyBase = plan.price_monthly * 12;
  const yearlyTotal = plan.price_annual * 12;
  const amount = Math.max(0, yearlyBase - yearlyTotal);
  const percent = yearlyBase > 0 ? Math.round((amount / yearlyBase) * 100) : 0;
  return { yearlyBase, yearlyTotal, amount, percent };
}

export function BillingPortalHeader({
  name,
  onBack,
  showBack = true,
  backLabel = "Kembali",
}: {
  name?: string;
  onBack: () => void;
  showBack?: boolean;
  backLabel?: string;
}) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-hairline bg-surface/85 px-4 backdrop-blur-md dark:border-darkHairline dark:bg-darkCard/90 sm:px-6">
      <div className="flex min-w-0 items-center gap-2.5">
        <LogoBadge />
        <div className="min-w-0">
          <span className="block text-[15px] font-extrabold leading-none tracking-[-0.03em] text-inkPrimary dark:text-darkInk">
            SESIFY
          </span>
          {name ? (
            <span className="mt-0.5 block truncate text-[10px] font-semibold uppercase tracking-[0.06em] text-inkSecondary dark:text-darkSecondary">
              {name}
            </span>
          ) : null}
        </div>
      </div>
      {showBack ? (
        <Button variant="outline" size="sm" onClick={onBack}>
          ← <span>{backLabel}</span>
        </Button>
      ) : null}
    </header>
  );
}

export function BillingPlanViews({
  plans,
  billing,
  cycle,
  onCycle,
  onSelect,
  pendingOrder,
  onResumePending,
  onCancelPending,
  cancellingPending = false,
}: {
  plans: PublicPlanOption[];
  billing: BillingSummary;
  cycle: BillingCycle;
  onCycle: (cycle: BillingCycle) => void;
  onSelect: (plan: PublicPlanOption) => void;
  pendingOrder?: SubscriptionOrder | null;
  onResumePending?: (order: SubscriptionOrder) => void;
  onCancelPending?: (order: SubscriptionOrder) => void;
  cancellingPending?: boolean;
}) {
  const activeSub = billing.active_subscription;
  const currentCode = activeSub?.plan_code ?? billing.tenant.plan ?? "trial";
  const current = plans.find((p) => p.code === currentCode);
  const endsAt = activeSub?.ends_at ?? billing.tenant.trial_ends_at;
  const hasPending = Boolean(pendingOrder);
  const maxAnnualPct = plans.reduce((max, plan) => {
    if (plan.is_custom || plan.price_monthly <= 0) return max;
    return Math.max(max, calcAnnualSavings(plan).percent);
  }, 0);
  const endDate =
    endsAt && !Number.isNaN(Date.parse(endsAt))
      ? new Intl.DateTimeFormat("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }).format(new Date(endsAt))
      : null;
  const isActivation = billing.tenant.status === "pending_payment";
  return (
    <main className="mx-auto w-full max-w-7xl space-y-8 px-4 pb-28 pt-8 sm:px-6 sm:pt-12">
      {!isActivation ? (
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1 text-[12.5px] text-inkSecondary dark:text-darkSecondary">
          <div className="flex flex-wrap items-center gap-2">
            <span>Paket aktif:</span>
            <strong className="text-inkPrimary dark:text-darkInk">
              {current?.name ?? (currentCode === "trial" ? "Trial Gratis" : currentCode)}
            </strong>
            <span className="rounded-full bg-subtle px-2 py-0.5 text-[11px] font-semibold capitalize dark:bg-darkSubtle">
              {billing.tenant.status}
            </span>
          </div>
          {endDate ? (
            <span>
              Berlaku hingga{" "}
              <strong className="text-inkPrimary dark:text-darkInk">{endDate}</strong>
            </span>
          ) : null}
        </div>
      ) : null}
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          {isActivation ? (
            <>
              <h1 className="text-3xl font-extrabold leading-[1.12] tracking-[-0.03em] text-inkPrimary dark:text-darkInk sm:text-[42px]">
                Aktifkan workspace Anda.{" "}
                <span className="decoration-limeAccent decoration-[7px] underline underline-offset-[-3px]">
                  Pilih paket untuk mulai.
                </span>
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-inkSecondary dark:text-darkSecondary sm:text-[15px]">
                Akun dan profil bisnis Anda sudah siap. Pilih paket &amp; selesaikan pembayaran
                untuk mengaktifkan dashboard serta mulai menerima booking.
              </p>
            </>
          ) : (
            <>
              <h1 className="text-3xl font-extrabold leading-[1.12] tracking-[-0.03em] text-inkPrimary dark:text-darkInk sm:text-[42px]">
                Harga transparan.{" "}
                <span className="decoration-limeAccent decoration-[7px] underline underline-offset-[-3px]">
                  0% potongan komisi.
                </span>
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-inkSecondary dark:text-darkSecondary sm:text-[15px]">
                Pilih paket dan siklus penagihan untuk memperpanjang atau meningkatkan layanan Anda.
              </p>
            </>
          )}
        </div>
        <div
          className="inline-flex shrink-0 gap-1 self-start rounded-full border border-hairline bg-surface p-1.5 shadow-card dark:border-darkHairline dark:bg-darkCard lg:self-end"
          role="tablist"
          aria-label="Siklus penagihan"
        >
          {(["monthly", "annual"] as const).map((item) => (
            <button
              type="button"
              role="tab"
              key={item}
              aria-selected={cycle === item}
              onClick={() => onCycle(item)}
              className={`rounded-full px-4 py-2 text-xs ${cycle === item ? "bg-limeAccent font-bold text-inkPrimary" : "font-semibold text-inkSecondary hover:text-inkPrimary dark:text-darkSecondary dark:hover:text-darkInk"}`}
            >
              {item === "monthly" ? (
                "Bulanan"
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  Tahunan
                  {maxAnnualPct > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none ${cycle === "annual" ? "bg-inkPrimary text-accent" : "bg-accent text-on-accent"}`}
                    >
                      Hemat {maxAnnualPct}%
                    </span>
                  )}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
      {pendingOrder ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-amber-300/80 bg-amber-50/90 px-5 py-4 text-sm dark:border-amber-500/40 dark:bg-amber-500/10">
          <div className="space-y-0.5">
            <p className="font-bold text-inkPrimary dark:text-darkInk">
              Ada order {pendingOrder.plan_snapshot?.name || pendingOrder.plan_code} yang menunggu
              pembayaran ({formatBillingIDR(pendingOrder.total_amount)})
            </p>
            <p className="text-xs text-inkSecondary dark:text-darkSecondary">
              Pilihan paket lain dikunci sementara agar tidak terjadi order ganda. Selesaikan atau
              batalkan order ini untuk memilih paket lain.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {onResumePending ? (
              <Button type="button" size="sm" onClick={() => onResumePending(pendingOrder)}>
                {pendingOrder.payment_method === "manual" && !pendingOrder.proof_url
                  ? "Unggah Bukti"
                  : "Lanjutkan Pembayaran"}
              </Button>
            ) : null}
            {onCancelPending ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={cancellingPending}
                loadingLabel="Membatalkan..."
                onClick={() => onCancelPending(pendingOrder)}
              >
                Batalkan Order
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
      {plans.length === 0 ? (
        <EmptyState
          title="Belum ada paket tersedia"
          hint="Hubungi admin Sesify untuk informasi paket berlangganan."
        />
      ) : (
        <div className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan) => {
            const isCurrent = plan.code === currentCode && billing.tenant.status === "active";
            const price = cycle === "annual" ? plan.price_annual : plan.price_monthly;
            const cycleTotal = cycle === "annual" ? plan.price_annual * 12 : plan.price_monthly;
            const savings = calcAnnualSavings(plan);
            const discount = savings.percent;
            const changeKind = plan.is_custom ? "new" : classifyPlanChange(activeSub, plan);
            const prorata =
              changeKind === "upgrade"
                ? estimateUpgradeProration(activeSub, cycleTotal)
                : { credit: 0, note: "" };
            const isDowngrade = changeKind === "downgrade";
            const isDisabled = hasPending || isDowngrade;
            const cta = plan.is_custom
              ? plan.cta_label || "Hubungi Tim"
              : hasPending
                ? "Ada Order Pending"
                : isCurrent || changeKind === "renewal"
                  ? "Perpanjang Paket"
                  : changeKind === "upgrade"
                    ? `Upgrade ke ${plan.name}`
                    : isDowngrade
                      ? "Tersedia Akhir Periode"
                      : `Pilih ${plan.name}`;
            return (
              <article
                key={plan.code}
                className={`flex flex-col justify-between gap-6 rounded-[24px] border p-6 shadow-card transition ${isDisabled && !isCurrent ? "opacity-75" : ""} ${plan.is_featured ? "border-darkHairline bg-darkCanvas text-white shadow-cardDark" : "border-hairline bg-surface text-inkPrimary dark:border-darkHairline dark:bg-darkCard dark:text-darkInk"}`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[17px] font-extrabold tracking-[-0.015em]">{plan.name}</h2>
                    {isCurrent ? (
                      <span className="text-[11.5px] font-semibold">Paket saat ini</span>
                    ) : plan.is_featured ? (
                      <span className="rounded-full bg-limeAccent px-2.5 py-0.5 text-[10.5px] font-extrabold text-inkPrimary">
                        Populer
                      </span>
                    ) : null}
                  </div>
                  <p
                    className={`min-h-[36px] text-[12.5px] leading-relaxed ${plan.is_featured ? "text-slate-300" : "text-inkSecondary dark:text-darkSecondary"}`}
                  >
                    {plan.description}
                  </p>
                  <div>
                    <strong className="text-[28px] font-extrabold tracking-[-0.03em] tabular-nums">
                      {plan.is_custom ? "Custom" : formatBillingIDR(price)}
                    </strong>
                    {!plan.is_custom && (
                      <span
                        className={`text-xs ${plan.is_featured ? "text-slate-300" : "text-inkSecondary dark:text-darkSecondary"}`}
                      >
                        {" "}
                        /bln
                      </span>
                    )}
                    <div
                      className={`mt-1 text-[11px] ${plan.is_featured ? "text-slate-300" : "text-inkSecondary dark:text-darkSecondary"}`}
                    >
                      {plan.is_custom
                        ? "Skema kontrak khusus"
                        : cycle === "annual" && discount > 0
                          ? `Hemat ${discount}% (${formatBillingIDR(savings.amount)}/thn)`
                          : "Ditagih per bulan"}
                    </div>
                    {prorata.credit > 0 ? (
                      <div
                        className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${plan.is_featured ? "bg-limeAccent/20 text-limeAccent" : "bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)]"}`}
                      >
                        Potong prorata -{formatBillingIDR(prorata.credit)}
                      </div>
                    ) : null}
                  </div>
                  <ul
                    className={`space-y-2.5 border-t pt-4 text-[12px] ${plan.is_featured ? "border-white/15 text-slate-200" : "border-hairline text-inkSecondary dark:border-darkHairline dark:text-darkSecondary"}`}
                  >
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <IconCheck
                          size={14}
                          className={`mt-0.5 shrink-0 ${plan.is_featured ? "text-limeAccent" : "text-[var(--chart-1)]"}`}
                        />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Button
                  className="w-full"
                  variant={plan.is_featured ? "accent" : "secondary"}
                  disabled={isDisabled}
                  onClick={() => onSelect(plan)}
                >
                  {cta}
                </Button>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
