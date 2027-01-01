import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import {
  createPayout,
  fetchConsolePayouts,
  markPayoutPaid,
  type Payout,
} from "@/features/payment/service";
import { api } from "@/lib/api";
import { formatDate, formatIDR } from "@/lib/format";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable } from "@/shared/DataTable";
import { Field, Input, Select, Textarea } from "@/shared/Input";
import { IconCheck, IconPlus, IconWallet } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { SidePanel } from "@/shared/SidePanel";
import { ErrorState, LoadingState } from "@/shared/States";
import { useToast } from "@/shared/Toast";

const STATUS_LABEL: Record<Payout["status"], string> = {
  pending: "Menunggu",
  paid: "Cair",
};

interface Tenant {
  id: string;
  name: string;
}

export default function ConsolePayoutsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({ queryKey: ["console-payouts"], queryFn: () => fetchConsolePayouts() });
  const tenantsQ = useQuery({
    queryKey: ["console-payout-tenants"],
    queryFn: async () => {
      const res = await api.get("/api/console/v1/tenants");
      return (res.data?.items ?? res.data ?? []) as Tenant[];
    },
  });

  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({ tenant_id: "", note: "" });
  const [paying, setPaying] = React.useState<Payout | null>(null);
  const [transferRef, setTransferRef] = React.useState("");

  const create = useMutation({
    mutationFn: () => createPayout({ tenant_id: form.tenant_id, note: form.note || undefined }),
    onSuccess: () => {
      toast({ title: "Payout dibuat", description: "Saldo ledger tenant di-snapshot." });
      setOpen(false);
      setForm({ tenant_id: "", note: "" });
      void qc.invalidateQueries({ queryKey: ["console-payouts"] });
    },
    onError: () => toast({ title: "Gagal membuat payout", tone: "danger" }),
  });

  const pay = useMutation({
    mutationFn: () => markPayoutPaid(paying?.id ?? "", transferRef.trim() || "TRF-MANUAL"),
    onSuccess: () => {
      toast({ title: "Payout ditandai cair" });
      setPaying(null);
      setTransferRef("");
      void qc.invalidateQueries({ queryKey: ["console-payouts"] });
    },
    onError: () => toast({ title: "Gagal menandai payout", tone: "danger" }),
  });

  const nameOf = new Map((tenantsQ.data ?? []).map((t) => [t.id, t.name]));
  const items = query.data ?? [];

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Payout"
        description="Pencairan dana tenant (mode managed). Payout menyimpan snapshot saldo ledger."
        actions={
          <Button size="sm" leadingIcon={<IconPlus size={14} />} onClick={() => setOpen(true)}>
            Buat payout
          </Button>
        }
      />

      {tenantsQ.isError && !tenantsQ.data ? (
        <ErrorState
          error={tenantsQ.error}
          title="Nama tenant gagal dimuat"
          hint="Riwayat tetap ditampilkan dengan ID tenant."
          onRetry={() => void tenantsQ.refetch()}
        />
      ) : null}
      <Card>
        <Card.Header
          title="Riwayat payout"
          meta={query.data ? `${items.length} payout` : undefined}
        />
        <Card.Body className="p-0">
          <DataTable
            columns={[
              {
                key: "tenant",
                header: "Tenant",
                cell: (p) => nameOf.get(p.tenant_id) ?? p.tenant_id.slice(0, 8),
              },
              {
                key: "period",
                header: "Periode",
                cell: (p) =>
                  p.period_start && p.period_end
                    ? `${formatDate(p.period_start)} – ${formatDate(p.period_end)}`
                    : "—",
              },
              { key: "gross", header: "Bruto", cell: (p) => formatIDR(p.gross) },
              { key: "fee", header: "Fee", cell: (p) => formatIDR(p.fee) },
              { key: "net", header: "Netto", cell: (p) => formatIDR(p.net) },
              {
                key: "status",
                header: "Status",
                cell: (p) => (
                  <Badge tone={p.status === "paid" ? "ok" : "warn"}>{STATUS_LABEL[p.status]}</Badge>
                ),
              },
              {
                key: "ref",
                header: "Ref",
                cell: (p) => <span className="font-mono text-xs">{p.transfer_ref ?? "—"}</span>,
              },
            ]}
            rows={items}
            isLoading={query.isLoading}
            error={query.isError}
            errorDetail={query.error}
            onRetry={() => void query.refetch()}
            actions={(p) => [
              {
                label: "Tandai payout cair",
                icon: <IconCheck size={14} />,
                onClick: () => {
                  setPaying(p);
                  setTransferRef("");
                },
                hidden: p.status !== "pending",
              },
            ]}
            empty={{
              icon: <IconWallet size={16} />,
              title: "Belum ada payout",
              hint: "Buat payout setelah ledger tenant terisi dari booking managed.",
            }}
          />
        </Card.Body>
      </Card>

      <SidePanel
        open={open}
        onClose={() => setOpen(false)}
        width="w-full sm:w-[440px]"
        title="Buat payout"
        description="Snapshot saldo ledger tenant yang belum tercakup payout."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={create.isPending}>
              Batal
            </Button>
            <Button
              onClick={() => create.mutate()}
              loading={create.isPending}
              loadingLabel="Membuat payout"
              disabled={!form.tenant_id || (tenantsQ.isError && !tenantsQ.data)}
            >
              Buat
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          {tenantsQ.isLoading ? (
            <LoadingState rows={1} />
          ) : tenantsQ.isError && !tenantsQ.data ? (
            <ErrorState
              error={tenantsQ.error}
              title="Daftar tenant gagal dimuat"
              onRetry={() => void tenantsQ.refetch()}
            />
          ) : (
            <Field label="Tenant" required>
              <Select
                className="w-full"
                value={form.tenant_id}
                onChange={(v) => setForm({ ...form, tenant_id: v })}
                placeholder="Pilih tenant…"
                options={(tenantsQ.data ?? []).map((t) => ({ value: t.id, label: t.name }))}
              />
            </Field>
          )}
          <Field label="Catatan">
            <Textarea
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="Payout periode September."
            />
          </Field>
        </div>
      </SidePanel>

      <SidePanel
        open={paying !== null}
        onClose={() => setPaying(null)}
        width="w-full sm:w-[440px]"
        title="Tandai payout cair"
        description={paying ? formatIDR(paying.net) : undefined}
        footer={
          <>
            <Button variant="ghost" onClick={() => setPaying(null)} disabled={pay.isPending}>
              Batal
            </Button>
            <Button
              onClick={() => pay.mutate()}
              loading={pay.isPending}
              loadingLabel="Memproses payout"
            >
              Tandai cair
            </Button>
          </>
        }
      >
        <Field label="Referensi transfer" hint="Nomor transfer / bukti bank.">
          <Input
            value={transferRef}
            onChange={(e) => setTransferRef(e.target.value)}
            placeholder="TRF-20260901-001"
            autoFocus
          />
        </Field>
      </SidePanel>
    </div>
  );
}
