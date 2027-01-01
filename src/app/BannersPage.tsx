import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { apiErrorMessage } from "@/features/content/service";
import { api } from "@/lib/api";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { FilterDropdown } from "@/shared/FilterDropdown";
import { ImageField } from "@/shared/ImageDropzone";
import { Field, Input, Textarea } from "@/shared/Input";
import { IconEdit, IconImage, IconPlus, IconTrash } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { SidePanel } from "@/shared/SidePanel";
import { EmptyState, ErrorState, LoadingState } from "@/shared/States";
import { useToast } from "@/shared/Toast";

type Placement = "announcement" | "top_bar" | "hero_slider" | "inline";

export interface BannerRecord {
  id: string;
  placement: Placement;
  title: string;
  subtitle: string;
  image_url: string;
  cta_label: string;
  cta_url: string;
  sort_order: number;
  is_active: boolean;
}

const PLACEMENT_OPTIONS: { value: Placement; label: string }[] = [
  { value: "announcement", label: "Announcement Bar" },
  { value: "top_bar", label: "Top Bar" },
  { value: "hero_slider", label: "Hero Slider" },
  { value: "inline", label: "Banner Inline" },
];

interface BannerForm {
  placement: Placement;
  title: string;
  subtitle: string;
  image_url: string;
  cta_label: string;
  cta_url: string;
  sort_order: number;
  is_active: boolean;
}

const EMPTY_FORM: BannerForm = {
  placement: "announcement",
  title: "",
  subtitle: "",
  image_url: "",
  cta_label: "",
  cta_url: "",
  sort_order: 10,
  is_active: true,
};

function BannersView({ scope }: { scope: "tenant" | "console" }) {
  const basePath = scope === "console" ? "/api/console/v1/banners" : "/api/tenant/v1/banners";
  const queryKey = ["banners", scope];
  const qc = useQueryClient();
  const { toast } = useToast();

  const [panelOpen, setPanelOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<BannerRecord | null>(null);
  const [form, setForm] = React.useState<BannerForm>(EMPTY_FORM);

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await api.get(basePath);
      const data = res.data as { items?: BannerRecord[] } | BannerRecord[] | null;
      return Array.isArray(data) ? data : (data?.items ?? []);
    },
  });

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setPanelOpen(true);
  }

  function openEdit(item: BannerRecord) {
    setEditing(item);
    setForm({
      placement: item.placement,
      title: item.title,
      subtitle: item.subtitle,
      image_url: item.image_url,
      cta_label: item.cta_label,
      cta_url: item.cta_url,
      sort_order: item.sort_order,
      is_active: item.is_active,
    });
    setPanelOpen(true);
  }

  const save = useMutation({
    mutationFn: async () => {
      if (editing) return api.put(`${basePath}/${editing.id}`, form);
      return api.post(basePath, form);
    },
    onSuccess: () => {
      toast({ title: editing ? "Banner diperbarui" : "Banner ditambahkan" });
      setPanelOpen(false);
      void qc.invalidateQueries({ queryKey });
    },
    onError: (err) => {
      toast({
        title: "Gagal menyimpan banner",
        description: apiErrorMessage(err, "Periksa data banner."),
        tone: "danger",
      });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`${basePath}/${id}`),
    onSuccess: () => {
      toast({ title: "Banner dihapus" });
      setPanelOpen(false);
      void qc.invalidateQueries({ queryKey });
    },
    onError: (err) => {
      toast({
        title: "Gagal menghapus banner",
        description: apiErrorMessage(err, "Coba lagi."),
        tone: "danger",
      });
    },
  });

  const items = query.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={scope === "console" ? "Banner & Pengumuman" : "Banner & Announcement"}
        description="Kelola banner promosi dan bar pengumuman singkat di atas website."
        actions={
          <Button type="button" onClick={openCreate}>
            <IconPlus className="h-4 w-4" />
            Tambah Banner
          </Button>
        }
      />

      {query.isLoading ? (
        <LoadingState rows={3} />
      ) : query.isError ? (
        <ErrorState
          error={query.error}
          title="Gagal memuat banner"
          hint={apiErrorMessage(query.error, "Coba muat ulang.")}
          onRetry={() => void query.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<IconImage />}
          title="Belum ada banner"
          hint="Tambahkan announcement bar atau banner promo pertama."
          action={
            <Button type="button" onClick={openCreate}>
              Tambah Banner
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <Card key={item.id} className="flex flex-col justify-between gap-4 p-4">
              <div className="space-y-2.5">
                {item.image_url && (
                  <img
                    src={item.image_url}
                    alt={item.title}
                    className="h-32 w-full rounded-xl object-cover"
                  />
                )}
                <div className="flex items-start justify-between gap-2">
                  <Badge tone="info">{item.placement}</Badge>
                  <Badge tone={item.is_active ? "ok" : "danger"}>
                    {item.is_active ? "Aktif" : "Nonaktif"}
                  </Badge>
                </div>
                <h3 className="font-bold text-ink">{item.title}</h3>
                {item.subtitle && <p className="text-xs text-ink-muted">{item.subtitle}</p>}
              </div>
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                onClick={() => openEdit(item)}
              >
                <IconEdit className="h-4 w-4" />
                Edit Banner
              </Button>
            </Card>
          ))}
        </div>
      )}

      <SidePanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        title={editing ? "Edit Banner" : "Tambah Banner"}
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <div>
              {editing && (
                <Button
                  type="button"
                  variant="danger"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(editing.id)}
                >
                  <IconTrash className="h-4 w-4" />
                  Hapus
                </Button>
              )}
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={() => setPanelOpen(false)}>
                Batal
              </Button>
              <Button
                type="button"
                disabled={save.isPending || !form.title.trim()}
                onClick={() => save.mutate()}
                loading={save.isPending}
                loadingLabel="Menyimpan"
              >
                {"Simpan"}
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          <ImageField
            label="Gambar banner (opsional)"
            hint="PNG/JPG/WebP maks 8 MB"
            value={form.image_url}
            alt={form.title || "Banner"}
            folder="banners"
            onChange={(image_url) => setForm((f) => ({ ...f, image_url }))}
          />
          <Field label="Posisi tampil">
            <FilterDropdown
              fullWidth
              hideEmptyOption
              value={form.placement}
              onChange={(value) => setForm((f) => ({ ...f, placement: value as Placement }))}
              placeholder="Pilih posisi"
              options={PLACEMENT_OPTIONS}
            />
          </Field>
          <Field label="Judul / teks utama">
            <Input
              value={form.title}
              placeholder="Promo Spesial Akhir Tahun"
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
          </Field>
          <Field label="Subjudul (opsional)">
            <Textarea
              rows={2}
              value={form.subtitle}
              onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Label tombol CTA">
              <Input
                value={form.cta_label}
                placeholder="Lihat Promo"
                onChange={(e) => setForm((f) => ({ ...f, cta_label: e.target.value }))}
              />
            </Field>
            <Field label="Urutan">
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
          <Field label="URL tujuan tombol CTA (opsional)">
            <Input
              value={form.cta_url}
              placeholder="https://…"
              onChange={(e) => setForm((f) => ({ ...f, cta_url: e.target.value }))}
            />
          </Field>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
            />
            Aktif (tampil di website)
          </label>
        </div>
      </SidePanel>
    </div>
  );
}

export function TenantBannersPage() {
  return <BannersView scope="tenant" />;
}

export function ConsoleBannersPage() {
  return <BannersView scope="console" />;
}
