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
import { FilterDropdown, type FilterDropdownOption } from "@/shared/FilterDropdown";
import { DropArea } from "@/shared/ImageDropzone";
import { Field, Input, Textarea } from "@/shared/Input";
import { IconEdit, IconGrid, IconImage, IconTag } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { SearchInput } from "@/shared/SearchInput";
import { SidePanel } from "@/shared/SidePanel";
import { EmptyState, ErrorState, LoadingState } from "@/shared/States";
import { useToast } from "@/shared/Toast";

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

      {query.isLoading ? (
        <LoadingState rows={4} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<IconGrid size={16} />}
          title="Belum ada template"
          hint="Katalog template dimuat dari API console. Tambahkan lewat migrasi/seed API."
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder="Cari judul, id, atau deskripsi…"
              ariaLabel="Cari template"
              className="w-full sm:w-72"
            />
            <FilterDropdown
              ariaLabel="Filter paket template"
              placeholder="Semua paket"
              icon={<IconTag size={13} />}
              value={planFilter}
              onChange={setPlanFilter}
              options={PLAN_OPTIONS}
            />
            <FilterDropdown
              ariaLabel="Filter status template"
              placeholder="Semua status"
              icon={<IconGrid size={13} />}
              value={statusFilter}
              onChange={(v) => setStatusFilter(v as StatusFilter)}
              options={STATUS_OPTIONS}
            />
            {hasFilters ? (
              <Button size="xs" variant="ghost" onClick={resetFilters}>
                Reset
              </Button>
            ) : null}
            <span className="ml-auto font-tabular text-[12px] text-inkSecondary dark:text-darkSecondary">
              {filtered.length} / {items.length} template
            </span>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={<IconGrid size={16} />}
              title="Tidak ada template yang cocok"
              hint="Ubah kata kunci atau reset filter."
              action={
                <Button size="xs" variant="secondary" onClick={resetFilters}>
                  Reset filter
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((t) => (
                <Card key={t.id} className="flex flex-col gap-3 !p-4">
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[14px] border border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle">
                    <img
                      src={t.thumbnail_url}
                      alt={`Thumbnail ${t.title}`}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                    {t.thumbnail_is_default ? (
                      <span className="absolute left-2 top-2">
                        <Badge tone="neutral" dot={false}>
                          Default
                        </Badge>
                      </span>
                    ) : null}
                    {!t.is_active ? (
                      <span className="absolute right-2 top-2">
                        <Badge tone="danger">Nonaktif</Badge>
                      </span>
                    ) : null}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-bold text-inkPrimary dark:text-darkInk">
                      {t.title}
                    </p>
                    <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-inkSecondary dark:text-darkSecondary">
                      {t.description || "Tanpa deskripsi."}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {t.plans.map((p) => (
                      <Badge key={p} tone="info" dot={false}>
                        {planLabel(p)}
                      </Badge>
                    ))}
                    <span className="ml-auto font-tabular text-[11px] text-inkSecondary dark:text-darkSecondary">
                      #{t.sort_order}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-inkSecondary dark:text-darkSecondary">
                      {t.id}
                    </span>
                    <Button
                      size="xs"
                      variant="secondary"
                      leadingIcon={<IconEdit size={12} />}
                      onClick={() => openEdit(t)}
                    >
                      Ubah
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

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
                        className="h-3.5 w-3.5 accent-tealAccent"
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
                    className="h-3.5 w-3.5 accent-tealAccent"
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
