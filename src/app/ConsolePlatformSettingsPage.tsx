import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { apiErrorMessage } from "@/features/content/service";
import {
  getPlatformSettings,
  type PlatformSettings,
  updatePlatformSettings,
  uploadPlatformQRIS,
} from "@/features/subscription/service";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { FilterDropdown } from "@/shared/FilterDropdown";
import { Field, Input } from "@/shared/Input";
import { PageHeader } from "@/shared/PageHeader";
import { ErrorState, LoadingState } from "@/shared/States";
import { useToast } from "@/shared/Toast";

export default function ConsolePlatformSettingsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({ queryKey: ["platform-settings"], queryFn: getPlatformSettings });
  const [form, setForm] = React.useState<PlatformSettings | null>(null);

  React.useEffect(() => {
    if (query.data) setForm(query.data);
  }, [query.data]);

  const save = useMutation({
    mutationFn: (data: PlatformSettings) =>
      updatePlatformSettings({
        gateway_enabled_manual: data.gateway_enabled_manual,
        gateway_maintenance_note: data.gateway_maintenance_note,
        trial_enabled: data.trial_enabled,
        trial_duration_days: data.trial_duration_days,
        trial_max_quota: data.trial_max_quota,
        trial_plan_code: data.trial_plan_code,
        bank_name: data.bank_name,
        bank_account_no: data.bank_account_no,
        bank_account_name: data.bank_account_name,
        qris_image_url: data.qris_image_url,
        payment_note: data.payment_note,
        manual_order_expiry_minutes: data.manual_order_expiry_minutes,
      }),
    onSuccess: (updated) => {
      setForm(updated);
      void qc.invalidateQueries({ queryKey: ["platform-settings"] });
      toast({ title: "Tersimpan", description: "Pengaturan platform berhasil diperbarui." });
    },
    onError: (err) => {
      toast({
        title: "Gagal menyimpan",
        description: apiErrorMessage(err, "Periksa kembali isian Anda."),
        tone: "danger",
      });
    },
  });

  const qrisUpload = useMutation({
    mutationFn: uploadPlatformQRIS,
    onSuccess: (updated) => {
      setForm(updated);
      void qc.invalidateQueries({ queryKey: ["platform-settings"] });
      toast({ title: "QRIS terunggah", description: "Gambar QRIS Sesify berhasil diperbarui." });
    },
    onError: (err) => {
      toast({
        title: "Gagal mengunggah QRIS",
        description: apiErrorMessage(err, "Gunakan PNG/JPG/WebP maks 5 MB."),
        tone: "danger",
      });
    },
  });

  if (query.isLoading || (!form && !query.isError)) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Pengaturan Platform"
          description="SSOT Superadmin untuk billing & trial."
        />
        <LoadingState rows={4} />
      </div>
    );
  }

  if (query.isError || !form) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Pengaturan Platform"
          description="SSOT Superadmin untuk billing & trial."
        />
        <ErrorState
          title="Gagal memuat pengaturan platform"
          hint={apiErrorMessage(query.error, "Coba muat ulang halaman.")}
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  const remaining = Math.max(0, form.trial_max_quota - form.trial_used_count);
  const pct =
    form.trial_max_quota > 0
      ? Math.min(100, Math.round((form.trial_used_count / form.trial_max_quota) * 100))
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengaturan Platform"
        description="SSOT Superadmin untuk status payment gateway otomatis, kuota trial gratis akun baru, dan rekening transfer manual Sesify."
        actions={
          <Button disabled={save.isPending} onClick={() => save.mutate(form)}>
            {save.isPending ? "Menyimpan…" : "Simpan Pengaturan"}
          </Button>
        }
      />

      {/* Card 1: Payment Gateway Toggle (Manual Maintenance) */}
      <Card className="space-y-4 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-fg">
                Payment Gateway Otomatis (payment-api)
              </h2>
              <Badge tone={form.gateway_enabled_manual ? "ok" : "danger"}>
                {form.gateway_enabled_manual ? "Aktif" : "Gangguan / Maintenance"}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted">
              Jika dinonaktifkan manual (atau health check payment-api gagal), opsi otomatis di
              Billing Portal owner otomatis disabled dengan status &ldquo;Gangguan /
              Maintenance&rdquo;.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={form.gateway_enabled_manual}
              onChange={(e) =>
                setForm((f) => (f ? { ...f, gateway_enabled_manual: e.target.checked } : f))
              }
            />
            <span>
              {form.gateway_enabled_manual ? "Gateway Aktif" : "Nonaktifkan (Maintenance)"}
            </span>
          </label>
        </div>

        <Field
          label="Catatan maintenance (opsional)"
          hint="Ditampilkan pada badge opsi otomatis saat dinonaktifkan."
        >
          <Input
            value={form.gateway_maintenance_note}
            placeholder="Gangguan / Maintenance"
            onChange={(e) =>
              setForm((f) => (f ? { ...f, gateway_maintenance_note: e.target.value } : f))
            }
          />
        </Field>
      </Card>

      {/* Card 2: Controlled Free Trial */}
      <Card className="space-y-5 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-fg">Program Trial Gratis (Akun Baru)</h2>
            <p className="mt-1 text-xs text-muted">
              Opsi trial otomatis hilang dari registrasi jika dimatikan atau kuota sudah habis.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={form.trial_enabled}
              onChange={(e) => setForm((f) => (f ? { ...f, trial_enabled: e.target.checked } : f))}
            />
            <span>{form.trial_enabled ? "Aktif" : "Nonaktif"}</span>
          </label>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-muted">
            <span>Kuota terpakai</span>
            <strong className="tabular-nums text-fg">
              {form.trial_used_count} / {form.trial_max_quota} tenant (sisa {remaining} slot)
            </strong>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-hairline">
            <div
              className="h-full rounded-full bg-accent transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field label="Durasi trial (hari)" hint="90 hari = 3 bulan.">
            <Input
              type="number"
              min={1}
              value={form.trial_duration_days}
              onChange={(e) =>
                setForm((f) =>
                  f ? { ...f, trial_duration_days: Math.max(1, Number(e.target.value) || 1) } : f,
                )
              }
            />
          </Field>
          <Field label="Maksimum kuota tenant">
            <Input
              type="number"
              min={0}
              value={form.trial_max_quota}
              onChange={(e) =>
                setForm((f) =>
                  f ? { ...f, trial_max_quota: Math.max(0, Number(e.target.value) || 0) } : f,
                )
              }
            />
          </Field>
          <Field label="Paket yang dibuka saat trial">
            <FilterDropdown
              value={form.trial_plan_code}
              placeholder="Pilih paket"
              hideEmptyOption
              onChange={(v) => setForm((f) => (f ? { ...f, trial_plan_code: v } : f))}
              options={[
                { value: "basic", label: "Basic" },
                { value: "pro", label: "Pro" },
                { value: "business", label: "Business" },
              ]}
            />
          </Field>
        </div>
      </Card>

      {/* Card 3: Manual Bank / QRIS Destination */}
      <Card className="space-y-5 p-6">
        <div>
          <h2 className="text-base font-bold text-fg">Rekening &amp; QRIS Pembayaran Langganan</h2>
          <p className="mt-1 text-xs text-muted">
            Ditampilkan kepada owner pada metode Transfer Manual di Billing Portal.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field label="Nama bank">
            <Input
              value={form.bank_name}
              placeholder="BCA"
              onChange={(e) => setForm((f) => (f ? { ...f, bank_name: e.target.value } : f))}
            />
          </Field>
          <Field label="Nomor rekening">
            <Input
              value={form.bank_account_no}
              placeholder="8690 2418 55"
              onChange={(e) => setForm((f) => (f ? { ...f, bank_account_no: e.target.value } : f))}
            />
          </Field>
          <Field label="Atas nama">
            <Input
              value={form.bank_account_name}
              placeholder="PT Sesify Teknologi"
              onChange={(e) =>
                setForm((f) => (f ? { ...f, bank_account_name: e.target.value } : f))
              }
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Batas waktu order manual (menit)" hint="Rekomendasi: 30–60 menit.">
            <Input
              type="number"
              min={15}
              max={1440}
              value={form.manual_order_expiry_minutes}
              onChange={(e) =>
                setForm((f) =>
                  f
                    ? {
                        ...f,
                        manual_order_expiry_minutes: Math.max(15, Number(e.target.value) || 60),
                      }
                    : f,
                )
              }
            />
          </Field>
          <Field label="Catatan instruksi">
            <Input
              value={form.payment_note}
              placeholder="Sertakan kode order pada berita transfer."
              onChange={(e) => setForm((f) => (f ? { ...f, payment_note: e.target.value } : f))}
            />
          </Field>
        </div>

        <Field label="Gambar QRIS Sesify (opsional)" hint="Diunggah langsung ke Crabvault.">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-hairline bg-bg px-6 py-8 text-center transition hover:border-accent/60">
            {form.qris_image_url ? (
              <img
                src={form.qris_image_url}
                alt="QRIS Sesify"
                className="h-32 w-32 rounded-xl object-contain"
              />
            ) : (
              <span className="text-xs text-muted">
                {qrisUpload.isPending
                  ? "Mengunggah…"
                  : "Klik untuk pilih gambar QRIS (PNG/JPG/WebP)"}
              </span>
            )}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              disabled={qrisUpload.isPending}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) qrisUpload.mutate(file);
              }}
            />
          </label>
        </Field>
      </Card>
    </div>
  );
}
