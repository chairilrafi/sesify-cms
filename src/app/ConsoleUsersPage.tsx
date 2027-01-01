import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { ConsoleUserSidePanel } from "@/features/console-users/ConsoleUserSidePanel";
import {
  type ConsoleUser,
  fetchConsoleTenants,
  fetchConsoleUsers,
  ROLE_OPTIONS,
  roleBadgeTone,
  statusBadgeTone,
} from "@/features/console-users/service";
import { useAuth } from "@/lib/auth";
import { Avatar } from "@/shared/Avatar";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable } from "@/shared/DataTable";
import { IconPlus, IconUsers } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { ErrorState } from "@/shared/States";

export default function ConsoleUsersPage() {
  const qc = useQueryClient();
  const { user: currentUser, refreshMe } = useAuth();

  const [tenantId, setTenantId] = React.useState("");
  const [role, setRole] = React.useState("");
  const [q, setQ] = React.useState("");
  const [panelOpen, setPanelOpen] = React.useState(false);
  const [panelMode, setPanelMode] = React.useState<"create" | "edit">("create");
  const [selectedUser, setSelectedUser] = React.useState<ConsoleUser | null>(null);

  const query = useQuery({
    queryKey: ["console-users", tenantId, role, q],
    queryFn: () => fetchConsoleUsers({ tenantId, role, q }),
    placeholderData: keepPreviousData,
  });
  const tenantsQ = useQuery({
    queryKey: ["console-user-tenants"],
    queryFn: fetchConsoleTenants,
  });

  const items = query.data ?? [];
  const tenants = tenantsQ.data ?? [];
  const tenantName = React.useMemo(() => new Map(tenants.map((t) => [t.id, t.name])), [tenants]);

  function openCreate() {
    setSelectedUser(null);
    setPanelMode("create");
    setPanelOpen(true);
  }

  function openEdit(user: ConsoleUser) {
    setSelectedUser(user);
    setPanelMode("edit");
    setPanelOpen(true);
  }

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Semua user"
        description="Kelola user lintas tenant. Filter berdasarkan tenant, role, atau email."
        actions={
          <Button size="sm" leadingIcon={<IconPlus size={14} />} onClick={openCreate}>
            Tambah user
          </Button>
        }
      />

      {tenantsQ.isError && !tenantsQ.data ? (
        <ErrorState
          error={tenantsQ.error}
          title="Daftar tenant gagal dimuat"
          hint="Filter tenant belum tersedia; daftar user tetap dapat dilihat."
          onRetry={() => void tenantsQ.refetch()}
        />
      ) : null}

      <Card>
        <Card.Header title="Daftar user" meta={query.data ? `${items.length} user` : undefined} />
        <Card.Body className="p-0">
          <DataTable
            columns={[
              {
                key: "user",
                header: "User",
                cell: (u) => (
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={u.name} email={u.email} src={u.avatar_url} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-inkPrimary dark:text-darkInk">
                        {u.name || u.email}
                      </p>
                      <p className="truncate text-xs text-inkSecondary dark:text-darkSecondary">
                        {u.email}
                      </p>
                    </div>
                  </div>
                ),
              },
              {
                key: "role",
                header: "Role",
                cell: (u) => <Badge tone={roleBadgeTone(u.role)}>{u.role}</Badge>,
              },
              {
                key: "tenant",
                header: "Tenant",
                cell: (u) => (
                  <span className="font-mono text-xs">
                    {u.tenant_id ? (tenantName.get(u.tenant_id) ?? u.tenant_id.slice(0, 8)) : "-"}
                  </span>
                ),
              },
              {
                key: "status",
                header: "Status",
                cell: (u) => (
                  <Badge tone={statusBadgeTone(u.is_active)}>
                    {u.is_active === false ? "Nonaktif" : "Aktif"}
                  </Badge>
                ),
              },
            ]}
            rows={items}
            isLoading={query.isLoading}
            error={query.isError}
            errorDetail={query.error}
            onRetry={() => void query.refetch()}
            onRowClick={openEdit}
            search={{
              value: q,
              onChange: setQ,
              placeholder: "Cari email…",
              ariaLabel: "Cari user berdasarkan email",
            }}
            filters={[
              {
                kind: "dropdown",
                ariaLabel: "Filter role",
                placeholder: "Semua role",
                value: role,
                onChange: setRole,
                options: ROLE_OPTIONS.map(({ value, label }) => ({ value, label })),
              },
              ...(tenantsQ.data || tenantId
                ? [
                    {
                      kind: "dropdown" as const,
                      ariaLabel: "Filter tenant",
                      placeholder: "Semua tenant",
                      value: tenantId,
                      onChange: setTenantId,
                      options: tenantsQ.data
                        ? tenantsQ.data.map((t) => ({ value: t.id, label: t.name }))
                        : [{ value: tenantId, label: `Tenant ${tenantId.slice(0, 8)}` }],
                    },
                  ]
                : []),
            ]}
            empty={{
              icon: <IconUsers size={16} />,
              title: "Belum ada user",
              hint: "User dari semua tenant akan tampil di sini.",
            }}
          />
        </Card.Body>
      </Card>

      <ConsoleUserSidePanel
        open={panelOpen}
        mode={panelMode}
        user={selectedUser}
        tenants={tenants}
        currentUserId={currentUser?.id}
        onClose={() => setPanelOpen(false)}
        onSaved={() => {
          void qc.invalidateQueries({ queryKey: ["console-users"] });
          if (selectedUser?.id && selectedUser.id === currentUser?.id) {
            void refreshMe();
          }
        }}
      />
    </div>
  );
}
