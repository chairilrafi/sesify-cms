import { api } from "@/lib/api";

export interface SitePhoto {
  src: string;
  alt: string;
}

export type SiteStatus = "active" | "disabled";

export interface Site {
  id: string;
  tenant_id?: string;
  slug: string;
  name: string;
  city: string;
  address: string;
  phone?: string;
  is_primary: boolean;
  status: SiteStatus;
  photos: SitePhoto[];
}

export interface SitePayload {
  slug: string;
  name: string;
  city?: string;
  address?: string;
  phone?: string;
  status: SiteStatus;
  photos: SitePhoto[];
}

export async function fetchSites(): Promise<Site[]> {
  const res = await api.get("/api/tenant/v1/sites");
  return (res.data?.items ?? res.data ?? []) as Site[];
}

/** Create bila `id` kosong, update bila ada. */
export async function createSite(payload: SitePayload): Promise<Site> {
  const res = await api.post("/api/tenant/v1/sites", payload);
  return res.data as Site;
}

/** Update hanya field yang diubah pada bagian detail cabang. */
export async function updateSite(id: string, payload: Partial<SitePayload>): Promise<Site> {
  const res = await api.put(`/api/tenant/v1/sites/${id}`, payload);
  return res.data as Site;
}
