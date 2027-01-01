import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { apiErrorMessage, fetchSites } from "@/features/content/service";
import {
  createInstructor,
  deactivateInstructor,
  type InstructorRecord,
  listInstructors,
  updateInstructor,
} from "@/features/instructor/service";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { FilterDropdown } from "@/shared/FilterDropdown";
import { ImageField } from "@/shared/ImageDropzone";
import { Field, Input, Textarea } from "@/shared/Input";
import { IconEdit, IconPlus, IconUsers } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { SidePanel } from "@/shared/SidePanel";
import { EmptyState, ErrorState, LoadingState } from "@/shared/States";
import { useToast } from "@/shared/Toast";

interface InstructorForm {
  site_id: string;
  name: string;
  specialty: string;
  bio: string;
  photo_url: string;
  phone: string;
  email: string;
  certificationsText: string;
  instagram: string;
  tiktok: string;
  linkedin: string;
  is_active: boolean;
}

const EMPTY_FORM: InstructorForm = {
  site_id: "",
  name: "",
  specialty: "",
  bio: "",
  photo_url: "",
  phone: "",
  email: "",
  certificationsText: "",
  instagram: "",
  tiktok: "",
  linkedin: "",
  is_active: true,
};

function toForm(item: InstructorRecord): InstructorForm {
  return {
    site_id: item.site_id ?? "",
    name: item.name,
    specialty: item.specialty,
    bio: item.bio,
    photo_url: item.photo_url,
    phone: item.phone,
    email: item.email,
    certificationsText: item.certifications.join("\n"),
    instagram: item.socials.instagram ?? "",
    tiktok: item.socials.tiktok ?? "",
    linkedin: item.socials.linkedin ?? "",
    is_active: item.is_active,
  };
}

export default function InstructorMasterPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({ queryKey: ["instructors-master"], queryFn: listInstructors });
  const sitesQ = useQuery({ queryKey: ["content-sites"], queryFn: fetchSites });

  const [panelOpen, setPanelOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<InstructorRecord | null>(null);
  const [form, setForm] = React.useState<InstructorForm>(EMPTY_FORM);

  const sites = sitesQ.data ?? [];
  const siteName = (id?: string | null) =>
    id ? (sites.find((s) => s.id === id)?.name ?? "Cabang") : "Semua cabang";

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setPanelOpen(true);
  }

  function openEdit(item: InstructorRecord) {
    setEditing(item);
    setForm(toForm(item));
    setPanelOpen(true);
  }

  const save = useMutation({
    mutationFn: async () => {
      const socials: Record<string, string> = {};
      if (form.instagram.trim()) socials.instagram = form.instagram.trim();
      if (form.tiktok.trim()) socials.tiktok = form.tiktok.trim();
      if (form.linkedin.trim()) socials.linkedin = form.linkedin.trim();
      const payload = {
        site_id: form.site_id || null,
        name: form.name.trim(),
        specialty: form.specialty.trim(),
        bio: form.bio.trim(),
        photo_url: form.photo_url.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        certifications: form.certificationsText
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean),
        socials,
        is_active: form.is_active,
      };
      if (editing) return updateInstructor(editing.id, payload);
      return createInstructor(payload);
    },
    onSuccess: () => {
      toast({ title: editing ? "Instruktur diperbarui" : "Instruktur ditambahkan" });
      setPanelOpen(false);
      void qc.invalidateQueries({ queryKey: ["instructors-master"] });
    },
    onError: (err) => {
      toast({
        title: "Gagal menyimpan instruktur",
        description: apiErrorMessage(err, "Periksa kembali data instruktur."),
        tone: "danger",
      });
    },
  });

  const deactivate = useMutation({
    mutationFn: (id: string) => deactivateInstructor(id),
    onSuccess: () => {
      toast({ title: "Instruktur dinonaktifkan" });
      setPanelOpen(false);
      void qc.invalidateQueries({ queryKey: ["instructors-master"] });
    },
    onError: (err) => {
      toast({
        title: "Gagal menonaktifkan instruktur",
        description: apiErrorMessage(err, "Coba lagi."),
        tone: "danger",
      });
    },
  });

  const items = query.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Master Instruktur"
        description="Kelola profil coach, kontak, sertifikasi, dan status aktif untuk penjadwalan anti-bentrok."
        actions={
          <Button type="button" onClick={openCreate}>
            <IconPlus className="h-4 w-4" />
            Tambah Instruktur
          </Button>
        }
      />
      {sitesQ.isError ? (
        <ErrorState
          error={sitesQ.error}
          title="Daftar cabang gagal dimuat"
          onRetry={() => void sitesQ.refetch()}
        />
      ) : null}

      {query.isLoading ? (
        <LoadingState rows={4} />
      ) : query.isError ? (
        <ErrorState
          error={query.error}
          title="Gagal memuat instruktur"
          hint={apiErrorMessage(query.error, "Coba muat ulang halaman.")}
          onRetry={() => void query.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<IconUsers />}
          title="Belum ada instruktur"
          hint="Tambahkan coach pertama agar bisa di-mapping ke jadwal & pengganti."
          action={
            <Button type="button" onClick={openCreate}>
              Tambah Instruktur
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <Card key={item.id} className="flex flex-col justify-between gap-4 p-5">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {item.photo_url ? (
                      <img
                        src={item.photo_url}
                        alt={item.name}
                        className="h-12 w-12 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-muted font-bold text-ink">
                        {item.name.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <h3 className="font-bold text-ink">{item.name}</h3>
                      <p className="text-xs text-ink-muted">{item.specialty || "Coach"}</p>
                    </div>
                  </div>
                  <Badge tone={item.is_active ? "ok" : "danger"}>
                    {item.is_active ? "Aktif" : "Nonaktif"}
                  </Badge>
                </div>

                <p className="text-xs text-ink-muted">{siteName(item.site_id)}</p>
                {item.bio && <p className="text-xs leading-relaxed text-ink-muted">{item.bio}</p>}

                {(item.phone || item.email) && (
                  <div className="space-y-0.5 border-t border-line pt-2.5 text-xs text-ink-muted">
                    {item.phone && <p>WA: {item.phone}</p>}
                    {item.email && <p>Email: {item.email}</p>}
                  </div>
                )}

                {item.certifications.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {item.certifications.slice(0, 3).map((cert) => (
                      <Badge key={cert} tone="info">
                        {cert}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              <Button
                type="button"
                variant="secondary"
                className="w-full"
                onClick={() => openEdit(item)}
              >
                <IconEdit className="h-4 w-4" />
                Edit Profil
              </Button>
            </Card>
          ))}
        </div>
      )}

      <SidePanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        title={editing ? `Edit Instruktur · ${editing.name}` : "Tambah Instruktur"}
        description="Data ini dipakai untuk jadwal, substitute coach, dan pemilihan custom saat checkout."
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <div>
              {editing?.is_active && (
                <Button
                  type="button"
                  variant="danger"
                  disabled={deactivate.isPending}
                  onClick={() => deactivate.mutate(editing.id)}
                >
                  Nonaktifkan
                </Button>
              )}
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={() => setPanelOpen(false)}>
                Batal
              </Button>
              <Button
                type="button"
                disabled={save.isPending || !form.name.trim()}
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
          <Field label="Nama instruktur">
            <Input
              value={form.name}
              placeholder="Coach Rina"
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Spesialisasi">
              <Input
                value={form.specialty}
                placeholder="Vinyasa & Pilates"
                onChange={(e) => setForm((f) => ({ ...f, specialty: e.target.value }))}
              />
            </Field>
            <Field label="Cabang">
              <FilterDropdown
                fullWidth
                value={form.site_id}
                onChange={(value) => setForm((f) => ({ ...f, site_id: value }))}
                placeholder="Semua cabang"
                options={sites.map((s) => ({ value: s.id, label: s.name }))}
              />
            </Field>
          </div>
          <ImageField
            label="Foto profil"
            hint="PNG/JPG/WebP maks 8 MB"
            value={form.photo_url}
            alt={form.name || "Foto instruktur"}
            folder="instruktur"
            onChange={(photo_url) => setForm((f) => ({ ...f, photo_url }))}
          />
          <Field label="Bio singkat">
            <Textarea
              rows={2}
              value={form.bio}
              onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="No. WhatsApp">
              <Input
                value={form.phone}
                placeholder="62812…"
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </Field>
            <Field label="Email">
              <Input
                type="email"
                value={form.email}
                placeholder="coach@studio.id"
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              />
            </Field>
          </div>
          <Field label="Sertifikasi / Achievement" hint="Satu baris untuk satu item.">
            <Textarea
              rows={3}
              value={form.certificationsText}
              placeholder={"RYT-200 Yoga Alliance\nCPR Certified"}
              onChange={(e) => setForm((f) => ({ ...f, certificationsText: e.target.value }))}
            />
          </Field>
          <div className="grid grid-cols-3 gap-2">
            <Field label="Instagram">
              <Input
                value={form.instagram}
                placeholder="@coach"
                onChange={(e) => setForm((f) => ({ ...f, instagram: e.target.value }))}
              />
            </Field>
            <Field label="TikTok">
              <Input
                value={form.tiktok}
                placeholder="@coach"
                onChange={(e) => setForm((f) => ({ ...f, tiktok: e.target.value }))}
              />
            </Field>
            <Field label="LinkedIn">
              <Input
                value={form.linkedin}
                placeholder="in/coach"
                onChange={(e) => setForm((f) => ({ ...f, linkedin: e.target.value }))}
              />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
            />
            Aktif (muncul di pilihan jadwal & booking)
          </label>
        </div>
      </SidePanel>
    </div>
  );
}
