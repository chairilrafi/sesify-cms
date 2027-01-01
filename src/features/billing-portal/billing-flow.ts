import type { SubscriptionOrder } from "@/features/subscription/service";

export type BillingOrderState =
  | "pending_gateway"
  | "proof_required"
  | "pending_approval"
  | "active"
  | "rejected"
  | "expired"
  | "cancelled"
  | "unknown";

type OrderStatus = Pick<SubscriptionOrder, "status" | "payment_method" | "proof_url">;

/** Interpret only server-confirmed states; a gateway URL is not payment confirmation. */
export function billingOrderState(order: OrderStatus): BillingOrderState {
  switch (order.status) {
    case "active":
    case "rejected":
    case "expired":
    case "cancelled":
      return order.status;
    case "pending":
      if (order.payment_method === "gateway") return "pending_gateway";
      if (order.payment_method === "manual")
        return order.proof_url ? "pending_approval" : "proof_required";
      return "unknown";
    default:
      return "unknown";
  }
}

export interface BillingAttempt {
  order: SubscriptionOrder | null;
  phase: "idle" | "creating" | "order_created" | "uploading" | "upload_failed" | "reconcile";
}

export const initialBillingAttempt: BillingAttempt = { order: null, phase: "idle" };

export type BillingAttemptEvent =
  | { type: "creating" }
  | { type: "created"; order: SubscriptionOrder }
  | { type: "create_failed" }
  | { type: "uploading" }
  | { type: "upload_failed" }
  | { type: "uploaded"; order: SubscriptionOrder }
  | { type: "refreshed"; order: SubscriptionOrder }
  | { type: "reconciled"; order: SubscriptionOrder | null }
  | { type: "reset" };

/** Preserve created order on proof failure and require reconciliation after uncertain creation. */
export function billingAttemptReducer(
  state: BillingAttempt,
  event: BillingAttemptEvent,
): BillingAttempt {
  switch (event.type) {
    case "creating":
      return state.phase === "idle" && !state.order ? { order: null, phase: "creating" } : state;
    case "created":
      return state.phase === "creating" ? { order: event.order, phase: "order_created" } : state;
    case "create_failed":
      return state.phase === "creating" ? { order: null, phase: "reconcile" } : state;
    case "uploading":
      return state.order && (state.phase === "order_created" || state.phase === "upload_failed")
        ? { ...state, phase: "uploading" }
        : state;
    case "upload_failed":
      return state.order && state.phase === "uploading"
        ? { ...state, phase: "upload_failed" }
        : state;
    case "uploaded":
      return state.order?.id === event.order.id && state.phase === "uploading"
        ? { order: event.order, phase: "order_created" }
        : state;
    case "refreshed":
      return state.order?.id === event.order.id &&
        (state.phase === "order_created" || state.phase === "upload_failed")
        ? { order: event.order, phase: "order_created" }
        : state;
    case "reconciled":
      return state.phase === "reconcile" && event.order
        ? { order: event.order, phase: "order_created" }
        : state;
    case "reset":
      return initialBillingAttempt;
  }
}
