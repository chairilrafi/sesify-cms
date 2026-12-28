import { api } from "@/lib/api";

export interface PlanConsole {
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
  created_at: string;
  updated_at: string;
}

export interface PlanCreatePayload {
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

export type PlanUpdatePayload = Omit<PlanCreatePayload, "code">;

export async function listPlans(): Promise<PlanConsole[]> {
  const res = await api.get("/api/console/v1/plans");
  const data = res.data as { items?: PlanConsole[] } | PlanConsole[] | null;
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createPlan(payload: PlanCreatePayload): Promise<PlanConsole> {
  const res = await api.post("/api/console/v1/plans", payload);
  return res.data as PlanConsole;
}

export async function updatePlan(code: string, payload: PlanUpdatePayload): Promise<PlanConsole> {
  const res = await api.put(`/api/console/v1/plans/${encodeURIComponent(code)}`, payload);
  return res.data as PlanConsole;
}
