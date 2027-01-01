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

export interface ManualInstructions {
  bank_name: string;
  bank_account_no: string;
  bank_account_name: string;
  qris_image_url: string;
  payment_note: string;
  available: boolean;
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
