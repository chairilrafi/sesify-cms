import type { PublicPlanOption, SubscriptionOrder } from "@/features/subscription/service";

export type PlanChangeKind = "new" | "renewal" | "upgrade" | "downgrade";

export function classifyPlanChange(
  active: SubscriptionOrder | null | undefined,
  plan: Pick<PublicPlanOption, "code" | "price_monthly">,
  nowMs = Date.now(),
): PlanChangeKind {
  if (active?.status !== "active" || !active.ends_at) return "new";
  if (Date.parse(active.ends_at) <= nowMs) return "new";
  if (active.plan_code.toLowerCase() === plan.code.toLowerCase()) return "renewal";
  const activePrice = active.plan_snapshot?.price_monthly ?? 0;
  if (plan.price_monthly > activePrice) return "upgrade";
  if (plan.price_monthly < activePrice) return "downgrade";
  return "upgrade";
}

export function estimateUpgradeProration(
  active: SubscriptionOrder | null | undefined,
  netAfterPromo: number,
  nowMs = Date.now(),
): { credit: number; note: string } {
  if (
    active?.status !== "active" ||
    !active.starts_at ||
    !active.ends_at ||
    active.total_amount <= 0 ||
    netAfterPromo <= 0
  ) {
    return { credit: 0, note: "" };
  }
  const startMs = Date.parse(active.starts_at);
  const endMs = Date.parse(active.ends_at);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= nowMs) {
    return { credit: 0, note: "" };
  }
  const dayMs = 1000 * 60 * 60 * 24;
  const totalDays = Math.max(1, Math.round((endMs - startMs) / dayMs));
  const remDays = Math.min(totalDays, Math.ceil((endMs - nowMs) / dayMs));
  if (remDays <= 0) return { credit: 0, note: "" };
  const rawCredit = Math.round(active.total_amount * (remDays / totalDays));
  if (rawCredit <= 0) return { credit: 0, note: "" };
  const credit = Math.min(rawCredit, netAfterPromo);
  const planName = active.plan_snapshot?.name || active.plan_code.toUpperCase();
  return {
    credit,
    note: `Kredit prorata ${planName} (sisa ${remDays}/${totalDays} hari)`,
  };
}
