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
import { DataTable } from "@/shared/DataTable";
import { FilterDropdown } from "@/shared/FilterDropdown";
import { ImageField } from "@/shared/ImageDropzone";
import { Field, Input, Textarea } from "@/shared/Input";
import { IconEdit, IconPlus, IconUsers } from "@/shared/icons";
import { ListCard } from "@/shared/ListCard";
import { PageHeader } from "@/shared/PageHeader";
import { SidePanel } from "@/shared/SidePanel";
import { ErrorState } from "@/shared/States";
import { Thumbnail } from "@/shared/Thumbnail";
import { useToast } from "@/shared/Toast";
import type { ViewMode } from "@/shared/ViewToggle";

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

  const [view, setView] = React.useState<ViewMode>("grid");
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [siteFilter, setSiteFilter] = React.useState("");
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
  const filtered = items.filter((item) => {
    const needle = search.trim().toLowerCase();
    return (
      [item.name, item.specialty, item.bio].some((value) =>
        (value ?? "").toLowerCase().includes(needle),
      ) &&
      (!status || (status === "active" ? item.is_active : !item.is_active)) &&
      (!siteFilter || item.site_id === siteFilter)
    );
  });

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

      <Card>
        <Card.Body className="p-0">
          <DataTable<InstructorRecord>
            rows={filtered}
            getRowId={(item) => item.id}
            isLoading={query.isLoading}
            error={query.isError}
            errorDetail={query.error}
            onRetry={() => void query.refetch()}
            search={{
              value: search,
              onChange: setSearch,
              placeholder: "Cari nama atau spesialisasi…",
              ariaLabel: "Cari instruktur",
            }}
            filters={[
              {
                kind: "dropdown",
                ariaLabel: "Filter cabang instruktur",
                placeholder: "Semua cabang",
                value: siteFilter,
                onChange: setSiteFilter,
                options: sites.map((site) => ({ value: site.id, label: site.name })),
              },
              {
                kind: "dropdown",
                ariaLabel: "Filter status instruktur",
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
              search.trim() || status || siteFilter
                ? () => {
                    setSearch("");
                    setStatus("");
                    setSiteFilter("");
                  }
                : undefined
            }
            view={{ value: view, onChange: setView }}
            columns={[
              {
                key: "name",
                header: "Nama",
                cell: (item) => (
                  <span className="flex items-center gap-2.5">
                    <Thumbnail seed={item.name} src={item.photo_url || null} size="sm" />
                    <span className="font-medium">{item.name}</span>
                  </span>
                ),
              },
              { key: "specialty", header: "Spesialisasi", cell: (item) => item.specialty || "—" },
              { key: "site", header: "Cabang", cell: (item) => siteName(item.site_id) },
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
              {
                label: "Edit instruktur",
                icon: <IconEdit size={14} />,
                onClick: () => openEdit(item),
              },
            ]}
            grid={{
              render: (item) => (
                <ListCard
                  title={item.name}
                  subtitle={item.specialty || "Coach"}
                  cover={<Thumbnail seed={item.name} src={item.photo_url || null} size="sm" />}
                  description={
                    <>
                      <span className="block">{siteName(item.site_id)}</span>
                      {item.bio && <span className="mt-1 block">{item.bio}</span>}
                    </>
                  }
                  badge={
                    <Badge tone={item.is_active ? "ok" : "danger"}>
                      {item.is_active ? "Aktif" : "Nonaktif"}
                    </Badge>
                  }
                  onClick={() => openEdit(item)}
                  actions={[
                    {
                      label: "Edit instruktur",
                      icon: <IconEdit size={14} />,
                      onClick: () => openEdit(item),
                    },
                  ]}
                />
              ),
            }}
            empty={{
              icon: <IconUsers />,
              title: items.length ? "Tidak ada instruktur yang cocok" : "Belum ada instruktur",
              hint: items.length
                ? "Ubah pencarian atau filter."
                : "Tambahkan coach pertama agar bisa di-mapping ke jadwal & pengganti.",
              action: !items.length ? (
                <Button onClick={openCreate}>Tambah Instruktur</Button>
              ) : undefined,
            }}
          />
        </Card.Body>
      </Card>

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
