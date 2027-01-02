export type BookingStatus = "held" | "pending" | "paid" | "cancelled" | "checked_in" | "no_show";

export type RefundMethod = "none" | "credit" | "wallet";

export interface BookingChangeLog {
  id: string;
  booking_id: string;
  actor_user_id?: string | null;
  actor_name?: string | null;
  actor_email?: string | null;
  action:
    | "created"
    | "paid"
    | "approved"
    | "rejected"
    | "balance_settled"
    | "checked_in"
    | "cancel"
    | "reschedule";
  old_slot_id?: string | null;
  new_slot_id?: string | null;
  refund_amount: number;
  note?: string | null;
  created_at: string;
}

export interface BookingAddonView {
  addon_id?: string;
  name: string;
  unit_label: string;
  unit_price: number;
  qty: number;
  subtotal: number;
}

export interface Booking {
  id: string;
  tenant_id?: string;
  tenant_name?: string | null;
  site_id?: string;
  site_name?: string | null;
  site_address?: string | null;
  site_city?: string | null;
  site_phone?: string | null;
  site_photo?: string | null;
  slot_id?: string;
  slot_cap_booked?: number | null;
  slot_cap_total?: number | null;
  resource_id?: string;
  resource_type?: string | null;
  resource_name?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  customer_package_id?: string | null;
  notes?: string | null;
  status: BookingStatus;
  payment_ref?: string | null;
  payment_degraded?: boolean;
  qr_token?: string | null;
  total?: number;
  qty?: number;
  session_subtotal?: number;
  addons_total?: number;
  package_credits_used?: number;
  addons?: BookingAddonView[];
  start_at?: string | null;
  end_at?: string | null;
  hold_expires_at?: string | null;
  reminder_sent_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  payment_mode?: "direct" | "managed" | "manual";
  payment_option?: "full" | "dp";
  dp_amount?: number;
  remaining_amount?: number;
  balance_paid_at?: string | null;
  balance_method?: string;
  discount?: number;
  promo_code?: string | null;
  covered?: boolean;
  reschedule_count?: number;
  rescheduled_from_slot_id?: string | null;
  cancelled_at?: string | null;
  cancel_reason?: string | null;
  refund_amount?: number;
  refund_method?: RefundMethod;
  change_logs?: BookingChangeLog[];
}

export interface BookingStats {
  total: number;
  paid: number;
  pending: number;
  revenue: number;
}

export interface Resource {
  id: string;
  name: string;
  type?: string;
  site_id?: string;
  capacity?: number;
  price: number;
  duration_min: number;
  is_active?: boolean;
}

export interface Slot {
  id: string;
  tenant_id?: string;
  site_id?: string;
  resource_id: string;
  resource_name?: string | null;
  resource_type?: string | null;
  start_at: string;
  end_at: string;
  cap_total: number;
  cap_booked: number;
  remain?: number;
  price?: number;
  status: "open" | "closed";
}

export interface BookingPayload {
  slot_id: string;
  customer_name: string;
  customer_wa: string;
  customer_email: string;
  qty?: number;
  notes: string | null;
}
