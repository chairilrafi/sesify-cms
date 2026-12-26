import { api } from "@/lib/api";

export interface Package {
  id: string;
  tenant_id: string;
  name: string;
  type: string;
  description: string | null;
  credit_total: number;
  price: number;
  valid_days: number;
  is_active: boolean;
  tier_label: string | null;
  is_popular: boolean;
  perks: string[];
  created_at: string | null;
}

export interface PackageInput {
  name: string;
  type?: string;
  description?: string | null;
  credit_total: number;
  price: number;
  valid_days: number;
  is_active?: boolean;
  tier_label?: string | null;
  is_popular?: boolean;
  perks?: string[];
}

export interface CustomerPackage {
  id: string;
  tenant_id: string;
  package_id: string | null;
  package_name: string | null;
  credit_sisa: number;
  credit_total: number | null;
  expired_at: string | null;
  status: "active" | "used" | "expired";
  buyer_name: string | null;
  note: string | null;
  created_at: string;
}

export interface SellInput {
  package_id: string;
  name?: string;
  wa: string;
  email?: string;
  note?: string | null;
}

export type PackagePurchaseStatus =
  | "pending_proof"
  | "pending_review"
  | "approved"
  | "rejected"
  | "cancelled";

export interface PackagePurchase {
  id: string;
  tenant_id: string;
  package_id: string;
  package_name: string;
  credit_total: number;
  valid_days: number;
  amount: number;
  status: PackagePurchaseStatus;
  buyer_name: string;
  buyer_wa: string;
  buyer_email: string;
  instruction_id: string | null;
  proof_image_url: string | null;
  sender_name: string;
  sender_bank: string;
  review_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  customer_package_id: string | null;
  created_at: string;
  updated_at: string;
}

function asItems<T>(data: T[] | { items?: T[] } | null | undefined): T[] {
  if (Array.isArray(data)) return data;
  return data?.items ?? [];
}

export async function fetchPackages(): Promise<Package[]> {
  const res = await api.get("/api/tenant/v1/packages");
  return asItems(res.data as Package[] | { items?: Package[] });
}

export async function createPackage(input: PackageInput): Promise<Package> {
  const res = await api.post("/api/tenant/v1/packages", input);
  return res.data as Package;
}

export async function updatePackage(id: string, input: Partial<PackageInput>): Promise<Package> {
  const res = await api.put(`/api/tenant/v1/packages/${encodeURIComponent(id)}`, input);
  return res.data as Package;
}

export async function deletePackage(id: string): Promise<void> {
  await api.delete(`/api/tenant/v1/packages/${encodeURIComponent(id)}`);
}

export async function fetchCustomerPackages(status?: string): Promise<CustomerPackage[]> {
  const res = await api.get("/api/tenant/v1/customer-packages", {
    params: status && status !== "semua" ? { status } : undefined,
  });
  return asItems(res.data as CustomerPackage[] | { items?: CustomerPackage[] });
}

export async function sellPackage(input: SellInput): Promise<CustomerPackage> {
  const res = await api.post("/api/tenant/v1/customer-packages", input);
  return res.data as CustomerPackage;
}

export async function adjustCustomerPackage(id: string, delta: number, note?: string) {
  const res = await api.post(`/api/tenant/v1/customer-packages/${encodeURIComponent(id)}/adjust`, {
    delta,
    note,
  });
  return res.data as CustomerPackage;
}

export async function fetchPackagePurchases(status?: string): Promise<PackagePurchase[]> {
  const res = await api.get("/api/tenant/v1/package-purchases", {
    params: status && status !== "semua" ? { status } : undefined,
  });
  return asItems(res.data as PackagePurchase[] | { items?: PackagePurchase[] });
}

export async function approvePackagePurchase(id: string): Promise<PackagePurchase> {
  const res = await api.post(`/api/tenant/v1/package-purchases/${encodeURIComponent(id)}/approve`);
  return res.data as PackagePurchase;
}

export async function rejectPackagePurchase(id: string, note: string): Promise<PackagePurchase> {
  const res = await api.post(`/api/tenant/v1/package-purchases/${encodeURIComponent(id)}/reject`, {
    note,
  });
  return res.data as PackagePurchase;
}
