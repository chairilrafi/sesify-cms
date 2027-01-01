import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { SiteFields, SiteInfoRow } from "@/features/site/SiteFields";
import { SiteMap } from "@/features/site/SiteMap";
import { fetchSites, type Site, type SitePayload, updateSite } from "@/features/site/service";
import { type SiteEditSection, sectionUpdate, sectionValues } from "@/features/site/site-edit";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { ActionIconButton } from "@/shared/HoverActions";
import { type GalleryRow, ImageListField } from "@/shared/ImageDropzone";
import { IconCopy, IconEdit } from "@/shared/icons";
import { useToast } from "@/shared/Toast";

type Props = {
  site: Site;
  displayStatus: string;
  publicUrl: string | null;
  editing: SiteEditSection | null;
  onEditingChange: (section: SiteEditSection | null) => void;
};

function toPayload(site: Site): SitePayload {
  return {
    name: site.name,
    slug: site.slug,
    status: site.status,
    city: site.city ?? "",
    address: site.address ?? "",
    phone: site.phone ?? "",
    photos: site.photos ?? [],
  };
}

export function SiteSummaryCards({
  site,
  displayStatus,
  publicUrl,
  editing,
  onEditingChange,
}: Props) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [baseline, setBaseline] = React.useState<Site>(() => site);
  const [draft, setDraft] = React.useState<SitePayload>(() => toPayload(site));
  const [photos, setPhotos] = React.useState<GalleryRow[]>(() =>
    (site.photos ?? []).map((photo, index) => ({
      id: `photo-${index}`,
      url: photo.src,
      alt: photo.alt,
    })),
  );
  const [uploading, setUploading] = React.useState(false);
  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: `${label} disalin`, tone: "ok" });
    } catch {
      toast({ title: `Gagal menyalin ${label.toLowerCase()}`, tone: "danger" });
    }
  };

  function startEdit(section: SiteEditSection) {
    if (editing && editing !== section) {
      toast({ title: "Simpan atau batalkan perubahan terlebih dahulu", tone: "warn" });
      return;
    }
    setBaseline(site);
    setDraft(toPayload(site));
    setPhotos(
      (site.photos ?? []).map((photo, index) => ({
        id: `photo-${index}`,
        url: photo.src,
        alt: photo.alt,
      })),
    );
    onEditingChange(section);
  }

  const save = useMutation({
    mutationFn: async (section: SiteEditSection) => {
      const latest = (await fetchSites()).find((item) => item.id === site.id);
      if (!latest)
        throw new Error("Cabang tidak ditemukan. Muat ulang halaman untuk memeriksa data.");
      if (
        JSON.stringify(sectionValues(latest, section)) !==
        JSON.stringify(sectionValues(baseline, section))
      ) {
        throw new Error(
          "Bagian ini telah diubah di tempat lain. Salin perubahan Anda, lalu muat ulang halaman.",
        );
      }
      const photoDraft = photos.map((photo) => ({ src: photo.url, alt: photo.alt }));
      return updateSite(site.id, sectionUpdate(section, { ...draft, photos: photoDraft }));
    },
    onSuccess: (updated) => {
      qc.setQueryData<Site[]>(["sites"], (current) =>
        current?.map((item) => (item.id === updated.id ? updated : item)),
      );
      void qc.invalidateQueries({ queryKey: ["sites"] });
      onEditingChange(null);
      toast({ title: "Cabang diperbarui", tone: "ok" });
    },
    onError: (error) => {
      const detail = (error as { response?: { data?: { message?: string } } }).response?.data
        ?.message;
      toast({
        title: "Gagal menyimpan cabang",
        description:
          detail || (error instanceof Error ? error.message : "Periksa data dan coba lagi."),
        tone: "danger",
      });
    },
  });

  const editAction = (section: SiteEditSection) =>
    editing === section ? (
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="ghost"
          disabled={save.isPending || uploading}
          onClick={() => onEditingChange(null)}
        >
          Batal
        </Button>
        <Button
          size="sm"
          loading={save.isPending}
          loadingLabel="Menyimpan cabang"
          disabled={
            uploading || (section === "identity" && (!draft.name.trim() || !draft.slug.trim()))
          }
          onClick={() => save.mutate(section)}
        >
          Simpan
        </Button>
      </div>
    ) : (
      <Button
        size="sm"
        variant="ghost"
        leadingIcon={<IconEdit size={14} />}
        disabled={save.isPending || Boolean(editing)}
        onClick={() => startEdit(section)}
      >
        Ubah
      </Button>
    );

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <div className="space-y-4">
        <Card>
          <Card.Header title="Identitas" action={editAction("identity")} />
          <dl className="divide-y divide-hairline dark:divide-darkHairline">
            <SiteFields
              section="identity"
              value={editing === "identity" ? draft : toPayload(site)}
              editing={editing === "identity"}
              displayStatus={displayStatus}
              onChange={setDraft}
              onCopySlug={() => void copy(site.slug, "Slug")}
            />
            <SiteInfoRow label="Cabang utama">{site.is_primary ? "Ya" : "Tidak"}</SiteInfoRow>
            {publicUrl ? (
              <SiteInfoRow label="Halaman publik">
                <a
                  href={publicUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2"
                >
                  Buka halaman
                </a>
              </SiteInfoRow>
            ) : null}
            <SiteInfoRow label="ID cabang">
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-inkSecondary dark:text-darkSecondary">
                <span className="select-all break-all">{site.id}</span>
                <ActionIconButton
                  label="Salin ID cabang"
                  icon={<IconCopy size={13} />}
                  onClick={() => void copy(site.id, "ID cabang")}
                />
              </span>
            </SiteInfoRow>
          </dl>
          {editing !== "identity" && displayStatus === "Belum siap tayang" ? (
            <p className="mt-3 text-xs text-inkSecondary dark:text-darkSecondary">
              Lengkapi resource, jadwal, dan pembayaran agar cabang siap tayang.
            </p>
          ) : null}
        </Card>
        <Card>
          <Card.Header title="Lokasi & kontak" action={editAction("location")} />
          <dl className="divide-y divide-hairline dark:divide-darkHairline">
            <SiteFields
              section="location"
              value={editing === "location" ? draft : toPayload(site)}
              editing={editing === "location"}
              onChange={setDraft}
            />
          </dl>
          <SiteMap
            address={editing === "location" ? draft.address : site.address}
            city={editing === "location" ? draft.city : site.city}
          />
        </Card>
      </div>
      <Card>
        <Card.Header title="Foto cabang" action={editAction("photos")} />
        {editing === "photos" ? (
          <div>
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
              folder={`sites/${site.slug}`}
              addLabel="Tambah foto"
              max={10}
            />
          </div>
        ) : site.photos?.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {site.photos.map((photo, index) => (
              <img
                key={`${photo.src}-${index}`}
                src={photo.src}
                alt={photo.alt || `${site.name} ${index + 1}`}
                className="aspect-[4/3] w-full rounded-[12px] bg-subtle object-cover dark:bg-darkSubtle"
                loading="lazy"
              />
            ))}
          </div>
        ) : (
          <div className="rounded-[14px] bg-subtle px-4 py-6 text-center dark:bg-darkSubtle">
            <p className="text-[13px] text-inkSecondary dark:text-darkSecondary">
              Belum ada foto cabang.
            </p>
            <Button
              className="mt-3"
              size="sm"
              variant="secondary"
              disabled={Boolean(editing)}
              onClick={() => startEdit("photos")}
            >
              Tambah foto
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
