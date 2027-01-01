import * as React from "react";
import type { PlatformSettings } from "@/features/subscription/service";
import { Banner } from "@/shared/Banner";
import { Card } from "@/shared/Card";
import { Field, Input } from "@/shared/Input";
import { SwitchControl } from "./SwitchControl";

export function PaymentTab({
  settings,
  activeBankCount,
  busy,
  onRequestToggleGateway,
  onRequestToggleManual,
  onPatch,
  onOpenBanksTab,
}: {
  settings: PlatformSettings;
  activeBankCount: number;
  busy: boolean;
  onRequestToggleGateway: () => void;
  onRequestToggleManual: () => void;
  onPatch: (patch: Partial<PlatformSettings>, toastMessage: string) => void;
  onOpenBanksTab: () => void;
}) {
  const [noteDraft, setNoteDraft] = React.useState(settings.gateway_maintenance_note);
  const [expiryDraft, setExpiryDraft] = React.useState(
    String(settings.manual_order_expiry_minutes),
  );
  const [expiryError, setExpiryError] = React.useState("");

  React.useEffect(() => {
    setNoteDraft(settings.gateway_maintenance_note);
  }, [settings.gateway_maintenance_note]);

  React.useEffect(() => {
    setExpiryDraft(String(settings.manual_order_expiry_minutes));
  }, [settings.manual_order_expiry_minutes]);

  function commitNote() {
    const trimmed = noteDraft.trim();
    if (trimmed === settings.gateway_maintenance_note) return;
    onPatch({ gateway_maintenance_note: trimmed }, "Catatan maintenance tersimpan");
  }

  function commitExpiry() {
    const parsed = Number(expiryDraft);
    if (!Number.isFinite(parsed) || parsed < 15 || parsed > 1440) {
      setExpiryError("Isi antara 15 sampai 1440 menit.");
      return;
    }
    setExpiryError("");
    const rounded = Math.round(parsed);
    if (rounded === settings.manual_order_expiry_minutes) return;
    onPatch({ manual_order_expiry_minutes: rounded }, "Batas waktu order manual tersimpan");
  }

  const manualReady = settings.manual_enabled && activeBankCount > 0;
  const bothUnavailable = !settings.gateway_enabled_manual && !manualReady;

  return (
    <div className="space-y-4">
      {bothUnavailable ? (
        <Banner tone="danger" title="Tidak ada metode pembayaran aktif">
          Owner belum bisa melakukan checkout. Aktifkan Pembayaran Otomatis atau Transfer Manual
          beserta minimal 1 rekening bank aktif.
        </Banner>
      ) : null}

      <Card className="divide-y divide-hairline overflow-hidden p-0 dark:divide-darkHairline">
        <div className="space-y-4 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-[15px] font-bold text-inkPrimary dark:text-darkInk">
                Pembayaran Otomatis
              </h2>
              <p className="text-[12.5px] text-inkSecondary dark:text-darkSecondary">
                Pembayaran via payment gateway (termasuk QRIS &amp; VA otomatis).
              </p>
            </div>
            <SwitchControl
              checked={settings.gateway_enabled_manual}
              disabled={busy}
              ariaLabel="Aktifkan atau matikan pembayaran otomatis"
              onToggle={onRequestToggleGateway}
            />
          </div>

          <Field
            label="Catatan maintenance (opsional)"
            hint="Tampil di pilihan Pembayaran Otomatis saat dimatikan. Tersimpan otomatis saat keluar kolom."
          >
            <Input
              value={noteDraft}
              maxLength={140}
              disabled={busy}
              placeholder="Mis. Sedang maintenance sampai pukul 22.00 WIB"
              onChange={(e) => setNoteDraft(e.target.value)}
              onBlur={commitNote}
            />
          </Field>
        </div>

        <div className="space-y-4 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-[15px] font-bold text-inkPrimary dark:text-darkInk">
                Transfer Manual
              </h2>
              <p className="text-[12.5px] text-inkSecondary dark:text-darkSecondary">
                Owner transfer ke rekening bank aktif lalu mengunggah bukti transfer.
              </p>
            </div>
            <SwitchControl
              checked={settings.manual_enabled}
              disabled={busy}
              ariaLabel="Aktifkan atau matikan transfer manual"
              onToggle={onRequestToggleManual}
            />
          </div>

          {settings.manual_enabled && activeBankCount === 0 ? (
            <Banner tone="warn" title="Belum ada rekening bank aktif">
              Opsi Transfer Manual tetap nonaktif di halaman owner sampai ada minimal 1 rekening
              bank aktif.{" "}
              <button
                type="button"
                onClick={onOpenBanksTab}
                className="font-semibold underline underline-offset-2"
              >
                Atur di tab Bank
              </button>
              .
            </Banner>
          ) : null}

          <div className="max-w-xs">
            <Field
              label="Batas waktu order manual (menit)"
              hint="Rentang 15–1440 menit. Tersimpan otomatis saat keluar kolom."
              error={expiryError || undefined}
            >
              <Input
                type="number"
                min={15}
                max={1440}
                disabled={busy}
                value={expiryDraft}
                onChange={(e) => {
                  setExpiryDraft(e.target.value);
                  if (expiryError) setExpiryError("");
                }}
                onBlur={commitExpiry}
              />
            </Field>
          </div>
        </div>
      </Card>
    </div>
  );
}
