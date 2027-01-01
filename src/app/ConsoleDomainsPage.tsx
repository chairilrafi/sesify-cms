import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { Badge } from "@/shared/Badge";
import { Card } from "@/shared/Card";
import { DataTable } from "@/shared/DataTable";
import { IconCheck, IconGlobe } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { ErrorState } from "@/shared/States";
import { useToast } from "@/shared/Toast";

interface Domain {
  domain: string;
  tenant_id: string;
  status: "pending" | "active";
  verified_at: string | null;
  created_at: string | null;
  cname_target: string;
}

interface Tenant {
  id: string;
  name: string;
}

async function fetchDomains(): Promise<Domain[]> {
  const res = await api.get("/api/console/v1/domains");
  return (res.data?.items ?? res.data ?? []) as Domain[];
}

export default function ConsoleDomainsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({ queryKey: ["console-domains"], queryFn: fetchDomains });
  const tenantsQ = useQuery({
    queryKey: ["console-domain-tenants"],
    queryFn: async () => {
      const res = await api.get("/api/console/v1/tenants");
      return (res.data?.items ?? res.data ?? []) as Tenant[];
    },
  });

  const verify = useMutation({
    mutationFn: async (domain: string) => {
      await api.post(`/api/console/v1/domains/${encodeURIComponent(domain)}/verify`);
    },
    onSuccess: () => {
      toast({ title: "Domain terverifikasi" });
      void qc.invalidateQueries({ queryKey: ["console-domains"] });
    },
    onError: () =>
      toast({
        title: "Verifikasi gagal",
        description: "Pastikan DNS mengarah ke cname.chairil.net.",
        tone: "danger",
      }),
  });

  const nameOf = new Map((tenantsQ.data ?? []).map((t) => [t.id, t.name]));
  const items = query.data ?? [];

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Domain"
        description="Custom domain lintas tenant. Verifikasi setelah DNS mengarah ke cname.chairil.net."
      />

      {tenantsQ.isError && !tenantsQ.data ? (
        <ErrorState
          error={tenantsQ.error}
          title="Nama tenant gagal dimuat"
          hint="Domain tetap ditampilkan dengan ID tenant."
          onRetry={() => void tenantsQ.refetch()}
        />
      ) : null}
      <Card>
        <Card.Header
          title="Domain terdaftar"
          meta={query.data ? `${items.length} domain` : undefined}
        />
        <Card.Body className="p-0">
          <DataTable
            columns={[
              {
                key: "domain",
                header: "Domain",
                cell: (d) => <span className="font-mono text-xs">{d.domain}</span>,
              },
              {
                key: "tenant",
                header: "Tenant",
                cell: (d) => nameOf.get(d.tenant_id) ?? d.tenant_id.slice(0, 8),
              },
              {
                key: "status",
                header: "Status",
                cell: (d) =>
                  d.status === "active" ? (
                    <Badge tone="ok">Aktif</Badge>
                  ) : (
                    <Badge tone="warn">Pending</Badge>
                  ),
              },
              {
                key: "verified",
                header: "Terverifikasi",
                cell: (d) => (d.verified_at ? formatDateTime(d.verified_at) : "—"),
              },
            ]}
            rows={items}
            isLoading={query.isLoading}
            error={query.isError}
            errorDetail={query.error}
            onRetry={() => void query.refetch()}
            actions={(d) => [
              {
                label: "Verifikasi domain",
                icon: <IconCheck size={14} />,
                onClick: () => verify.mutate(d.domain),
                disabled: verify.isPending,
                hidden: d.status === "active",
              },
            ]}
            empty={{
              icon: <IconGlobe size={16} />,
              title: "Belum ada domain",
              hint: "Domain yang didaftarkan tenant akan muncul di sini.",
            }}
          />
        </Card.Body>
      </Card>
    </div>
  );
}
