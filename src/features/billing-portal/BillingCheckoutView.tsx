import * as React from "react";
import type { ManualInstructions, PublicPlanOption } from "@/features/subscription/service";
import { Button } from "@/shared/Button";
import { Input } from "@/shared/Input";
import { IconCheck } from "@/shared/icons";
import { BillingManualTransferStep } from "./BillingManualTransferStep";
import {
  type BillingCycle,
  type BillingMethod,
  calcAnnualSavings,
  formatBillingIDR,
} from "./BillingPlanViews";

function Choice({
  active,
  disabled,
  title,
  badge,
  description,
  value,
  onClick,
}: {
  active: boolean;
  disabled?: boolean;
  title: string;
  badge?: React.ReactNode;
  description: React.ReactNode;
  value?: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <label
      className={`block rounded-[16px] border p-4 text-left transition focus-within:ring-2 focus-within:ring-accent ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"} ${active ? "border-inkPrimary bg-canvas/70 dark:border-darkInk dark:bg-darkSubtle" : "border-hairline hover:border-inkMuted dark:border-darkHairline"}`}
    >
      <input
        type="radio"
        name={value ? "billing-cycle" : "billing-method"}
        checked={active}
        disabled={disabled}
        onChange={onClick}
        className="sr-only"
      />
      <span className="flex items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="text-[13px] font-bold">{title}</span>
          {badge}
        </span>
        <span
          aria-hidden="true"
          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${active ? "border-inkPrimary dark:border-darkInk" : "border-inkMuted"}`}
        >
          {active && <span className="h-2 w-2 rounded-full bg-inkPrimary dark:bg-darkInk" />}
        </span>
      </span>
      {value && (
        <span className="mt-1.5 block text-[17px] font-extrabold tabular-nums">{value}</span>
      )}
      <span className="mt-1 block text-[11.5px] leading-relaxed text-inkSecondary dark:text-darkSecondary">
        {description}
      </span>
    </label>
  );
}

export function BillingCheckoutView({
  plan,
  cycle,
  setCycle,
  method,
  setMethod,
  gatewayAvailable,
  gatewayReason,
  manual,
  promoInput,
  setPromoInput,
  promoApplied,
  promoDiscount,
  prorationCredit = 0,
  prorationNote = "",
  applyPromo,
  proofFile,
  setProofFile,
  submitting,
  canSubmit,
  unit,
  total,
  onSubmit,
  onBack,
  changeLabel,
  timingLabel,
  lockedOrder = false,
}: {
  plan: PublicPlanOption;
  cycle: BillingCycle;
  setCycle: (v: BillingCycle) => void;
  method: BillingMethod;
  setMethod: (v: BillingMethod) => void;
  gatewayAvailable: boolean;
  gatewayReason?: string;
  manual?: ManualInstructions;
  promoInput: string;
  setPromoInput: (v: string) => void;
  promoApplied: string;
  promoDiscount: number;
  prorationCredit?: number;
  prorationNote?: string;
  applyPromo: () => void;
  proofFile: File | null;
  setProofFile: (v: File | null) => void;
  submitting: boolean;
  canSubmit: boolean;
  unit: number;
  total: number;
  onSubmit: () => void;
  onBack: () => void;
  changeLabel?: string;
  timingLabel?: string;
  lockedOrder?: boolean;
}) {
  const [phase, setPhase] = React.useState<"options" | "manual_transfer">(
    lockedOrder && method === "manual" ? "manual_transfer" : "options",
  );

  React.useEffect(() => {
    if (lockedOrder && method === "manual") setPhase("manual_transfer");
    if (method === "gateway") setPhase("options");
  }, [lockedOrder, method]);

  const manualAvailable = Boolean(manual?.available);
  const savings = calcAnnualSavings(plan);
  const inManualStep = method === "manual" && phase === "manual_transfer";
  const canContinueManual = manualAvailable && !submitting && !lockedOrder;

  function handleSelectProof(files: File[]) {
    const file = files[0];
    if (file) setProofFile(file);
  }

  function handlePrimaryAction() {
    if (method === "manual" && phase === "options") {
      setPhase("manual_transfer");
      return;
    }
    onSubmit();
  }

  const primaryDisabled =
    method === "manual" && phase === "options" ? !canContinueManual : !canSubmit;

  const primaryLabel =
    method === "manual"
      ? phase === "options"
        ? "Lanjutkan"
        : "Kirim & Verifikasi"
      : "Lanjutkan ke Pembayaran";

  return (
    <main className="mx-auto w-full max-w-[1028px] space-y-6 px-4 pb-28 pt-7 sm:px-6 sm:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-extrabold tracking-[-0.025em] text-inkPrimary dark:text-darkInk sm:text-[28px]">
            {inManualStep
              ? "Transfer & Unggah Bukti"
              : changeLabel
                ? `${changeLabel} ${plan.name}`
                : `Checkout Paket ${plan.name}`}
          </h1>
          {timingLabel ? (
            <p className="mt-1 text-[13.5px] text-inkSecondary dark:text-darkSecondary">
              {timingLabel}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => {
            if (inManualStep && !lockedOrder) {
              setPhase("options");
              return;
            }
            onBack();
          }}
          className="text-[12.5px] font-semibold text-inkSecondary underline underline-offset-4 hover:text-inkPrimary dark:text-darkSecondary dark:hover:text-darkInk"
        >
          {lockedOrder ? "← Kembali ke status" : inManualStep ? "← Ubah Pilihan" : "← Ganti Paket"}
        </button>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          {inManualStep ? (
            <BillingManualTransferStep
              manual={manual}
              total={total}
              proofFile={proofFile}
              onSelectProof={handleSelectProof}
              onRemoveProof={() => setProofFile(null)}
            />
          ) : (
            <section className="divide-y divide-hairline overflow-hidden rounded-[24px] border border-hairline bg-surface shadow-card dark:divide-darkHairline dark:border-darkHairline dark:bg-darkCard">
              <div className="space-y-3.5 p-5 sm:p-6">
                <h2 className="text-[14px] font-bold">Siklus Penagihan</h2>
                <div
                  className="grid gap-3 sm:grid-cols-2"
                  role="radiogroup"
                  aria-label="Siklus penagihan"
                >
                  <Choice
                    title="Bulanan"
                    disabled={lockedOrder}
                    active={cycle === "monthly"}
                    onClick={() => setCycle("monthly")}
                    value={
                      <>
                        {formatBillingIDR(plan.price_monthly)}
                        <span className="text-[11.5px] font-medium text-inkSecondary dark:text-darkSecondary">
                          {" "}
                          /bln
                        </span>
                      </>
                    }
                    description="Fleksibel, ditagih per bulan"
                  />
                  <Choice
                    title="Tahunan"
                    badge={
                      savings.percent > 0 ? (
                        <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-extrabold text-on-accent">
                          Hemat {savings.percent}%
                        </span>
                      ) : null
                    }
                    disabled={lockedOrder}
                    active={cycle === "annual"}
                    onClick={() => setCycle("annual")}
                    value={
                      <>
                        {formatBillingIDR(plan.price_annual)}
                        <span className="text-[11.5px] font-medium text-inkSecondary dark:text-darkSecondary">
                          {" "}
                          /bln
                        </span>
                      </>
                    }
                    description={
                      savings.amount > 0 ? (
                        <>
                          <span className="font-semibold text-[var(--status-ok-fg)]">
                            Hemat {formatBillingIDR(savings.amount)}/tahun
                          </span>
                          <span className="block">
                            {formatBillingIDR(savings.yearlyTotal)}/thn · harga terkunci 12 bln
                          </span>
                        </>
                      ) : (
                        `${formatBillingIDR(savings.yearlyTotal)}/tahun`
                      )
                    }
                  />
                </div>
              </div>

              <div className="space-y-3 p-5 sm:p-6">
                <label htmlFor="billing-promo" className="text-[14px] font-bold">
                  Kode Promo
                </label>
                <div className="flex gap-2">
                  <Input
                    id="billing-promo"
                    value={promoInput}
                    maxLength={32}
                    disabled={lockedOrder}
                    placeholder="Opsional, masukkan kode promo"
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    onClick={applyPromo}
                    disabled={lockedOrder}
                  >
                    Terapkan
                  </Button>
                </div>
                {promoApplied ? (
                  <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--status-ok-fg)]">
                    <IconCheck size={14} /> Kode {promoApplied} diterapkan.
                  </p>
                ) : null}
              </div>

              <div className="space-y-3.5 p-5 sm:p-6">
                <h2 className="text-[14px] font-bold">Metode Pembayaran</h2>
                <div
                  className="grid gap-3 sm:grid-cols-2"
                  role="radiogroup"
                  aria-label="Metode pembayaran"
                >
                  <Choice
                    title="Pembayaran Otomatis"
                    active={method === "gateway"}
                    disabled={lockedOrder || !gatewayAvailable}
                    onClick={() => setMethod("gateway")}
                    description={
                      gatewayAvailable
                        ? "Bayar via QRIS atau VA otomatis."
                        : gatewayReason || "Sementara tidak tersedia."
                    }
                  />
                  <Choice
                    title="Transfer Manual"
                    active={method === "manual"}
                    disabled={lockedOrder || !manualAvailable}
                    onClick={() => setMethod("manual")}
                    description={
                      manualAvailable
                        ? "Transfer bank lalu unggah bukti bayar."
                        : "Rekening tujuan belum diatur admin."
                    }
                  />
                </div>
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-5 rounded-[24px] border border-hairline bg-surface p-5 shadow-card dark:border-darkHairline dark:bg-darkCard sm:p-6 lg:sticky lg:top-24 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15.5px] font-extrabold">Ringkasan Order</h2>
            {changeLabel ? (
              <span className="text-xs font-semibold text-[var(--chart-1)]">{changeLabel}</span>
            ) : null}
          </div>
          {timingLabel ? (
            <div className="rounded-2xl bg-subtle px-4 py-3 text-[12.5px] dark:bg-darkSubtle">
              <strong className="mb-0.5 block text-[11px] uppercase tracking-wider">
                Waktu Efektif
              </strong>
              {timingLabel}
            </div>
          ) : null}
          <div className="space-y-2.5 text-[13px]">
            <div className="flex justify-between gap-2">
              <span className="text-inkSecondary dark:text-darkSecondary">
                Paket {plan.name} ({cycle === "annual" ? "12 bln" : "1 bln"})
              </span>
              <strong className="tabular-nums">
                {formatBillingIDR(
                  !lockedOrder && cycle === "annual" && savings.amount > 0
                    ? savings.yearlyBase
                    : unit,
                )}
              </strong>
            </div>
            {!lockedOrder && cycle === "annual" && savings.amount > 0 ? (
              <div className="flex justify-between gap-2 text-[var(--status-ok-fg)]">
                <span>Hemat paket tahunan ({savings.percent}%)</span>
                <strong className="tabular-nums">-{formatBillingIDR(savings.amount)}</strong>
              </div>
            ) : null}
            <div className="flex justify-between gap-2">
              <span className="text-inkSecondary dark:text-darkSecondary">Metode</span>
              <strong>{method === "manual" ? "Transfer Manual" : "Otomatis"}</strong>
            </div>
            {promoDiscount > 0 ? (
              <div className="flex justify-between gap-2 text-[var(--status-ok-fg)]">
                <span>Diskon {promoApplied}</span>
                <strong className="tabular-nums">-{formatBillingIDR(promoDiscount)}</strong>
              </div>
            ) : null}
            {prorationCredit > 0 ? (
              <div className="flex justify-between gap-2 text-[var(--status-ok-fg)]">
                <span>{prorationNote || "Kredit prorata paket sebelumnya"}</span>
                <strong className="tabular-nums">-{formatBillingIDR(prorationCredit)}</strong>
              </div>
            ) : null}
            <div className="flex items-baseline justify-between gap-2 border-t border-hairline pt-3 text-[16px] font-extrabold dark:border-darkHairline">
              <span>Total Bayar</span>
              <span className="text-[20px] tracking-[-0.02em] tabular-nums">
                {formatBillingIDR(total)}
              </span>
            </div>
          </div>
          <Button
            className="w-full"
            size="lg"
            variant={inManualStep ? "accent" : "primary"}
            loading={submitting}
            loadingLabel="Memproses pembayaran"
            disabled={primaryDisabled}
            onClick={handlePrimaryAction}
          >
            {primaryLabel}
          </Button>
          {inManualStep && !proofFile ? (
            <p className="text-center text-[11.5px] text-inkSecondary dark:text-darkSecondary">
              Unggah bukti transfer terlebih dahulu.
            </p>
          ) : null}
        </aside>
      </div>
    </main>
  );
}
