import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { apiErrorMessage } from "@/features/content/service";
import {
  approveSubscription,
  listConsoleSubscriptions,
  rejectSubscription,
  type SubscriptionOrder,
} from "@/features/subscription/service";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { Field, Textarea } from "@/shared/Input";
import { PageHeader } from "@/shared/PageHeader";
import { SegmentedControl } from "@/shared/SegmentedControl";
import { SidePanel } from "@/shared/SidePanel";
import { EmptyState, ErrorState, LoadingState } from "@/shared/States";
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
  const [statusFilter, setStatusFilter] = React.useState("pending");
  const [rejecting, setRejecting] = React.useState<SubscriptionOrder | null>(null);
  const [note, setNote] = React.useState("");

  const query = useQuery({
    queryKey: ["console-subscriptions", statusFilter],
    queryFn: () => listConsoleSubscriptions(statusFilter === "all" ? undefined : statusFilter),
  });

  const approve = useMutation({
    mutationFn: (id: string) => approveSubscription(id),
    onSuccess: () => {
      toast({ title: "Langganan diaktifkan", description: "Status tenant otomatis dibuka." });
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Order Langganan"
        description="Verifikasi bukti transfer tenant dan aktifkan paket langganan Sesify."
        actions={
          <SegmentedControl
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: "pending", label: "Pending" },
              { value: "active", label: "Aktif" },
              { value: "rejected", label: "Ditolak" },
              { value: "expired", label: "Expired" },
              { value: "all", label: "Semua" },
            ]}
          />
        }
      />

      {query.isLoading ? (
        <LoadingState rows={4} />
      ) : query.isError ? (
        <ErrorState
          error={query.error}
          title="Gagal memuat order langganan"
          hint={apiErrorMessage(query.error, "Coba muat ulang halaman.")}
          onRetry={() => void query.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="Tidak ada order"
          hint={
            statusFilter === "all"
              ? "Belum ada order langganan."
              : "Tidak ada order pada filter status ini."
          }
          action={
            statusFilter !== "all" ? (
              <Button variant="secondary" onClick={() => setStatusFilter("all")}>
                Lihat semua order
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-surface-muted text-xs text-ink-muted">
                <tr>
                  <th className="px-5 py-3">Tenant</th>
                  <th className="px-5 py-3">Paket</th>
                  <th className="px-5 py-3">Total (Snapshot)</th>
                  <th className="px-5 py-3">Metode & Bukti</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((order) => (
                  <tr key={order.id}>
                    <td className="px-5 py-3">
                      <div className="font-medium text-ink">
                        {order.tenant_name || order.tenant_id}
                      </div>
                      <div className="text-xs text-ink-muted">
                        {order.tenant_slug} · {formatDate(order.created_at)}
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="font-medium text-ink">
                        {order.plan_snapshot.name || order.plan_code}
                      </div>
                      <div className="text-xs text-ink-muted">
                        {order.billing_cycle === "annual" ? "Tahunan" : "Bulanan"}
                        {order.promo_code ? ` · Promo ${order.promo_code}` : ""}
                      </div>
                    </td>
                    <td className="px-5 py-3 font-medium tabular-nums text-ink">
                      {formatRupiah(order.total_amount)}
                      {order.discount_amount > 0 && (
                        <div className="text-[11px] font-normal text-ink-muted">
                          Diskon {formatRupiah(order.discount_amount)}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3 text-xs">
                      <div className="capitalize text-ink-muted">{order.payment_method}</div>
                      {order.proof_url ? (
                        <a
                          href={order.proof_url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-accent hover:underline"
                        >
                          Buka bukti transfer
                        </a>
                      ) : (
                        <span className="text-ink-muted">Belum ada bukti</span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <Badge tone={statusBadgeTone(order.status)}>{order.status}</Badge>
                      {order.ends_at && (
                        <div className="mt-1 text-[11px] text-ink-muted">
                          s/d {formatDate(order.ends_at)}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      {order.status === "pending" ? (
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            size="sm"
                            loading={approve.isPending && approve.variables === order.id}
                            loadingLabel="Menyetujui order"
                            disabled={approve.isPending}
                            onClick={() => approve.mutate(order.id)}
                          >
                            Approve
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setRejecting(order);
                              setNote("");
                            }}
                          >
                            Reject
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-ink-muted">{order.review_note || "—"}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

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
