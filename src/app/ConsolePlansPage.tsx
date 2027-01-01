import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { apiErrorMessage } from "@/features/content/service";
import { createPlan, listPlans, type PlanConsole, updatePlan } from "@/features/plan/service";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable } from "@/shared/DataTable";
import { Field, Input, Textarea } from "@/shared/Input";
import { IconEdit, IconPackage, IconPlus } from "@/shared/icons";
import { ListCard } from "@/shared/ListCard";
import { PageHeader } from "@/shared/PageHeader";
import { SidePanel } from "@/shared/SidePanel";
import { useToast } from "@/shared/Toast";
import type { ViewMode } from "@/shared/ViewToggle";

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
  const [view, setView] = React.useState<ViewMode>("grid");
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("");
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
  const filtered = plans.filter((plan) => {
    const matchesSearch = [plan.name, plan.code, plan.description].some((value) =>
      value.toLowerCase().includes(search.trim().toLowerCase()),
    );
    return matchesSearch && (!status || (status === "active" ? plan.is_active : !plan.is_active));
  });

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

      <Card>
        <Card.Body className="p-0">
          <DataTable<PlanConsole>
            rows={filtered}
            getRowId={(plan) => plan.code}
            isLoading={query.isLoading}
            error={query.isError}
            errorDetail={query.error}
            onRetry={() => void query.refetch()}
            search={{
              value: search,
              onChange: setSearch,
              placeholder: "Cari nama, kode, atau deskripsi…",
              ariaLabel: "Cari paket",
            }}
            filters={[
              {
                kind: "dropdown",
                ariaLabel: "Filter status paket",
                placeholder: "Semua status",
                value: status,
                onChange: setStatus,
                options: [
                  { value: "active", label: "Aktif" },
                  { value: "inactive", label: "Nonaktif" },
                ],
              },
            ]}
            onReset={
              search.trim() || status
                ? () => {
                    setSearch("");
                    setStatus("");
                  }
                : undefined
            }
            view={{ value: view, onChange: setView }}
            columns={[
              { key: "name", header: "Paket", cell: (plan) => plan.name },
              {
                key: "code",
                header: "Kode",
                cell: (plan) => <span className="font-mono text-xs">{plan.code}</span>,
              },
              {
                key: "price",
                header: "Harga bulanan",
                cell: (plan) => (plan.is_custom ? "Custom" : formatRupiah(plan.price_monthly)),
              },
              {
                key: "annual",
                header: "Tahunan / bln",
                cell: (plan) => (plan.is_custom ? "—" : formatRupiah(plan.price_annual)),
              },
              {
                key: "status",
                header: "Status",
                cell: (plan) => (
                  <Badge tone={plan.is_active ? "ok" : "danger"}>
                    {plan.is_active ? "Aktif" : "Nonaktif"}
                  </Badge>
                ),
              },
            ]}
            onRowClick={openEdit}
            actions={(plan) => [
              { label: "Ubah paket", icon: <IconEdit size={14} />, onClick: () => openEdit(plan) },
            ]}
            grid={{
              render: (plan) => (
                <ListCard
                  title={plan.name}
                  subtitle={plan.description || "Tanpa deskripsi"}
                  description={
                    <>
                      <span className="block font-mono">{plan.code}</span>
                      <span className="mt-2 block font-semibold text-inkPrimary dark:text-darkInk">
                        {plan.is_custom ? "Custom" : `${formatRupiah(plan.price_monthly)} /bln`}
                      </span>
                      {!plan.is_custom && (
                        <span className="mt-1 block">
                          Tahunan: {formatRupiah(plan.price_annual)}/bln
                          {annualSaving(plan.price_monthly, plan.price_annual) > 0
                            ? ` · Hemat ${formatRupiah(annualSaving(plan.price_monthly, plan.price_annual))}/thn`
                            : ""}
                        </span>
                      )}
                      <span className="mt-2 block">
                        Urutan: {plan.sort_order}
                        {plan.cta_label ? ` · CTA: ${plan.cta_label}` : ""}
                      </span>
                      {plan.features.slice(0, 6).map((feature) => (
                        <span key={feature} className="mt-1 block">
                          • {feature}
                        </span>
                      ))}
                      {plan.features.length > 6 && (
                        <span className="mt-1 block">
                          +{plan.features.length - 6} fitur lainnya
                        </span>
                      )}
                    </>
                  }
                  badge={
                    <span className="flex flex-wrap gap-2">
                      <Badge tone={plan.is_active ? "ok" : "danger"}>
                        {plan.is_active ? "Aktif" : "Nonaktif"}
                      </Badge>
                      {plan.is_featured && <Badge tone="info">Populer</Badge>}
                    </span>
                  }
                  onClick={() => openEdit(plan)}
                  actions={[
                    {
                      label: "Ubah paket",
                      icon: <IconEdit size={14} />,
                      onClick: () => openEdit(plan),
                    },
                  ]}
                />
              ),
            }}
            empty={{
              icon: <IconPackage />,
              title: plans.length ? "Tidak ada paket yang cocok" : "Belum ada paket",
              hint: plans.length
                ? "Ubah pencarian atau filter."
                : "Tambahkan paket langganan pertama agar muncul di halaman pricing.",
              action: !plans.length ? (
                <Button onClick={openCreate}>Tambah Paket</Button>
              ) : undefined,
            }}
          />
        </Card.Body>
      </Card>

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

          <fieldset className="space-y-1">
            <legend className="mb-1.5 text-[12px] font-semibold text-inkPrimary dark:text-darkInk">
              Pengaturan paket
            </legend>
            <label className="flex cursor-pointer items-center gap-3 rounded-[12px] px-3 py-2.5 text-[13px] text-inkPrimary hover:bg-subtle dark:text-darkInk dark:hover:bg-darkSubtle">
              <input
                type="checkbox"
                checked={form.is_custom}
                onChange={(e) => setForm((f) => ({ ...f, is_custom: e.target.checked }))}
              />
              Harga Custom (contoh: Enterprise)
            </label>
            <label className="flex cursor-pointer items-center gap-3 rounded-[12px] px-3 py-2.5 text-[13px] text-inkPrimary hover:bg-subtle dark:text-darkInk dark:hover:bg-darkSubtle">
              <input
                type="checkbox"
                checked={form.is_featured}
                onChange={(e) => setForm((f) => ({ ...f, is_featured: e.target.checked }))}
              />
              Tandai Paling Populer
            </label>
            <label className="flex cursor-pointer items-center gap-3 rounded-[12px] px-3 py-2.5 text-[13px] text-inkPrimary hover:bg-subtle dark:text-darkInk dark:hover:bg-darkSubtle">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
              />
              Aktif (tampil di halaman pricing website)
            </label>
          </fieldset>
        </div>
      </SidePanel>
    </div>
  );
}
