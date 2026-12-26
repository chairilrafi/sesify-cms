import { api } from "@/lib/api";

export interface Addon {
  id: string;
  tenant_id: string;
  name: string;
  description: string;
  price: number;
  unit_label: string;
  image_url: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AddonInput {
  name: string;
  description?: string;
  price: number;
  unit_label?: string;
  image_url?: string;
  sort_order?: number;
  is_active?: boolean;
}

function asItems<T>(data: T[] | { items?: T[] } | null | undefined): T[] {
  if (Array.isArray(data)) return data;
  return data?.items ?? [];
}

export async function fetchAddons(isActive?: boolean): Promise<Addon[]> {
  const res = await api.get("/api/tenant/v1/addons", {
    params: isActive === undefined ? undefined : { is_active: isActive },
  });
  return asItems(res.data as Addon[] | { items?: Addon[] });
}

export async function createAddon(input: AddonInput): Promise<Addon> {
  const res = await api.post("/api/tenant/v1/addons", input);
  return res.data as Addon;
}

export async function updateAddon(id: string, input: Partial<AddonInput>): Promise<Addon> {
  const res = await api.put(`/api/tenant/v1/addons/${encodeURIComponent(id)}`, input);
  return res.data as Addon;
}

export async function deleteAddon(id: string): Promise<void> {
  await api.delete(`/api/tenant/v1/addons/${encodeURIComponent(id)}`);
}
