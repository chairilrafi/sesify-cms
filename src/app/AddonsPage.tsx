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
import { ConfirmDialog, Dialog } from "@/shared/Dialog";
import { ActionIconButton, HoverActions } from "@/shared/HoverActions";
import { ImageField } from "@/shared/ImageDropzone";
import { Field, Input, Textarea } from "@/shared/Input";
import { IconEdit, IconLayers, IconPlus, IconTrash } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/shared/States";
import { Table, TableEmpty, Td, Tr } from "@/shared/Table";
import { Thumbnail } from "@/shared/Thumbnail";
import { useToast } from "@/shared/Toast";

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

  const items = query.data ?? [];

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
      <div className="flex flex-col gap-4">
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
          <Card.Header title="Katalog add-on" meta={`${items.length} item`} />
          <Card.Body className="p-0">
            {query.isError ? (
              <ErrorState className="m-3.5" onRetry={() => void query.refetch()} />
            ) : query.isLoading ? (
              <LoadingState className="p-3.5" rows={3} />
            ) : items.length === 0 ? (
              <EmptyState
                className="m-3.5"
                icon={<IconLayers size={16} />}
                title="Belum ada add-on"
                hint="Contoh: Sewa raket carbon Rp50.000 per sesi."
                action={
                  <Button size="sm" leadingIcon={<IconPlus size={14} />} onClick={openCreate}>
                    Tambah add-on
                  </Button>
                }
              />
            ) : (
              <Table
                head={["Nama", "Harga", "Satuan", "Urutan", "Status", "Aksi"]}
                align={["left", "left", "left", "left", "left", "right"]}
              >
                {items.map((a) => (
                  <Tr key={a.id}>
                    <Td>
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
                    </Td>
                    <Td>{formatIDR(a.price)}</Td>
                    <Td>{a.unit_label || "sesi"}</Td>
                    <Td>{a.sort_order}</Td>
                    <Td>
                      {a.is_active ? <Badge tone="ok">Aktif</Badge> : <Badge>Nonaktif</Badge>}
                    </Td>
                    <Td align="right">
                      <HoverActions className="justify-end">
                        <ActionIconButton
                          label="Ubah"
                          icon={<IconEdit size={14} />}
                          onClick={() => openEdit(a)}
                        />
                        <ActionIconButton
                          label="Hapus"
                          tone="danger"
                          icon={<IconTrash size={14} />}
                          onClick={() => setPendingDelete(a)}
                        />
                      </HoverActions>
                    </Td>
                  </Tr>
                ))}
                {items.length === 0 ? <TableEmpty>Belum ada add-on.</TableEmpty> : null}
              </Table>
            )}
          </Card.Body>
        </Card>
      </div>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Ubah add-on" : "Add-on baru"}
        description="Tampil sebagai pilihan tambahan di halaman booking tamu."
        size="md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={save.isPending}>
              Batal
            </Button>
            <Button onClick={() => save.mutate()} disabled={save.isPending || !form.name.trim()}>
              {save.isPending ? "Menyimpan…" : "Simpan"}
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
                className="h-3.5 w-3.5 cursor-pointer accent-inkPrimary dark:accent-limeAccent"
              />
              Aktif
            </label>
          </div>
          <div className="sm:col-span-2">
            <ImageField
              label="Foto opsional"
              hint="PNG/JPG/WebP maks 8 MB"
              value={form.image_url}
              alt={form.name || "Foto add-on"}
              folder="addons"
              onChange={(image_url) => setForm((f) => ({ ...f, image_url }))}
            />
          </div>
        </div>
      </Dialog>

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
