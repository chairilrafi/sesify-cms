import { clsx } from "clsx";
import * as React from "react";
import { twMerge } from "tailwind-merge";
import { uploadTenantImage } from "@/features/content/service";
import { Button } from "@/shared/Button";
import { Field, Input } from "@/shared/Input";
import { IconChevronRight, IconPlus, IconTrash, IconUpload } from "@/shared/icons";
import { SidePanel } from "@/shared/SidePanel";

/**
 * ImageDropzone — satu komponen untuk SEMUA unggahan gambar di CMS.
 *
 * Kenapa tidak ada input URL:
 *   Kolom "URL foto" memaksa pengguna menyiapkan CDN sebelum bisa mengunggah.
 *   Itu pekerjaan yang tidak ada hubungannya dengan mengelola konten, dan
 *   hasilnya sering URL rusak yang baru terlihat di halaman publik. Berkas
 *   diunggah ke storage tenant, URL-nya diurus komponen ini.
 *
 * Perilaku:
 *   - klik atau tarik-lepas berkas
 *   - validasi jenis + ukuran SEBELUM dikirim, pesan jelas
 *   - unggah satu per satu, progres per kartu, bisa dibatalkan saat antre
 *   - hapus mengosongkan entri; berkas di storage dibiarkan (tidak ada endpoint
 *     hapus objek, dan menghapusnya akan mematikan foto yang mungkin masih
 *     dipakai halaman lain)
 *
 * Semua kegagalan ditampilkan apa adanya. Tidak ada unggahan palsu.
 */

export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export function isAcceptedImage(file: File): string | null {
  if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return `Format ${file.type || "tidak dikenal"} tidak didukung. Pakai PNG, JPG, atau WebP.`;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return `Ukuran ${(file.size / 1024 / 1024).toFixed(1)} MB melebihi batas 8 MB.`;
  }
  if (file.size === 0) {
    return "Berkas kosong.";
  }
  return null;
}

/* ------------------------------ drop area -------------------------------- */

export function DropArea({
  onFiles,
  disabled,
  hint,
  compact,
  multiple = false,
}: {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
  hint?: string;
  compact?: boolean;
  multiple?: boolean;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  // dragenter/dragleave menembak pada anak elemen, jadi hitung kedalaman
  // supaya sorotan tidak berkedip saat kursor melewati teks di dalam.
  const depth = React.useRef(0);

  function pick() {
    if (!disabled) {
      inputRef.current?.click();
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    depth.current = 0;
    setDragging(false);
    if (disabled) {
      return;
    }
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length) {
      onFiles(files);
    }
  }

  return (
    <div className="rounded-[14px]">
      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_TYPES.join(",")}
        multiple={multiple}
        className="sr-only"
        tabIndex={-1}
        disabled={disabled}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) {
            onFiles(files);
          }
          e.target.value = "";
        }}
      />
      <button
        type="button"
        onClick={pick}
        disabled={disabled}
        onDragEnter={(e) => {
          e.preventDefault();
          depth.current += 1;
          if (!disabled) {
            setDragging(true);
          }
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={(e) => {
          e.preventDefault();
          depth.current = Math.max(0, depth.current - 1);
          if (depth.current === 0) {
            setDragging(false);
          }
        }}
        onDrop={handleDrop}
        className={twMerge(
          clsx(
            "group flex w-full cursor-pointer flex-col items-center justify-center rounded-[16px] border border-dashed text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-accent)]",
            compact ? "gap-2 px-4 py-4" : "gap-2.5 px-4 py-6",
            "border-hairline bg-subtle/50 hover:border-[var(--focus-accent)] hover:bg-accent-soft dark:border-darkHairline dark:bg-darkSubtle/50 dark:hover:bg-accent-soft",
            dragging && "border-[var(--focus-accent)] bg-accent-soft dark:bg-accent-soft",
            "disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-hairline dark:disabled:hover:border-darkHairline disabled:hover:bg-subtle dark:disabled:hover:bg-darkSubtle",
          ),
        )}
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-inkPrimary shadow-card dark:bg-darkCard dark:text-darkInk">
          <IconUpload size={18} />
        </span>
        <span className="text-[13px] font-semibold text-inkPrimary dark:text-darkInk">
          {dragging ? "Lepas gambar di sini" : "Pilih gambar"}
        </span>
        <span className="text-[12px] text-inkSecondary dark:text-darkSecondary">
          {dragging ? "" : "atau tarik dan lepas di sini"}
        </span>
        <span className="text-[11px] text-inkSecondary dark:text-darkSecondary">
          {hint ?? "PNG · JPG · WebP, maks 8 MB"}
        </span>
      </button>
    </div>
  );
}

/* ------------------------------- preview --------------------------------- */

function Preview({ url, alt }: { url: string; alt: string }) {
  // Simpan URL yang gagal, bukan boolean: ganti URL = otomatis coba lagi.
  const [failedUrl, setFailedUrl] = React.useState<string | null>(null);
  const trimmed = url.trim();
  const failed = failedUrl !== null && failedUrl === trimmed;
  return (
    <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-[8px] bg-subtle dark:bg-darkSubtle">
      {trimmed && !failed ? (
        <img
          src={trimmed}
          alt={alt || "Pratinjau gambar"}
          className="h-full w-full object-cover"
          loading="lazy"
          onError={() => setFailedUrl(trimmed)}
        />
      ) : (
        <span className="px-1 text-center text-[9px] leading-tight text-inkMuted dark:text-darkSecondary">
          {failed ? "Gagal dimuat" : "Belum ada"}
        </span>
      )}
    </div>
  );
}

/* --------------------------- single image field --------------------------- */

/** Satu gambar: logo, atau gambar utama mana pun. */
export function ImageField({
  value,
  alt,
  onChange,
  folder,
  label,
  hint,
  tenantName,
  previewSize = "compact",
}: {
  value: string;
  alt?: string;
  onChange: (url: string) => void;
  folder: string;
  label: string;
  hint?: string;
  tenantName?: string;
  previewSize?: "compact" | "large";
}) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleFiles(files: File[]) {
    const file = files[0];
    if (!file) {
      return;
    }
    const bad = isAcceptedImage(file);
    if (bad) {
      setError(bad);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const result = await uploadTenantImage(file, folder);
      onChange(result.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unggahan gagal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-inkPrimary dark:text-darkInk">{label}</span>
      </div>

      {value.trim() && previewSize === "large" ? (
        <div className="space-y-3">
          <div className="aspect-[16/10] w-full overflow-hidden rounded-[16px] border border-hairline dark:border-darkHairline">
            <Preview url={value} alt={alt ?? label} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <DropAreaInline onFiles={handleFiles} disabled={busy} label="Ganti foto" />
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setError(null);
                onChange("");
              }}
              leadingIcon={<IconTrash size={12} />}
            >
              Hapus
            </Button>
          </div>
        </div>
      ) : value.trim() ? (
        <div className="flex items-center gap-2.5 rounded-[14px] border border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle p-2.5">
          <div className="h-14 w-14 shrink-0">
            <Preview url={value} alt={alt ?? label} />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <span className="truncate text-[12px] text-inkMuted dark:text-darkSecondary">
              {alt || tenantName || "Gambar terunggah"}
            </span>
            <div className="flex flex-wrap gap-2">
              <DropAreaInline onFiles={handleFiles} disabled={busy} />
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setError(null);
                  onChange("");
                }}
                leadingIcon={<IconTrash size={12} />}
              >
                Hapus
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <DropArea onFiles={handleFiles} disabled={busy} hint={hint} />
      )}

      {busy ? (
        <span className="text-[12px] font-medium text-inkSecondary dark:text-darkSecondary">
          Mengunggah…
        </span>
      ) : null}
      {error ? (
        <p role="alert" className="text-[12px] text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Tombol kecil "Ganti" yang ikut aturan drop area. */
function DropAreaInline({
  onFiles,
  disabled,
  label = "Ganti",
}: {
  onFiles: (f: File[]) => void;
  disabled?: boolean;
  label?: string;
}) {
  const ref = React.useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept={IMAGE_TYPES.join(",")}
        className="sr-only"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) {
            onFiles(files);
          }
          e.target.value = "";
        }}
      />
      <Button
        size="sm"
        variant="secondary"
        disabled={disabled}
        onClick={() => ref.current?.click()}
        leadingIcon={<IconUpload size={12} />}
      >
        {label}
      </Button>
    </>
  );
}

/* ---------------------------- gallery manager ---------------------------- */

export interface GalleryRow {
  id: string;
  url: string;
  alt: string;
}

/**
 * ImageListField — galeri ala Airbnb / Apple Photos:
 *   - empty state dropzone besar; saat terisi berubah jadi tile `+ Tambah foto` di grid
 *   - tanpa input alt di bawah kartu; klik foto untuk lightbox preview + edit caption
 *   - drag-and-drop & tombol panah untuk atur urutan (bila `onReorder` diberikan)
 *   - tanpa kartu kosong tanpa URL
 */
export function ImageListField({
  items,
  onChange,
  folder,
  addLabel,
  onAdd,
  onRemove,
  onReorder,
  onUploadingChange,
  gridClassName,
  max,
}: {
  items: GalleryRow[];
  onChange: (id: string, patch: Partial<GalleryRow>) => void;
  folder: string;
  addLabel: string;
  onAdd: (row: GalleryRow) => void;
  onRemove: (id: string) => void;
  /** Dipanggil dengan urutan baru saat foto digeser / dipindah. */
  onReorder?: (next: GalleryRow[]) => void;
  onUploadingChange?: (uploading: boolean) => void;
  gridClassName?: string;
  /** Batas jumlah foto ber-URL; kosong = tanpa batas. */
  max?: number;
}) {
  const [pending, setPending] = React.useState<{ id: string; name: string }[]>([]);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [notice, setNotice] = React.useState<string | null>(null);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [dragId, setDragId] = React.useState<string | null>(null);
  const [overId, setOverId] = React.useState<string | null>(null);
  const [tileOver, setTileOver] = React.useState(false);
  const [replacing, setReplacing] = React.useState(false);
  React.useEffect(() => {
    onUploadingChange?.(pending.length > 0 || replacing);
  }, [pending.length, replacing, onUploadingChange]);
  const addInputRef = React.useRef<HTMLInputElement>(null);
  const replaceInputRef = React.useRef<HTMLInputElement>(null);

  const filled = items.filter((item) => item.url.trim()).length;
  const atMax = max !== undefined && filled >= max;
  const selectedIndex = selectedId ? items.findIndex((it) => it.id === selectedId) : -1;
  const selectedItem = selectedIndex >= 0 ? items[selectedIndex] : null;

  function moveItem(fromIndex: number, toIndex: number) {
    if (!onReorder || fromIndex === toIndex) return;
    if (toIndex < 0 || toIndex >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    onReorder(next);
  }

  async function handleFiles(files: File[]) {
    setNotice(null);
    const slots = max === undefined ? files.length : Math.max(0, max - filled - pending.length);
    const accepted = files.slice(0, slots);
    if (files.length > accepted.length) {
      setNotice(`Maksimal ${max} foto. ${files.length - accepted.length} berkas dilewati.`);
    }
    let rejected = 0;
    for (const file of accepted) {
      const bad = isAcceptedImage(file);
      if (bad) {
        rejected += 1;
        setErrors((prev) => ({ ...prev, [file.name]: bad }));
        continue;
      }
      const rowId = `foto-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setPending((prev) => [...prev, { id: rowId, name: file.name }]);
      try {
        const result = await uploadTenantImage(file, folder);
        onAdd({
          id: rowId,
          url: result.url,
          alt: file.name
            .replace(/\.[^.]+$/, "")
            .replace(/[-_]+/g, " ")
            .trim(),
        });
      } catch (err) {
        setErrors((prev) => ({
          ...prev,
          [file.name]: err instanceof Error ? err.message : "Unggahan gagal.",
        }));
      } finally {
        setPending((prev) => prev.filter((p) => p.id !== rowId));
      }
    }
    if (rejected > 0) {
      const skipped = `${rejected} berkas dilewati karena format atau ukuran tidak sesuai.`;
      setNotice((prev) => (prev ? `${prev} ${skipped}` : skipped));
    }
  }

  async function handleReplaceFile(file: File | undefined) {
    if (!file || !selectedItem) return;
    const bad = isAcceptedImage(file);
    if (bad) {
      setErrors((prev) => ({ ...prev, [file.name]: bad }));
      return;
    }
    setReplacing(true);
    try {
      const result = await uploadTenantImage(file, folder);
      onChange(selectedItem.id, { url: result.url });
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        [file.name]: err instanceof Error ? err.message : "Unggahan gagal.",
      }));
    } finally {
      setReplacing(false);
    }
  }

  const failed = Object.entries(errors);
  const showEmptyDropzone = items.length === 0 && pending.length === 0;

  return (
    <div className="flex flex-col gap-3">
      {failed.length > 0 ? (
        <div
          role="alert"
          className="rounded-[14px] border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-[12px] text-danger"
        >
          {failed.map(([name, msg]) => (
            <p key={name}>
              <strong>{name}</strong>: {msg}
            </p>
          ))}
        </div>
      ) : null}

      {notice ? (
        <p className="text-[12px] font-medium text-inkSecondary dark:text-darkSecondary">
          {notice}
        </p>
      ) : null}

      {showEmptyDropzone ? (
        <DropArea
          onFiles={handleFiles}
          disabled={atMax}
          multiple
          hint="Tarik beberapa foto sekaligus · PNG, JPG, atau WebP maks 8 MB"
        />
      ) : (
        <div
          className={twMerge(
            "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5",
            gridClassName,
          )}
        >
          {items.map((item, index) => {
            const isDragging = dragId === item.id;
            const isOver = overId === item.id && dragId !== null && dragId !== item.id;
            return (
              // biome-ignore lint/a11y/noStaticElementInteractions: HTML5 drag-and-drop reorder tile
              <div
                key={item.id}
                draggable={Boolean(onReorder)}
                onDragStart={(e) => {
                  setDragId(item.id);
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", item.id);
                }}
                onDragOver={(e) => {
                  if (!onReorder || !dragId) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (overId !== item.id) setOverId(item.id);
                }}
                onDragLeave={() => {
                  if (overId === item.id) setOverId(null);
                }}
                onDrop={(e) => {
                  if (!onReorder || !dragId) return;
                  e.preventDefault();
                  const fromIdx = items.findIndex((it) => it.id === dragId);
                  moveItem(fromIdx, index);
                  setDragId(null);
                  setOverId(null);
                }}
                onDragEnd={() => {
                  setDragId(null);
                  setOverId(null);
                }}
                className={clsx(
                  "group relative aspect-[4/3] w-full overflow-hidden rounded-[12px] border bg-subtle dark:bg-darkSubtle transition-[transform,opacity,box-shadow,border-color] duration-[var(--dur-fast)] ease-soft",
                  isDragging && "scale-[0.98] opacity-45",
                  isOver
                    ? "border-tealAccent ring-2 ring-tealAccent/35"
                    : "border-hairline dark:border-darkHairline hover:border-hairline dark:hover:border-darkHairline hover:shadow-[var(--shadow-card)]",
                )}
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  aria-label={`Lihat & atur foto ${index + 1}`}
                  className="block h-full w-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
                >
                  <Preview url={item.url} alt={item.alt} />
                </button>

                {/* Badge urutan / Utama */}
                <span
                  className={clsx(
                    "pointer-events-none absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-semibold backdrop-blur-sm",
                    index === 0
                      ? "bg-black/70 text-white"
                      : "bg-black/45 font-tabular text-white/95",
                  )}
                >
                  {index === 0 ? "Utama" : `#${index + 1}`}
                </span>

                {/* Tombol hapus cepat saat hover */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove(item.id);
                    if (selectedId === item.id) setSelectedId(null);
                  }}
                  aria-label={`Hapus foto ${index + 1}`}
                  title="Hapus foto"
                  className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white opacity-0 backdrop-blur-sm transition-[opacity,background-color] duration-[var(--dur-fast)] ease-soft hover:bg-danger focus-visible:opacity-100 group-hover:opacity-100"
                >
                  <IconTrash size={12} />
                </button>

                {/* Caption peek di bawah saat hover */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 via-black/25 to-transparent px-2.5 pb-2 pt-5 opacity-0 transition-opacity duration-[var(--dur-fast)] ease-soft group-hover:opacity-100">
                  <p className="truncate text-[10.5px] font-medium text-white">
                    {item.alt.trim() || "Klik untuk tambah caption"}
                  </p>
                </div>
              </div>
            );
          })}

          {/* Skeleton tile saat upload */}
          {pending.map((p) => (
            <div
              key={p.id}
              className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1.5 rounded-[12px] border border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle/70 px-3 text-center"
            >
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-tealAccent/30 border-t-tealAccent" />
              <span className="truncate text-[10.5px] font-medium text-inkMuted dark:text-darkSecondary">
                Mengunggah…
              </span>
            </div>
          ))}

          {/* Tile upload inline di dalam grid */}
          {!atMax ? (
            <>
              <input
                ref={addInputRef}
                type="file"
                multiple
                accept={IMAGE_TYPES.join(",")}
                className="sr-only"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  if (files.length) void handleFiles(files);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => addInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setTileOver(true);
                }}
                onDragLeave={() => setTileOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setTileOver(false);
                  const files = Array.from(e.dataTransfer.files ?? []);
                  if (files.length) void handleFiles(files);
                }}
                className={clsx(
                  "flex aspect-[4/3] w-full flex-col items-center justify-center gap-1.5 rounded-[12px] border border-dashed px-3 text-center transition-[border-color,background-color,color] duration-[var(--dur-fast)] ease-soft",
                  tileOver
                    ? "border-[var(--focus-accent)] bg-accent-soft text-inkPrimary dark:text-darkInk"
                    : "border-hairline dark:border-darkHairline bg-subtle/60 dark:bg-darkSubtle/60 text-inkMuted dark:text-darkSecondary hover:border-[var(--focus-accent)] hover:text-inkPrimary dark:hover:text-darkInk",
                )}
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-subtle dark:bg-darkSubtle">
                  <IconPlus size={15} />
                </span>
                <span className="text-[12px] font-medium">{addLabel}</span>
                <span className="text-[10px] opacity-75">Klik atau tarik foto</span>
              </button>
            </>
          ) : null}
        </div>
      )}

      {/* Lightbox preview & edit caption */}
      <SidePanel
        open={selectedItem !== null}
        onClose={() => setSelectedId(null)}
        width="w-full sm:w-[520px]"
        title={
          selectedIndex >= 0
            ? selectedIndex === 0
              ? "Foto utama"
              : `Foto #${selectedIndex + 1} dari ${items.length}`
            : "Pratinjau foto"
        }
      >
        {selectedItem ? (
          <div className="flex flex-col gap-4">
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[12px] border border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle">
              <Preview url={selectedItem.url} alt={selectedItem.alt} />
              {onReorder && items.length > 1 ? (
                <>
                  <button
                    type="button"
                    disabled={selectedIndex === 0}
                    onClick={() => moveItem(selectedIndex, selectedIndex - 1)}
                    aria-label="Geser ke kiri"
                    className="absolute left-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/75 disabled:opacity-25"
                  >
                    <IconChevronRight size={16} className="rotate-180" />
                  </button>
                  <button
                    type="button"
                    disabled={selectedIndex === items.length - 1}
                    onClick={() => moveItem(selectedIndex, selectedIndex + 1)}
                    aria-label="Geser ke kanan"
                    className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/75 disabled:opacity-25"
                  >
                    <IconChevronRight size={16} />
                  </button>
                </>
              ) : null}
            </div>

            <Field
              label="Caption / teks alternatif"
              tooltip="Deskripsi singkat isi foto untuk membantu pencarian Google dan pembaca layar."
            >
              <Input
                value={selectedItem.alt}
                onChange={(e) => onChange(selectedItem.id, { alt: e.target.value })}
                placeholder="Contoh: Lapangan indoor Padel A saat sore hari"
              />
            </Field>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline dark:border-darkHairline pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={replaceInputRef}
                  type="file"
                  accept={IMAGE_TYPES.join(",")}
                  className="sr-only"
                  onChange={(e) => {
                    void handleReplaceFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={replacing}
                  leadingIcon={<IconUpload size={12} />}
                  onClick={() => replaceInputRef.current?.click()}
                >
                  {replacing ? "Mengunggah…" : "Ganti foto"}
                </Button>
                {onReorder && selectedIndex > 0 ? (
                  <Button size="sm" variant="secondary" onClick={() => moveItem(selectedIndex, 0)}>
                    Jadikan utama
                  </Button>
                ) : null}
              </div>

              <Button
                size="sm"
                variant="danger"
                leadingIcon={<IconTrash size={12} />}
                onClick={() => {
                  onRemove(selectedItem.id);
                  setSelectedId(null);
                }}
              >
                Hapus
              </Button>
            </div>
          </div>
        ) : null}
      </SidePanel>
    </div>
  );
}
