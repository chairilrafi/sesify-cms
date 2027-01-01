import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { apiErrorMessage } from "@/features/content/service";
import { api } from "@/lib/api";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable } from "@/shared/DataTable";
import { ConfirmDialog } from "@/shared/Dialog";
import { FilterDropdown } from "@/shared/FilterDropdown";
import { ImageField } from "@/shared/ImageDropzone";
import { Field, Input, Textarea } from "@/shared/Input";
import { IconEdit, IconImage, IconPlus, IconTrash } from "@/shared/icons";
import { ListCard } from "@/shared/ListCard";
import { PageHeader } from "@/shared/PageHeader";
import { SidePanel } from "@/shared/SidePanel";
import { Thumbnail } from "@/shared/Thumbnail";
import { useToast } from "@/shared/Toast";
import type { ViewMode } from "@/shared/ViewToggle";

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

  const [view, setView] = React.useState<ViewMode>("grid");
  const [search, setSearch] = React.useState("");
  const [placement, setPlacement] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [confirmDelete, setConfirmDelete] = React.useState(false);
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
      setConfirmDelete(false);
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
  const needle = search.trim().toLowerCase();
  const filtered = items.filter(
    (item) =>
      [item.title, item.subtitle].some((value) => (value ?? "").toLowerCase().includes(needle)) &&
      (!placement || item.placement === placement) &&
      (!status || (status === "active" ? item.is_active : !item.is_active)),
  );
  const placementLabel = (value: Placement) =>
    PLACEMENT_OPTIONS.find((option) => option.value === value)?.label ?? value;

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

      <Card>
        <Card.Body className="p-0">
          <DataTable<BannerRecord>
            rows={filtered}
            getRowId={(item) => item.id}
            isLoading={query.isLoading}
            error={query.isError}
            errorDetail={query.error}
            onRetry={() => void query.refetch()}
            search={{
              value: search,
              onChange: setSearch,
              placeholder: "Cari judul atau subjudul…",
              ariaLabel: "Cari banner",
            }}
            filters={[
              {
                kind: "dropdown",
                ariaLabel: "Filter posisi banner",
                placeholder: "Semua posisi",
                value: placement,
                onChange: setPlacement,
                options: PLACEMENT_OPTIONS,
              },
              {
                kind: "dropdown",
                ariaLabel: "Filter status banner",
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
              search.trim() || placement || status
                ? () => {
                    setSearch("");
                    setPlacement("");
                    setStatus("");
                  }
                : undefined
            }
            view={{ value: view, onChange: setView }}
            columns={[
              {
                key: "title",
                header: "Banner",
                cell: (item) => <span className="font-medium">{item.title}</span>,
              },
              {
                key: "placement",
                header: "Posisi",
                cell: (item) => placementLabel(item.placement),
              },
              { key: "order", header: "Urutan", cell: (item) => item.sort_order },
              {
                key: "status",
                header: "Status",
                cell: (item) => (
                  <Badge tone={item.is_active ? "ok" : "danger"}>
                    {item.is_active ? "Aktif" : "Nonaktif"}
                  </Badge>
                ),
              },
            ]}
            onRowClick={openEdit}
            actions={(item) => [
              { label: "Edit banner", icon: <IconEdit size={14} />, onClick: () => openEdit(item) },
            ]}
            grid={{
              render: (item) => (
                <ListCard
                  title={item.title}
                  subtitle={item.subtitle || "Tanpa subjudul"}
                  media={
                    item.image_url ? (
                      <img
                        src={item.image_url}
                        alt=""
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <Thumbnail seed={item.title} />
                    )
                  }
                  description={placementLabel(item.placement)}
                  badge={
                    <Badge tone={item.is_active ? "ok" : "danger"}>
                      {item.is_active ? "Aktif" : "Nonaktif"}
                    </Badge>
                  }
                  onClick={() => openEdit(item)}
                  actions={[
                    {
                      label: "Edit banner",
                      icon: <IconEdit size={14} />,
                      onClick: () => openEdit(item),
                    },
                  ]}
                />
              ),
            }}
            empty={{
              icon: <IconImage />,
              title: items.length ? "Tidak ada banner yang cocok" : "Belum ada banner",
              hint: items.length
                ? "Ubah pencarian atau filter."
                : "Tambahkan announcement bar atau banner promo pertama.",
              action: items.length ? undefined : (
                <Button onClick={openCreate}>Tambah Banner</Button>
              ),
            }}
          />
        </Card.Body>
      </Card>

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
                  onClick={() => {
                    setPanelOpen(false);
                    setConfirmDelete(true);
                  }}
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
      <ConfirmDialog
        open={confirmDelete}
        title="Hapus banner?"
        description={editing ? `Banner "${editing.title}" akan dihapus.` : undefined}
        confirmLabel="Hapus"
        destructive
        busy={remove.isPending}
        onClose={() => {
          setConfirmDelete(false);
          setPanelOpen(true);
        }}
        onConfirm={() => editing && remove.mutate(editing.id)}
      />
    </div>
  );
}

export function TenantBannersPage() {
  return <BannersView scope="tenant" />;
}

export function ConsoleBannersPage() {
  return <BannersView scope="console" />;
}
