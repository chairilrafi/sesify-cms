import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { SiteFields } from "@/features/site/SiteFields";
import { SiteMap } from "@/features/site/SiteMap";
import { createSite, type SitePayload } from "@/features/site/service";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { type GalleryRow, ImageListField } from "@/shared/ImageDropzone";
import { PageHeader } from "@/shared/PageHeader";
import { useToast } from "@/shared/Toast";

export default function SiteFormPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [draft, setDraft] = React.useState<SitePayload>({
    name: "",
    slug: "",
    city: "",
    address: "",
    phone: "",
    status: "active",
    photos: [],
  });
  const [photos, setPhotos] = React.useState<GalleryRow[]>([]);
  const [uploading, setUploading] = React.useState(false);
  const save = useMutation({
    mutationFn: () =>
      createSite({
        ...draft,
        name: draft.name.trim(),
        slug: draft.slug.trim(),
        city: draft.city?.trim(),
        address: draft.address?.trim(),
        phone: draft.phone?.trim(),
        photos: photos
          .filter((photo) => photo.url.trim())
          .map((photo) => ({ src: photo.url.trim(), alt: photo.alt.trim() })),
      }),
    onSuccess: (site) => {
      toast({ title: "Cabang ditambahkan", tone: "ok" });
      void qc.invalidateQueries({ queryKey: ["sites"] });
      void navigate({ to: "/sites/$id", params: { id: site.id } });
    },
    onError: (error) => {
      const message =
        (error as { response?: { data?: { message?: string } } }).response?.data?.message ??
        "Periksa slug dan data cabang, lalu coba lagi.";
      toast({ title: "Gagal membuat cabang", description: message, tone: "danger" });
    },
  });
  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Cabang baru"
        description="Isi informasi cabang, lalu buat cabang untuk mengelola resource dan booking."
        actions={
          <>
            <Button
              variant="ghost"
              disabled={save.isPending || uploading}
              onClick={() => void navigate({ to: "/sites" })}
            >
              Batal
            </Button>
            <Button
              loading={save.isPending}
              loadingLabel="Membuat cabang"
              disabled={uploading || !draft.name.trim() || !draft.slug.trim()}
              onClick={() => save.mutate()}
            >
              Buat cabang
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <Card>
            <Card.Header title="Identitas" />
            <dl className="divide-y divide-hairline dark:divide-darkHairline">
              <SiteFields section="identity" value={draft} editing onChange={setDraft} />
            </dl>
            <p className="mt-3 text-xs text-inkSecondary dark:text-darkSecondary">
              Nama dan slug wajib diisi. Slug memakai huruf kecil, angka, dan tanda hubung.
            </p>
          </Card>
          <Card>
            <Card.Header title="Lokasi & kontak" />
            <dl className="divide-y divide-hairline dark:divide-darkHairline">
              <SiteFields section="location" value={draft} editing onChange={setDraft} />
            </dl>
            <SiteMap address={draft.address} city={draft.city} />
          </Card>
        </div>
        <Card>
          <Card.Header title="Foto cabang" />
          <p className="mb-3 text-xs text-inkSecondary dark:text-darkSecondary">
            Foto pertama menjadi sampul. Maksimal 10 foto.
          </p>
          <ImageListField
            items={photos}
            onChange={(id, patch) =>
              setPhotos((items) =>
                items.map((photo) => (photo.id === id ? { ...photo, ...patch } : photo)),
              )
            }
            onAdd={(photo) => setPhotos((items) => [...items, photo])}
            onRemove={(id) => setPhotos((items) => items.filter((photo) => photo.id !== id))}
            onReorder={setPhotos}
            onUploadingChange={setUploading}
            gridClassName="grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-3"
            folder={`sites/${draft.slug.trim() || "baru"}`}
            addLabel="Tambah foto"
            max={10}
          />
        </Card>
      </div>
    </div>
  );
}
