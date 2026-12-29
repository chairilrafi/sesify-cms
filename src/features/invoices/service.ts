import { api } from "@/lib/api";

export type ServiceFeeType = "percent" | "fixed";
export type InvoiceStatus = "issued" | "void";

export interface TaxInvoiceSettings {
  tax_enabled: boolean;
  tax_label: string;
  tax_rate: number;
  tax_inclusive: boolean;
  service_fee_enabled: boolean;
  service_fee_type: ServiceFeeType;
  service_fee_value: number;
  invoice_prefix: string;
}

export interface Invoice {
  id: string;
  tenant_id: string;
  booking_id: string;
  invoice_number: string;
  status: InvoiceStatus;
  customer_name_snapshot: string;
  subtotal_amount: number;
  discount_amount: number;
  service_fee_amount: number;
  tax_amount: number;
  total_amount: number;
  tax_label: string;
  tax_rate: number;
  tax_inclusive: boolean;
  issued_at: string;
  voided_at: string | null;
}

export interface InvoiceSummary {
  total_dpp: number;
  total_service_fee: number;
  total_tax: number;
  issued_count: number;
  void_count: number;
}

export interface InvoiceListMeta {
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export interface InvoiceListResult {
  items: Invoice[];
  summary: InvoiceSummary;
  meta: InvoiceListMeta;
}

export const EMPTY_INVOICE_SUMMARY: InvoiceSummary = {
  total_dpp: 0,
  total_service_fee: 0,
  total_tax: 0,
  issued_count: 0,
  void_count: 0,
};

export async function fetchTaxInvoiceSettings(): Promise<TaxInvoiceSettings> {
  const res = await api.get("/api/tenant/v1/settings/tax-invoice");
  return res.data as TaxInvoiceSettings;
}

export async function updateTaxInvoiceSettings(
  input: TaxInvoiceSettings,
): Promise<TaxInvoiceSettings> {
  const res = await api.put("/api/tenant/v1/settings/tax-invoice", input);
  return res.data as TaxInvoiceSettings;
}

export async function fetchInvoices(params?: {
  period?: string;
  status?: InvoiceStatus | "";
  page?: number;
  limit?: number;
}): Promise<InvoiceListResult> {
  const query: Record<string, string | number> = {};
  if (params?.period) query.period = params.period;
  if (params?.status) query.status = params.status;
  if (params?.page) query.page = params.page;
  if (params?.limit) query.limit = params.limit;

  const res = await api.get("/api/tenant/v1/invoices", { params: query });
  const body = (res.data ?? {}) as {
    items?: Invoice[];
    summary?: Partial<InvoiceSummary>;
  };
  const rawMeta = (res as unknown as { meta?: Partial<InvoiceListMeta> }).meta;
  const items = Array.isArray(body.items) ? body.items : [];
  const limit = rawMeta?.limit ?? params?.limit ?? 20;
  const total = rawMeta?.total ?? items.length;
  const page = rawMeta?.page ?? params?.page ?? 1;
  const totalPages = rawMeta?.total_pages ?? Math.max(1, Math.ceil(total / limit));

  return {
    items,
    summary: {
      total_dpp: body.summary?.total_dpp ?? 0,
      total_service_fee: body.summary?.total_service_fee ?? 0,
      total_tax: body.summary?.total_tax ?? 0,
      issued_count: body.summary?.issued_count ?? 0,
      void_count: body.summary?.void_count ?? 0,
    },
    meta: { total, page, limit, total_pages: totalPages },
  };
}

export async function fetchInvoiceByBookingId(bookingId: string): Promise<Invoice | null> {
  const first = await fetchInvoices({ page: 1, limit: 100 });
  const match = first.items.find((inv) => inv.booking_id === bookingId);
  if (match) return match;

  if (first.meta.total_pages > 1) {
    for (let page = 2; page <= Math.min(first.meta.total_pages, 5); page += 1) {
      const next = await fetchInvoices({ page, limit: 100 });
      const found = next.items.find((inv) => inv.booking_id === bookingId);
      if (found) return found;
    }
  }
  return null;
}

export async function fetchInvoiceHtml(id: string): Promise<string> {
  const res = await api.get(`/api/tenant/v1/invoices/${encodeURIComponent(id)}/html`, {
    responseType: "text",
    headers: { Accept: "text/html" },
  });
  return String(res.data ?? "");
}

export async function exportInvoicesCsv(period: string): Promise<Blob> {
  const res = await api.get("/api/tenant/v1/invoices/export", {
    params: period ? { period } : undefined,
    responseType: "blob",
    headers: { Accept: "text/csv" },
  });
  return res.data as Blob;
}
