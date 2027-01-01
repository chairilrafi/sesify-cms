import { keepPreviousData, useQuery } from "@tanstack/react-query";
import * as React from "react";
import { fetchAuditLogs } from "@/features/audit/service";
import { formatDateTime } from "@/lib/format";
import { Badge, type BadgeTone } from "@/shared/Badge";
import { Card } from "@/shared/Card";
import { DataTable } from "@/shared/DataTable";
import { IconHistory } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";

const ACTION_LABEL: Record<string, string> = {
  "tenant.create": "Tenant dibuat",
  "tenant.update": "Tenant diubah",
  "tenant.approve": "Tenant disetujui",
  "tenant.suspend": "Tenant di-suspend",
  "tenant.delete": "Tenant dihapus",
  "tenant.payment.update": "Pembayaran tenant diubah",
  "payout.create": "Payout dibuat",
  "payout.paid": "Payout cair",
  "payout.request": "Penarikan diminta",
  "payment.settings.update": "Mode pembayaran diubah",
  "domain.verify": "Domain diverifikasi",
  "user.create": "User dibuat",
  "user.delete": "User dihapus",
  "user.reset_password": "Password direset",
};

function toneFor(action: string): BadgeTone {
  if (action.includes("suspend") || action.includes("delete")) return "danger";
  if (action.includes("paid") || action.includes("approve") || action.includes("verify"))
    return "ok";
  if (action.includes("create")) return "info";
  return "neutral";
}

export default function ConsoleAuditPage() {
  const [action, setAction] = React.useState("semua");
  const [q, setQ] = React.useState("");

  const query = useQuery({
    queryKey: ["console-audit", action, q],
    queryFn: () => fetchAuditLogs({ action, q }),
    placeholderData: keepPreviousData,
  });

  const items = query.data ?? [];

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Audit log"
        description="Jejak mutasi sensitif lintas tenant: siapa, kapan, dan apa yang berubah."
      />

      <Card>
        <Card.Header title="Riwayat" meta={query.data ? `${items.length} entri` : undefined} />
        <Card.Body className="p-0">
          <DataTable
            columns={[
              { key: "time", header: "Waktu", cell: (log) => formatDateTime(log.created_at) },
              {
                key: "action",
                header: "Aksi",
                cell: (log) => (
                  <Badge tone={toneFor(log.action)}>{ACTION_LABEL[log.action] ?? log.action}</Badge>
                ),
              },
              {
                key: "actor",
                header: "Aktor",
                cell: (log) => (
                  <div className="flex flex-col">
                    <span>{log.actor_email ?? "—"}</span>
                    <span className="text-[12px] text-inkSecondary dark:text-darkSecondary">
                      {log.actor_role ?? ""}
                    </span>
                  </div>
                ),
              },
              {
                key: "tenant",
                header: "Tenant",
                cell: (log) => (
                  <span className="font-mono text-xs">
                    {log.tenant_id ? log.tenant_id.slice(0, 8) : "—"}
                  </span>
                ),
              },
              {
                key: "entity",
                header: "Entity",
                cell: (log) => (
                  <span className="font-mono text-xs">
                    {log.entity ? `${log.entity}:${log.entity_id?.slice(0, 8) ?? ""}` : "—"}
                  </span>
                ),
              },
              {
                key: "meta",
                header: "Meta",
                cell: (log) => (
                  <span
                    className="text-[12px] text-inkSecondary dark:text-darkSecondary"
                    title={JSON.stringify(log.metadata, null, 2)}
                  >
                    {Object.entries(log.metadata ?? {})
                      .slice(0, 2)
                      .map(([k, v]) => `${k}=${String(v)}`)
                      .join(" · ") || "—"}
                  </span>
                ),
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
              placeholder: "Cari aktor / entity…",
              ariaLabel: "Cari audit log berdasarkan aktor atau entity",
            }}
            filters={[
              {
                kind: "dropdown",
                ariaLabel: "Filter aksi audit",
                placeholder: "Semua aksi",
                value: action,
                onChange: setAction,
                options: Object.entries(ACTION_LABEL).map(([value, label]) => ({
                  value,
                  label,
                })),
              },
            ]}
            empty={{
              icon: <IconHistory size={16} />,
              title: "Belum ada aktivitas",
              hint: "Mutasi tenant, payout, domain, dan user akan tercatat di sini.",
            }}
          />
        </Card.Body>
      </Card>
    </div>
  );
}
