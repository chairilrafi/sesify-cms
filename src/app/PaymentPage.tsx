import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import {
  fetchTaxInvoiceSettings,
  type ServiceFeeType,
  updateTaxInvoiceSettings,
} from "@/features/invoices/service";
import {
  createInstruction,
  deleteInstruction,
  fetchInstructions,
  fetchLedger,
  fetchPaymentSettings,
  fetchTenantPayouts,
  type PaymentInstruction,
  type PaymentInstructionInput,
  type PaymentMode,
  type Payout,
  requestPayout,
  updateInstruction,
  updatePaymentSettings,
} from "@/features/payment/service";
import { useAuth } from "@/lib/auth";
import { formatDateTime, formatIDR } from "@/lib/format";
import { Badge, type BadgeTone } from "@/shared/Badge";
import { Banner } from "@/shared/Banner";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable } from "@/shared/DataTable";
import { ConfirmDialog } from "@/shared/Dialog";
import { FilterDropdown } from "@/shared/FilterDropdown";
import { Field, Input, Select, Textarea } from "@/shared/Input";
import { IconCard, IconCheck, IconEdit, IconPlus, IconTrash } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { SidePanel } from "@/shared/SidePanel";
import { ErrorState, LoadingState, StatSkeleton } from "@/shared/States";
import { Tabs } from "@/shared/Tabs";
import { useToast } from "@/shared/Toast";

const MODE_TONE: Record<PaymentMode, BadgeTone> = {
  direct: "ok",
  managed: "info",
  manual: "warn",
};

const METHOD_LABEL: Record<string, string> = {
  qris: "QRIS",
  bank: "Transfer bank",
  ewallet: "E-wallet",
};

export default function PaymentPage() {
  const [tab, setTab] = React.useState("settings");
  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Pembayaran"
        description="Mode pembayaran, instruksi manual, verifikasi bukti, dan ledger tenant."
      />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "settings", label: "Mode & Pengaturan", content: <SettingsTab /> },
          { value: "instructions", label: "Instruksi Bayar", content: <InstructionsTab /> },
          { value: "ledger", label: "Ledger", content: <LedgerTab /> },
          { value: "payouts", label: "Penarikan", content: <PayoutsTab /> },
        ]}
      />
    </div>
  );
}

/* ------------------------------- Settings -------------------------------- */

function SettingsTab() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { user, isReadOnly } = useAuth();
  const canEdit = (user?.role === "owner" || user?.role === "superadmin") && !isReadOnly;
  const isSuperAdmin = user?.role === "superadmin";
  const query = useQuery({ queryKey: ["payment-settings"], queryFn: fetchPaymentSettings });

  const [mode, setMode] = React.useState<PaymentMode>("manual");
  const [merchantRef, setMerchantRef] = React.useState("");
  const [fee, setFee] = React.useState("0");
  const [dpEnabled, setDpEnabled] = React.useState(false);
  const [dpType, setDpType] = React.useState<"percent" | "fixed">("percent");
  const [dpValue, setDpValue] = React.useState("50");

  React.useEffect(() => {
    if (!query.data) return;
    setMode(query.data.tenant_mode);
    setMerchantRef(query.data.merchant_ref ?? "");
    setFee(String(query.data.platform_fee_percent));
    setDpEnabled(Boolean(query.data.dp_enabled));
    setDpType(query.data.dp_type === "fixed" ? "fixed" : "percent");
    setDpValue(String(query.data.dp_value ?? 50));
  }, [query.data]);

  const save = useMutation({
    mutationFn: () => {
      const dpPayload = {
        dp_enabled: dpEnabled,
        dp_type: dpType,
        dp_value: Number(dpValue) || 0,
      };
      if (mode === "manual") {
        return updatePaymentSettings({ payment_mode: mode, ...dpPayload });
      }
      return updatePaymentSettings({
        payment_mode: mode,
        ...(mode === "direct" ? { merchant_ref: merchantRef.trim() } : {}),
        ...(isSuperAdmin ? { platform_fee_percent: Number(fee) || 0 } : {}),
        ...dpPayload,
      });
    },
    onSuccess: () => {
      toast({ title: "Pengaturan disimpan" });
      void qc.invalidateQueries({ queryKey: ["payment-settings"] });
    },
    onError: (err: unknown) => {
      const msg =
        err && typeof err === "object" && "message" in err && typeof err.message === "string"
          ? err.message
          : "Gagal menyimpan";
      toast({ title: msg, tone: "danger" });
    },
  });

  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (query.isLoading) return <LoadingState rows={3} />;

  const settings = query.data;
  const allowedModes: PaymentMode[] = settings?.allowed_modes ?? ["manual"];
  const canManaged = allowedModes.includes("managed");
  const canDirect = allowedModes.includes("direct");
  const gatewayAvailable = settings?.gateway_available !== false;
  const isManual = mode === "manual";
  const isManaged = mode === "managed";
  const isDirect = mode === "direct";
  const radioClass = (active: boolean, disabled: boolean) =>
    disabled
      ? "flex cursor-not-allowed flex-col gap-1.5 rounded-[14px] border border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle px-3.5 py-3 opacity-55"
      : active
        ? "flex cursor-pointer flex-col gap-1.5 rounded-[14px] border border-tealAccent bg-[var(--status-info-bg)] px-3.5 py-3 transition-colors ease-soft"
        : "flex cursor-pointer flex-col gap-1.5 rounded-[14px] border border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle px-3.5 py-3 transition-colors ease-soft hover:border-tealAccent";

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Card>
        <Card.Header title="Mode pembayaran efektif" />
        <Card.Body className="flex flex-col gap-4">
          {!gatewayAvailable ? (
            <Banner tone="warn" title="Payment gateway sedang maintenance">
              {settings?.gateway_maintenance_note ||
                "Superadmin menonaktifkan pembayaran otomatis sementara. Checkout booking otomatis diarahkan ke transfer manual."}
            </Banner>
          ) : null}
          {!canEdit ? (
            <Banner tone="info" title="Akses baca saja">
              Hanya pemilik (Owner) yang dapat mengubah pengaturan mode pembayaran.
            </Banner>
          ) : null}
          <fieldset className="flex flex-col gap-2.5" disabled={!canEdit}>
            <legend className="mb-1 text-[13.5px] font-medium text-inkPrimary dark:text-darkInk">
              Pilih mode pembayaran
              <span className="mt-1 block text-[12px] font-normal text-inkSecondary dark:text-darkSecondary">
                Disnapshot ke booking baru; tidak retroaktif.
              </span>
            </legend>

            <label className={radioClass(isManual, !canEdit)}>
              <input
                type="radio"
                name="payment-mode"
                value="manual"
                checked={isManual}
                disabled={!canEdit}
                onChange={() => setMode("manual")}
                className="sr-only"
              />
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-inkPrimary dark:text-darkInk">
                  Manual — Transfer Langsung ke Rekening / QRIS Tenant
                </span>
                <span className="flex items-center gap-1.5">
                  <Badge tone="ok">Aktif / 0% Fee</Badge>
                  {isManual ? <IconCheck size={14} className="shrink-0 text-tealAccent" /> : null}
                </span>
              </span>
              <span className="text-[12px] leading-relaxed text-inkSecondary dark:text-darkSecondary">
                Dana 100% langsung masuk ke rekening bank atau QRIS statis milik venue Anda — tanpa
                rekber, tanpa potongan biaya gateway. Tamu mengunggah bukti bayar dan Anda
                memverifikasi dari tab Bukti Bayar.
              </span>
            </label>

            <label className={radioClass(isManaged, !canEdit || !canManaged)}>
              <input
                type="radio"
                name="payment-mode"
                value="managed"
                checked={isManaged}
                disabled={!canEdit || !canManaged}
                onChange={() => setMode("managed")}
                className="sr-only"
              />
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-inkPrimary dark:text-darkInk">
                  Managed — Payment Gateway Platform
                </span>
                <span className="flex items-center gap-1.5">
                  {canManaged ? (
                    <Badge tone={gatewayAvailable ? "info" : "warn"}>
                      {gatewayAvailable ? "Tersedia" : "Maintenance"}
                    </Badge>
                  ) : (
                    <Badge tone="neutral">Paket Pro</Badge>
                  )}
                  {isManaged ? <IconCheck size={14} className="shrink-0 text-tealAccent" /> : null}
                </span>
              </span>
              <span className="text-[12px] leading-relaxed text-inkSecondary dark:text-darkSecondary">
                Pembayaran otomatis QRIS &amp; Virtual Account via platform dengan pencairan berkala
                melalui tab Penarikan.
              </span>
            </label>

            <label className={radioClass(isDirect, !canEdit || !canDirect)}>
              <input
                type="radio"
                name="payment-mode"
                value="direct"
                checked={isDirect}
                disabled={!canEdit || !canDirect}
                onChange={() => setMode("direct")}
                className="sr-only"
              />
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-inkPrimary dark:text-darkInk">
                  Direct — Payment Gateway Milik Tenant
                </span>
                <span className="flex items-center gap-1.5">
                  {canDirect ? (
                    <Badge tone={gatewayAvailable ? "ok" : "warn"}>
                      {gatewayAvailable ? "Tersedia" : "Maintenance"}
                    </Badge>
                  ) : (
                    <Badge tone="neutral">Paket Business</Badge>
                  )}
                  {isDirect ? <IconCheck size={14} className="shrink-0 text-tealAccent" /> : null}
                </span>
              </span>
              <span className="text-[12px] leading-relaxed text-inkSecondary dark:text-darkSecondary">
                Integrasi langsung ke akun payment gateway berbadan hukum PT/CV milik venue.
              </span>
            </label>
          </fieldset>

          {isDirect ? (
            <Field label="Merchant ref" hint="ID merchant di payment hub (mode direct).">
              <Input
                value={merchantRef}
                disabled={!canEdit}
                onChange={(e) => setMerchantRef(e.target.value)}
                placeholder="merchant_xxx"
              />
            </Field>
          ) : null}
          {isManaged ? (
            <Field
              label="Platform fee (%)"
              hint={
                isSuperAdmin
                  ? "Dipakai mode managed untuk hitung fee ledger."
                  : "Ditetapkan oleh admin platform Sesify (tidak dapat diubah oleh tenant)."
              }
            >
              <Input
                type="number"
                value={fee}
                disabled={!isSuperAdmin}
                onChange={(e) => setFee(e.target.value)}
                min={0}
                max={100}
              />
            </Field>
          ) : null}
          <div className="rounded-[14px] border border-hairline dark:border-darkHairline bg-canvas/50 dark:bg-darkCanvas/50 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[13px] font-semibold text-inkPrimary dark:text-darkInk">
                  Pembayaran DP (Down Payment)
                </p>
                <p className="text-[12px] text-inkSecondary dark:text-darkSecondary">
                  Izinkan tamu bayar DP di awal, sisa dilunasi di tempat saat check-in.
                </p>
              </div>
              <Button
                type="button"
                size="xs"
                variant={dpEnabled ? "primary" : "secondary"}
                disabled={!canEdit}
                onClick={() => setDpEnabled((v) => !v)}
              >
                {dpEnabled ? "Aktif" : "Nonaktif"}
              </Button>
            </div>
            {dpEnabled ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Tipe DP">
                  <FilterDropdown
                    fullWidth
                    hideEmptyOption
                    ariaLabel="Pilih tipe DP"
                    placeholder="Pilih tipe"
                    value={dpType}
                    onChange={(v) => setDpType(v as "percent" | "fixed")}
                    options={[
                      { value: "percent", label: "Persentase (%)" },
                      { value: "fixed", label: "Nominal tetap (Rp)" },
                    ]}
                  />
                </Field>
                <Field
                  label={dpType === "percent" ? "Persentase DP (1–99%)" : "Nominal DP (Rp)"}
                  hint={
                    dpType === "percent"
                      ? `Contoh Rp300.000 → DP ${formatIDR(Math.ceil((300000 * (Number(dpValue) || 0)) / 100))}`
                      : `Contoh Rp300.000 → sisa ${formatIDR(Math.max(0, 300000 - (Number(dpValue) || 0)))}`
                  }
                >
                  <Input
                    type="number"
                    min={dpType === "percent" ? 1 : 0}
                    max={dpType === "percent" ? 99 : undefined}
                    value={dpValue}
                    onChange={(e) => setDpValue(e.target.value)}
                    className="font-tabular"
                  />
                </Field>
              </div>
            ) : null}
          </div>

          <div className="flex gap-2">
            <Button
              loading={save.isPending}
              loadingLabel="Menyimpan"
              onClick={() => save.mutate()}
              disabled={!canEdit || save.isPending}
            >
              Simpan
            </Button>
          </div>
        </Card.Body>
      </Card>

      <Card className="self-start">
        <Card.Header title="Ringkasan" />
        <Card.Body className="flex flex-col gap-3 text-[13px]">
          <Row label="Mode tenant">
            <Badge tone={MODE_TONE[settings?.tenant_mode ?? "manual"]}>
              {settings?.tenant_mode ?? "—"}
            </Badge>
          </Row>
          <Row label="Override cabang">
            {settings?.site_mode ? (
              <Badge tone={MODE_TONE[settings.site_mode]}>{settings.site_mode}</Badge>
            ) : (
              <span className="text-inkSecondary dark:text-darkSecondary">Tidak ada</span>
            )}
          </Row>
          <Row label="Efektif">
            <Badge tone={MODE_TONE[settings?.effective_mode ?? "manual"]}>
              {settings?.effective_mode ?? "—"}
            </Badge>
          </Row>
          <div className="rounded-[14px] border border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle p-3 text-xs leading-relaxed text-inkSecondary dark:text-darkSecondary">
            <strong className="text-inkPrimary dark:text-darkInk">Manual</strong>: tamu transfer ke
            rekening tenant lalu unggah bukti; owner memverifikasi di tab Bukti Bayar.{" "}
            <strong className="text-inkPrimary dark:text-darkInk">Managed</strong>: dana ditampung
            platform dan tercatat di ledger.
          </div>
        </Card.Body>
      </Card>

      <TaxInvoiceSettingsCard />
    </div>
  );
}

const INVOICE_PREFIX_RE = /^[A-Z0-9]{2,8}$/;

function TaxInvoiceSettingsCard() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { user, isReadOnly } = useAuth();
  const canEdit = user?.role === "owner" && !isReadOnly;

  const query = useQuery({
    queryKey: ["tax-invoice-settings"],
    queryFn: fetchTaxInvoiceSettings,
  });

  const [taxEnabled, setTaxEnabled] = React.useState(false);
  const [taxLabel, setTaxLabel] = React.useState("PPN");
  const [taxRate, setTaxRate] = React.useState("11");
  const [taxInclusive, setTaxInclusive] = React.useState(false);
  const [serviceFeeEnabled, setServiceFeeEnabled] = React.useState(false);
  const [serviceFeeType, setServiceFeeType] = React.useState<ServiceFeeType>("fixed");
  const [serviceFeeValue, setServiceFeeValue] = React.useState("0");
  const [invoicePrefix, setInvoicePrefix] = React.useState("INV");
  const [formError, setFormError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!query.data) return;
    setTaxEnabled(Boolean(query.data.tax_enabled));
    setTaxLabel(query.data.tax_label ?? "PPN");
    setTaxRate(String(query.data.tax_rate ?? 0));
    setTaxInclusive(Boolean(query.data.tax_inclusive));
    setServiceFeeEnabled(Boolean(query.data.service_fee_enabled));
    setServiceFeeType(query.data.service_fee_type === "percent" ? "percent" : "fixed");
    setServiceFeeValue(String(query.data.service_fee_value ?? 0));
    setInvoicePrefix(query.data.invoice_prefix ?? "INV");
  }, [query.data]);

  const save = useMutation({
    mutationFn: () => {
      const label = taxLabel.trim();
      const rate = Number(taxRate);
      const feeVal = Number(serviceFeeValue);
      const prefix = invoicePrefix.trim().toUpperCase();

      if (label.length > 32) {
        throw new Error("Label pajak maksimal 32 karakter.");
      }
      if (Number.isNaN(rate) || rate < 0 || rate > 100) {
        throw new Error("Tarif pajak harus antara 0 hingga 100%.");
      }
      if (Number.isNaN(feeVal) || feeVal < 0) {
        throw new Error("Nilai service fee tidak boleh negatif.");
      }
      if (serviceFeeType === "percent" && feeVal > 100) {
        throw new Error("Persentase service fee maksimal 100%.");
      }
      if (!INVOICE_PREFIX_RE.test(prefix)) {
        throw new Error("Prefix invoice harus 2–8 karakter huruf kapital atau angka.");
      }

      return updateTaxInvoiceSettings({
        tax_enabled: taxEnabled,
        tax_label: label || "PPN",
        tax_rate: rate,
        tax_inclusive: taxInclusive,
        service_fee_enabled: serviceFeeEnabled,
        service_fee_type: serviceFeeType,
        service_fee_value: feeVal,
        invoice_prefix: prefix,
      });
    },
    onSuccess: (updated) => {
      setFormError(null);
      setInvoicePrefix(updated.invoice_prefix);
      toast({ title: "Pengaturan pajak & invoice disimpan", tone: "ok" });
      void qc.invalidateQueries({ queryKey: ["tax-invoice-settings"] });
    },
    onError: (err) => {
      const apiMsg = (err as { response?: { data?: { message?: string } } })?.response?.data
        ?.message;
      const msg = apiMsg || (err instanceof Error ? err.message : "Gagal menyimpan pengaturan.");
      setFormError(msg);
      toast({ title: "Gagal menyimpan pajak & invoice", description: msg, tone: "danger" });
    },
  });

  if (query.isError)
    return (
      <ErrorState
        error={query.error}
        title="Pajak dan invoice gagal dimuat"
        onRetry={() => void query.refetch()}
      />
    );

  return (
    <Card>
      <Card.Header title="Pajak, Service Fee & Invoice" meta={canEdit ? undefined : "Hanya baca"} />
      <Card.Body className="flex flex-col gap-4">
        {query.isLoading ? (
          <LoadingState rows={3} />
        ) : (
          <>
            <div className="rounded-[14px] border border-hairline dark:border-darkHairline bg-canvas/50 dark:bg-darkCanvas/50 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[13px] font-semibold text-inkPrimary dark:text-darkInk">
                    Pajak (PPN / PB1)
                  </p>
                  <p className="text-[12px] text-inkSecondary dark:text-darkSecondary">
                    Terapkan pajak otomatis ke booking baru dan tampilkan di invoice.
                  </p>
                </div>
                <Button
                  type="button"
                  size="xs"
                  variant={taxEnabled ? "primary" : "secondary"}
                  disabled={!canEdit}
                  onClick={() => setTaxEnabled((v) => !v)}
                >
                  {taxEnabled ? "Aktif" : "Nonaktif"}
                </Button>
              </div>
              {taxEnabled ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Field label="Label pajak" hint="Maks. 32 karakter, mis. PPN atau PB1.">
                    <Input
                      value={taxLabel}
                      maxLength={32}
                      disabled={!canEdit}
                      onChange={(e) => setTaxLabel(e.target.value)}
                      placeholder="PPN"
                    />
                  </Field>
                  <Field label="Tarif (%)" hint="Rentang 0 – 100%.">
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      disabled={!canEdit}
                      value={taxRate}
                      onChange={(e) => setTaxRate(e.target.value)}
                      className="font-tabular"
                    />
                  </Field>
                  <Field label="Skema perhitungan">
                    <FilterDropdown
                      fullWidth
                      hideEmptyOption
                      ariaLabel="Skema perhitungan pajak"
                      placeholder="Pilih skema"
                      value={taxInclusive ? "inclusive" : "exclusive"}
                      onChange={(v) => {
                        if (!canEdit) return;
                        setTaxInclusive(v === "inclusive");
                      }}
                      options={[
                        { value: "exclusive", label: "Eksklusif (+ pajak)" },
                        { value: "inclusive", label: "Inklusif (termasuk)" },
                      ]}
                    />
                  </Field>
                </div>
              ) : null}
            </div>

            <div className="rounded-[14px] border border-hairline dark:border-darkHairline bg-canvas/50 dark:bg-darkCanvas/50 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[13px] font-semibold text-inkPrimary dark:text-darkInk">
                    Service Fee
                  </p>
                  <p className="text-[12px] text-inkSecondary dark:text-darkSecondary">
                    Biaya layanan tambahan pada setiap booking baru.
                  </p>
                </div>
                <Button
                  type="button"
                  size="xs"
                  variant={serviceFeeEnabled ? "primary" : "secondary"}
                  disabled={!canEdit}
                  onClick={() => setServiceFeeEnabled((v) => !v)}
                >
                  {serviceFeeEnabled ? "Aktif" : "Nonaktif"}
                </Button>
              </div>
              {serviceFeeEnabled ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Tipe service fee">
                    <FilterDropdown
                      fullWidth
                      hideEmptyOption
                      ariaLabel="Pilih tipe service fee"
                      placeholder="Pilih tipe"
                      value={serviceFeeType}
                      onChange={(v) => {
                        if (!canEdit) return;
                        setServiceFeeType(v as ServiceFeeType);
                      }}
                      options={[
                        { value: "fixed", label: "Nominal tetap (Rp)" },
                        { value: "percent", label: "Persentase (%)" },
                      ]}
                    />
                  </Field>
                  <Field
                    label={serviceFeeType === "percent" ? "Nilai (%)" : "Nominal (Rp)"}
                    hint={serviceFeeType === "percent" ? "Maksimal 100%." : "Minimal Rp0."}
                  >
                    <Input
                      type="number"
                      min={0}
                      max={serviceFeeType === "percent" ? 100 : undefined}
                      step={serviceFeeType === "percent" ? "0.01" : "100"}
                      disabled={!canEdit}
                      value={serviceFeeValue}
                      onChange={(e) => setServiceFeeValue(e.target.value)}
                      className="font-tabular"
                    />
                  </Field>
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field
                label="Prefix nomor invoice"
                hint="2–8 karakter huruf kapital/angka (mis. PDL)."
              >
                <Input
                  value={invoicePrefix}
                  maxLength={8}
                  disabled={!canEdit}
                  onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase())}
                  placeholder="PDL"
                  className="font-mono uppercase"
                />
              </Field>
              <div className="flex flex-col justify-center rounded-[14px] border border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle px-3.5 py-2.5 text-[12px]">
                <span className="text-inkSecondary dark:text-darkSecondary">Contoh format</span>
                <span className="mt-0.5 font-mono font-semibold text-inkPrimary dark:text-darkInk">
                  {invoicePrefix.trim().toUpperCase() || "INV"}/202612/0001
                </span>
              </div>
            </div>

            {formError ? (
              <p className="text-[12.5px] text-[var(--status-danger-fg)]">{formError}</p>
            ) : null}

            {canEdit ? (
              <div className="flex gap-2">
                <Button
                  loading={save.isPending}
                  loadingLabel="Menyimpan"
                  onClick={() => save.mutate()}
                  disabled={save.isPending}
                >
                  Simpan Pajak & Invoice
                </Button>
              </div>
            ) : (
              <p className="text-[12px] text-inkSecondary dark:text-darkSecondary">
                Hanya owner yang dapat mengubah pengaturan pajak, service fee, dan prefix invoice.
              </p>
            )}
          </>
        )}
      </Card.Body>
    </Card>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-inkSecondary dark:text-darkSecondary">{label}</span>
      {children}
    </div>
  );
}

/* ------------------------------ Instructions ----------------------------- */

const emptyInstruction: PaymentInstructionInput = {
  method: "bank",
  label: "",
  account_no: "",
  account_name: "",
  note: "",
  is_active: true,
};

function InstructionsTab() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({ queryKey: ["payment-instructions"], queryFn: fetchInstructions });
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<PaymentInstruction | null>(null);
  const [form, setForm] = React.useState<PaymentInstructionInput>(emptyInstruction);
  const [pendingDelete, setPendingDelete] = React.useState<PaymentInstruction | null>(null);

  function openCreate() {
    setEditing(null);
    setForm(emptyInstruction);
    setOpen(true);
  }
  function openEdit(item: PaymentInstruction) {
    setEditing(item);
    setForm({
      method: item.method,
      label: item.label,
      account_no: item.account_no ?? "",
      account_name: item.account_name ?? "",
      note: item.note ?? "",
      is_active: item.is_active,
      sort_order: item.sort_order,
    });
    setOpen(true);
  }

  const save = useMutation({
    mutationFn: async () => {
      const payload: PaymentInstructionInput = {
        ...form,
        account_no: form.account_no?.trim() || null,
        account_name: form.account_name?.trim() || null,
        note: form.note?.trim() || null,
      };
      if (editing) return updateInstruction(editing.id, payload);
      return createInstruction(payload);
    },
    onSuccess: () => {
      toast({ title: editing ? "Instruksi diperbarui" : "Instruksi ditambahkan" });
      setOpen(false);
      void qc.invalidateQueries({ queryKey: ["payment-instructions"] });
    },
    onError: () => toast({ title: "Gagal menyimpan instruksi", tone: "danger" }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteInstruction(id),
    onSuccess: () => {
      toast({ title: "Instruksi dihapus" });
      setPendingDelete(null);
      void qc.invalidateQueries({ queryKey: ["payment-instructions"] });
    },
  });

  const items = query.data ?? [];

  return (
    <>
      <Card>
        <Card.Header
          title="Instruksi bayar manual"
          meta={`${items.length} instruksi`}
          action={
            <Button size="sm" leadingIcon={<IconPlus size={14} />} onClick={openCreate}>
              Tambah
            </Button>
          }
        />
        <Card.Body className="p-0">
          <DataTable
            columns={[
              { key: "method", header: "Metode", cell: (i) => METHOD_LABEL[i.method] ?? i.method },
              { key: "label", header: "Label", cell: (i) => i.label },
              {
                key: "account",
                header: "Rekening",
                cell: (i) => (
                  <span className="font-mono text-xs">{i.account_no ?? i.account_name ?? "—"}</span>
                ),
              },
              {
                key: "active",
                header: "Aktif",
                cell: (i) =>
                  i.is_active ? <Badge tone="ok">Aktif</Badge> : <Badge>Nonaktif</Badge>,
              },
              { key: "order", header: "Urutan", cell: (i) => i.sort_order },
            ]}
            rows={items}
            isLoading={query.isLoading}
            error={query.isError}
            errorDetail={query.error}
            onRetry={() => void query.refetch()}
            actions={(i) => [
              {
                label: "Ubah",
                icon: <IconEdit size={14} />,
                onClick: () => openEdit(i),
              },
              {
                label: "Hapus",
                tone: "danger",
                icon: <IconTrash size={14} />,
                onClick: () => setPendingDelete(i),
              },
            ]}
            empty={{
              icon: <IconCard size={16} />,
              title: "Belum ada instruksi",
              hint: "Tambahkan QRIS atau rekening agar tamu tahu ke mana harus transfer.",
            }}
          />
        </Card.Body>
      </Card>

      <SidePanel
        open={open}
        onClose={() => setOpen(false)}
        width="w-full sm:w-[440px]"
        title={editing ? "Ubah instruksi" : "Instruksi baru"}
        description="Ditampilkan ke tamu saat memilih mode manual."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={save.isPending}>
              Batal
            </Button>
            <Button
              loading={save.isPending}
              loadingLabel="Menyimpan"
              onClick={() => save.mutate()}
              disabled={save.isPending || !form.label}
            >
              Simpan
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Metode" required>
            <Select
              className="w-full"
              value={form.method}
              onChange={(v) => setForm({ ...form, method: v as PaymentInstructionInput["method"] })}
              options={[
                { value: "bank", label: "Transfer bank" },
                { value: "qris", label: "QRIS" },
                { value: "ewallet", label: "E-wallet" },
              ]}
            />
          </Field>
          <Field label="Label" required>
            <Input
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
              placeholder="BCA — Padel A"
            />
          </Field>
          <Field label="No. rekening / akun">
            <Input
              value={form.account_no ?? ""}
              onChange={(e) => setForm({ ...form, account_no: e.target.value })}
              placeholder="1234567890"
            />
          </Field>
          <Field label="Atas nama">
            <Input
              value={form.account_name ?? ""}
              onChange={(e) => setForm({ ...form, account_name: e.target.value })}
              placeholder="PT Padel A"
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Catatan">
              <Textarea
                value={form.note ?? ""}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                placeholder="Transfer sesuai nominal, lalu unggah bukti."
              />
            </Field>
          </div>
        </div>
      </SidePanel>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Hapus instruksi?"
        description={
          pendingDelete ? `${pendingDelete.label} tidak lagi tampil ke tamu.` : undefined
        }
        confirmLabel="Hapus"
        destructive
        busy={remove.isPending}
        onConfirm={() => pendingDelete && remove.mutate(pendingDelete.id)}
        onClose={() => setPendingDelete(null)}
      />
    </>
  );
}

/* -------------------------------- Ledger -------------------------------- */

function LedgerTab() {
  const query = useQuery({ queryKey: ["payment-ledger"], queryFn: fetchLedger });
  const data = query.data;

  return (
    <div className="animate-page space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <BalanceCard label="Bruto" value={data?.balance.gross ?? 0} />
        <BalanceCard label="Fee platform" value={data?.balance.fee ?? 0} />
        <BalanceCard label="Netto" value={data?.balance.net ?? 0} highlight />
      </div>

      <Card>
        <Card.Header title="Entri ledger" meta={`${data?.items.length ?? 0} entri`} />
        <Card.Body className="p-0">
          <DataTable
            columns={[
              { key: "date", header: "Tanggal", cell: (e) => formatDateTime(e.created_at) },
              {
                key: "type",
                header: "Tipe",
                cell: (e) => (
                  <Badge tone={e.type === "payout" ? "info" : "neutral"}>{e.type}</Badge>
                ),
              },
              { key: "gross", header: "Bruto", cell: (e) => formatIDR(e.gross) },
              { key: "fee", header: "Fee", cell: (e) => formatIDR(e.fee) },
              { key: "net", header: "Netto", cell: (e) => formatIDR(e.net) },
              {
                key: "ref",
                header: "Ref",
                cell: (e) => <span className="font-mono text-xs">{e.ref?.slice(0, 8) ?? "—"}</span>,
              },
            ]}
            rows={data?.items ?? []}
            isLoading={query.isLoading}
            error={query.isError}
            errorDetail={query.error}
            onRetry={() => void query.refetch()}
            empty={{
              icon: <IconCard size={16} />,
              title: "Belum ada entri",
              hint: "Ledger terisi otomatis untuk booking mode managed yang lunas.",
            }}
          />
        </Card.Body>
      </Card>
    </div>
  );
}

function BalanceCard({
  label,
  value,
  highlight,
}: {
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <Card className="relative p-5">
      <div>
        <span className="text-[12px] font-medium text-inkSecondary dark:text-darkSecondary">
          {label}
        </span>
        <p className="mt-1.5 font-display text-xl font-semibold tracking-[-0.03em] font-tabular text-inkPrimary dark:text-darkInk">
          {formatIDR(value)}
        </p>
        {highlight ? <span className="absolute inset-x-0 bottom-0 prism-band" /> : null}
      </div>
    </Card>
  );
}

/* -------------------------------- Payouts -------------------------------- */

const PAYOUT_TONE: Record<Payout["status"], BadgeTone> = {
  pending: "warn",
  paid: "ok",
};

const PAYOUT_LABEL: Record<Payout["status"], string> = {
  pending: "Menunggu",
  paid: "Cair",
};

function PayoutsTab() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const ledger = useQuery({ queryKey: ["payment-ledger"], queryFn: fetchLedger });
  const payouts = useQuery({ queryKey: ["tenant-payouts"], queryFn: fetchTenantPayouts });
  const [open, setOpen] = React.useState(false);
  const [note, setNote] = React.useState("");

  const net = ledger.data?.balance.net ?? 0;
  const canWithdraw = net >= 10000;

  const request = useMutation({
    mutationFn: () => requestPayout(note.trim() || undefined),
    onSuccess: () => {
      toast({
        title: "Penarikan diajukan",
        description: "Superadmin akan menandai cair setelah transfer.",
      });
      setOpen(false);
      setNote("");
      void qc.invalidateQueries({ queryKey: ["tenant-payouts"] });
      void qc.invalidateQueries({ queryKey: ["payment-ledger"] });
    },
    onError: () =>
      toast({
        title: "Gagal mengajukan penarikan",
        description: "Hanya mode managed dengan saldo ≥ Rp10.000 yang bisa ditarik.",
        tone: "danger",
      }),
  });

  const items = payouts.data ?? [];

  return (
    <div className="animate-page space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        {ledger.isLoading ? (
          <StatSkeleton />
        ) : ledger.isError ? (
          <ErrorState
            error={ledger.error}
            title="Saldo gagal dimuat"
            onRetry={() => void ledger.refetch()}
          />
        ) : (
          <BalanceCard label="Saldo tersedia" value={net} highlight />
        )}
        <Card className="p-5">
          <div className="flex h-full flex-col justify-between">
            <span className="text-[12px] font-medium text-inkSecondary dark:text-darkSecondary">
              Penarikan
            </span>
            <div className="mt-2">
              <Button
                size="sm"
                onClick={() => setOpen(true)}
                disabled={ledger.isLoading || ledger.isError || !canWithdraw}
                title={
                  ledger.isLoading || ledger.isError || canWithdraw
                    ? undefined
                    : "Saldo minimal Rp10.000"
                }
              >
                Ajukan penarikan
              </Button>
            </div>
          </div>
        </Card>
        {payouts.isLoading ? (
          <StatSkeleton />
        ) : payouts.isError ? (
          <ErrorState
            error={payouts.error}
            title="Total payout gagal dimuat"
            onRetry={() => void payouts.refetch()}
          />
        ) : (
          <Card className="p-5">
            <div>
              <span className="text-[12px] font-medium text-inkSecondary dark:text-darkSecondary">
                Total payout
              </span>
              <p className="mt-1.5 font-display text-xl font-semibold tracking-[-0.03em] font-tabular text-inkPrimary dark:text-darkInk">
                {items.length}
              </p>
            </div>
          </Card>
        )}
      </div>

      <Card>
        <Card.Header
          title="Riwayat penarikan"
          meta={payouts.isLoading || payouts.isError ? undefined : `${items.length} permintaan`}
        />
        <Card.Body className="p-0">
          <DataTable
            columns={[
              {
                key: "date",
                header: "Tanggal",
                cell: (p) => formatDateTime(p.requested_at ?? p.created_at),
              },
              { key: "gross", header: "Bruto", cell: (p) => formatIDR(p.gross) },
              { key: "fee", header: "Fee", cell: (p) => formatIDR(p.fee) },
              { key: "net", header: "Netto", cell: (p) => formatIDR(p.net) },
              {
                key: "status",
                header: "Status",
                cell: (p) => <Badge tone={PAYOUT_TONE[p.status]}>{PAYOUT_LABEL[p.status]}</Badge>,
              },
              {
                key: "ref",
                header: "Ref",
                cell: (p) => <span className="font-mono text-xs">{p.transfer_ref ?? "—"}</span>,
              },
              { key: "note", header: "Catatan", cell: (p) => p.note ?? "—" },
            ]}
            rows={items}
            isLoading={payouts.isLoading}
            error={payouts.isError}
            errorDetail={payouts.error}
            onRetry={() => void payouts.refetch()}
            empty={{
              icon: <IconCard size={16} />,
              title: "Belum ada penarikan",
              hint: "Mode managed: saldo terkumpul lalu ditarik berkala. Ajukan setelah ada saldo.",
            }}
          />
        </Card.Body>
      </Card>
      <SidePanel
        open={open}
        onClose={() => setOpen(false)}
        width="w-full sm:w-[440px]"
        title="Ajukan penarikan"
        description={`Seluruh saldo tersedia (${formatIDR(net)}) akan masuk antrean payout.`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={request.isPending}>
              Batal
            </Button>
            <Button
              loading={request.isPending}
              loadingLabel="Mengajukan"
              onClick={() => request.mutate()}
              disabled={request.isPending || ledger.isLoading || ledger.isError || !canWithdraw}
            >
              Ajukan
            </Button>
          </>
        }
      >
        <Field label="Catatan" hint="Opsional, mis. nama rekening tujuan.">
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Penarikan periode September."
          />
        </Field>
      </SidePanel>
    </div>
  );
}
