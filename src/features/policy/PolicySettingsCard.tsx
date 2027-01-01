import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { apiErrorMessage } from "@/features/content/service";
import {
  fetchPolicySettings,
  type PolicySettings,
  updatePolicySettings,
} from "@/features/policy/service";
import { useAuth } from "@/lib/auth";
import { Badge } from "@/shared/Badge";
import { Banner } from "@/shared/Banner";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { Field, Input } from "@/shared/Input";
import { ErrorState, LoadingState } from "@/shared/States";
import { useToast } from "@/shared/Toast";

type PolicyErrors = Partial<Record<keyof PolicySettings, string>>;

const DEFAULT_POLICY: PolicySettings = {
  policy_enabled: false,
  cancel_full_refund_hours: 24,
  cancel_partial_refund_hours: 6,
  cancel_partial_refund_pct: 50,
  reschedule_enabled: false,
  reschedule_min_hours: 12,
  reschedule_max_count: 1,
};

function validatePolicy(form: PolicySettings): PolicyErrors {
  const errors: PolicyErrors = {};

  if (!Number.isFinite(form.cancel_full_refund_hours) || form.cancel_full_refund_hours < 0) {
    errors.cancel_full_refund_hours = "Harus berupa angka 0 atau lebih.";
  }
  if (!Number.isFinite(form.cancel_partial_refund_hours) || form.cancel_partial_refund_hours < 0) {
    errors.cancel_partial_refund_hours = "Harus berupa angka 0 atau lebih.";
  } else if (
    Number.isFinite(form.cancel_full_refund_hours) &&
    form.cancel_partial_refund_hours > form.cancel_full_refund_hours
  ) {
    errors.cancel_partial_refund_hours = "Tidak boleh melebihi batas refund penuh.";
  }
  if (
    !Number.isFinite(form.cancel_partial_refund_pct) ||
    form.cancel_partial_refund_pct < 0 ||
    form.cancel_partial_refund_pct > 100
  ) {
    errors.cancel_partial_refund_pct = "Harus antara 0 sampai 100%.";
  }
  if (!Number.isFinite(form.reschedule_min_hours) || form.reschedule_min_hours < 0) {
    errors.reschedule_min_hours = "Harus berupa angka 0 atau lebih.";
  }
  if (!Number.isFinite(form.reschedule_max_count) || form.reschedule_max_count < 0) {
    errors.reschedule_max_count = "Harus berupa angka 0 atau lebih.";
  }

  return errors;
}

function parseNonNegInt(raw: string): number {
  if (raw.trim() === "") return Number.NaN;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.trunc(n) : Number.NaN;
}

function SwitchRow({
  id,
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-[14px] border border-hairline dark:border-darkHairline bg-subtle/60 dark:bg-darkSubtle/60 px-3.5 py-3">
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
        <div className="text-[13px] font-semibold text-inkPrimary dark:text-darkInk">{label}</div>
        <p className="mt-0.5 text-[12px] leading-relaxed text-inkSecondary dark:text-darkSecondary">
          {description}
        </p>
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={[
          "relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
          "disabled:cursor-not-allowed disabled:opacity-50",
          checked
            ? "border-transparent bg-tealAccent"
            : "border-hairline dark:border-darkHairline bg-surface dark:bg-darkCard",
        ].join(" ")}
      >
        <span
          className={[
            "inline-block h-4.5 w-4.5 rounded-full shadow-sm transition-transform",
            checked
              ? "translate-x-5 bg-surface dark:bg-darkInk"
              : "translate-x-0.5 bg-inkMuted dark:bg-darkSecondary",
          ].join(" ")}
        />
      </button>
    </div>
  );
}

export function PolicySettingsCard() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { user, isReadOnly } = useAuth();
  const canEdit = user?.role === "owner" && !isReadOnly;

  const query = useQuery({
    queryKey: ["policy-settings"],
    queryFn: fetchPolicySettings,
  });

  const [form, setForm] = React.useState<PolicySettings>(DEFAULT_POLICY);
  const [errors, setErrors] = React.useState<PolicyErrors>({});
  const [banner, setBanner] = React.useState<{
    tone: "ok" | "danger" | "warn";
    title: string;
    detail?: string;
  } | null>(null);

  React.useEffect(() => {
    if (!query.data) return;
    setForm({
      policy_enabled: Boolean(query.data.policy_enabled),
      cancel_full_refund_hours: query.data.cancel_full_refund_hours ?? 24,
      cancel_partial_refund_hours: query.data.cancel_partial_refund_hours ?? 6,
      cancel_partial_refund_pct: query.data.cancel_partial_refund_pct ?? 50,
      reschedule_enabled: Boolean(query.data.reschedule_enabled),
      reschedule_min_hours: query.data.reschedule_min_hours ?? 12,
      reschedule_max_count: query.data.reschedule_max_count ?? 1,
    });
    setErrors({});
  }, [query.data]);

  const save = useMutation({
    mutationFn: (payload: PolicySettings) => updatePolicySettings(payload),
    onSuccess: (updated) => {
      qc.setQueryData(["policy-settings"], updated);
      setBanner({
        tone: "ok",
        title: "Kebijakan tersimpan.",
        detail: "Aturan pembatalan dan reschedule mandiri telah diperbarui.",
      });
      toast({ title: "Kebijakan batal & reschedule disimpan", tone: "ok" });
    },
    onError: (err) => {
      const message = apiErrorMessage(err, "Gagal menyimpan kebijakan");
      setBanner({ tone: "danger", title: "Gagal menyimpan kebijakan.", detail: message });
      toast({ title: "Gagal menyimpan kebijakan", description: message, tone: "danger" });
    },
  });

  function patch<K extends keyof PolicySettings>(key: K, value: PolicySettings[K]) {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      return next;
    });
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function handleSave() {
    if (!canEdit) return;
    const nextErrors = validatePolicy(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setBanner({
        tone: "warn",
        title: "Periksa isian kebijakan.",
        detail: Object.values(nextErrors)[0],
      });
      return;
    }
    setBanner(null);
    save.mutate({
      policy_enabled: form.policy_enabled,
      cancel_full_refund_hours: Math.trunc(form.cancel_full_refund_hours),
      cancel_partial_refund_hours: Math.trunc(form.cancel_partial_refund_hours),
      cancel_partial_refund_pct: Math.trunc(form.cancel_partial_refund_pct),
      reschedule_enabled: form.reschedule_enabled,
      reschedule_min_hours: Math.trunc(form.reschedule_min_hours),
      reschedule_max_count: Math.trunc(form.reschedule_max_count),
    });
  }

  const fullH = Number.isFinite(form.cancel_full_refund_hours) ? form.cancel_full_refund_hours : 0;
  const partH = Number.isFinite(form.cancel_partial_refund_hours)
    ? form.cancel_partial_refund_hours
    : 0;
  const partPct = Number.isFinite(form.cancel_partial_refund_pct)
    ? form.cancel_partial_refund_pct
    : 0;
  const resMinH = Number.isFinite(form.reschedule_min_hours) ? form.reschedule_min_hours : 0;
  const resMaxC = Number.isFinite(form.reschedule_max_count) ? form.reschedule_max_count : 0;

  return (
    <Card className="lg:col-span-2">
      <Card.Header
        title="Kebijakan Batal & Reschedule"
        action={
          <div className="flex items-center gap-2">
            {!canEdit ? (
              <Badge tone="neutral" dot={false}>
                Hanya baca
              </Badge>
            ) : (
              <Badge tone={form.policy_enabled ? "ok" : "neutral"}>
                {form.policy_enabled ? "Aktif" : "Nonaktif"}
              </Badge>
            )}
            {canEdit ? (
              <Button
                size="sm"
                onClick={handleSave}
                disabled={save.isPending || query.isLoading || query.isError}
                loading={save.isPending}
                loadingLabel="Menyimpan"
              >
                {"Simpan kebijakan"}
              </Button>
            ) : null}
          </div>
        }
      />
      <Card.Body className="flex flex-col gap-4">
        {!canEdit ? (
          <p className="text-[12px] text-inkSecondary dark:text-darkSecondary">
            {isReadOnly
              ? "Tenant sedang dalam status suspended sehingga kebijakan tidak dapat diubah."
              : "Hanya owner yang dapat mengubah kebijakan pembatalan dan reschedule."}
          </p>
        ) : null}

        {banner ? (
          <Banner tone={banner.tone} title={banner.title} onDismiss={() => setBanner(null)}>
            {banner.detail}
          </Banner>
        ) : null}

        {query.isLoading ? (
          <LoadingState rows={3} />
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <div className="flex flex-col gap-4">
              <SwitchRow
                id="policy-enabled"
                label="Aktifkan kebijakan mandiri"
                description="Izinkan pelanggan membatalkan atau menjadwal ulang booking sesuai batas waktu."
                checked={form.policy_enabled}
                disabled={!canEdit}
                onChange={(next) => patch("policy_enabled", next)}
              />

              <div className="space-y-3 rounded-[16px] border border-hairline dark:border-darkHairline p-4">
                <div className="text-[12px] font-semibold uppercase tracking-wider text-inkMuted">
                  Tier Refund Pembatalan
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field
                    label="Refund 100% (jam)"
                    hint="Minimal jam sebelum jadwal."
                    error={errors.cancel_full_refund_hours}
                    htmlFor="policy-full-hours"
                  >
                    <Input
                      id="policy-full-hours"
                      type="number"
                      min={0}
                      step={1}
                      disabled={!canEdit || !form.policy_enabled}
                      value={
                        Number.isFinite(form.cancel_full_refund_hours)
                          ? form.cancel_full_refund_hours
                          : ""
                      }
                      aria-invalid={Boolean(errors.cancel_full_refund_hours)}
                      onChange={(e) =>
                        patch("cancel_full_refund_hours", parseNonNegInt(e.target.value))
                      }
                    />
                  </Field>
                  <Field
                    label="Refund sebagian (jam)"
                    hint="≤ batas refund penuh."
                    error={errors.cancel_partial_refund_hours}
                    htmlFor="policy-partial-hours"
                  >
                    <Input
                      id="policy-partial-hours"
                      type="number"
                      min={0}
                      step={1}
                      disabled={!canEdit || !form.policy_enabled}
                      value={
                        Number.isFinite(form.cancel_partial_refund_hours)
                          ? form.cancel_partial_refund_hours
                          : ""
                      }
                      aria-invalid={Boolean(errors.cancel_partial_refund_hours)}
                      onChange={(e) =>
                        patch("cancel_partial_refund_hours", parseNonNegInt(e.target.value))
                      }
                    />
                  </Field>
                  <Field
                    label="Persentase sebagian (%)"
                    hint="Rentang 0–100."
                    error={errors.cancel_partial_refund_pct}
                    htmlFor="policy-partial-pct"
                  >
                    <Input
                      id="policy-partial-pct"
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      disabled={!canEdit || !form.policy_enabled}
                      value={
                        Number.isFinite(form.cancel_partial_refund_pct)
                          ? form.cancel_partial_refund_pct
                          : ""
                      }
                      aria-invalid={Boolean(errors.cancel_partial_refund_pct)}
                      onChange={(e) =>
                        patch("cancel_partial_refund_pct", parseNonNegInt(e.target.value))
                      }
                    />
                  </Field>
                </div>
              </div>

              <div className="space-y-3 rounded-[16px] border border-hairline dark:border-darkHairline p-4">
                <SwitchRow
                  id="policy-reschedule-enabled"
                  label="Izinkan reschedule mandiri"
                  description="Tamu dapat memindahkan jadwal ke slot lain sebelum batas waktu berakhir."
                  checked={form.reschedule_enabled}
                  disabled={!canEdit || !form.policy_enabled}
                  onChange={(next) => patch("reschedule_enabled", next)}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field
                    label="Minimal jam sebelum jadwal"
                    hint="Batas akhir pindah jadwal."
                    error={errors.reschedule_min_hours}
                    htmlFor="policy-reschedule-min-hours"
                  >
                    <Input
                      id="policy-reschedule-min-hours"
                      type="number"
                      min={0}
                      step={1}
                      disabled={!canEdit || !form.policy_enabled || !form.reschedule_enabled}
                      value={
                        Number.isFinite(form.reschedule_min_hours) ? form.reschedule_min_hours : ""
                      }
                      aria-invalid={Boolean(errors.reschedule_min_hours)}
                      onChange={(e) =>
                        patch("reschedule_min_hours", parseNonNegInt(e.target.value))
                      }
                    />
                  </Field>
                  <Field
                    label="Maksimal kali reschedule"
                    hint="Jumlah perubahan per booking."
                    error={errors.reschedule_max_count}
                    htmlFor="policy-reschedule-max-count"
                  >
                    <Input
                      id="policy-reschedule-max-count"
                      type="number"
                      min={0}
                      step={1}
                      disabled={!canEdit || !form.policy_enabled || !form.reschedule_enabled}
                      value={
                        Number.isFinite(form.reschedule_max_count) ? form.reschedule_max_count : ""
                      }
                      aria-invalid={Boolean(errors.reschedule_max_count)}
                      onChange={(e) =>
                        patch("reschedule_max_count", parseNonNegInt(e.target.value))
                      }
                    />
                  </Field>
                </div>
              </div>
            </div>

            {/* Live summary preview */}
            <div className="flex flex-col gap-3 rounded-[18px] border border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[13px] font-bold text-inkPrimary dark:text-darkInk">
                  Ringkasan untuk Pelanggan
                </h3>
                <Badge tone={form.policy_enabled ? "info" : "neutral"} dot={false}>
                  Pratinjau
                </Badge>
              </div>

              {!form.policy_enabled ? (
                <p className="text-[12.5px] leading-relaxed text-inkSecondary dark:text-darkSecondary">
                  Kebijakan mandiri sedang nonaktif. Pelanggan tidak dapat membatalkan atau
                  melakukan reschedule secara mandiri.
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    <div className="text-[11.5px] font-semibold uppercase tracking-wider text-inkMuted">
                      Refund Pembatalan
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-[12px] border border-hairline dark:border-darkHairline bg-surface dark:bg-darkCard px-3 py-2 text-[12.5px]">
                      <span className="text-inkSecondary dark:text-darkSecondary">
                        ≥ {fullH} jam sebelum jadwal
                      </span>
                      <Badge tone="ok" dot={false}>
                        100%
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-[12px] border border-hairline dark:border-darkHairline bg-surface dark:bg-darkCard px-3 py-2 text-[12.5px]">
                      <span className="text-inkSecondary dark:text-darkSecondary">
                        {partH}–{fullH} jam sebelum jadwal
                      </span>
                      <Badge tone="warn" dot={false}>
                        {partPct}%
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-[12px] border border-hairline dark:border-darkHairline bg-surface dark:bg-darkCard px-3 py-2 text-[12.5px]">
                      <span className="text-inkSecondary dark:text-darkSecondary">
                        &lt; {partH} jam sebelum jadwal
                      </span>
                      <Badge tone="neutral" dot={false}>
                        0%
                      </Badge>
                    </div>
                  </div>

                  <div className="space-y-1.5 border-t border-hairline dark:border-darkHairline pt-3">
                    <div className="text-[11.5px] font-semibold uppercase tracking-wider text-inkMuted">
                      Aturan Reschedule
                    </div>
                    {form.reschedule_enabled ? (
                      <p className="text-[12.5px] leading-relaxed text-inkPrimary dark:text-darkInk">
                        Maksimal <span className="font-semibold tabular-nums">{resMaxC}x</span>{" "}
                        perubahan jadwal, paling lambat{" "}
                        <span className="font-semibold tabular-nums">{resMinH} jam</span> sebelum
                        sesi dimulai.
                      </p>
                    ) : (
                      <p className="text-[12.5px] text-inkSecondary dark:text-darkSecondary">
                        Reschedule mandiri tidak diizinkan.
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </Card.Body>
    </Card>
  );
}
