import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { apiErrorMessage } from "@/features/content/service";
import { OrderDetailSidePanel } from "@/features/subscription/OrderDetailSidePanel";
import {
  approveSubscription,
  formatInvoiceNumber,
  listConsoleSubscriptions,
  rejectSubscription,
  type SubscriptionOrder,
} from "@/features/subscription/service";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable } from "@/shared/DataTable";
import { Field, Textarea } from "@/shared/Input";
import { IconEye } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { SidePanel } from "@/shared/SidePanel";
import { useToast } from "@/shared/Toast";

function formatRupiah(amount: number): string {
  return `Rp${new Intl.NumberFormat("id-ID").format(amount)}`;
}

function formatDate(iso?: string): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function statusBadgeTone(
  status: SubscriptionOrder["status"],
): "ok" | "warn" | "danger" | "neutral" {
  switch (status) {
    case "active":
      return "ok";
    case "pending":
      return "warn";
    case "rejected":
    case "expired":
      return "danger";
    default:
      return "neutral";
  }
}

export default function ConsoleSubscriptionsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [search, setSearch] = React.useState("");
  const [selectedOrder, setSelectedOrder] = React.useState<SubscriptionOrder | null>(null);
  const [rejecting, setRejecting] = React.useState<SubscriptionOrder | null>(null);
  const [note, setNote] = React.useState("");

  const query = useQuery({
    queryKey: ["console-subscriptions", statusFilter],
    queryFn: () => listConsoleSubscriptions(statusFilter === "all" ? undefined : statusFilter),
    placeholderData: keepPreviousData,
  });

  const approve = useMutation({
    mutationFn: (id: string) => approveSubscription(id),
    onSuccess: () => {
      toast({
        title: "Langganan diaktifkan",
        description: "Status tenant dibuka & email invoice otomatis dikirim.",
      });
      setSelectedOrder(null);
      void qc.invalidateQueries({ queryKey: ["console-subscriptions"] });
    },
    onError: (err) => {
      toast({
        title: "Gagal menyetujui order",
        description: apiErrorMessage(err, "Coba lagi."),
        tone: "danger",
      });
    },
  });

  const reject = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => rejectSubscription(id, reason),
    onSuccess: () => {
      toast({ title: "Order ditolak" });
      setRejecting(null);
      setNote("");
      void qc.invalidateQueries({ queryKey: ["console-subscriptions"] });
    },
    onError: (err) => {
      toast({
        title: "Gagal menolak order",
        description: apiErrorMessage(err, "Coba lagi."),
        tone: "danger",
      });
    },
  });

  const items = query.data ?? [];
  const needle = search.trim().toLowerCase();
  const filtered = items.filter((order) =>
    [
      order.tenant_name,
      order.tenant_slug,
      order.tenant_id,
      order.plan_snapshot?.name,
      order.plan_code,
      formatInvoiceNumber(order),
    ].some((value) => value?.toLowerCase().includes(needle)),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Order Langganan"
        description="Verifikasi bukti transfer tenant dan aktifkan paket langganan Sesify."
      />

      <Card>
        <Card.Body className="p-0">
          <DataTable<SubscriptionOrder>
            rows={filtered}
            getRowId={(order) => order.id}
            isLoading={query.isLoading}
            error={query.isError}
            errorDetail={query.error}
            onRetry={() => void query.refetch()}
            search={{
              value: search,
              onChange: setSearch,
              placeholder: "Cari tenant, paket, atau invoice…",
              ariaLabel: "Cari order langganan",
            }}
            filters={[
              {
                kind: "pills",
                ariaLabel: "Filter status order",
                value: statusFilter,
                onChange: setStatusFilter,
                options: [
                  { value: "all", label: "Semua" },
                  { value: "pending", label: "Pending" },
                  { value: "active", label: "Aktif" },
                  { value: "rejected", label: "Ditolak" },
                  { value: "expired", label: "Expired" },
                ],
              },
            ]}
            onReset={
              search.trim() || statusFilter !== "all"
                ? () => {
                    setSearch("");
                    setStatusFilter("all");
                  }
                : undefined
            }
            columns={[
              {
                key: "tenant",
                header: "Tenant",
                cell: (order) => (
                  <span className="font-medium">{order.tenant_name || order.tenant_id}</span>
                ),
              },
              {
                key: "plan",
                header: "Paket",
                cell: (order) => <span>{order.plan_snapshot?.name || order.plan_code}</span>,
              },
              {
                key: "total",
                header: "Total",
                cell: (order) => (
                  <span className="font-medium tabular-nums">
                    {formatRupiah(order.total_amount)}
                  </span>
                ),
              },
              {
                key: "payment",
                header: "Metode",
                cell: (order) => (
                  <span>
                    {order.payment_method === "manual"
                      ? "Transfer manual"
                      : order.payment_method === "gateway"
                        ? "Otomatis"
                        : order.payment_method}
                  </span>
                ),
              },
              {
                key: "status",
                header: "Status",
                cell: (order) => (
                  <Badge tone={statusBadgeTone(order.status)}>
                    {(
                      {
                        pending: "Menunggu",
                        active: "Aktif",
                        rejected: "Ditolak",
                        expired: "Kedaluwarsa",
                      } as Record<string, string>
                    )[order.status] ?? order.status}
                  </Badge>
                ),
              },
              { key: "created", header: "Tanggal", cell: (order) => formatDate(order.created_at) },
            ]}
            onRowClick={setSelectedOrder}
            actions={(order) => [
              {
                label: "Lihat detail order",
                icon: <IconEye size={14} />,
                onClick: () => setSelectedOrder(order),
              },
            ]}
            empty={{ title: "Tidak ada order", hint: "Belum ada order langganan." }}
          />
        </Card.Body>
      </Card>

      <OrderDetailSidePanel
        order={selectedOrder}
        mode="console"
        onClose={() => setSelectedOrder(null)}
        approving={approve.isPending && approve.variables === selectedOrder?.id}
        onApprove={(order) => approve.mutate(order.id)}
        onReject={(order) => {
          setSelectedOrder(null);
          setRejecting(order);
          setNote("");
        }}
      />

      <SidePanel
        open={Boolean(rejecting)}
        onClose={() => setRejecting(null)}
        title="Tolak Order Langganan"
        description={rejecting ? `${rejecting.tenant_name} · ${rejecting.plan_code}` : undefined}
        footer={
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setRejecting(null)}>
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={reject.isPending}
              loadingLabel="Menolak order"
              onClick={() => rejecting && reject.mutate({ id: rejecting.id, reason: note })}
            >
              Tolak Order
            </Button>
          </div>
        }
      >
        <Field label="Catatan penolakan" hint="Akan terlihat oleh owner tenant.">
          <Textarea
            rows={4}
            value={note}
            placeholder="Bukti transfer belum terbaca / nominal tidak sesuai."
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
      </SidePanel>
    </div>
  );
}
