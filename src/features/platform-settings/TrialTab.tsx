import * as React from "react";
import type { PlatformSettings } from "@/features/subscription/service";
import { Card } from "@/shared/Card";
import { FilterDropdown } from "@/shared/FilterDropdown";
import { Field, Input } from "@/shared/Input";
import { SwitchControl } from "./SwitchControl";
import { TRIAL_PLAN_OPTIONS, type TrialPlanCode } from "./types";

export function TrialTab({
  settings,
  busy,
  onRequestToggle,
  onPatch,
}: {
  settings: PlatformSettings;
  busy: boolean;
  onRequestToggle: () => void;
  onPatch: (patch: Partial<PlatformSettings>, toastMessage: string) => void;
}) {
  const [daysDraft, setDaysDraft] = React.useState(String(settings.trial_duration_days));
  const [quotaDraft, setQuotaDraft] = React.useState(String(settings.trial_max_quota));
  const [daysError, setDaysError] = React.useState("");
  const [quotaError, setQuotaError] = React.useState("");

  React.useEffect(() => {
    setDaysDraft(String(settings.trial_duration_days));
  }, [settings.trial_duration_days]);

  React.useEffect(() => {
    setQuotaDraft(String(settings.trial_max_quota));
  }, [settings.trial_max_quota]);

  const remaining = Math.max(0, settings.trial_max_quota - settings.trial_used_count);
  const pct =
    settings.trial_max_quota > 0
      ? Math.min(100, Math.round((settings.trial_used_count / settings.trial_max_quota) * 100))
      : 100;

  function commitDays() {
    const parsed = Number(daysDraft);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 365) {
      setDaysError("Durasi trial antara 1 sampai 365 hari.");
      return;
    }
    setDaysError("");
    const rounded = Math.round(parsed);
    if (rounded === settings.trial_duration_days) return;
    onPatch({ trial_duration_days: rounded }, "Durasi trial tersimpan");
  }

  function commitQuota() {
    const parsed = Number(quotaDraft);
    if (!Number.isFinite(parsed) || parsed < settings.trial_used_count) {
      setQuotaError(`Minimal ${settings.trial_used_count} sesuai kuota yang sudah terpakai.`);
      return;
    }
    setQuotaError("");
    const rounded = Math.round(parsed);
    if (rounded === settings.trial_max_quota) return;
    onPatch({ trial_max_quota: rounded }, "Maksimum kuota trial tersimpan");
  }

  return (
    <Card className="space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-[15px] font-bold text-inkPrimary dark:text-darkInk">
            Program Trial Gratis (Akun Baru)
          </h2>
          <p className="text-[12.5px] text-inkSecondary dark:text-darkSecondary">
            Jika dimatikan atau kuota penuh, pendaftar baru langsung diarahkan memilih paket
            berbayar.
          </p>
        </div>
        <SwitchControl
          checked={settings.trial_enabled}
          disabled={busy}
          ariaLabel="Aktifkan atau matikan program trial gratis"
          onToggle={onRequestToggle}
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between text-[12px] text-inkSecondary dark:text-darkSecondary">
          <span>Kuota terpakai</span>
          <strong className="tabular-nums text-inkPrimary dark:text-darkInk">
            {settings.trial_used_count} / {settings.trial_max_quota} tenant (sisa {remaining})
          </strong>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-subtle dark:bg-darkSubtle">
          <div
            className="h-full rounded-full bg-accent transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Field label="Durasi trial (hari)" hint="90 hari = 3 bulan." error={daysError || undefined}>
          <Input
            type="number"
            min={1}
            max={365}
            disabled={busy}
            value={daysDraft}
            onChange={(e) => {
              setDaysDraft(e.target.value);
              if (daysError) setDaysError("");
            }}
            onBlur={commitDays}
          />
        </Field>

        <Field
          label="Maksimum kuota tenant"
          hint="Tersimpan otomatis saat keluar kolom."
          error={quotaError || undefined}
        >
          <Input
            type="number"
            min={settings.trial_used_count}
            disabled={busy}
            value={quotaDraft}
            onChange={(e) => {
              setQuotaDraft(e.target.value);
              if (quotaError) setQuotaError("");
            }}
            onBlur={commitQuota}
          />
        </Field>

        <Field label="Paket yang dibuka saat trial">
          <FilterDropdown
            fullWidth
            hideEmptyOption
            value={settings.trial_plan_code}
            placeholder="Pilih paket"
            onChange={(val) =>
              onPatch({ trial_plan_code: val as TrialPlanCode }, "Paket trial tersimpan")
            }
            options={TRIAL_PLAN_OPTIONS}
          />
        </Field>
      </div>
    </Card>
  );
}
