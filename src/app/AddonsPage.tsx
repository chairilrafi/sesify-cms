import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import {
  type Addon,
  type AddonInput,
  createAddon,
  deleteAddon,
  fetchAddons,
  updateAddon,
} from "@/features/addon/service";
import { formatIDR } from "@/lib/format";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable } from "@/shared/DataTable";
import { ConfirmDialog } from "@/shared/Dialog";
import { ImageField } from "@/shared/ImageDropzone";
import { Field, Input, Textarea } from "@/shared/Input";
import { IconEdit, IconLayers, IconPlus, IconTrash } from "@/shared/icons";
import { ListCard } from "@/shared/ListCard";
import { PageHeader } from "@/shared/PageHeader";
import { SidePanel } from "@/shared/SidePanel";
import { Thumbnail } from "@/shared/Thumbnail";
import { useToast } from "@/shared/Toast";
import type { ViewMode } from "@/shared/ViewToggle";

interface AddonForm {
  name: string;
  description: string;
  price: string;
  unit_label: string;
  image_url: string;
  sort_order: string;
  is_active: boolean;
}

const emptyForm: AddonForm = {
  name: "",
  description: "",
  price: "0",
  unit_label: "sesi",
  image_url: "",
  sort_order: "1",
  is_active: true,
};

export default function AddonsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({ queryKey: ["addons"], queryFn: () => fetchAddons() });

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Addon | null>(null);
  const [form, setForm] = React.useState<AddonForm>(emptyForm);
  const [pendingDelete, setPendingDelete] = React.useState<Addon | null>(null);
  const [view, setView] = React.useState<ViewMode>("grid");
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("");

  const items = query.data ?? [];
  const filtered = items.filter((item) => {
    const needle = search.trim().toLowerCase();
    return (
      [item.name, item.description ?? ""].some((value) => value.toLowerCase().includes(needle)) &&
      (!status || (status === "active" ? item.is_active : !item.is_active))
    );
  });

  function openCreate() {
    setEditing(null);
    setForm({ ...emptyForm, sort_order: String(items.length + 1) });
    setOpen(true);
  }

  function openEdit(a: Addon) {
    setEditing(a);
    setForm({
      name: a.name,
      description: a.description ?? "",
      price: String(a.price),
      unit_label: a.unit_label || "sesi",
      image_url: a.image_url ?? "",
      sort_order: String(a.sort_order),
      is_active: a.is_active,
    });
    setOpen(true);
  }

  const save = useMutation({
    mutationFn: async () => {
      const payload: AddonInput = {
        name: form.name.trim(),
        description: form.description.trim(),
        price: Math.max(0, Number(form.price) || 0),
        unit_label: form.unit_label.trim() || "sesi",
        image_url: form.image_url.trim(),
        sort_order: Number(form.sort_order) || 0,
        is_active: form.is_active,
      };
      if (editing) return updateAddon(editing.id, payload);
      return createAddon(payload);
    },
    onSuccess: () => {
      toast({ title: editing ? "Add-on diperbarui" : "Add-on ditambahkan" });
      setOpen(false);
      void qc.invalidateQueries({ queryKey: ["addons"] });
    },
    onError: () => toast({ title: "Gagal menyimpan add-on", tone: "danger" }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteAddon(id),
    onSuccess: () => {
      toast({ title: "Add-on dihapus" });
      setPendingDelete(null);
      void qc.invalidateQueries({ queryKey: ["addons"] });
    },
    onError: () => toast({ title: "Gagal menghapus add-on", tone: "danger" }),
  });

  return (
    <>
      <div className="animate-page space-y-6">
        <PageHeader
          title="Add-ons & sewa alat"
          description="Katalog tambahan yang bisa dipilih tamu saat booking — sewa raket, bola, atau paket ekstra."
          actions={
            <Button size="sm" leadingIcon={<IconPlus size={14} />} onClick={openCreate}>
              Tambah add-on
            </Button>
          }
        />
        <Card>
          <Card.Header
            title="Katalog add-on"
            meta={query.isLoading || query.isError ? undefined : `${items.length} item`}
          />
          <Card.Body className="p-0">
            <DataTable
              columns={[
                {
                  key: "name",
                  header: "Nama",
                  cell: (a) => (
                    <div className="flex items-center gap-2.5">
                      <Thumbnail seed={a.name} src={a.image_url || null} size="sm" />
                      <div className="flex min-w-0 flex-col">
                        <span className="truncate font-medium text-inkPrimary dark:text-darkInk">
                          {a.name}
                        </span>
                        {a.description ? (
                          <span className="line-clamp-1 text-[12px] text-inkSecondary dark:text-darkSecondary">
                            {a.description}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  ),
                },
                { key: "price", header: "Harga", cell: (a) => formatIDR(a.price) },
                { key: "unit", header: "Satuan", cell: (a) => a.unit_label || "sesi" },
                { key: "order", header: "Urutan", cell: (a) => a.sort_order },
                {
                  key: "status",
                  header: "Status",
                  cell: (a) =>
                    a.is_active ? <Badge tone="ok">Aktif</Badge> : <Badge>Nonaktif</Badge>,
                },
              ]}
              rows={filtered}
              isLoading={query.isLoading}
              error={query.isError}
              errorDetail={query.error}
              onRetry={() => void query.refetch()}
              search={{
                value: search,
                onChange: setSearch,
                placeholder: "Cari add-on…",
                ariaLabel: "Cari add-on",
              }}
              filters={[
                {
                  kind: "dropdown",
                  ariaLabel: "Filter status add-on",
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
              onRowClick={openEdit}
              grid={{
                render: (a) => (
                  <ListCard
                    title={a.name}
                    subtitle={a.description || "Tanpa deskripsi"}
                    media={<Thumbnail seed={a.name} src={a.image_url || null} />}
                    description={`${formatIDR(a.price)} / ${a.unit_label || "sesi"}`}
                    badge={
                      <Badge tone={a.is_active ? "ok" : "neutral"}>
                        {a.is_active ? "Aktif" : "Nonaktif"}
                      </Badge>
                    }
                    onClick={() => openEdit(a)}
                    actions={[
                      {
                        label: "Edit add-on",
                        icon: <IconEdit size={14} />,
                        onClick: () => openEdit(a),
                      },
                    ]}
                  />
                ),
              }}
              actions={(a) => [
                {
                  label: "Ubah",
                  icon: <IconEdit size={14} />,
                  onClick: () => openEdit(a),
                },
                {
                  label: "Hapus",
                  tone: "danger",
                  icon: <IconTrash size={14} />,
                  onClick: () => setPendingDelete(a),
                },
              ]}
              empty={{
                icon: <IconLayers size={16} />,
                title: "Belum ada add-on",
                hint: "Contoh: Sewa raket carbon Rp50.000 per sesi.",
                action: (
                  <Button size="sm" leadingIcon={<IconPlus size={14} />} onClick={openCreate}>
                    Tambah add-on
                  </Button>
                ),
              }}
            />
          </Card.Body>
        </Card>
      </div>

      <SidePanel
        open={open}
        onClose={() => setOpen(false)}
        width="w-full sm:w-[440px]"
        title={editing ? "Ubah add-on" : "Add-on baru"}
        description="Tampil sebagai pilihan tambahan di halaman booking tamu."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={save.isPending}>
              Batal
            </Button>
            <Button
              onClick={() => save.mutate()}
              disabled={save.isPending || !form.name.trim()}
              loading={save.isPending}
              loadingLabel="Menyimpan"
            >
              {"Simpan"}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Nama" required>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Sewa Raket Carbon Pro"
                maxLength={120}
                autoFocus
              />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Deskripsi">
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Raket karbon 360g–375g dengan grip baru."
                maxLength={500}
              />
            </Field>
          </div>
          <Field label="Harga (IDR)" required>
            <Input
              type="number"
              min={0}
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              className="font-tabular"
            />
          </Field>
          <Field label="Satuan" hint="Mis. sesi, tabung, pasang, paket.">
            <Input
              value={form.unit_label}
              onChange={(e) => setForm({ ...form, unit_label: e.target.value })}
              placeholder="sesi"
              maxLength={40}
            />
          </Field>
          <Field label="Urutan">
            <Input
              type="number"
              min={0}
              value={form.sort_order}
              onChange={(e) => setForm({ ...form, sort_order: e.target.value })}
              className="font-tabular"
            />
          </Field>
          <div className="flex items-end pb-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-inkPrimary dark:text-darkInk">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              />
              Aktif
            </label>
          </div>
          <div className="sm:col-span-2">
            <ImageField
              label="Foto opsional"
              previewSize="large"
              hint="PNG/JPG/WebP maks 8 MB"
              value={form.image_url}
              alt={form.name || "Foto add-on"}
              folder="addons"
              onChange={(image_url) => setForm((f) => ({ ...f, image_url }))}
            />
          </div>
        </div>
      </SidePanel>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Hapus add-on?"
        description={
          pendingDelete ? `${pendingDelete.name} tidak bisa dipilih tamu lagi.` : undefined
        }
        confirmLabel="Hapus"
        destructive
        busy={remove.isPending}
        onConfirm={() => pendingDelete && remove.mutate(pendingDelete.id)}
        onClose={() => setPendingDelete(null)}
      />
    </>
  );
}
