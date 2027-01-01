import { useMutation, useQuery } from "@tanstack/react-query";
import * as React from "react";
import { InvoicePreviewDialog } from "@/features/invoices/InvoicePreviewDialog";
import {
  EMPTY_INVOICE_SUMMARY,
  exportInvoicesCsv,
  fetchInvoiceHtml,
  fetchInvoices,
  type Invoice,
  type InvoiceStatus,
} from "@/features/invoices/service";
import { formatDateTime, formatIDR } from "@/lib/format";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable } from "@/shared/DataTable";
import { FilterDropdown } from "@/shared/FilterDropdown";
import { Input } from "@/shared/Input";
import { IconDownload, IconPrinter } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { StatCard } from "@/shared/StatCard";
import { useToast } from "@/shared/Toast";

function currentPeriod(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export default function InvoicesPage() {
  const { toast } = useToast();
  const [period, setPeriod] = React.useState(currentPeriod);
  const [status, setStatus] = React.useState<InvoiceStatus | "">("");
  const [page, setPage] = React.useState(1);
  const [limit, setLimit] = React.useState(20);

  const [previewInvoice, setPreviewInvoice] = React.useState<Invoice | null>(null);
  const [previewHtml, setPreviewHtml] = React.useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = React.useState(false);
  const [previewError, setPreviewError] = React.useState<string | null>(null);

  const query = useQuery({
    queryKey: ["invoices", period, status, page, limit],
    queryFn: () => fetchInvoices({ period, status, page, limit }),
  });

  const exportCsv = useMutation({
    mutationFn: () => exportInvoicesCsv(period),
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `invoices-${period || "all"}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      toast({ title: "CSV berhasil diunduh", tone: "ok" });
    },
    onError: () => {
      toast({ title: "Gagal mengekspor CSV", tone: "danger" });
    },
  });

  const openPreview = React.useCallback(async (invoice: Invoice) => {
    setPreviewInvoice(invoice);
    setPreviewHtml(null);
    setPreviewError(null);
    setPreviewLoading(true);
    try {
      const html = await fetchInvoiceHtml(invoice.id);
      setPreviewHtml(html);
    } catch {
      setPreviewError("Gagal memuat dokumen invoice. Silakan coba lagi.");
    } finally {
      setPreviewLoading(false);
    }
  }, []);

  const data = query.data;
  const items = data?.items ?? [];
  const summary = data?.summary ?? EMPTY_INVOICE_SUMMARY;
  const meta = data?.meta ?? { total: 0, page, limit, total_pages: 1 };

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Invoice & Pajak"
        description="Daftar invoice booking, rekap DPP, service fee, pajak, cetak PDF, dan ekspor CSV."
        actions={
          <Button
            size="sm"
            variant="secondary"
            leadingIcon={<IconDownload size={14} />}
            disabled={exportCsv.isPending}
            onClick={() => exportCsv.mutate()}
          >
            {exportCsv.isPending ? "Menyiapkan…" : "Export CSV"}
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="DPP" value={formatIDR(summary.total_dpp)} />
        <StatCard label="Service Fee" value={formatIDR(summary.total_service_fee)} />
        <StatCard label="Pajak" value={formatIDR(summary.total_tax)} />
        <StatCard
          label="Invoice Terbit"
          value={summary.issued_count}
          pill={`${summary.void_count} void`}
          pillTone={summary.void_count > 0 ? "info" : "neutral"}
        />
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Input
              type="month"
              aria-label="Periode invoice"
              value={period}
              onChange={(e) => {
                setPeriod(e.target.value);
                setPage(1);
              }}
              className="w-[180px]"
            />
            <FilterDropdown
              ariaLabel="Filter status invoice"
              placeholder="Semua status"
              value={status}
              onChange={(v) => {
                setStatus(v as InvoiceStatus | "");
                setPage(1);
              }}
              options={[
                { value: "issued", label: "Terbit" },
                { value: "void", label: "Void" },
              ]}
            />
            {(period !== currentPeriod() || status) && (
              <Button
                size="xs"
                variant="ghost"
                onClick={() => {
                  setPeriod(currentPeriod());
                  setStatus("");
                  setPage(1);
                }}
              >
                Reset
              </Button>
            )}
          </div>
          <span className="tabular-nums text-[12px] text-inkSecondary dark:text-darkSecondary">
            {meta.total} invoice
          </span>
        </div>

        <DataTable
          columns={[
            {
              key: "invoice_number",
              header: "No. Invoice",
              cell: (inv) => (
                <span className="font-mono text-[12.5px] font-medium">{inv.invoice_number}</span>
              ),
            },
            {
              key: "customer",
              header: "Pelanggan",
              cell: (inv) => inv.customer_name_snapshot || "—",
            },
            {
              key: "subtotal",
              header: "Subtotal",
              align: "right",
              cell: (inv) => formatIDR(inv.subtotal_amount),
            },
            {
              key: "fee",
              header: "Fee",
              align: "right",
              cell: (inv) => formatIDR(inv.service_fee_amount),
            },
            {
              key: "tax",
              header: "Pajak",
              align: "right",
              cell: (inv) => (
                <span title={inv.tax_label ? `${inv.tax_label} ${inv.tax_rate}%` : undefined}>
                  {formatIDR(inv.tax_amount)}
                </span>
              ),
            },
            {
              key: "total",
              header: "Total",
              align: "right",
              cell: (inv) => <span className="font-semibold">{formatIDR(inv.total_amount)}</span>,
            },
            {
              key: "status",
              header: "Status",
              cell: (inv) =>
                inv.status === "issued" ? (
                  <Badge tone="ok">Terbit</Badge>
                ) : (
                  <Badge tone="danger">Void</Badge>
                ),
            },
            {
              key: "issued_at",
              header: "Tanggal",
              cell: (inv) => (
                <span className="whitespace-nowrap tabular-nums text-[12.5px] text-inkSecondary dark:text-darkSecondary">
                  {formatDateTime(inv.issued_at)}
                </span>
              ),
            },
          ]}
          rows={items}
          isLoading={query.isLoading}
          error={query.isError}
          errorDetail={query.error}
          onRetry={() => void query.refetch()}
          actions={(inv) => [
            {
              label: "Lihat / Cetak PDF",
              icon: <IconPrinter size={14} />,
              onClick: () => void openPreview(inv),
            },
          ]}
          pagination={{
            page: meta.page,
            pageSize: meta.limit,
            total: meta.total,
            onPageChange: setPage,
            onPageSizeChange: (nextLimit) => {
              setLimit(nextLimit);
              setPage(1);
            },
          }}
          empty={{
            icon: <IconPrinter size={16} />,
            title: "Belum ada invoice",
            hint: period
              ? `Tidak ada invoice untuk periode ${period}.`
              : "Invoice terbit otomatis saat booking dikonfirmasi lunas.",
          }}
        />
      </Card>

      <InvoicePreviewDialog
        open={previewInvoice !== null}
        title={previewInvoice ? `Invoice ${previewInvoice.invoice_number}` : "Pratinjau Invoice"}
        html={previewHtml}
        loading={previewLoading}
        error={previewError}
        onClose={() => {
          setPreviewInvoice(null);
          setPreviewHtml(null);
          setPreviewError(null);
        }}
      />
    </div>
  );
}
