import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import { api } from "@/lib/api";
import { Badge } from "@/shared/Badge";
import { Card } from "@/shared/Card";
import { DataTable } from "@/shared/DataTable";
import { IconUsers } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { ErrorState } from "@/shared/States";

interface ConsoleUser {
  id: string;
  email: string;
  role: string;
  tenant_id: string | null;
  name: string | null;
  is_active?: boolean;
}

interface Tenant {
  id: string;
  name: string;
}

async function fetchConsoleUsers(params: {
  tenantId: string;
  role: string;
  q: string;
}): Promise<ConsoleUser[]> {
  const qs = new URLSearchParams();
  if (params.tenantId) qs.set("tenant_id", params.tenantId);
  if (params.role) qs.set("role", params.role);
  if (params.q.trim()) qs.set("q", params.q.trim());
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  const res = await api.get(`/api/console/v1/users${suffix}`);
  return (res.data?.items ?? res.data ?? []) as ConsoleUser[];
}

export default function ConsoleUsersPage() {
  const [tenantId, setTenantId] = React.useState("");
  const [role, setRole] = React.useState("");
  const [q, setQ] = React.useState("");

  const query = useQuery({
    queryKey: ["console-users", tenantId, role, q],
    queryFn: () => fetchConsoleUsers({ tenantId, role, q }),
  });
  const tenantsQ = useQuery({
    queryKey: ["console-user-tenants"],
    queryFn: async () => {
      const res = await api.get("/api/console/v1/tenants");
      return (res.data?.items ?? res.data ?? []) as Tenant[];
    },
  });

  const items = query.data ?? [];
  const tenantName = React.useMemo(
    () => new Map((tenantsQ.data ?? []).map((t) => [t.id, t.name])),
    [tenantsQ.data],
  );

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Semua user"
        description="Lintas tenant. Filter berdasarkan tenant, role, atau email."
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
              { key: "email", header: "Email", cell: (u) => u.email },
              { key: "name", header: "Nama", cell: (u) => u.name ?? "-" },
              {
                key: "role",
                header: "Role",
                cell: (u) =>
                  u.role === "staff" ? <Badge>staff</Badge> : <Badge tone="info">{u.role}</Badge>,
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
                cell: (u) =>
                  u.is_active === false ? <Badge>Nonaktif</Badge> : <Badge tone="ok">Aktif</Badge>,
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
                options: [
                  { value: "superadmin", label: "Superadmin" },
                  { value: "owner", label: "Owner" },
                  { value: "staff", label: "Staff" },
                  { value: "customer", label: "Customer" },
                ],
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
    </div>
  );
}
