import { useMutation, useQueryClient } from "@tanstack/react-query";
import { clsx } from "clsx";
import * as React from "react";
import { api } from "@/lib/api";
import { Button } from "@/shared/Button";
import { ConfirmDialog } from "@/shared/Dialog";
import { FilterDropdown } from "@/shared/FilterDropdown";
import { Field, Input } from "@/shared/Input";
import { IconBuilding, IconCheck, IconClose, IconSliders } from "@/shared/icons";
import { SidePanel } from "@/shared/SidePanel";
import { useToast } from "@/shared/Toast";

export interface ResourceItem {
  id: string;
  site_id: string;
  type: string;
  name: string;
  spots?: string[];
  capacity: number;
  duration_min: number;
  price: number;
  default_min_participants?: number;
  min_cutoff_hours?: number;
  is_active?: boolean;
}

const TYPE_OPTIONS = [
  { value: "court", label: "Lapangan" },
  { value: "doctor", label: "Dokter" },
  { value: "room", label: "Ruangan" },
  { value: "class", label: "Kelas" },
];

const emptyForm = {
  site_id: "",
  type: "court",
  name: "",
  spots: "",
  capacity: "1",
  duration_min: "60",
  price: "150000",
  default_min_participants: "0",
  min_cutoff_hours: "2",
  is_active: true,
};

/**
 * SidePanel SSOT SESIFY (440px) untuk tambah / ubah / hapus resource.
 * Dipakai di `/resources` maupun di detail cabang (`/sites/$id`).
 */
export function ResourceSidePanel({
  open,
  target,
  defaultSiteId,
  sites,
  onClose,
}: {
  open: boolean;
  /** Null = buat baru, terisi = ubah resource. */
  target: ResourceItem | null;
  /** Opsional: auto-pilih cabang saat buat baru dari detail cabang. */
  defaultSiteId?: string;
  sites: { id: string; name: string; slug: string }[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const isEdit = Boolean(target);

  const [form, setForm] = React.useState(emptyForm);
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    if (target) {
      setForm({
        site_id: target.site_id,
        type: target.type,
        name: target.name,
        spots: (target.spots ?? []).join(", "),
        capacity: String(target.capacity),
        duration_min: String(target.duration_min),
        price: String(target.price),
        default_min_participants: String(target.default_min_participants ?? 0),
        min_cutoff_hours: String(target.min_cutoff_hours ?? 2),
        is_active: target.is_active !== false,
      });
    } else {
      setForm({ ...emptyForm, site_id: defaultSiteId ?? "" });
    }
  }, [open, target, defaultSiteId]);

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["resources"] });
    void qc.invalidateQueries({ queryKey: ["site-detail-resources"] });
  };

  const save = useMutation({
    mutationFn: async () => {
      const spots = form.spots
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const payload = {
        site_id: form.site_id,
        type: form.type,
        name: form.name.trim(),
        spots,
        capacity: Number(form.capacity),
        duration_min: Number(form.duration_min),
        price: Number(form.price),
        default_min_participants: Math.max(0, Number(form.default_min_participants) || 0),
        min_cutoff_hours: Math.max(0, Number(form.min_cutoff_hours) || 0),
        ...(target ? { is_active: form.is_active } : {}),
      };
      if (target) await api.put(`/api/tenant/v1/resources/${target.id}`, payload);
      else await api.post("/api/tenant/v1/resources", payload);
    },
    onSuccess: () => {
      toast({ title: isEdit ? "Resource diperbarui" : "Resource ditambahkan", tone: "ok" });
      invalidate();
      onClose();
    },
    onError: () =>
      toast({
        title: "Gagal menyimpan resource",
        description: "Periksa kembali seluruh isian.",
        tone: "danger",
      }),
  });

  const remove = useMutation({
    mutationFn: async () => {
      if (!target) return;
      await api.delete(`/api/tenant/v1/resources/${target.id}`);
    },
    onSuccess: () => {
      toast({ title: "Resource dihapus", tone: "ok" });
      setConfirmDelete(false);
      invalidate();
      onClose();
    },
    onError: () =>
      toast({
        title: "Gagal menghapus resource",
        description: "Resource mungkin masih memiliki jadwal aktif.",
        tone: "danger",
      }),
  });

  const valid = Boolean(form.site_id && form.name.trim());

  return (
    <>
      <SidePanel
        open={open}
        onClose={onClose}
        width="w-full sm:w-[440px]"
        title={isEdit ? (target?.name ?? "Ubah resource") : "Resource baru"}
        description={
          isEdit
            ? "Perbarui tarif, kapasitas, durasi, atau status resource."
            : "Tambahkan lapangan, dokter, ruangan, atau kelas."
        }
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            {isEdit ? (
              <Button
                variant="secondary"
                size="sm"
                className="text-inkSecondary dark:text-darkSecondary hover:text-[var(--status-danger-fg)]"
                disabled={save.isPending || remove.isPending}
                onClick={() => setConfirmDelete(true)}
              >
                Hapus
              </Button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={onClose} disabled={save.isPending}>
                Batal
              </Button>
              <Button
                size="sm"
                onClick={() => save.mutate()}
                disabled={save.isPending || !valid}
                loading={save.isPending}
                loadingLabel="Menyimpan"
              >
                {"Simpan"}
              </Button>
            </div>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="Nama resource" required>
            <Input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Mis. Lapangan 1"
              autoFocus
            />
          </Field>

          <Field label="Cabang" required>
            <FilterDropdown
              fullWidth
              hideEmptyOption
              ariaLabel="Pilih cabang"
              placeholder="Pilih cabang…"
              icon={<IconBuilding size={14} />}
              value={form.site_id}
              onChange={(v) => setForm((f) => ({ ...f, site_id: v }))}
              options={sites.map((s) => ({ value: s.id, label: `${s.name} (${s.slug})` }))}
            />
          </Field>

          <Field label="Tipe">
            <FilterDropdown
              fullWidth
              hideEmptyOption
              ariaLabel="Pilih tipe resource"
              placeholder="Pilih tipe…"
              icon={<IconSliders size={14} />}
              value={form.type}
              onChange={(v) => setForm((f) => ({ ...f, type: v }))}
              options={TYPE_OPTIONS}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Kapasitas" hint="Booking per slot">
              <Input
                type="number"
                min={1}
                value={form.capacity}
                onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value }))}
                className="font-tabular"
              />
            </Field>
            <Field label="Durasi">
              <div className="relative">
                <Input
                  type="number"
                  min={1}
                  value={form.duration_min}
                  onChange={(e) => setForm((f) => ({ ...f, duration_min: e.target.value }))}
                  className="pr-14 font-tabular"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-inkSecondary dark:text-darkSecondary">
                  menit
                </span>
              </div>
            </Field>
          </div>

          <Field label="Harga per sesi">
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-inkSecondary dark:text-darkSecondary">
                Rp
              </span>
              <Input
                type="number"
                min={0}
                value={form.price}
                onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                className="pl-9 pr-14 font-tabular"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-inkSecondary dark:text-darkSecondary">
                / sesi
              </span>
            </div>
          </Field>

          <Field
            label="Spot / Posisi (opsional)"
            hint="Pisahkan dengan koma, mis. Mat 1, Mat 2, Mat 3. Kosongkan jika tidak pakai pilih posisi."
          >
            <Input
              value={form.spots}
              onChange={(e) => setForm((f) => ({ ...f, spots: e.target.value }))}
              placeholder="Mat 1, Mat 2, Mat 3"
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Min. peserta default" hint="0 = nonaktif">
              <Input
                type="number"
                min={0}
                value={form.default_min_participants}
                onChange={(e) =>
                  setForm((f) => ({ ...f, default_min_participants: e.target.value }))
                }
                className="font-tabular"
              />
            </Field>
            <Field label="Cut-off (jam)" hint="Sebelum kelas mulai">
              <Input
                type="number"
                min={0}
                value={form.min_cutoff_hours}
                onChange={(e) => setForm((f) => ({ ...f, min_cutoff_hours: e.target.value }))}
                className="font-tabular"
              />
            </Field>
          </div>

          {isEdit ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-[13px] font-medium text-inkPrimary dark:text-darkInk">
                Status resource
              </legend>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  {
                    value: true,
                    title: "Aktif",
                    desc: "Tampil & bisa dipesan",
                    icon: <IconCheck size={13} />,
                    activeClass:
                      "border-[color-mix(in_oklab,var(--status-ok-fg)_45%,transparent)] bg-[var(--status-ok-bg)]",
                    chipClass: "bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)]",
                    titleClass: "text-[var(--status-ok-fg)]",
                  },
                  {
                    value: false,
                    title: "Nonaktif",
                    desc: "Disembunyikan sementara",
                    icon: <IconClose size={13} />,
                    activeClass:
                      "border-[color-mix(in_oklab,var(--status-danger-fg)_45%,transparent)] bg-[var(--status-danger-bg)]",
                    chipClass: "bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]",
                    titleClass: "text-[var(--status-danger-fg)]",
                  },
                ].map((opt) => {
                  const active = form.is_active === opt.value;
                  return (
                    <button
                      key={opt.title}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setForm((f) => ({ ...f, is_active: opt.value }))}
                      className={clsx(
                        "flex flex-col items-start gap-2 rounded-[14px] border px-3.5 py-3 text-left transition-[border-color,background-color,opacity,transform] ease-soft active:scale-[0.99]",
                        "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent/30",
                        active
                          ? opt.activeClass
                          : "border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle opacity-75 hover:border-hairline dark:hover:border-darkHairline hover:opacity-100",
                      )}
                    >
                      <span className="flex w-full items-center gap-2">
                        <span
                          className={clsx(
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px]",
                            opt.chipClass,
                          )}
                          aria-hidden="true"
                        >
                          {opt.icon}
                        </span>
                        <span
                          className={clsx(
                            "text-[12.5px] font-semibold",
                            active ? opt.titleClass : "text-inkPrimary dark:text-darkInk",
                          )}
                        >
                          {opt.title}
                        </span>
                      </span>
                      <span className="text-[12px] leading-snug text-inkSecondary dark:text-darkSecondary">
                        {opt.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ) : null}
        </div>
      </SidePanel>

      <ConfirmDialog
        open={confirmDelete}
        title="Hapus resource?"
        description={
          target ? `${target.name} tidak akan tampil lagi di landing dan katalog.` : undefined
        }
        confirmLabel="Hapus"
        destructive
        busy={remove.isPending}
        onConfirm={() => remove.mutate()}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  );
}
