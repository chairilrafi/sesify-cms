import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { api } from "@/lib/api";
import { formatIDR } from "@/lib/format";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable, type RowAction } from "@/shared/DataTable";
import { ConfirmDialog } from "@/shared/Dialog";
import { FilterDropdown, type FilterDropdownOption } from "@/shared/FilterDropdown";
import { Field, Input } from "@/shared/Input";
import { IconClose, IconEdit, IconPlus, IconUsers } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { SidePanel } from "@/shared/SidePanel";
import { EmptyState, ErrorState, LoadingState } from "@/shared/States";
import { useToast } from "@/shared/Toast";

interface OpenMatch {
  id: string;
  slot_id: string;
  title: string;
  level: string;
  max_players: number;
  joined_count: number;
  price_per_player: number;
  status: "open" | "full" | "cancelled" | string;
  created_at: string;
}

interface SlotOption {
  id: string;
  resource_name?: string | null;
  start_at: string;
  end_at: string;
  status: string;
}

const LEVEL_OPTIONS: FilterDropdownOption[] = [
  { value: "all", label: "Semua level" },
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];

const STATUS_BADGE: Record<string, { label: string; tone: "ok" | "warn" | "neutral" | "danger" }> =
  {
    open: { label: "Terbuka", tone: "ok" },
    full: { label: "Penuh", tone: "warn" },
    cancelled: { label: "Dibatalkan", tone: "danger" },
  };

function slotLabel(s: SlotOption): string {
  const start = new Date(s.start_at);
  const end = new Date(s.end_at);
  const dateStr = start.toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
  const t1 = start.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  const t2 = end.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  return `${s.resource_name ?? "Slot"} · ${dateStr} ${t1}–${t2}`;
}

export default function OpenMatchesPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [panelOpen, setPanelOpen] = React.useState(false);
  const [editTarget, setEditTarget] = React.useState<OpenMatch | null>(null);
  const [cancelTarget, setCancelTarget] = React.useState<OpenMatch | null>(null);
  const [form, setForm] = React.useState({
    slot_id: "",
    title: "",
    level: "all",
    max_players: "4",
    price_per_player: "75000",
  });

  const matchesQ = useQuery({
    queryKey: ["open-matches"],
    queryFn: async () => {
      const res = await api.get("/api/tenant/v1/open-matches");
      return (res.data?.items ?? res.data ?? []) as OpenMatch[];
    },
  });

  const slotsQ = useQuery({
    queryKey: ["open-match-slots"],
    queryFn: async () => {
      const from = new Date();
      const to = new Date();
      to.setDate(to.getDate() + 30);
      const res = await api.get(
        `/api/tenant/v1/slots?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}&status=open`,
      );
      return (res.data?.items ?? res.data ?? []) as SlotOption[];
    },
    enabled: panelOpen && !editTarget,
  });

  const openCreate = () => {
    setEditTarget(null);
    setForm({
      slot_id: "",
      title: "",
      level: "all",
      max_players: "4",
      price_per_player: "75000",
    });
    setPanelOpen(true);
  };

  const openEdit = (m: OpenMatch) => {
    setEditTarget(m);
    setForm({
      slot_id: m.slot_id,
      title: m.title,
      level: m.level,
      max_players: String(m.max_players),
      price_per_player: String(m.price_per_player),
    });
    setPanelOpen(true);
  };

  const save = useMutation({
    mutationFn: async () => {
      if (editTarget) {
        await api.put(`/api/tenant/v1/open-matches/${editTarget.id}`, {
          title: form.title.trim(),
          level: form.level,
          max_players: Number(form.max_players),
          price_per_player: Number(form.price_per_player),
        });
        return;
      }
      await api.post("/api/tenant/v1/open-matches", {
        slot_id: form.slot_id,
        title: form.title.trim(),
        level: form.level,
        max_players: Number(form.max_players),
        price_per_player: Number(form.price_per_player),
      });
    },
    onSuccess: () => {
      toast({
        title: editTarget ? "Open match diperbarui" : "Open match dibuat",
        tone: "ok",
      });
      setPanelOpen(false);
      setEditTarget(null);
      setForm({
        slot_id: "",
        title: "",
        level: "all",
        max_players: "4",
        price_per_player: "75000",
      });
      void qc.invalidateQueries({ queryKey: ["open-matches"] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        "Pastikan slot, judul, jumlah pemain, dan harga valid.";
      toast({
        title: editTarget ? "Gagal memperbarui open match" : "Gagal membuat open match",
        description: msg,
        tone: "danger",
      });
    },
  });

  const cancel = useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/api/tenant/v1/open-matches/${id}/cancel`);
    },
    onSuccess: () => {
      toast({ title: "Open match dibatalkan", tone: "ok" });
      setCancelTarget(null);
      void qc.invalidateQueries({ queryKey: ["open-matches"] });
    },
    onError: () => toast({ title: "Gagal membatalkan open match", tone: "danger" }),
  });

  const items = matchesQ.data ?? [];
  const slotOptions: FilterDropdownOption[] = (slotsQ.data ?? []).map((s) => ({
    value: s.id,
    label: slotLabel(s),
  }));

  const actionsFor = (m: OpenMatch): RowAction[] =>
    m.status === "cancelled"
      ? []
      : [
          {
            label: "Ubah",
            icon: <IconEdit size={14} />,
            onClick: () => openEdit(m),
          },
          {
            label: "Batalkan",
            tone: "danger",
            icon: <IconClose size={14} />,
            onClick: () => setCancelTarget(m),
          },
        ];

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Open Match"
        description="Buka sesi main bareng / split player dari slot yang tersedia."
        actions={
          <Button size="sm" leadingIcon={<IconPlus size={14} />} onClick={openCreate}>
            Buat open match
          </Button>
        }
      />

      <Card>
        <Card.Body className="p-0">
          {matchesQ.isLoading ? (
            <LoadingState rows={5} />
          ) : matchesQ.isError ? (
            <ErrorState
              error={matchesQ.error}
              hint="Gagal memuat daftar open match."
              onRetry={() => matchesQ.refetch()}
            />
          ) : items.length === 0 ? (
            <EmptyState
              title="Belum ada open match"
              hint="Buat sesi main bareng pertama dari slot yang terbuka."
            />
          ) : (
            <DataTable<OpenMatch>
              rows={items}
              getRowId={(m) => m.id}
              actions={actionsFor}
              columns={[
                {
                  key: "title",
                  header: "Judul",
                  cell: (m) => (
                    <div className="flex items-center gap-2">
                      <IconUsers size={15} className="text-inkSecondary dark:text-darkSecondary" />
                      <span className="font-medium text-inkPrimary dark:text-darkInk">
                        {m.title}
                      </span>
                    </div>
                  ),
                },
                {
                  key: "level",
                  header: "Level",
                  cell: (m) => (
                    <Badge tone="neutral" dot={false}>
                      {LEVEL_OPTIONS.find((l) => l.value === m.level)?.label ?? m.level}
                    </Badge>
                  ),
                },
                {
                  key: "players",
                  header: "Peserta",
                  align: "right",
                  cell: (m) => (
                    <span className="font-tabular text-inkPrimary dark:text-darkInk">
                      {m.joined_count} / {m.max_players}
                    </span>
                  ),
                },
                {
                  key: "price",
                  header: "Harga / pemain",
                  align: "right",
                  className: "pr-6",
                  cell: (m) => (
                    <span className="font-tabular text-inkSecondary dark:text-darkSecondary">
                      {formatIDR(m.price_per_player)}
                    </span>
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  className: "pl-6",
                  cell: (m) => {
                    const st = STATUS_BADGE[m.status] ?? {
                      label: m.status,
                      tone: "neutral" as const,
                    };
                    return <Badge tone={st.tone}>{st.label}</Badge>;
                  },
                },
              ]}
            />
          )}
        </Card.Body>
      </Card>

      <SidePanel
        open={panelOpen}
        onClose={() => {
          setPanelOpen(false);
          setEditTarget(null);
        }}
        width="w-full sm:w-[440px]"
        title={editTarget ? "Ubah open match" : "Buat open match"}
        description={
          editTarget
            ? `Peserta terdaftar saat ini: ${editTarget.joined_count} orang. Slot jadwal terkunci.`
            : "Pilih slot aktif untuk membuka sesi main bareng."
        }
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setPanelOpen(false);
                setEditTarget(null);
              }}
            >
              Batal
            </Button>
            <Button
              size="sm"
              disabled={
                save.isPending ||
                (!editTarget && !form.slot_id) ||
                !form.title.trim() ||
                Number(form.max_players) < Math.max(2, editTarget?.joined_count ?? 0)
              }
              onClick={() => save.mutate()}
              loading={save.isPending}
              loadingLabel="Menyimpan"
            >
              {editTarget ? "Simpan perubahan" : "Simpan"}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          {!editTarget ? (
            <Field label="Slot jadwal" required>
              {slotsQ.isError ? (
                <ErrorState
                  error={slotsQ.error}
                  title="Slot gagal dimuat"
                  onRetry={() => void slotsQ.refetch()}
                />
              ) : null}
              <FilterDropdown
                fullWidth
                hideEmptyOption
                ariaLabel="Pilih slot"
                placeholder={slotsQ.isLoading ? "Memuat slot…" : "Pilih slot terbuka…"}
                value={form.slot_id}
                onChange={(v) => setForm((f) => ({ ...f, slot_id: v }))}
                options={slotOptions}
              />
            </Field>
          ) : null}

          <Field label="Judul sesi" required>
            <Input
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Mis. Mabar Padel Jumat Malam"
            />
          </Field>

          <Field label="Level">
            <FilterDropdown
              fullWidth
              hideEmptyOption
              ariaLabel="Pilih level"
              placeholder="Pilih level…"
              value={form.level}
              onChange={(v) => setForm((f) => ({ ...f, level: v }))}
              options={LEVEL_OPTIONS}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Maks pemain"
              hint={
                editTarget
                  ? `Minimal ${Math.max(2, editTarget.joined_count)}. Menaikkan kuota otomatis membuka sesi yang penuh.`
                  : undefined
              }
            >
              <Input
                type="number"
                min={Math.max(2, editTarget?.joined_count ?? 0)}
                value={form.max_players}
                onChange={(e) => setForm((f) => ({ ...f, max_players: e.target.value }))}
                className="font-tabular"
              />
            </Field>
            <Field
              label="Harga / pemain (Rp)"
              hint={editTarget ? "Berlaku untuk pendaftar baru." : undefined}
            >
              <Input
                type="number"
                min={0}
                value={form.price_per_player}
                onChange={(e) => setForm((f) => ({ ...f, price_per_player: e.target.value }))}
                className="font-tabular"
              />
            </Field>
          </div>
        </div>
      </SidePanel>

      <ConfirmDialog
        open={cancelTarget !== null}
        title="Batalkan open match?"
        description={
          cancelTarget ? `Sesi "${cancelTarget.title}" akan ditandai dibatalkan.` : undefined
        }
        confirmLabel="Batalkan sesi"
        destructive
        busy={cancel.isPending}
        onClose={() => setCancelTarget(null)}
        onConfirm={() => cancelTarget && cancel.mutate(cancelTarget.id)}
      />
    </div>
  );
}
