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

export interface BillingSummary {
  tenant: {
    plan: string;
    status: string;
    trial_ends_at?: string;
  };
  active_subscription: SubscriptionOrder | null;
  orders: SubscriptionOrder[];
  gateway_enabled: boolean;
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
