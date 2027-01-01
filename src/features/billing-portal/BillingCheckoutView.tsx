import * as React from "react";
import type { ManualInstructions, PublicPlanOption } from "@/features/subscription/service";
import { Button } from "@/shared/Button";
import { DropArea } from "@/shared/ImageDropzone";
import { Input } from "@/shared/Input";
import { IconCheck } from "@/shared/icons";
import { type BillingCycle, type BillingMethod, formatBillingIDR } from "./BillingPlanViews";

function Choice({
  active,
  disabled,
  title,
  description,
  value,
  onClick,
}: {
  active: boolean;
  disabled?: boolean;
  title: string;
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
        <span className="text-[13px] font-bold">{title}</span>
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
  const [fileError, setFileError] = React.useState("");
  const [copied, setCopied] = React.useState(false);
  const manualAvailable = Boolean(manual?.available);
  function selectProof(files: File[]) {
    const file = files[0];
    if (!file) return;
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size === 0 ||
      file.size > 5 * 1024 * 1024
    ) {
      setProofFile(null);
      setFileError("Pilih file JPG, PNG, atau WebP yang tidak kosong dan maksimal 5 MB.");
      return;
    }
    setFileError("");
    setProofFile(file);
  }
  async function copyAccount() {
    if (!manual?.bank_account_no) return;
    try {
      await navigator.clipboard.writeText(manual.bank_account_no.replace(/\s+/g, ""));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <main className="mx-auto w-full max-w-[1028px] space-y-6 px-4 pb-28 pt-7 sm:px-6 sm:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-extrabold tracking-[-0.025em] text-inkPrimary dark:text-darkInk sm:text-[28px]">
            {changeLabel ? `${changeLabel} ${plan.name}` : `Checkout Paket ${plan.name}`}
          </h1>
          {timingLabel && (
            <p className="mt-1 text-[13.5px] text-inkSecondary dark:text-darkSecondary">
              {timingLabel}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onBack}
          className="text-[12.5px] font-semibold text-inkSecondary underline underline-offset-4 hover:text-inkPrimary dark:text-darkSecondary dark:hover:text-darkInk"
        >
          {lockedOrder ? "← Kembali ke status" : "← Ganti Paket"}
        </button>
      </div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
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
                  description="Ditagih bulanan"
                />
                <Choice
                  title="Tahunan"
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
                  description={`${formatBillingIDR(plan.price_annual * 12)}/tahun`}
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
              {promoApplied && (
                <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--status-ok-fg)]">
                  <IconCheck size={14} /> Kode {promoApplied} diterapkan.
                </p>
              )}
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
                      ? "Bayar melalui penyedia pembayaran."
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
                      ? "Transfer dan unggah bukti pembayaran."
                      : "Rekening tujuan belum diatur admin."
                  }
                />
              </div>
            </div>
          </section>
          {method === "manual" && manualAvailable && manual ? (
            <div className="space-y-5">
              {(manual.bank_account_no || manual.qris_image_url) && (
                <section className="relative overflow-hidden rounded-[22px] bg-darkCanvas p-6 text-white shadow-cardDark sm:p-7">
                  <div className="relative z-10 space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                          {manual.bank_name || "Transfer"}
                        </p>
                        <p className="mt-1 text-[13.5px] font-bold">
                          {manual.bank_account_name ? `a.n. ${manual.bank_account_name}` : ""}
                        </p>
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-limeAccent">
                        Transfer Manual
                      </span>
                    </div>
                    {manual.bank_account_no && (
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                          Nomor Rekening Tujuan
                        </p>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                          <span className="font-mono text-[26px] font-bold tracking-[0.06em] tabular-nums sm:text-[30px]">
                            {manual.bank_account_no}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyAccount()}
                            className="rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold hover:bg-white/20"
                          >
                            {copied ? "Tersalin" : "Salin"}
                          </button>
                        </div>
                      </div>
                    )}
                    {manual.qris_image_url && (
                      <img
                        src={manual.qris_image_url}
                        alt="QRIS pembayaran langganan"
                        className="h-36 w-36 rounded-xl bg-white p-1 object-contain"
                      />
                    )}
                    <div className="border-t border-white/15 pt-4">
                      <p className="text-[11px] font-semibold uppercase text-slate-400">
                        Nominal transfer
                      </p>
                      <p className="mt-1 font-mono text-[15px] font-bold text-limeAccent">
                        {formatBillingIDR(total)}
                      </p>
                    </div>
                    {manual.payment_note && (
                      <p className="text-xs text-slate-300">{manual.payment_note}</p>
                    )}
                  </div>
                </section>
              )}
              <section className="space-y-4 rounded-[24px] border border-hairline bg-surface p-5 shadow-card dark:border-darkHairline dark:bg-darkCard sm:p-6">
                <div>
                  <h2 className="text-[14.5px] font-bold">
                    Unggah Bukti Transfer <span className="text-danger">*</span>
                  </h2>
                  <p className="mt-0.5 text-xs text-inkSecondary dark:text-darkSecondary">
                    Wajib diunggah sebelum permintaan dikirim.
                  </p>
                </div>
                <DropArea onFiles={selectProof} hint="JPG · PNG · WebP, maksimal 5 MB" />
                {fileError && (
                  <p role="alert" className="text-xs text-danger">
                    {fileError}
                  </p>
                )}
                {proofFile && (
                  <div className="flex items-center justify-between gap-3 rounded-[14px] bg-subtle px-4 py-3 text-xs dark:bg-darkSubtle">
                    <span className="flex min-w-0 items-center gap-2">
                      <IconCheck size={14} />
                      <span className="truncate font-bold">{proofFile.name}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setProofFile(null)}
                      className="shrink-0 underline"
                    >
                      Hapus
                    </button>
                  </div>
                )}
              </section>
            </div>
          ) : null}
        </div>
        <aside className="space-y-5 rounded-[24px] border border-hairline bg-surface p-5 shadow-card dark:border-darkHairline dark:bg-darkCard sm:p-6 lg:sticky lg:top-24 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15.5px] font-extrabold">Ringkasan Order</h2>
            {changeLabel && (
              <span className="text-xs font-semibold text-[var(--chart-1)]">{changeLabel}</span>
            )}
          </div>
          {timingLabel && (
            <div className="rounded-2xl bg-subtle px-4 py-3 text-[12.5px] dark:bg-darkSubtle">
              <strong className="mb-0.5 block text-[11px] uppercase tracking-wider">
                Waktu Efektif
              </strong>
              {timingLabel}
            </div>
          )}
          <div className="space-y-2.5 text-[13px]">
            <div className="flex justify-between gap-2">
              <span className="text-inkSecondary dark:text-darkSecondary">
                Paket {plan.name} ({cycle === "annual" ? "12 bln" : "1 bln"})
              </span>
              <strong className="tabular-nums">{formatBillingIDR(unit)}</strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-inkSecondary dark:text-darkSecondary">Metode</span>
              <strong>{method === "manual" ? "Transfer Manual" : "Otomatis"}</strong>
            </div>
            {promoDiscount > 0 && (
              <div className="flex justify-between gap-2 text-[var(--status-ok-fg)]">
                <span>Diskon {promoApplied}</span>
                <strong>-{formatBillingIDR(promoDiscount)}</strong>
              </div>
            )}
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
            variant={method === "manual" ? "accent" : "primary"}
            loading={submitting}
            loadingLabel="Memproses pembayaran"
            disabled={!canSubmit}
            onClick={onSubmit}
          >
            {method === "manual" ? "Kirim & Verifikasi" : "Bayar Sekarang"}
          </Button>
          {method === "manual" && !proofFile && (
            <p className="text-center text-[11.5px] text-inkSecondary dark:text-darkSecondary">
              Unggah bukti transfer terlebih dahulu.
            </p>
          )}
        </aside>
      </div>
    </main>
  );
}
