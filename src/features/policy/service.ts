import { api } from "@/lib/api";

export interface PolicySettings {
  policy_enabled: boolean;
  cancel_full_refund_hours: number;
  cancel_partial_refund_hours: number;
  cancel_partial_refund_pct: number;
  reschedule_enabled: boolean;
  reschedule_min_hours: number;
  reschedule_max_count: number;
}

export async function fetchPolicySettings(): Promise<PolicySettings> {
  const res = await api.get("/api/tenant/v1/settings/policy");
  return res.data as PolicySettings;
}

export async function updatePolicySettings(input: PolicySettings): Promise<PolicySettings> {
  const res = await api.put("/api/tenant/v1/settings/policy", input);
  return res.data as PolicySettings;
}
