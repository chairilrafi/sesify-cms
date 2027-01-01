import * as React from "react";
import { Badge } from "@/shared/Badge";
import { Card } from "@/shared/Card";
import { DropArea, isAcceptedImage } from "@/shared/ImageDropzone";
import { Input } from "@/shared/Input";
import { IconArrowLeft, IconChevronRight, IconTrash } from "@/shared/icons";
import { makeId, type PendingPhoto } from "./types";

const MAX_PHOTOS = 10;

export function DeferredPhotosStep({
  photos,
  onChange,
}: {
  photos: PendingPhoto[];
  onChange: (next: PendingPhoto[]) => void;
}) {
  const [error, setError] = React.useState<string | null>(null);

  function addFiles(files: File[]) {
    setError(null);
    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) {
      setError(`Maksimal ${MAX_PHOTOS} foto per cabang.`);
      return;
    }
    const next: PendingPhoto[] = [];
    for (const file of files.slice(0, remaining)) {
      const invalid = isAcceptedImage(file);
      if (invalid) {
        setError(invalid);
        continue;
      }
      next.push({
        id: makeId("photo"),
        file,
        previewUrl: URL.createObjectURL(file),
        alt: file.name
          .replace(/\.[^.]+$/, "")
          .replace(/[-_]+/g, " ")
          .trim(),
      });
    }
    if (next.length > 0) onChange([...photos, ...next]);
  }

  function remove(id: string) {
    const target = photos.find((p) => p.id === id);
    if (target?.previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(target.previewUrl);
    }
    onChange(photos.filter((p) => p.id !== id));
  }

  function move(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= photos.length) return;
    const copy = [...photos];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    onChange(copy);
  }

  function updateAlt(id: string, alt: string) {
    onChange(photos.map((p) => (p.id === id ? { ...p, alt } : p)));
  }

  return (
    <Card className="space-y-4">
      <div className="space-y-1">
        <p className="text-[12px] text-inkSecondary dark:text-darkSecondary">
          Foto pertama menjadi sampul. Boleh dilewati; berkas baru diunggah saat Anda klik{" "}
          <span className="font-semibold text-inkPrimary dark:text-darkInk">
            Buat cabang sekarang
          </span>{" "}
          sehingga storage tetap bersih bila wizard dibatalkan.
        </p>
      </div>

      {error ? (
        <p className="rounded-2xl border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] text-danger">
          {error}
        </p>
      ) : null}

      <DropArea
        multiple
        disabled={photos.length >= MAX_PHOTOS}
        hint={`PNG, JPG, atau WebP maks 8 MB (${photos.length}/${MAX_PHOTOS})`}
        onFiles={addFiles}
      />

      {photos.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {photos.map((photo, index) => (
            <div
              key={photo.id}
              className="animate-fade-up overflow-hidden rounded-2xl border border-hairline bg-surface dark:border-darkHairline dark:bg-darkCard"
            >
              <div className="relative aspect-[16/10] bg-subtle dark:bg-darkSubtle">
                <img
                  src={photo.uploadedUrl ?? photo.previewUrl}
                  alt={photo.alt || `Foto ${index + 1}`}
                  className="h-full w-full object-cover"
                />
                {index === 0 ? (
                  <div className="absolute left-2 top-2">
                    <Badge tone="primary" dot={false}>
                      Sampul
                    </Badge>
                  </div>
                ) : null}
                {photo.uploadedUrl ? (
                  <div className="absolute right-2 top-2">
                    <Badge tone="ok" dot={false}>
                      Terunggah
                    </Badge>
                  </div>
                ) : null}
              </div>
              <div className="space-y-2 p-2.5">
                <Input
                  value={photo.alt}
                  onChange={(e) => updateAlt(photo.id, e.target.value)}
                  placeholder="Keterangan foto (opsional)"
                  aria-label={`Keterangan foto ${index + 1}`}
                />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                      aria-label="Geser ke kiri"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-hairline text-inkSecondary hover:bg-subtle disabled:opacity-40 dark:border-darkHairline dark:text-darkSecondary"
                    >
                      <IconArrowLeft size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={index === photos.length - 1}
                      onClick={() => move(index, 1)}
                      aria-label="Geser ke kanan"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-hairline text-inkSecondary hover:bg-subtle disabled:opacity-40 dark:border-darkHairline dark:text-darkSecondary"
                    >
                      <IconChevronRight size={13} />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(photo.id)}
                    aria-label={`Hapus foto ${index + 1}`}
                    className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-[12px] font-medium text-danger hover:bg-danger/10"
                  >
                    <IconTrash size={13} />
                    Hapus
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </Card>
  );
}
