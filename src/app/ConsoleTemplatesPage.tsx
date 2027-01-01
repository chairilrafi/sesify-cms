import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { apiErrorMessage } from "@/features/content/service";
import {
  listTemplates,
  PLAN_LABEL,
  type Plan,
  planLabel,
  TEMPLATE_PLANS,
  type TemplateConsole,
  updateTemplate,
  uploadTemplateThumbnail,
} from "@/features/template/service";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable } from "@/shared/DataTable";
import type { FilterDropdownOption } from "@/shared/FilterDropdown";
import { DropArea } from "@/shared/ImageDropzone";
import { Field, Input, Textarea } from "@/shared/Input";
import { IconEdit, IconGrid, IconImage, IconTag } from "@/shared/icons";
import { ListCard } from "@/shared/ListCard";
import { PageHeader } from "@/shared/PageHeader";
import { SidePanel } from "@/shared/SidePanel";
import { useToast } from "@/shared/Toast";
import type { ViewMode } from "@/shared/ViewToggle";

const MAX_THUMB_BYTES = 2 * 1024 * 1024;

type StatusFilter = "" | "active" | "inactive";

const STATUS_OPTIONS: FilterDropdownOption[] = [
  { value: "active", label: "Aktif", dotColor: "var(--status-ok-fg)" },
  { value: "inactive", label: "Nonaktif", dotColor: "var(--status-danger-fg)" },
];

const PLAN_OPTIONS: FilterDropdownOption[] = TEMPLATE_PLANS.map((p) => ({
  value: p,
  label: PLAN_LABEL[p],
}));

function thumbnailError(file: File): string | null {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    return "Format tidak didukung. Pakai JPG, PNG, atau WebP.";
  }
  if (file.size > MAX_THUMB_BYTES) {
    return `Ukuran ${(file.size / 1024 / 1024).toFixed(1)} MB melebihi batas 2 MB.`;
  }
  if (file.size === 0) return "Berkas kosong.";
  return null;
}

interface EditForm {
  title: string;
  description: string;
  plans: Plan[];
  sort_order: number;
  is_active: boolean;
}

export default function ConsoleTemplatesPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({ queryKey: ["console-templates"], queryFn: listTemplates });
  const [editing, setEditing] = React.useState<TemplateConsole | null>(null);
  const [form, setForm] = React.useState<EditForm | null>(null);
  const [thumbError, setThumbError] = React.useState<string | null>(null);
  const [view, setView] = React.useState<ViewMode>("grid");
  const [q, setQ] = React.useState("");
  const [planFilter, setPlanFilter] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("");

  function openEdit(t: TemplateConsole) {
    setEditing(t);
    setForm({
      title: t.title,
      description: t.description,
      plans: TEMPLATE_PLANS.filter((p) => t.plans.includes(p)),
      sort_order: t.sort_order,
      is_active: t.is_active,
    });
    setThumbError(null);
  }

  const save = useMutation({
    mutationFn: async () => {
      if (!editing || !form) return;
      await updateTemplate(editing.id, {
        title: form.title.trim(),
        description: form.description,
        plans: TEMPLATE_PLANS.filter((p) => form.plans.includes(p)),
        sort_order: Number.isFinite(form.sort_order) ? Math.max(0, Math.trunc(form.sort_order)) : 0,
        is_active: form.is_active,
      });
    },
    onSuccess: () => {
      toast({ title: "Template diperbarui" });
      setEditing(null);
      void qc.invalidateQueries({ queryKey: ["console-templates"] });
    },
    onError: (err) => {
      toast({
        title: "Gagal memperbarui template",
        description: apiErrorMessage(err, "Coba lagi."),
        tone: "danger",
      });
    },
  });

  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (!editing) return null;
      return uploadTemplateThumbnail(editing.id, file);
    },
    onSuccess: (updated) => {
      if (updated) {
        setEditing(updated);
        toast({ title: "Thumbnail diperbarui" });
      }
      void qc.invalidateQueries({ queryKey: ["console-templates"] });
    },
    onError: (err) => {
      setThumbError(apiErrorMessage(err, "Gagal mengunggah thumbnail"));
    },
  });

  function handleFile(files: File[]) {
    const file = files[0];
    if (!file) return;
    const bad = thumbnailError(file);
    if (bad) {
      setThumbError(bad);
      return;
    }
    setThumbError(null);
    upload.mutate(file);
  }

  const items = query.data ?? [];
  const needle = q.trim().toLowerCase();
  const filtered = items.filter((t) => {
    if (needle && ![t.title, t.id, t.description].some((v) => v.toLowerCase().includes(needle))) {
      return false;
    }
    if (planFilter && !t.plans.includes(planFilter as Plan)) return false;
    if (statusFilter === "active" && !t.is_active) return false;
    if (statusFilter === "inactive" && t.is_active) return false;
    return true;
  });
  const hasFilters = Boolean(q.trim() || planFilter || statusFilter);
  function resetFilters() {
    setQ("");
    setPlanFilter("");
    setStatusFilter("");
  }
  const plansValid = (form?.plans.length ?? 0) > 0;
  const canSave = Boolean(form?.title.trim()) && plansValid && !save.isPending;

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Template"
        description="Kelola katalog tema landing: judul, deskripsi, thumbnail, urutan, dan paket yang boleh memakainya."
      />

      <Card>
        <Card.Body className="p-0">
          <DataTable<TemplateConsole>
            rows={filtered}
            getRowId={(t) => t.id}
            isLoading={query.isLoading}
            error={query.isError}
            errorDetail={query.error}
            onRetry={() => void query.refetch()}
            search={{
              value: q,
              onChange: setQ,
              placeholder: "Cari judul, id, atau deskripsi…",
              ariaLabel: "Cari template",
            }}
            filters={[
              {
                kind: "dropdown",
                ariaLabel: "Filter paket template",
                placeholder: "Semua paket",
                icon: <IconTag size={13} />,
                value: planFilter,
                onChange: setPlanFilter,
                options: PLAN_OPTIONS,
              },
              {
                kind: "dropdown",
                ariaLabel: "Filter status template",
                placeholder: "Semua status",
                icon: <IconGrid size={13} />,
                value: statusFilter,
                onChange: (v) => setStatusFilter(v as StatusFilter),
                options: STATUS_OPTIONS,
              },
            ]}
            onReset={hasFilters ? resetFilters : undefined}
            view={{ value: view, onChange: setView }}
            columns={[
              {
                key: "title",
                header: "Template",
                cell: (t) => (
                  <span className="flex items-center gap-2.5">
                    <img
                      src={t.thumbnail_url}
                      alt=""
                      className="h-8 w-11 rounded-md object-cover"
                    />
                    <span>{t.title}</span>
                  </span>
                ),
              },
              {
                key: "id",
                header: "ID",
                cell: (t) => <span className="font-mono text-xs">{t.id}</span>,
              },
              { key: "plans", header: "Paket", cell: (t) => t.plans.map(planLabel).join(", ") },
              { key: "order", header: "Urutan", cell: (t) => t.sort_order },
              {
                key: "status",
                header: "Status",
                cell: (t) => (
                  <Badge tone={t.is_active ? "ok" : "danger"}>
                    {t.is_active ? "Aktif" : "Nonaktif"}
                  </Badge>
                ),
              },
            ]}
            onRowClick={openEdit}
            actions={(t) => [
              { label: "Ubah template", icon: <IconEdit size={14} />, onClick: () => openEdit(t) },
            ]}
            grid={{
              render: (t) => (
                <ListCard
                  title={t.title}
                  subtitle={t.description || "Tanpa deskripsi."}
                  media={
                    <img
                      src={t.thumbnail_url}
                      alt={`Thumbnail ${t.title}`}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  }
                  description={
                    <>
                      <span className="font-mono">{t.id}</span> · Urutan {t.sort_order}
                      <span className="mt-1 block">Paket: {t.plans.map(planLabel).join(", ")}</span>
                    </>
                  }
                  badge={
                    <span className="flex flex-wrap gap-2">
                      <Badge tone={t.is_active ? "ok" : "danger"}>
                        {t.is_active ? "Aktif" : "Nonaktif"}
                      </Badge>
                      {t.thumbnail_is_default && (
                        <Badge tone="neutral" dot={false}>
                          Default
                        </Badge>
                      )}
                    </span>
                  }
                  onClick={() => openEdit(t)}
                  actions={[
                    {
                      label: "Ubah template",
                      icon: <IconEdit size={14} />,
                      onClick: () => openEdit(t),
                    },
                  ]}
                />
              ),
            }}
            empty={{
              icon: <IconGrid size={16} />,
              title: items.length ? "Tidak ada template yang cocok" : "Belum ada template",
              hint: items.length
                ? "Ubah kata kunci atau reset filter."
                : "Katalog template dimuat dari API console.",
            }}
          />
        </Card.Body>
      </Card>

      <SidePanel
        open={editing !== null}
        onClose={() => setEditing(null)}
        width="w-full sm:w-[480px]"
        title="Ubah template"
        description={editing?.id}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)} disabled={save.isPending}>
              Batal
            </Button>
            <Button
              onClick={() => save.mutate()}
              loading={save.isPending}
              loadingLabel="Menyimpan template"
              disabled={!canSave}
            >
              Simpan
            </Button>
          </>
        }
      >
        {editing && form ? (
          <div className="flex flex-col gap-3.5">
            <div>
              <span className="mb-1.5 block text-[12px] font-semibold text-inkPrimary dark:text-darkInk">
                Thumbnail
              </span>
              <div className="relative mb-2 aspect-[16/10] w-full overflow-hidden rounded-[14px] border border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle">
                <img
                  src={editing.thumbnail_url}
                  alt={`Thumbnail ${editing.title}`}
                  className="h-full w-full object-cover"
                />
              </div>
              <DropArea
                compact
                onFiles={handleFile}
                disabled={upload.isPending}
                hint={upload.isPending ? "Mengunggah…" : "JPG · PNG · WebP, maks 2 MB"}
              />
              {thumbError ? <p className="mt-1.5 text-xs text-danger">{thumbError}</p> : null}
            </div>

            <Field label="Judul" required>
              <Input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Sporty"
              />
            </Field>

            <Field label="Deskripsi">
              <Textarea
                className="min-h-[72px]"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Tegas dan energik untuk padel, futsal, dan sport club."
              />
            </Field>

            <fieldset className="flex flex-col gap-1.5">
              <legend className="mb-1.5 text-[12px] font-semibold text-inkPrimary dark:text-darkInk">
                Paket yang boleh memakai
              </legend>
              <div className="grid grid-cols-2 gap-2">
                {TEMPLATE_PLANS.map((p) => {
                  const checked = form.plans.includes(p);
                  return (
                    <label
                      key={p}
                      className="flex cursor-pointer items-center gap-2 rounded-[12px] border border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle px-3 py-2 text-[13px] text-inkPrimary dark:text-darkInk"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setForm({
                            ...form,
                            plans: checked ? form.plans.filter((x) => x !== p) : [...form.plans, p],
                          })
                        }
                      />
                      {PLAN_LABEL[p]}
                    </label>
                  );
                })}
              </div>
              {!plansValid ? (
                <p className="mt-1 text-xs text-danger">Pilih minimal satu paket.</p>
              ) : (
                <p className="mt-1 text-[11.5px] text-inkSecondary dark:text-darkSecondary">
                  Plan Trial selalu boleh memakai template aktif.
                </p>
              )}
            </fieldset>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Urutan" hint="Kecil tampil lebih dulu.">
                <Input
                  type="number"
                  min={0}
                  value={form.sort_order}
                  onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })}
                />
              </Field>
              <div className="flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-inkPrimary dark:text-darkInk">
                  Status
                </span>
                <label className="flex h-[42px] cursor-pointer items-center gap-2 rounded-[14px] border border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle px-3.5 text-[13px] text-inkPrimary dark:text-darkInk">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  />
                  Aktif
                </label>
              </div>
            </div>

            <p className="flex items-start gap-1.5 rounded-[10px] border border-hairline dark:border-darkHairline bg-canvas/60 dark:bg-darkCanvas/60 px-3 py-2 text-[12px] leading-relaxed text-inkSecondary dark:text-darkSecondary">
              <span className="mt-0.5 shrink-0 text-inkMuted dark:text-darkSecondary">
                <IconImage size={13} />
              </span>
              Tenant yang sudah memakai template ini tetap aman (grandfather) walau dinonaktifkan
              atau dicabut dari paketnya.
            </p>
          </div>
        ) : null}
      </SidePanel>
    </div>
  );
}
