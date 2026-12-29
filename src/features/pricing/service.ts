import { api } from "@/lib/api";
import { formatIDR } from "@/lib/format";

export type PricingAudience = "all" | "member" | "guest";
export type AdjustmentType = "override" | "percent_delta" | "fixed_delta";

export interface PricingRule {
  id: string;
  tenant_id?: string;
  site_id: string | null;
  resource_id: string | null;
  name: string;
  badge_label: string;
  days_of_week: number[];
  start_time: string | null;
  end_time: string | null;
  special_date: string | null;
  audience: PricingAudience;
  adjustment_type: AdjustmentType;
  adjustment_value: number;
  priority: number;
  active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface PricingRuleInput {
  site_id: string | null;
  resource_id: string | null;
  name: string;
  badge_label: string;
  days_of_week: number[];
  start_time: string | null;
  end_time: string | null;
  special_date: string | null;
  audience: PricingAudience;
  adjustment_type: AdjustmentType;
  adjustment_value: number;
  priority: number;
  active: boolean;
}

export interface PricingRuleListParams {
  site_id?: string;
  resource_id?: string;
  active?: boolean;
}

export interface PricingPreviewInput {
  resource_id: string;
  start_at: string;
  is_member: boolean;
}

export interface PricingPreviewResult {
  base_price: number;
  final_price: number;
  matched_rule: PricingRule | null;
  badge_label: string;
}

export const DAY_LABELS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"] as const;

export const AUDIENCE_LABEL: Record<PricingAudience, string> = {
  all: "Semua",
  member: "Member",
  guest: "Guest",
};

export const ADJUSTMENT_TYPE_LABEL: Record<AdjustmentType, string> = {
  percent_delta: "Persentase (%)",
  fixed_delta: "Nominal (Rp)",
  override: "Harga Tetap (Override)",
};

export function formatAdjustment(type: AdjustmentType, value: number): string {
  if (type === "percent_delta") {
    return value > 0 ? `+${value}%` : `${value}%`;
  }
  if (type === "fixed_delta") {
    if (value > 0) return `+${formatIDR(value)}`;
    if (value < 0) return `-${formatIDR(Math.abs(value))}`;
    return formatIDR(0);
  }
  return formatIDR(value);
}

export function isMarkupRule(rule: PricingRule): boolean {
  return (
    (rule.adjustment_type === "percent_delta" || rule.adjustment_type === "fixed_delta") &&
    rule.adjustment_value > 0
  );
}

export function isDiscountRule(rule: PricingRule): boolean {
  return (
    (rule.adjustment_type === "percent_delta" || rule.adjustment_type === "fixed_delta") &&
    rule.adjustment_value < 0
  );
}

export function formatRuleDays(days: number[]): string {
  if (!days || days.length === 0 || days.length === 7) return "Setiap hari";
  const sorted = [...new Set(days)].filter((d) => d >= 0 && d <= 6).sort((a, b) => a - b);
  if (sorted.length === 0) return "Setiap hari";
  return sorted.map((d) => DAY_LABELS[d]).join(", ");
}

export async function fetchPricingRules(
  params?: PricingRuleListParams,
): Promise<{ items: PricingRule[]; total: number }> {
  const query: Record<string, string> = {};
  if (params?.site_id) query.site_id = params.site_id;
  if (params?.resource_id) query.resource_id = params.resource_id;
  if (typeof params?.active === "boolean") query.active = String(params.active);

  const res = await api.get("/api/tenant/v1/pricing-rules", { params: query });
  const data = res.data as PricingRule[] | { items?: PricingRule[]; total?: number } | null;
  if (Array.isArray(data)) {
    return { items: data, total: data.length };
  }
  const items = data?.items ?? [];
  return { items, total: data?.total ?? items.length };
}

export async function createPricingRule(input: PricingRuleInput): Promise<PricingRule> {
  const res = await api.post("/api/tenant/v1/pricing-rules", input);
  return res.data as PricingRule;
}

export async function updatePricingRule(id: string, input: PricingRuleInput): Promise<PricingRule> {
  const res = await api.put(`/api/tenant/v1/pricing-rules/${encodeURIComponent(id)}`, input);
  return res.data as PricingRule;
}

export async function deletePricingRule(id: string): Promise<{ deleted: boolean }> {
  const res = await api.delete(`/api/tenant/v1/pricing-rules/${encodeURIComponent(id)}`);
  return (res.data as { deleted: boolean }) ?? { deleted: true };
}

export async function previewPricing(input: PricingPreviewInput): Promise<PricingPreviewResult> {
  const res = await api.post("/api/tenant/v1/pricing-rules/preview", input);
  return res.data as PricingPreviewResult;
}
