import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { api } from "@/lib/api";
import { Badge, type BadgeTone } from "@/shared/Badge";
import { Banner } from "@/shared/Banner";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable } from "@/shared/DataTable";
import { ConfirmDialog, Dialog } from "@/shared/Dialog";
import { Field, Input, Select } from "@/shared/Input";
import { IconEye, IconTenants } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { SidePanel } from "@/shared/SidePanel";
import { useToast } from "@/shared/Toast";

interface Tenant {
  id: string;
  slug: string;
  name: string;
  vertical: string;
  status: "trial" | "active" | "suspended";
  plan?: string;
  template_id?: string;
  site_count?: number;
  resource_count?: number;
}

const STATUS_TONE: Record<Tenant["status"], BadgeTone> = {
  active: "ok",
  trial: "warn",
  suspended: "danger",
};

const STATUS_LABEL: Record<Tenant["status"], string> = {
  active: "Aktif",
  trial: "Trial",
  suspended: "Suspended",
};

const PLAN_LABEL: Record<string, string> = {
  trial: "Trial",
  basic: "Basic",
  pro: "Pro",
  business: "Business",
  enterprise: "Enterprise",
};

const PLAN_OPTIONS = Object.entries(PLAN_LABEL).map(([value, label]) => ({ value, label }));

const VERTICAL_LABEL: Record<string, string> = {
  padel: "Padel",
  clinic: "Klinik",
  pilates: "Pilates",
  other: "Lainnya",
};

type Filter = "semua" | Tenant["status"];

async function fetchTenants(): Promise<Tenant[]> {
  const res = await api.get("/api/console/v1/tenants");
  return (res.data?.items ?? res.data ?? []) as Tenant[];
}

export default function ConsoleTenantsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({ queryKey: ["console-tenants"], queryFn: fetchTenants });
  const [filter, setFilter] = React.useState<Filter>("semua");
  const [q, setQ] = React.useState("");
  const [detailId, setDetailId] = React.useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = React.useState<Tenant | null>(null);
  const [pendingHard, setPendingHard] = React.useState<Tenant | null>(null);
  const [hardConfirm, setHardConfirm] = React.useState("");

  const approve = useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/api/console/v1/tenants/${id}/approve`);
    },
    onSuccess: () => {
      toast({ title: "Tenant disetujui" });
      void qc.invalidateQueries({ queryKey: ["console-tenants"] });
    },
    onError: () => toast({ title: "Gagal menyetujui tenant", tone: "danger" }),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/api/console/v1/tenants/${id}`);
    },
    onSuccess: () => {
      toast({ title: "Tenant dihapus" });
      setPendingDelete(null);
      void qc.invalidateQueries({ queryKey: ["console-tenants"] });
    },
  });

  const hardDelete = useMutation({
    mutationFn: async ({ id, confirm }: { id: string; confirm: string }) => {
      await api.delete(`/api/console/v1/tenants/${id}/hard`, { data: { confirm } });
    },
    onSuccess: () => {
      toast({ title: "Tenant dihapus permanen" });
      setPendingHard(null);
      setHardConfirm("");
      void qc.invalidateQueries({ queryKey: ["console-tenants"] });
    },
    onError: (err) => {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        "Gagal menghapus permanen tenant";
      toast({ title: message, tone: "danger" });
    },
  });

  const suspend = useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/api/console/v1/tenants/${id}/suspend`);
    },
    onSuccess: () => {
      toast({ title: "Tenant disuspend" });
      void qc.invalidateQueries({ queryKey: ["console-tenants"] });
    },
    onError: () => toast({ title: "Gagal suspend tenant", tone: "danger" }),
  });

  const [editing, setEditing] = React.useState<Tenant | null>(null);
  const [editForm, setEditForm] = React.useState({
    name: "",
    vertical: "padel",
    status: "trial",
    plan: "trial",
  });

  const saveEdit = useMutation({
    mutationFn: async () => {
      if (!editing) return;
      await api.put(`/api/console/v1/tenants/${editing.id}`, {
        name: editForm.name.trim(),
        vertical: editForm.vertical,
        status: editForm.status,
        plan: editForm.plan,
      });
    },
    onSuccess: () => {
      toast({ title: "Tenant diperbarui" });
      setEditing(null);
      void qc.invalidateQueries({ queryKey: ["console-tenants"] });
    },
    onError: () => toast({ title: "Gagal memperbarui tenant", tone: "danger" }),
  });

  const all = query.data ?? [];
  const detail = all.find((tenant) => tenant.id === detailId) ?? null;
  const items = filter === "semua" ? all : all.filter((t) => t.status === filter);

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Tenants"
        description="Setujui trial dari main-site, pantau status, dan kelola pelanggan platform."
      />

      <Card>
        <Card.Header
          title="Daftar tenant"
          meta={query.data ? `${items.length} tenant` : undefined}
        />
        <Card.Body className="p-0">
          <DataTable
            columns={[
              { key: "name", header: "Nama", cell: (t) => t.name },
              {
                key: "slug",
                header: "Slug",
                cell: (t) => <span className="font-mono text-xs">{t.slug}</span>,
              },
              {
                key: "vertical",
                header: "Vertikal",
                cell: (t) => VERTICAL_LABEL[t.vertical] ?? t.vertical,
              },
              {
                key: "sites",
                header: "Cabang",
                align: "right",
                cell: (t) => t.site_count ?? "—",
              },
              {
                key: "resources",
                header: "Resources",
                align: "right",
                cell: (t) => t.resource_count ?? "—",
              },
              {
                key: "plan",
                header: "Paket",
                cell: (t) => PLAN_LABEL[t.plan ?? "trial"] ?? t.plan,
              },
              {
                key: "status",
                header: "Status",
                cell: (t) => <Badge tone={STATUS_TONE[t.status]}>{STATUS_LABEL[t.status]}</Badge>,
              },
            ]}
            rows={items}
            isLoading={query.isLoading}
            error={query.isError}
            errorDetail={query.error}
            onRetry={() => void query.refetch()}
            search={{
              value: q,
              onChange: setQ,
              placeholder: "Cari tenant…",
              ariaLabel: "Cari tenant",
            }}
            filters={[
              {
                kind: "pills",
                ariaLabel: "Filter status tenant",
                value: filter,
                onChange: (v) => setFilter(v as Filter),
                options: [
                  { value: "semua", label: query.data ? `Semua ${all.length}` : "Semua" },
                  {
                    value: "trial",
                    label: query.data
                      ? `Trial ${all.filter((t) => t.status === "trial").length}`
                      : "Trial",
                  },
                  {
                    value: "active",
                    label: query.data
                      ? `Aktif ${all.filter((t) => t.status === "active").length}`
                      : "Aktif",
                  },
                  { value: "suspended", label: "Suspended" },
                ],
              },
            ]}
            onRowClick={(t) => setDetailId(t.id)}
            actions={(t) => [
              {
                label: "Lihat detail tenant",
                icon: <IconEye size={14} />,
                onClick: () => setDetailId(t.id),
              },
            ]}
            empty={{
              icon: <IconTenants size={16} />,
              title: "Belum ada tenant",
              hint: "Tenant trial dari main-site akan muncul di sini.",
            }}
          />
        </Card.Body>
      </Card>

      <SidePanel
        open={detail !== null}
        onClose={() => setDetailId(null)}
        title="Detail tenant"
        description={detail?.slug}
        width="w-full sm:w-[440px]"
      >
        {detail ? (
          <>
            <dl className="divide-y divide-hairline text-[13px] dark:divide-darkHairline">
              {[
                ["Nama", detail.name],
                ["Slug", detail.slug],
                ["Vertikal", VERTICAL_LABEL[detail.vertical] ?? detail.vertical],
                ["Paket", PLAN_LABEL[detail.plan ?? "trial"] ?? detail.plan],
                ["Cabang", detail.site_count ?? "—"],
                ["Resources", detail.resource_count ?? "—"],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-3">
                  <dt className="text-inkSecondary dark:text-darkSecondary">{label}</dt>
                  <dd className="text-right font-semibold">{value}</dd>
                </div>
              ))}
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-inkSecondary dark:text-darkSecondary">Status</dt>
                <dd>
                  <Badge tone={STATUS_TONE[detail.status]}>{STATUS_LABEL[detail.status]}</Badge>
                </dd>
              </div>
            </dl>
            <div className="flex flex-wrap gap-2">
              {detail.status !== "active" ? (
                <Button
                  variant="secondary"
                  disabled={approve.isPending}
                  onClick={() => approve.mutate(detail.id)}
                >
                  Setujui tenant
                </Button>
              ) : null}
              {detail.status !== "active" ? (
                <Button
                  variant="secondary"
                  disabled={suspend.isPending}
                  onClick={() => suspend.mutate(detail.id)}
                >
                  Suspend tenant
                </Button>
              ) : null}
              <Button
                variant="secondary"
                onClick={() => {
                  setEditForm({
                    name: detail.name,
                    vertical: detail.vertical,
                    status: detail.status,
                    plan: detail.plan ?? "trial",
                  });
                  setDetailId(null);
                  setEditing(detail);
                }}
              >
                Ubah tenant
              </Button>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-hairline pt-4 dark:border-darkHairline">
              <Button
                variant="danger"
                onClick={() => {
                  setDetailId(null);
                  setPendingDelete(detail);
                }}
              >
                Hapus tenant
              </Button>
              <Button
                variant="danger"
                disabled={hardDelete.isPending}
                onClick={() => {
                  setDetailId(null);
                  setHardConfirm("");
                  setPendingHard(detail);
                }}
              >
                Hapus permanen
              </Button>
            </div>
          </>
        ) : null}
      </SidePanel>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Hapus tenant?"
        description={
          pendingDelete
            ? `${pendingDelete.name} beserta cabang dan datanya akan dihapus lunak.`
            : undefined
        }
        confirmLabel="Hapus"
        destructive
        busy={remove.isPending}
        onConfirm={() => pendingDelete && remove.mutate(pendingDelete.id)}
        onClose={() => setPendingDelete(null)}
      />

      <Dialog
        open={pendingHard !== null}
        onClose={() => {
          setHardConfirm("");
          setPendingHard(null);
        }}
        title="Hapus permanen tenant?"
        description={pendingHard ? `${pendingHard.name} · ${pendingHard.slug}` : undefined}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setHardConfirm("");
                setPendingHard(null);
              }}
              disabled={hardDelete.isPending}
            >
              Batal
            </Button>
            <Button
              variant="danger"
              onClick={() =>
                pendingHard && hardDelete.mutate({ id: pendingHard.id, confirm: hardConfirm })
              }
              loading={hardDelete.isPending}
              loadingLabel="Menghapus tenant"
              disabled={!pendingHard || hardConfirm !== pendingHard.slug}
            >
              Hapus permanen
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Banner tone="danger" title="Tidak bisa dibatalkan">
            Semua data tenant (tenant, site, resource, slot, booking, pembayaran, users) dihapus
            permanen. Tidak bisa dibatalkan.
          </Banner>
          <Field label={`Ketik slug tenant untuk konfirmasi: ${pendingHard?.slug ?? ""}`} required>
            <Input
              value={hardConfirm}
              autoComplete="off"
              onChange={(e) => setHardConfirm(e.target.value)}
              placeholder={pendingHard?.slug ?? ""}
            />
          </Field>
        </div>
      </Dialog>

      <SidePanel
        open={editing !== null}
        onClose={() => setEditing(null)}
        width="w-full sm:w-[440px]"
        title="Ubah tenant"
        description={editing?.slug}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)} disabled={saveEdit.isPending}>
              Batal
            </Button>
            <Button
              onClick={() => saveEdit.mutate()}
              loading={saveEdit.isPending}
              loadingLabel="Menyimpan tenant"
              disabled={!editForm.name.trim()}
            >
              Simpan
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <Field label="Nama" required>
            <Input
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
            />
          </Field>
          <Field label="Vertikal">
            <Select
              className="w-full"
              value={editForm.vertical}
              onChange={(v) => setEditForm({ ...editForm, vertical: v })}
              options={[
                { value: "padel", label: "Padel" },
                { value: "clinic", label: "Klinik" },
                { value: "pilates", label: "Pilates" },
                { value: "other", label: "Lainnya" },
              ]}
            />
          </Field>
          <Field label="Paket" hint="Menentukan template yang boleh dipakai tenant.">
            <Select
              className="w-full"
              value={editForm.plan}
              onChange={(v) => setEditForm({ ...editForm, plan: v })}
              options={PLAN_OPTIONS}
            />
          </Field>
          <Field label="Status">
            <Select
              className="w-full"
              value={editForm.status}
              onChange={(v) => setEditForm({ ...editForm, status: v })}
              options={[
                { value: "trial", label: "Trial" },
                { value: "active", label: "Aktif" },
                { value: "suspended", label: "Suspended" },
              ]}
            />
          </Field>
        </div>
      </SidePanel>
    </div>
  );
}
