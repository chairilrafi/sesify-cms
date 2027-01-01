import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { api } from "@/lib/api";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable } from "@/shared/DataTable";
import { ConfirmDialog } from "@/shared/Dialog";
import { Field, Input, Select } from "@/shared/Input";
import { IconEdit, IconPlus, IconSettings, IconTrash, IconUsers } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { SidePanel } from "@/shared/SidePanel";
import { ErrorState } from "@/shared/States";
import { useToast } from "@/shared/Toast";

interface StaffUser {
  id: string;
  email: string;
  name: string | null;
  role: string;
  site_id: string | null;
  is_active?: boolean;
}

interface Site {
  id: string;
  name: string;
}

async function fetchUsers(): Promise<StaffUser[]> {
  const res = await api.get("/api/tenant/v1/users");
  return (res.data?.items ?? res.data ?? []) as StaffUser[];
}

const empty = { id: "", email: "", password: "", name: "", role: "staff", site_id: "" };

export default function UsersPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({ queryKey: ["users"], queryFn: fetchUsers });
  const sitesQ = useQuery({
    queryKey: ["user-sites"],
    queryFn: async () => {
      const res = await api.get("/api/tenant/v1/sites");
      return (res.data?.items ?? res.data ?? []) as Site[];
    },
  });

  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState(empty);
  const [resetTarget, setResetTarget] = React.useState<StaffUser | null>(null);
  const [newPassword, setNewPassword] = React.useState("");
  const [pendingDelete, setPendingDelete] = React.useState<StaffUser | null>(null);

  const items = query.data ?? [];
  const sites = sitesQ.data ?? [];
  const siteName = React.useMemo(() => new Map(sites.map((s) => [s.id, s.name])), [sites]);
  const isEdit = form.id !== "";

  const save = useMutation({
    mutationFn: async () => {
      if (isEdit) {
        await api.put(`/api/tenant/v1/users/${form.id}`, {
          name: form.name,
          role: form.role,
          site_id: form.site_id || null,
        });
        return;
      }
      await api.post("/api/tenant/v1/users", {
        email: form.email,
        password: form.password,
        name: form.name,
        role: form.role,
        site_id: form.site_id || undefined,
      });
    },
    onSuccess: () => {
      toast({ title: isEdit ? "User diperbarui" : "User dibuat" });
      setOpen(false);
      setForm(empty);
      void qc.invalidateQueries({ queryKey: ["users"] });
    },
    onError: () =>
      toast({
        title: "Gagal menyimpan user",
        description: "Email mungkin sudah dipakai atau password < 8 karakter.",
        tone: "danger",
      }),
  });

  const reset = useMutation({
    mutationFn: async () => {
      await api.post(`/api/tenant/v1/users/${resetTarget?.id}/reset-password`, {
        new_password: newPassword,
      });
    },
    onSuccess: () => {
      toast({ title: "Password direset" });
      setResetTarget(null);
      setNewPassword("");
    },
    onError: () =>
      toast({ title: "Reset gagal", description: "Password minimal 8 karakter.", tone: "danger" }),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/api/tenant/v1/users/${id}`);
    },
    onSuccess: () => {
      toast({ title: "User dihapus" });
      setPendingDelete(null);
      void qc.invalidateQueries({ queryKey: ["users"] });
    },
    onError: () => toast({ title: "Gagal menghapus user", tone: "danger" }),
  });

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Tim & akses"
        description="Kelola owner dan staff tenant. Hanya owner yang bisa mengubah."
        actions={
          <Button
            size="sm"
            leadingIcon={<IconPlus size={14} />}
            onClick={() => {
              setForm(empty);
              setOpen(true);
            }}
          >
            Tambah user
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
        <Card.Header
          title="Daftar user"
          meta={query.isLoading || query.isError ? undefined : `${items.length} user`}
        />
        <Card.Body className="p-0">
          <DataTable<StaffUser>
            columns={[
              { key: "email", header: "Email", cell: (u) => u.email },
              { key: "name", header: "Nama", cell: (u) => u.name ?? "—" },
              {
                key: "role",
                header: "Role",
                cell: (u) =>
                  u.role === "owner" ? <Badge tone="info">owner</Badge> : <Badge>staff</Badge>,
              },
              {
                key: "site",
                header: "Cabang",
                cell: (u) => (u.site_id ? (siteName.get(u.site_id) ?? "—") : "Semua cabang"),
              },
              {
                key: "status",
                header: "Status",
                cell: (u) =>
                  u.is_active === false ? <Badge>Nonaktif</Badge> : <Badge tone="ok">Aktif</Badge>,
              },
            ]}
            rows={items}
            isLoading={query.isLoading}
            error={query.isError}
            errorDetail={query.error}
            onRetry={() => void query.refetch()}
            actions={(u) => [
              {
                label: "Ubah",
                icon: <IconEdit size={14} />,
                onClick: () => {
                  setForm({
                    id: u.id,
                    email: u.email,
                    password: "",
                    name: u.name ?? "",
                    role: u.role,
                    site_id: u.site_id ?? "",
                  });
                  setOpen(true);
                },
              },
              {
                label: "Reset password",
                icon: <IconSettings size={14} />,
                onClick: () => {
                  setResetTarget(u);
                  setNewPassword("");
                },
              },
              {
                label: "Hapus",
                tone: "danger",
                icon: <IconTrash size={14} />,
                onClick: () => setPendingDelete(u),
              },
            ]}
            empty={{
              icon: <IconUsers size={16} />,
              title: "Belum ada user",
              hint: "Owner dan staff tenant akan tampil di sini.",
            }}
          />
        </Card.Body>
      </Card>

      <SidePanel
        open={open}
        onClose={() => setOpen(false)}
        width="w-full sm:w-[440px]"
        title={isEdit ? "Ubah user" : "User baru"}
        description={isEdit ? "Email tidak bisa diubah." : "Password minimal 8 karakter."}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={save.isPending}>
              Batal
            </Button>
            <Button
              onClick={() => save.mutate()}
              disabled={
                save.isPending ||
                !form.name ||
                (!isEdit && (!form.email || form.password.length < 8))
              }
              loading={save.isPending}
              loadingLabel="Menyimpan"
            >
              {"Simpan"}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Email" required={!isEdit}>
            <Input
              type="email"
              value={form.email}
              disabled={isEdit}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="staf@padel.id"
            />
          </Field>
          {!isEdit ? (
            <Field label="Password" hint="Minimal 8 karakter" required>
              <Input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </Field>
          ) : null}
          <Field label="Nama" required>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Role">
            <Select
              className="w-full"
              value={form.role}
              onChange={(v) => setForm({ ...form, role: v })}
              options={[
                { value: "staff", label: "staff" },
                { value: "owner", label: "owner" },
              ]}
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Cabang" hint="Kosongkan bila user boleh melihat semua cabang.">
              <Select
                className="w-full"
                value={form.site_id}
                onChange={(v) => setForm({ ...form, site_id: v })}
                placeholder="Semua cabang"
                options={sites.map((s) => ({ value: s.id, label: s.name }))}
              />
            </Field>
          </div>
        </div>
      </SidePanel>

      <SidePanel
        open={resetTarget !== null}
        onClose={() => setResetTarget(null)}
        width="w-full sm:w-[440px]"
        title="Reset password"
        description={resetTarget?.email}
        footer={
          <>
            <Button variant="ghost" onClick={() => setResetTarget(null)} disabled={reset.isPending}>
              Batal
            </Button>
            <Button
              onClick={() => reset.mutate()}
              disabled={reset.isPending || newPassword.length < 8}
              loading={reset.isPending}
              loadingLabel="Menyimpan"
            >
              {"Reset"}
            </Button>
          </>
        }
      >
        <Field label="Password baru" hint="Minimal 8 karakter">
          <Input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoFocus
          />
        </Field>
      </SidePanel>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Hapus user?"
        description={
          pendingDelete ? `${pendingDelete.email} tidak akan bisa login lagi.` : undefined
        }
        confirmLabel="Hapus"
        destructive
        busy={remove.isPending}
        onConfirm={() => pendingDelete && remove.mutate(pendingDelete.id)}
        onClose={() => setPendingDelete(null)}
      />
    </div>
  );
}
