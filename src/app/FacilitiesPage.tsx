import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { type FasilitasItem, ICON_OPTIONS, rowId } from "@/features/content/model";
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
import { FilterDropdown } from "@/shared/FilterDropdown";
import { Field, Input, Textarea } from "@/shared/Input";
import { IconBuilding, IconEdit, IconGrid, IconLayers, IconPlus, IconTrash } from "@/shared/icons";
import { ListCard } from "@/shared/ListCard";
import { PageHeader } from "@/shared/PageHeader";
import { SidePanel } from "@/shared/SidePanel";
import { StatCard } from "@/shared/StatCard";
import { ErrorState, StatSkeleton } from "@/shared/States";
import { Thumbnail } from "@/shared/Thumbnail";
import { useToast } from "@/shared/Toast";
import type { ViewMode } from "@/shared/ViewToggle";

const ICON_SELECT_OPTIONS = ICON_OPTIONS.map((o) => ({ value: o.value, label: o.label }));

function iconLabelOf(value: string): string {
  return ICON_OPTIONS.find((o) => o.value === value)?.label ?? (value || "Default");
}

function emptyItem(): FasilitasItem {
  return {
    id: rowId("fas"),
    judul: "",
    deskripsi: "",
    ikon: ICON_OPTIONS[0]?.value ?? "",
    category_tag: "",
    image: "",
    specs: [],
  };
}

export default function FacilitiesPage() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const [siteId, setSiteId] = React.useState("");
  const [view, setView] = React.useState<ViewMode>("list");
  const [search, setSearch] = React.useState("");
  const [panelOpen, setPanelOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<FasilitasItem | null>(null);
  const [draft, setDraft] = React.useState<FasilitasItem>(emptyItem);
  const [pendingDelete, setPendingDelete] = React.useState<FasilitasItem | null>(null);

  const sitesQ = useQuery({ queryKey: ["content-sites"], queryFn: fetchSites });
  const contentQ = useQuery({
    queryKey: ["content-theme", siteId],
    queryFn: () => fetchContentTheme(siteId),
  });

  const sites = sitesQ.data ?? [];
  const form = contentQ.data?.form;
  const items = form?.fasilitas ?? [];
  const isEnabled = form?.enabled.fasilitas ?? true;

  const filtered = React.useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((it) =>
      [it.judul, it.deskripsi, it.ikon].some((v) => (v ?? "").toLowerCase().includes(needle)),
    );
  }, [items, search]);

  const withDesc = items.filter((it) => it.deskripsi.trim().length > 0).length;
  const withIcon = items.filter((it) => it.ikon.trim().length > 0).length;

  const persist = useMutation({
    mutationFn: async (next: { list: FasilitasItem[]; enabled?: boolean; message: string }) => {
      if (!form) throw new Error("Data belum dimuat.");
      await saveSingleSection(
        siteId,
        {
          ...form,
          fasilitas: next.list,
          enabled: { ...form.enabled, fasilitas: next.enabled ?? isEnabled },
        },
        "fasilitas",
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
        title: "Gagal menyimpan fasilitas",
        description: apiErrorMessage(err, "Periksa kembali isian."),
        tone: "danger",
      }),
  });

  const openCreate = () => {
    if (contentQ.isLoading || contentQ.isError || !contentQ.data) return;
    setEditing(null);
    setDraft(emptyItem());
    setPanelOpen(true);
  };

  const openEdit = (item: FasilitasItem) => {
    setEditing(item);
    setDraft({ ...item });
    setPanelOpen(true);
  };

  const handleSave = () => {
    if (contentQ.isLoading || contentQ.isError || !contentQ.data) return;
    const cleaned = {
      ...draft,
      judul: draft.judul.trim(),
      deskripsi: draft.deskripsi.trim(),
      category_tag: draft.category_tag.trim(),
      specs: draft.specs.map((x) => x.trim()).filter(Boolean),
    };
    const nextList = editing
      ? items.map((it) => (it.id === editing.id ? cleaned : it))
      : [...items, cleaned];
    persist.mutate({
      list: nextList,
      message: editing ? "Fasilitas diperbarui" : "Fasilitas ditambahkan",
    });
  };

  const handleDelete = (item: FasilitasItem) => {
    persist.mutate({
      list: items.filter((it) => it.id !== item.id),
      message: "Fasilitas dihapus",
    });
  };

  const actionsFor = (item: FasilitasItem): RowAction[] => [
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
        title="Fasilitas"
        description="Daftar keunggulan & fasilitas yang tampil di halaman publik venue."
        actions={
          <Button
            size="sm"
            leadingIcon={<IconPlus size={14} />}
            onClick={openCreate}
            disabled={!form}
          >
            Tambah fasilitas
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
            label="Total fasilitas"
            value={items.length}
            pill={siteId ? "override cabang" : "level tenant"}
          />
          <StatCard
            label="Dengan deskripsi"
            value={withDesc}
            pill={items.length > 0 ? `${Math.round((withDesc / items.length) * 100)}%` : undefined}
            pillTone="sage"
          />
          <StatCard
            label="Dengan ikon"
            value={withIcon}
            pill={items.length > 0 ? `${Math.round((withIcon / items.length) * 100)}%` : undefined}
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
          <DataTable<FasilitasItem>
            columns={[
              {
                key: "judul",
                header: "Fasilitas",
                cell: (item) => (
                  <div className="flex items-center gap-2.5">
                    <Thumbnail seed={item.judul || "F"} size="sm" />
                    <span className="truncate font-medium text-inkPrimary dark:text-darkInk">
                      {item.judul}
                    </span>
                  </div>
                ),
              },
              {
                key: "deskripsi",
                header: "Deskripsi",
                cell: (item) => (
                  <span className="line-clamp-1 text-inkSecondary dark:text-darkSecondary">
                    {item.deskripsi || "—"}
                  </span>
                ),
              },
              {
                key: "ikon",
                header: "Ikon",
                cell: (item) => (
                  <Badge tone="neutral" dot={false}>
                    {iconLabelOf(item.ikon)}
                  </Badge>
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
              placeholder: "Cari fasilitas…",
              ariaLabel: "Cari fasilitas",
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
                  cover={<Thumbnail seed={item.judul || "F"} size="sm" />}
                  title={item.judul}
                  subtitle={`Ikon: ${iconLabelOf(item.ikon)}`}
                  description={item.deskripsi || "Belum ada deskripsi."}
                  badge={
                    <Badge tone="neutral" dot={false}>
                      {iconLabelOf(item.ikon)}
                    </Badge>
                  }
                  actions={actionsFor(item)}
                />
              ),
            }}
            actions={actionsFor}
            onRowClick={(item) => openEdit(item)}
            empty={
              showEmpty
                ? {
                    icon: <IconGrid size={16} />,
                    title: "Belum ada fasilitas",
                    hint: "Contoh: Parkir luas gratis, Ruang ganti & shower, Lampu LED 800 lux.",
                    action: (
                      <Button size="sm" leadingIcon={<IconPlus size={14} />} onClick={openCreate}>
                        Tambah fasilitas
                      </Button>
                    ),
                  }
                : {
                    title: "Tidak ada fasilitas cocok",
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
        title={editing ? editing.judul || "Ubah fasilitas" : "Fasilitas baru"}
        description={
          editing
            ? "Perbarui judul, deskripsi, atau ikon fasilitas."
            : "Tambahkan fasilitas yang tampil di halaman publik."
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
                disabled={persist.isPending || !draft.judul.trim()}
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
          <Field label="Judul fasilitas" required>
            <Input
              value={draft.judul}
              onChange={(e) => setDraft((d) => ({ ...d, judul: e.target.value }))}
              placeholder="Mis. Ruang ganti & shower"
              autoFocus
            />
          </Field>

          <Field label="Ikon">
            <FilterDropdown
              fullWidth
              hideEmptyOption
              ariaLabel="Pilih ikon fasilitas"
              placeholder="Pilih ikon…"
              icon={<IconLayers size={14} />}
              value={draft.ikon}
              onChange={(v) => setDraft((d) => ({ ...d, ikon: v }))}
              options={ICON_SELECT_OPTIONS}
            />
          </Field>

          <Field label="Deskripsi" hint="Penjelasan singkat fasilitas di halaman publik.">
            <Textarea
              rows={4}
              value={draft.deskripsi}
              onChange={(e) => setDraft((d) => ({ ...d, deskripsi: e.target.value }))}
              placeholder="Contoh: Ruang ganti terpisah lengkap dengan loker dan air panas."
            />
          </Field>
        </div>
      </SidePanel>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Hapus fasilitas?"
        description={
          pendingDelete ? `${pendingDelete.judul} akan dihapus dari halaman publik.` : undefined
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
