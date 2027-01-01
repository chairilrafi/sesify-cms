import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { type InstrukturItem, rowId } from "@/features/content/model";
import {
  apiErrorMessage,
  fetchContentTheme,
  fetchSites,
  saveSingleSection,
} from "@/features/content/service";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable, type RowAction } from "@/shared/DataTable";
import { ConfirmDialog } from "@/shared/Dialog";
import { ImageField } from "@/shared/ImageDropzone";
import { Field, Input, Textarea } from "@/shared/Input";
import { IconBuilding, IconEdit, IconPlus, IconTrash, IconUsers } from "@/shared/icons";
import { ListCard } from "@/shared/ListCard";
import { PageHeader } from "@/shared/PageHeader";
import { SidePanel } from "@/shared/SidePanel";
import { StatCard } from "@/shared/StatCard";
import { ErrorState, StatSkeleton } from "@/shared/States";
import { Thumbnail } from "@/shared/Thumbnail";
import { useToast } from "@/shared/Toast";
import type { ViewMode } from "@/shared/ViewToggle";

function emptyItem(nextOrder: number): InstrukturItem {
  return {
    id: rowId("ins"),
    nama: "",
    peran: "",
    bio: "",
    foto_url: "",
    urutan: String(nextOrder),
    credential: "",
    branch_slug: "",
    linked_category: "",
    highlight_stat: "",
    rating: "",
    cta_text: "",
  };
}

export default function InstructorsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const [siteId, setSiteId] = React.useState("");
  const [view, setView] = React.useState<ViewMode>("list");
  const [search, setSearch] = React.useState("");
  const [panelOpen, setPanelOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<InstrukturItem | null>(null);
  const [draft, setDraft] = React.useState<InstrukturItem>(() => emptyItem(1));
  const [pendingDelete, setPendingDelete] = React.useState<InstrukturItem | null>(null);

  const sitesQ = useQuery({ queryKey: ["content-sites"], queryFn: fetchSites });
  const contentQ = useQuery({
    queryKey: ["content-theme", siteId],
    queryFn: () => fetchContentTheme(siteId),
  });

  const sites = sitesQ.data ?? [];
  const form = contentQ.data?.form;
  const items = form?.instruktur.items ?? [];
  const isEnabled = form?.enabled.instruktur ?? true;

  const filtered = React.useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((it) =>
      [it.nama, it.peran, it.bio].some((v) => (v ?? "").toLowerCase().includes(needle)),
    );
  }, [items, search]);

  const withPhoto = items.filter((it) => it.foto_url.trim().length > 0).length;
  const withBio = items.filter((it) => it.bio.trim().length > 0).length;

  const persist = useMutation({
    mutationFn: async (next: { list: InstrukturItem[]; message: string }) => {
      if (!form) throw new Error("Data belum dimuat.");
      await saveSingleSection(
        siteId,
        {
          ...form,
          instruktur: { ...form.instruktur, items: next.list },
        },
        "instruktur",
      );
      return next.message;
    },
    onSuccess: (message) => {
      toast({ title: message, tone: "ok" });
      void qc.invalidateQueries({ queryKey: ["content-theme", siteId] });
      setPanelOpen(false);
      setPendingDelete(null);
    },
    onError: (err) =>
      toast({
        title: "Gagal menyimpan instruktur",
        description: apiErrorMessage(err, "Periksa kembali isian."),
        tone: "danger",
      }),
  });

  const openCreate = () => {
    if (contentQ.isLoading || contentQ.isError || !contentQ.data) return;
    setEditing(null);
    setDraft(emptyItem(items.length + 1));
    setPanelOpen(true);
  };

  const openEdit = (item: InstrukturItem) => {
    setEditing(item);
    setDraft({ ...item });
    setPanelOpen(true);
  };

  const handleSave = () => {
    if (contentQ.isLoading || contentQ.isError || !contentQ.data) return;
    const cleaned = {
      ...draft,
      nama: draft.nama.trim(),
      peran: draft.peran.trim(),
      bio: draft.bio.trim(),
    };
    const nextList = editing
      ? items.map((it) => (it.id === editing.id ? cleaned : it))
      : [...items, cleaned];
    persist.mutate({
      list: nextList,
      message: editing ? "Instruktur diperbarui" : "Instruktur ditambahkan",
    });
  };

  const handleDelete = (item: InstrukturItem) => {
    persist.mutate({
      list: items.filter((it) => it.id !== item.id),
      message: "Instruktur dihapus",
    });
  };

  const actionsFor = (item: InstrukturItem): RowAction[] => [
    {
      label: "Ubah",
      icon: <IconEdit size={14} />,
      onClick: () => openEdit(item),
    },
    {
      label: "Hapus",
      tone: "danger",
      icon: <IconTrash size={14} />,
      onClick: () => setPendingDelete(item),
    },
  ];

  const showEmpty = !contentQ.isLoading && !contentQ.isError && items.length === 0;

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Instruktur"
        description="Profil pelatih, dokter, atau instruktur yang tampil di halaman publik."
        actions={
          <Button
            size="sm"
            leadingIcon={<IconPlus size={14} />}
            onClick={openCreate}
            disabled={!form}
          >
            Tambah instruktur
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

      {/* KPI SSOT SESIFY */}
      {contentQ.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <StatSkeleton key={i} />
          ))}
        </div>
      ) : contentQ.isError ? null : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total instruktur"
            value={items.length}
            pill={siteId ? "override cabang" : "level tenant"}
          />
          <StatCard
            label="Dengan foto"
            value={withPhoto}
            pill={items.length > 0 ? `${Math.round((withPhoto / items.length) * 100)}%` : undefined}
            pillTone="sage"
          />
          <StatCard
            label="Dengan bio"
            value={withBio}
            pill={items.length > 0 ? `${Math.round((withBio / items.length) * 100)}%` : undefined}
          />
          <StatCard
            label="Status publik"
            value={isEnabled ? "Aktif" : "Mati"}
            pill={isEnabled ? "tampil" : "disembunyikan"}
            pillTone={isEnabled ? "sage" : "neutral"}
          />
        </div>
      )}

      <Card>
        <Card.Body className="p-0">
          <DataTable<InstrukturItem>
            columns={[
              {
                key: "nama",
                header: "Nama",
                cell: (item) => (
                  <div className="flex items-center gap-2.5">
                    <Thumbnail seed={item.nama || "I"} src={item.foto_url || null} size="sm" />
                    <span className="truncate font-medium text-inkPrimary dark:text-darkInk">
                      {item.nama}
                    </span>
                  </div>
                ),
              },
              {
                key: "peran",
                header: "Peran",
                cell: (item) => (
                  <span className="text-inkSecondary dark:text-darkSecondary">
                    {item.peran || "—"}
                  </span>
                ),
              },
              {
                key: "bio",
                header: "Bio",
                cell: (item) => (
                  <span className="line-clamp-1 text-inkSecondary dark:text-darkSecondary">
                    {item.bio || "—"}
                  </span>
                ),
              },
              {
                key: "urutan",
                header: "Urutan",
                align: "right",
                cell: (item) => (
                  <span className="font-tabular text-inkSecondary dark:text-darkSecondary">
                    {item.urutan || "—"}
                  </span>
                ),
              },
            ]}
            rows={filtered}
            isLoading={contentQ.isLoading}
            error={contentQ.isError}
            errorDetail={contentQ.error}
            onRetry={() => void contentQ.refetch()}
            search={{
              value: search,
              onChange: setSearch,
              placeholder: "Cari nama atau peran…",
              ariaLabel: "Cari instruktur",
            }}
            filters={[
              {
                kind: "dropdown",
                ariaLabel: "Pilih cabang",
                placeholder: "Level tenant (semua)",
                icon: <IconBuilding size={13} />,
                value: siteId,
                onChange: setSiteId,
                options: sites.map((s) => ({ value: s.id, label: s.name })),
              },
            ]}
            onReset={
              search.trim() || siteId
                ? () => {
                    setSearch("");
                    setSiteId("");
                  }
                : undefined
            }
            view={{ value: view, onChange: setView }}
            grid={{
              render: (item) => (
                <ListCard
                  onClick={() => openEdit(item)}
                  cover={
                    <Thumbnail seed={item.nama || "I"} src={item.foto_url || null} size="sm" />
                  }
                  title={item.nama}
                  subtitle={item.peran || "Instruktur"}
                  description={item.bio || "Belum ada bio."}
                  badge={
                    <Badge tone="neutral" dot={false}>
                      Urutan {item.urutan || "—"}
                    </Badge>
                  }
                  actions={[actionsFor(item)[0]]}
                />
              ),
            }}
            actions={actionsFor}
            onRowClick={(item) => openEdit(item)}
            empty={
              showEmpty
                ? {
                    icon: <IconUsers size={16} />,
                    title: "Belum ada instruktur",
                    hint: "Tambahkan profil pelatih atau instruktur agar pengunjung lebih yakin.",
                    action: (
                      <Button size="sm" leadingIcon={<IconPlus size={14} />} onClick={openCreate}>
                        Tambah instruktur
                      </Button>
                    ),
                  }
                : {
                    title: "Tidak ada instruktur cocok",
                    hint: "Ubah kata kunci pencarian.",
                    action: (
                      <Button size="sm" variant="ghost" onClick={() => setSearch("")}>
                        Reset pencarian
                      </Button>
                    ),
                  }
            }
          />
        </Card.Body>
      </Card>

      <SidePanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        width="w-full sm:w-[440px]"
        title={editing ? editing.nama || "Ubah instruktur" : "Instruktur baru"}
        description={
          editing
            ? "Perbarui foto, peran, bio, atau urutan tampil."
            : "Tambahkan profil instruktur atau pelatih."
        }
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            {editing ? (
              <Button
                variant="secondary"
                size="sm"
                className="text-inkSecondary dark:text-darkSecondary hover:text-[var(--status-danger-fg)]"
                disabled={persist.isPending}
                onClick={() => setPendingDelete(editing)}
              >
                Hapus
              </Button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPanelOpen(false)}
                disabled={persist.isPending}
              >
                Batal
              </Button>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={persist.isPending || !draft.nama.trim()}
                loading={persist.isPending}
                loadingLabel="Menyimpan"
              >
                {"Simpan"}
              </Button>
            </div>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <ImageField
            label="Foto profil"
            hint="PNG/JPG/WebP maks 8 MB"
            value={draft.foto_url}
            alt={draft.nama || "Foto instruktur"}
            folder="instruktur"
            onChange={(foto_url) => setDraft((d) => ({ ...d, foto_url }))}
          />

          <Field label="Nama lengkap" required>
            <Input
              value={draft.nama}
              onChange={(e) => setDraft((d) => ({ ...d, nama: e.target.value }))}
              placeholder="Mis. Coach Dimas"
              autoFocus
            />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="sm:col-span-2">
              <Field label="Peran / Spesialisasi">
                <Input
                  value={draft.peran}
                  onChange={(e) => setDraft((d) => ({ ...d, peran: e.target.value }))}
                  placeholder="Mis. Head Coach Padel"
                />
              </Field>
            </div>
            <Field label="Urutan">
              <Input
                type="number"
                min={1}
                value={draft.urutan}
                onChange={(e) => setDraft((d) => ({ ...d, urutan: e.target.value }))}
                className="font-tabular"
              />
            </Field>
          </div>

          <Field label="Bio singkat" hint="Pengalaman atau sertifikasi utama.">
            <Textarea
              rows={4}
              value={draft.bio}
              onChange={(e) => setDraft((d) => ({ ...d, bio: e.target.value }))}
              placeholder="Ceritakan pengalaman singkat…"
            />
          </Field>
        </div>
      </SidePanel>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Hapus instruktur?"
        description={
          pendingDelete ? `${pendingDelete.nama} akan dihapus dari halaman publik.` : undefined
        }
        confirmLabel="Hapus"
        destructive
        busy={persist.isPending}
        onConfirm={() => pendingDelete && handleDelete(pendingDelete)}
        onClose={() => setPendingDelete(null)}
      />
    </div>
  );
}
