import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { apiErrorMessage } from "@/features/content/service";
import { createPlan, listPlans, type PlanConsole, updatePlan } from "@/features/plan/service";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { Field, Input, Textarea } from "@/shared/Input";
import { IconCheck, IconEdit, IconPackage, IconPlus } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { SidePanel } from "@/shared/SidePanel";
import { EmptyState, ErrorState, LoadingState } from "@/shared/States";
import { useToast } from "@/shared/Toast";

interface PlanForm {
  code: string;
  name: string;
  description: string;
  price_monthly: number;
  price_annual: number;
  is_custom: boolean;
  is_featured: boolean;
  cta_label: string;
  featuresText: string;
  sort_order: number;
  is_active: boolean;
}

const EMPTY_FORM: PlanForm = {
  code: "",
  name: "",
  description: "",
  price_monthly: 0,
  price_annual: 0,
  is_custom: false,
  is_featured: false,
  cta_label: "",
  featuresText: "",
  sort_order: 50,
  is_active: true,
};

function formatRupiah(amount: number): string {
  return `Rp${new Intl.NumberFormat("id-ID").format(amount)}`;
}

function annualSaving(monthly: number, annual: number): number {
  return Math.max(0, (monthly - annual) * 12);
}

function toFeatures(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function formFromPlan(plan: PlanConsole): PlanForm {
  return {
    code: plan.code,
    name: plan.name,
    description: plan.description,
    price_monthly: plan.price_monthly,
    price_annual: plan.price_annual,
    is_custom: plan.is_custom,
    is_featured: plan.is_featured,
    cta_label: plan.cta_label,
    featuresText: plan.features.join("\n"),
    sort_order: plan.sort_order,
    is_active: plan.is_active,
  };
}

export default function ConsolePlansPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({ queryKey: ["console-plans"], queryFn: listPlans });
  const [panelOpen, setPanelOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<PlanConsole | null>(null);
  const [form, setForm] = React.useState<PlanForm>(EMPTY_FORM);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setPanelOpen(true);
  }

  function openEdit(plan: PlanConsole) {
    setEditing(plan);
    setForm(formFromPlan(plan));
    setPanelOpen(true);
  }

  const save = useMutation({
    mutationFn: async () => {
      const base = {
        name: form.name.trim(),
        description: form.description.trim(),
        price_monthly: form.is_custom ? 0 : Math.max(0, Math.trunc(form.price_monthly || 0)),
        price_annual: form.is_custom ? 0 : Math.max(0, Math.trunc(form.price_annual || 0)),
        is_custom: form.is_custom,
        is_featured: form.is_featured,
        cta_label: form.cta_label.trim(),
        features: toFeatures(form.featuresText),
        sort_order: Math.max(0, Math.trunc(form.sort_order || 0)),
        is_active: form.is_active,
      };
      if (editing) {
        return updatePlan(editing.code, base);
      }
      return createPlan({ ...base, code: form.code.trim().toLowerCase() });
    },
    onSuccess: () => {
      toast({ title: editing ? "Paket diperbarui" : "Paket ditambahkan" });
      setPanelOpen(false);
      void qc.invalidateQueries({ queryKey: ["console-plans"] });
    },
    onError: (err) => {
      toast({
        title: editing ? "Gagal memperbarui paket" : "Gagal menambah paket",
        description: apiErrorMessage(err, "Periksa kembali data paket."),
        tone: "danger",
      });
    },
  });

  const plans = query.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Paket & Harga"
        description="Kelola master paket langganan Sesify yang tampil di halaman pricing website."
        actions={
          <Button type="button" onClick={openCreate}>
            <IconPlus className="h-4 w-4" />
            Tambah Paket
          </Button>
        }
      />

      {query.isLoading ? (
        <LoadingState rows={4} />
      ) : query.isError ? (
        <ErrorState
          error={query.error}
          title="Gagal memuat paket"
          hint={apiErrorMessage(query.error, "Coba muat ulang halaman.")}
          onRetry={() => void query.refetch()}
        />
      ) : plans.length === 0 ? (
        <EmptyState
          icon={<IconPackage />}
          title="Belum ada paket"
          hint="Tambahkan paket langganan pertama agar muncul di halaman pricing."
          action={
            <Button type="button" onClick={openCreate}>
              Tambah Paket
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan) => {
            const saving = !plan.is_custom
              ? annualSaving(plan.price_monthly, plan.price_annual)
              : 0;
            return (
              <Card key={plan.code} className="flex flex-col justify-between gap-5 p-5">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-ink">{plan.name}</h3>
                      <p className="text-xs font-mono text-ink-muted">{plan.code}</p>
                    </div>
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {plan.is_featured && <Badge tone="info">Populer</Badge>}
                      <Badge tone={plan.is_active ? "ok" : "danger"}>
                        {plan.is_active ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-ink-muted">
                    {plan.description || "—"}
                  </p>

                  <div className="space-y-1 border-t border-line pt-3">
                    {plan.is_custom ? (
                      <p className="text-2xl font-bold text-ink">Custom</p>
                    ) : (
                      <>
                        <p className="text-2xl font-bold tabular-nums text-ink">
                          {formatRupiah(plan.price_monthly)}
                          <span className="text-xs font-normal text-ink-muted"> /bln</span>
                        </p>
                        <p className="text-xs tabular-nums text-ink-muted">
                          Tahunan: {formatRupiah(plan.price_annual)}/bln
                          {saving > 0 ? ` · Hemat ${formatRupiah(saving)}/thn` : ""}
                        </p>
                      </>
                    )}
                    <p className="text-xs text-ink-muted">
                      Urutan: <span className="font-mono text-ink">{plan.sort_order}</span>
                      {plan.cta_label ? ` · CTA: ${plan.cta_label}` : ""}
                    </p>
                  </div>

                  <ul className="space-y-1.5 border-t border-line pt-3 text-xs text-ink-muted">
                    {plan.features.slice(0, 6).map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <IconCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                        <span>{feat}</span>
                      </li>
                    ))}
                    {plan.features.length > 6 && (
                      <li className="text-[11px] text-ink-muted">
                        +{plan.features.length - 6} fitur lainnya
                      </li>
                    )}
                  </ul>
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  onClick={() => openEdit(plan)}
                >
                  <IconEdit className="h-4 w-4" />
                  Edit Paket
                </Button>
              </Card>
            );
          })}
        </div>
      )}

      <SidePanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        title={editing ? `Edit Paket · ${editing.name}` : "Tambah Paket"}
        description={
          editing
            ? "Perubahan harga berlaku untuk pendaftar baru & halaman pricing website."
            : "Buat paket langganan baru. Kode paket bersifat tetap setelah disimpan."
        }
        footer={
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setPanelOpen(false)}>
              Batal
            </Button>
            <Button
              type="button"
              loading={save.isPending}
              loadingLabel="Menyimpan paket"
              disabled={!form.name.trim() || (!editing && !form.code.trim())}
              onClick={() => save.mutate()}
            >
              Simpan
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Field
            label="Kode paket"
            hint={
              editing
                ? "Dikunci agar referensi tenant dan template tetap aman."
                : "Huruf kecil, angka, atau tanda hubung (contoh: starter, pro-plus)."
            }
          >
            <Input
              value={form.code}
              disabled={Boolean(editing)}
              placeholder="starter"
              onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
            />
          </Field>

          <Field label="Nama paket">
            <Input
              value={form.name}
              placeholder="Pro"
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </Field>

          <Field label="Deskripsi singkat">
            <Textarea
              rows={2}
              value={form.description}
              placeholder="Hingga 5 cabang, template terbuka & pembayaran otomatis."
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Harga bulanan (IDR)">
              <Input
                type="number"
                min={0}
                disabled={form.is_custom}
                value={form.is_custom ? 0 : form.price_monthly}
                onChange={(e) =>
                  setForm((f) => ({ ...f, price_monthly: Number(e.target.value) || 0 }))
                }
              />
            </Field>
            <Field label="Harga tahunan /bln (IDR)">
              <Input
                type="number"
                min={0}
                disabled={form.is_custom}
                value={form.is_custom ? 0 : form.price_annual}
                onChange={(e) =>
                  setForm((f) => ({ ...f, price_annual: Number(e.target.value) || 0 }))
                }
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Label tombol CTA">
              <Input
                value={form.cta_label}
                placeholder="Pilih Pro"
                onChange={(e) => setForm((f) => ({ ...f, cta_label: e.target.value }))}
              />
            </Field>
            <Field label="Urutan tampil">
              <Input
                type="number"
                min={0}
                value={form.sort_order}
                onChange={(e) =>
                  setForm((f) => ({ ...f, sort_order: Number(e.target.value) || 0 }))
                }
              />
            </Field>
          </div>

          <Field label="Daftar fitur" hint="Satu baris untuk satu fitur.">
            <Textarea
              rows={7}
              value={form.featuresText}
              placeholder={"1 cabang / 1 situs booking\nKalender anti-bentrok & input WA"}
              onChange={(e) => setForm((f) => ({ ...f, featuresText: e.target.value }))}
            />
          </Field>

          <div className="space-y-2 rounded-xl border border-line p-3 text-sm">
            <label className="flex items-center gap-2 text-ink">
              <input
                type="checkbox"
                checked={form.is_custom}
                onChange={(e) => setForm((f) => ({ ...f, is_custom: e.target.checked }))}
              />
              Harga Custom (contoh: Enterprise)
            </label>
            <label className="flex items-center gap-2 text-ink">
              <input
                type="checkbox"
                checked={form.is_featured}
                onChange={(e) => setForm((f) => ({ ...f, is_featured: e.target.checked }))}
              />
              Tandai Paling Populer
            </label>
            <label className="flex items-center gap-2 text-ink">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
              />
              Aktif (tampil di halaman pricing website)
            </label>
          </div>
        </div>
      </SidePanel>
    </div>
  );
}
