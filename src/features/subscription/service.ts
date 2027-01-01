import { api } from "@/lib/api";

export interface PublicPlanOption {
  code: string;
  name: string;
  description: string;
  price_monthly: number;
  price_annual: number;
  is_custom: boolean;
  is_featured: boolean;
  cta_label: string;
  features: string[];
  sort_order: number;
  is_active: boolean;
}

export interface PlanSnapshot {
  code: string;
  name: string;
  description: string;
  price_monthly: number;
  price_annual: number;
  features: string[];
}

export interface SubscriptionOrder {
  id: string;
  tenant_id: string;
  tenant_name?: string;
  tenant_slug?: string;
  plan_code: string;
  billing_cycle: "monthly" | "annual";
  payment_method: "manual" | "gateway";
  unit_price: number;
  promo_code?: string;
  discount_amount: number;
  proration_credit_amount?: number;
  proration_source_id?: string;
  proration_note?: string;
  total_amount: number;
  status: "pending" | "active" | "rejected" | "expired" | "cancelled";
  proof_url?: string;
  gateway_ref?: string;
  gateway_pay_url?: string;
  starts_at?: string;
  ends_at?: string;
  plan_snapshot: PlanSnapshot;
  review_note?: string;
  created_at: string;
  updated_at: string;
}

export interface ManualBankAccount {
  id: string;
  bank_name: string;
  account_number: string;
  account_name: string;
  logo_url: string;
  is_active: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface PlatformBankInput {
  bank_name: string;
  account_number: string;
  account_name: string;
  logo_url: string;
  is_active: boolean;
  sort_order?: number;
}

export interface ManualInstructions {
  bank_name: string;
  bank_account_no: string;
  bank_account_name: string;
  qris_image_url: string;
  payment_note: string;
  available: boolean;
  accounts?: ManualBankAccount[];
}

export interface BillingSummary {
  tenant: {
    plan: string;
    status: string;
    trial_ends_at?: string;
  };
  active_subscription: SubscriptionOrder | null;
  orders: SubscriptionOrder[];
  gateway_enabled: boolean;
  gateway_available: boolean;
  gateway_unavailable_reason?: string;
  manual_instructions: ManualInstructions;
}

export interface PlatformSettings {
  gateway_enabled_manual: boolean;
  gateway_maintenance_note: string;
  manual_enabled: boolean;
  trial_enabled: boolean;
  trial_duration_days: number;
  trial_max_quota: number;
  trial_used_count: number;
  trial_plan_code: string;
  bank_name: string;
  bank_account_no: string;
  bank_account_name: string;
  qris_image_url: string;
  payment_note: string;
  manual_order_expiry_minutes: number;
  updated_at: string;
}

export interface PromoPreview {
  code: string;
  valid: boolean;
  discount_percent: number;
  unit_price: number;
  discount_amount: number;
  total_amount: number;
  message?: string;
}

export async function listPublicPlans(): Promise<PublicPlanOption[]> {
  const res = await api.get("/api/public/v1/plans");
  const data = res.data as { items?: PublicPlanOption[] } | PublicPlanOption[] | null;
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function getTenantBilling(): Promise<BillingSummary> {
  const res = await api.get("/api/tenant/v1/billing");
  return res.data as BillingSummary;
}

export async function previewBillingPromo(params: {
  code: string;
  plan: string;
  cycle: "monthly" | "annual";
}): Promise<PromoPreview> {
  const res = await api.get("/api/tenant/v1/billing/promo-preview", { params });
  return res.data as PromoPreview;
}

export async function createSubscriptionOrder(payload: {
  plan_code: string;
  billing_cycle: "monthly" | "annual";
  payment_method: "manual" | "gateway";
  promo_code?: string;
}): Promise<SubscriptionOrder> {
  const res = await api.post("/api/tenant/v1/billing/orders", payload);
  return res.data as SubscriptionOrder;
}

export async function cancelSubscriptionOrder(orderId: string): Promise<SubscriptionOrder> {
  const res = await api.post(`/api/tenant/v1/billing/orders/${orderId}/cancel`);
  return res.data as SubscriptionOrder;
}

export async function uploadSubscriptionProof(
  orderId: string,
  file: File,
): Promise<SubscriptionOrder> {
  const body = new FormData();
  body.append("file", file);
  const res = await api.post(`/api/tenant/v1/billing/orders/${orderId}/proof`, body, {
    headers: { "Content-Type": undefined },
  });
  return res.data as SubscriptionOrder;
}

export async function fetchOrderInvoiceHtml(orderId: string): Promise<string> {
  const res = await api.get(`/api/tenant/v1/billing/orders/${orderId}/invoice`, {
    responseType: "text",
  });
  return String(res.data ?? "");
}

export function shortOrderId(id: string): string {
  return id.replace(/-/g, "").slice(0, 8) || "order";
}

export function formatInvoiceNumber(order: Pick<SubscriptionOrder, "id" | "created_at">): string {
  const d = new Date(order.created_at);
  const ym = Number.isNaN(d.getTime())
    ? "000000"
    : `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}`;
  return `INV-SUB-${ym}-${shortOrderId(order.id).toUpperCase()}`;
}

export function invoicePdfFilename(order: Pick<SubscriptionOrder, "created_at">): string {
  const d = new Date(order.created_at);
  if (Number.isNaN(d.getTime())) return "invoice-sesify.pdf";
  return `invoice-sesify-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}.pdf`;
}

async function triggerPdfDownload(url: string, filename: string): Promise<void> {
  const res = await api.get(url, { responseType: "blob" });
  const blob =
    res.data instanceof Blob
      ? res.data
      : new Blob([res.data as BlobPart], { type: "application/pdf" });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export async function downloadTenantInvoicePdf(
  order: Pick<SubscriptionOrder, "id" | "created_at">,
): Promise<void> {
  await triggerPdfDownload(
    `/api/tenant/v1/billing/orders/${order.id}/invoice.pdf`,
    invoicePdfFilename(order),
  );
}

export async function downloadConsoleInvoicePdf(
  order: Pick<SubscriptionOrder, "id" | "created_at">,
): Promise<void> {
  await triggerPdfDownload(
    `/api/console/v1/subscriptions/${order.id}/invoice.pdf`,
    invoicePdfFilename(order),
  );
}

export async function getPlatformSettings(): Promise<PlatformSettings> {
  const res = await api.get("/api/console/v1/platform-settings");
  return res.data as PlatformSettings;
}

export async function updatePlatformSettings(
  payload: Omit<PlatformSettings, "trial_used_count" | "updated_at">,
): Promise<PlatformSettings> {
  const res = await api.put("/api/console/v1/platform-settings", payload);
  return res.data as PlatformSettings;
}

export async function uploadPlatformQRIS(file: File): Promise<PlatformSettings> {
  const body = new FormData();
  body.append("file", file);
  const res = await api.post("/api/console/v1/platform-settings/qris", body, {
    headers: { "Content-Type": undefined },
  });
  return res.data as PlatformSettings;
}

export async function listPlatformBanks(): Promise<ManualBankAccount[]> {
  const res = await api.get("/api/console/v1/platform-banks");
  const data = res.data as { items?: ManualBankAccount[] } | ManualBankAccount[] | null;
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createPlatformBank(payload: PlatformBankInput): Promise<ManualBankAccount> {
  const res = await api.post("/api/console/v1/platform-banks", payload);
  return res.data as ManualBankAccount;
}

export async function updatePlatformBank(
  id: string,
  payload: PlatformBankInput,
): Promise<ManualBankAccount> {
  const res = await api.put(`/api/console/v1/platform-banks/${id}`, payload);
  return res.data as ManualBankAccount;
}

export async function deletePlatformBank(id: string): Promise<void> {
  await api.delete(`/api/console/v1/platform-banks/${id}`);
}

export async function uploadPlatformBankLogo(file: File): Promise<string> {
  const body = new FormData();
  body.append("file", file);
  const res = await api.post("/api/console/v1/platform-banks/logo", body, {
    headers: { "Content-Type": undefined },
  });
  const data = res.data as { url?: string } | null;
  return data?.url ?? "";
}

export async function listConsoleSubscriptions(status?: string): Promise<SubscriptionOrder[]> {
  const res = await api.get("/api/console/v1/subscriptions", {
    params: status ? { status } : undefined,
  });
  const data = res.data as { items?: SubscriptionOrder[] } | SubscriptionOrder[] | null;
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function approveSubscription(orderId: string): Promise<SubscriptionOrder> {
  const res = await api.post(`/api/console/v1/subscriptions/${orderId}/approve`);
  return res.data as SubscriptionOrder;
}

export async function rejectSubscription(
  orderId: string,
  note: string,
): Promise<SubscriptionOrder> {
  const res = await api.post(`/api/console/v1/subscriptions/${orderId}/reject`, { note });
  return res.data as SubscriptionOrder;
}
