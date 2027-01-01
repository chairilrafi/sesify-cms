import { useMutation, useQueryClient } from "@tanstack/react-query";
import { clsx } from "clsx";
import * as React from "react";
import {
  ADJUSTMENT_TYPE_LABEL,
  type AdjustmentType,
  AUDIENCE_LABEL,
  createPricingRule,
  DAY_LABELS,
  type PricingAudience,
  type PricingRule,
  type PricingRuleInput,
  updatePricingRule,
} from "@/features/pricing/service";
import type { ResourceItem } from "@/features/resources/ResourceSidePanel";
import type { Site } from "@/features/site/service";
import { Button } from "@/shared/Button";
import { FilterDropdown } from "@/shared/FilterDropdown";
import { Field, Input } from "@/shared/Input";
import { IconBuilding, IconSliders, IconTag, IconUsers } from "@/shared/icons";
import { SidePanel } from "@/shared/SidePanel";
import { useToast } from "@/shared/Toast";

const BADGE_PRESETS = ["Peak", "Hemat", "Weekend", "Special"] as const;

const AUDIENCE_OPTIONS: { value: PricingAudience; label: string }[] = [
  { value: "all", label: AUDIENCE_LABEL.all },
  { value: "member", label: AUDIENCE_LABEL.member },
  { value: "guest", label: AUDIENCE_LABEL.guest },
];

const ADJUSTMENT_OPTIONS: { value: AdjustmentType; label: string }[] = [
  { value: "percent_delta", label: ADJUSTMENT_TYPE_LABEL.percent_delta },
  { value: "fixed_delta", label: ADJUSTMENT_TYPE_LABEL.fixed_delta },
  { value: "override", label: ADJUSTMENT_TYPE_LABEL.override },
];

interface FormState {
  site_id: string;
  resource_id: string;
  name: string;
  badge_label: string;
  days_of_week: number[];
  start_time: string;
  end_time: string;
  special_date: string;
  audience: PricingAudience;
  adjustment_type: AdjustmentType;
  adjustment_value: string;
  priority: string;
  active: boolean;
}

const EMPTY_FORM: FormState = {
  site_id: "",
  resource_id: "",
  name: "",
  badge_label: "Peak",
  days_of_week: [1, 2, 3, 4, 5],
  start_time: "17:00",
  end_time: "22:00",
  special_date: "",
  audience: "all",
  adjustment_type: "percent_delta",
  adjustment_value: "25",
  priority: "10",
  active: true,
};

function trimTime(value: string | null | undefined): string {
  if (!value) return "";
  return value.length >= 5 ? value.slice(0, 5) : value;
}

export function PricingRuleDialog({
  open,
  target,
  sites,
  resources,
  onClose,
}: {
  open: boolean;
  target: PricingRule | null;
  sites: Site[];
  resources: ResourceItem[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const isEdit = Boolean(target);

  const [form, setForm] = React.useState<FormState>(EMPTY_FORM);

  React.useEffect(() => {
    if (!open) return;
    if (target) {
      setForm({
        site_id: target.site_id ?? "",
        resource_id: target.resource_id ?? "",
        name: target.name,
        badge_label: target.badge_label ?? "",
        days_of_week: target.days_of_week?.length ? [...target.days_of_week] : [],
        start_time: trimTime(target.start_time),
        end_time: trimTime(target.end_time),
        special_date: target.special_date ? target.special_date.slice(0, 10) : "",
        audience: target.audience,
        adjustment_type: target.adjustment_type,
        adjustment_value: String(target.adjustment_value),
        priority: String(target.priority),
        active: target.active,
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [open, target]);

  const filteredResources = React.useMemo(() => {
    if (!form.site_id) return resources;
    return resources.filter((r) => r.site_id === form.site_id);
  }, [resources, form.site_id]);

  const siteOptions = React.useMemo(
    () => sites.map((s) => ({ value: s.id, label: s.name })),
    [sites],
  );

  const resourceOptions = React.useMemo(
    () => filteredResources.map((r) => ({ value: r.id, label: r.name })),
    [filteredResources],
  );

  function toggleDay(day: number) {
    setForm((prev) => {
      const exists = prev.days_of_week.includes(day);
      const next = exists
        ? prev.days_of_week.filter((d) => d !== day)
        : [...prev.days_of_week, day].sort((a, b) => a - b);
      return { ...prev, days_of_week: next };
    });
  }

  const parsedValue = Number(form.adjustment_value);
  const parsedPriority = Number(form.priority);
  const hasTimePairError =
    Boolean(form.start_time) !== Boolean(form.end_time) ||
    (Boolean(form.start_time) && Boolean(form.end_time) && form.start_time >= form.end_time);
  const isValueInvalid =
    form.adjustment_value.trim() === "" ||
    Number.isNaN(parsedValue) ||
    (form.adjustment_type === "override" && parsedValue < 0);

  const canSubmit =
    form.name.trim().length > 0 &&
    !isValueInvalid &&
    !Number.isNaN(parsedPriority) &&
    !hasTimePairError;

  const save = useMutation({
    mutationFn: async () => {
      const payload: PricingRuleInput = {
        site_id: form.site_id || null,
        resource_id: form.resource_id || null,
        name: form.name.trim(),
        badge_label: form.badge_label.trim(),
        days_of_week: form.special_date ? [] : form.days_of_week,
        start_time: form.start_time || null,
        end_time: form.end_time || null,
        special_date: form.special_date || null,
        audience: form.audience,
        adjustment_type: form.adjustment_type,
        adjustment_value: Math.round(parsedValue),
        priority: Math.round(parsedPriority),
        active: form.active,
      };
      if (target) return updatePricingRule(target.id, payload);
      return createPricingRule(payload);
    },
    onSuccess: () => {
      toast({ title: isEdit ? "Aturan harga diperbarui" : "Aturan harga dibuat" });
      void qc.invalidateQueries({ queryKey: ["pricing-rules"] });
      onClose();
    },
    onError: (err: unknown) => {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        "Periksa kembali isian aturan harga.";
      toast({ title: "Gagal menyimpan aturan", description: message, tone: "danger" });
    },
  });

  const valueHint =
    form.adjustment_type === "percent_delta"
      ? "Gunakan angka positif untuk markup (25 = +25%) atau negatif untuk diskon (-20 = -20%)."
      : form.adjustment_type === "fixed_delta"
        ? "Selisih nominal Rupiah. Negatif untuk potongan, positif untuk tambahan."
        : "Harga akhir tetap dalam Rupiah yang menggantikan harga dasar resource.";

  return (
    <SidePanel
      open={open}
      onClose={onClose}
      width="w-full sm:w-[540px]"
      title={isEdit ? "Ubah aturan harga" : "Aturan harga baru"}
      description="Aturan dengan prioritas tertinggi yang cocok akan diterapkan pada slot."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={save.isPending}>
            Batal
          </Button>
          <Button
            onClick={() => save.mutate()}
            disabled={!canSubmit || save.isPending}
            loading={save.isPending}
            loadingLabel="Menyimpan"
          >
            {isEdit ? "Simpan perubahan" : "Tambah aturan"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Nama aturan" required>
          <Input
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Peak Hour Malam Weekday"
          />
        </Field>

        <div className="space-y-1.5">
          <Field label="Label badge" hint="Opsional. Ditampilkan di kalender & widget booking.">
            <Input
              value={form.badge_label}
              onChange={(e) => setForm((f) => ({ ...f, badge_label: e.target.value }))}
              placeholder="Peak"
            />
          </Field>
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {BADGE_PRESETS.map((preset) => {
              const selected = form.badge_label === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, badge_label: preset }))}
                  className={clsx(
                    "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11.5px] font-semibold transition-colors",
                    selected
                      ? "border-[var(--chart-1)] bg-promoLight text-indigo-600 dark:bg-promoDark dark:text-periwinkle"
                      : "border-hairline bg-subtle text-inkSecondary hover:text-inkPrimary dark:border-darkHairline dark:bg-darkSubtle dark:text-darkSecondary dark:hover:text-darkInk",
                  )}
                >
                  <IconTag size={11} />
                  {preset}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Scope cabang" hint="Kosongkan untuk semua cabang.">
            <FilterDropdown
              fullWidth
              value={form.site_id}
              onChange={(site_id) =>
                setForm((f) => ({
                  ...f,
                  site_id,
                  resource_id:
                    site_id &&
                    f.resource_id &&
                    !resources.some((r) => r.id === f.resource_id && r.site_id === site_id)
                      ? ""
                      : f.resource_id,
                }))
              }
              options={siteOptions}
              placeholder="Semua cabang"
              icon={<IconBuilding size={14} />}
              ariaLabel="Scope cabang"
            />
          </Field>

          <Field label="Scope resource" hint="Kosongkan untuk semua resource.">
            <FilterDropdown
              fullWidth
              value={form.resource_id}
              onChange={(resource_id) => setForm((f) => ({ ...f, resource_id }))}
              options={resourceOptions}
              placeholder="Semua resource"
              icon={<IconSliders size={14} />}
              ariaLabel="Scope resource"
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Audience">
            <FilterDropdown
              fullWidth
              hideEmptyOption
              value={form.audience}
              onChange={(v) => setForm((f) => ({ ...f, audience: v as PricingAudience }))}
              options={AUDIENCE_OPTIONS}
              placeholder="Pilih audience"
              icon={<IconUsers size={14} />}
              ariaLabel="Audience"
            />
          </Field>

          <Field label="Tipe penyesuaian">
            <FilterDropdown
              fullWidth
              hideEmptyOption
              value={form.adjustment_type}
              onChange={(v) => setForm((f) => ({ ...f, adjustment_type: v as AdjustmentType }))}
              options={ADJUSTMENT_OPTIONS}
              placeholder="Pilih tipe"
              ariaLabel="Tipe penyesuaian"
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field
            label={
              form.adjustment_type === "percent_delta"
                ? "Nilai penyesuaian (%)"
                : form.adjustment_type === "fixed_delta"
                  ? "Selisih nominal (Rp)"
                  : "Harga tetap (Rp)"
            }
            required
            hint={valueHint}
            error={
              form.adjustment_type === "override" && form.adjustment_value !== "" && parsedValue < 0
                ? "Harga tetap tidak boleh negatif."
                : undefined
            }
          >
            <Input
              type="number"
              value={form.adjustment_value}
              onChange={(e) => setForm((f) => ({ ...f, adjustment_value: e.target.value }))}
              placeholder={form.adjustment_type === "percent_delta" ? "25" : "200000"}
            />
          </Field>

          <Field label="Prioritas" hint="Angka lebih besar dievaluasi lebih dulu.">
            <Input
              type="number"
              value={form.priority}
              onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
              placeholder="10"
            />
          </Field>
        </div>

        <Field
          label="Tanggal spesial"
          hint="Opsional. Jika diisi, aturan hanya berlaku pada tanggal tersebut (mengabaikan hari mingguan)."
        >
          <Input
            type="date"
            value={form.special_date}
            onChange={(e) => setForm((f) => ({ ...f, special_date: e.target.value }))}
          />
        </Field>

        {!form.special_date ? (
          <div>
            <span className="mb-1.5 block text-[12px] font-semibold text-inkPrimary dark:text-darkInk">
              Hari berlaku
            </span>
            <div className="flex flex-wrap gap-1.5">
              {DAY_LABELS.map((label, dayIdx) => {
                const active = form.days_of_week.includes(dayIdx);
                return (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleDay(dayIdx)}
                    className={clsx(
                      "h-9 min-w-[46px] rounded-full border px-3 text-[12px] font-semibold transition-colors",
                      active
                        ? "border-inkPrimary bg-inkPrimary text-surface dark:border-darkInk dark:bg-darkInk dark:text-darkCard"
                        : "border-hairline bg-subtle text-inkSecondary hover:text-inkPrimary dark:border-darkHairline dark:bg-darkSubtle dark:text-darkSecondary dark:hover:text-darkInk",
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <span className="mt-1 block text-[12px] text-inkSecondary dark:text-darkSecondary">
              Kosongkan semua hari jika ingin berlaku setiap hari.
            </span>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field
            label="Jam mulai"
            error={
              hasTimePairError && !form.start_time && form.end_time
                ? "Isi jam mulai dan jam selesai."
                : undefined
            }
          >
            <Input
              type="time"
              value={form.start_time}
              onChange={(e) => setForm((f) => ({ ...f, start_time: e.target.value }))}
            />
          </Field>
          <Field
            label="Jam selesai"
            error={
              hasTimePairError && form.start_time && !form.end_time
                ? "Isi jam mulai dan jam selesai."
                : form.start_time && form.end_time && form.start_time >= form.end_time
                  ? "Jam selesai harus lebih besar dari jam mulai."
                  : undefined
            }
          >
            <Input
              type="time"
              value={form.end_time}
              onChange={(e) => setForm((f) => ({ ...f, end_time: e.target.value }))}
            />
          </Field>
        </div>

        <div className="flex items-center justify-between rounded-[16px] border border-hairline bg-subtle px-4 py-3 dark:border-darkHairline dark:bg-darkSubtle">
          <div>
            <div className="text-[13px] font-semibold text-inkPrimary dark:text-darkInk">
              Status aturan aktif
            </div>
            <div className="text-[12px] text-inkSecondary dark:text-darkSecondary">
              Nonaktifkan sementara tanpa menghapus konfigurasi.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={form.active}
            aria-label="Aktifkan aturan harga"
            onClick={() => setForm((f) => ({ ...f, active: !f.active }))}
            className={clsx(
              "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors",
              form.active
                ? "border-sageInk bg-sageInk dark:border-sageInkDark dark:bg-sageInkDark"
                : "border-hairline bg-surface dark:border-darkHairline dark:bg-darkCard",
            )}
          >
            <span
              className={clsx(
                "inline-block h-4 w-4 rounded-full bg-surface shadow-sm transition-transform dark:bg-darkCard",
                form.active ? "translate-x-6" : "translate-x-1",
              )}
            />
          </button>
        </div>
      </div>
    </SidePanel>
  );
}
