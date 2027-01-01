import type { Site } from "@/features/site/service";
import { api } from "@/lib/api";
import type { buildSetupPayload } from "./types";

export interface LocationCheck {
  status: "verified" | "warning" | "unverified" | "skipped";
  distance_meters?: number;
  threshold_meters: number;
  matched_address?: string;
  message?: string;
  overridden?: boolean;
}

export interface SiteSetupResult {
  idempotency_key: string;
  site_id: string;
  site: Site;
  resource_ids: string[];
  resources_count: number;
  slots_created: number;
  schedule_days: number;
  location_check: LocationCheck;
  created_at?: string;
}

export type SiteSetupPayload = ReturnType<typeof buildSetupPayload>;

export async function createSiteSetup(
  payload: SiteSetupPayload,
  idempotencyKey: string,
): Promise<SiteSetupResult> {
  const { data } = await api.post<SiteSetupResult>("/api/tenant/v1/site-setups", payload, {
    headers: { "Idempotency-Key": idempotencyKey },
  });
  return data;
}

export async function getSiteSetup(idempotencyKey: string): Promise<SiteSetupResult> {
  const { data } = await api.get<SiteSetupResult>(
    `/api/tenant/v1/site-setups/${encodeURIComponent(idempotencyKey)}`,
  );
  return data;
}

export interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

/** Pencarian alamat gratis tanpa API key (OpenStreetMap Nominatim). */
export async function searchAddress(
  query: string,
  signal?: AbortSignal,
): Promise<NominatimResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=id&q=${encodeURIComponent(trimmed)}`;
  const res = await fetch(url, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as NominatimResult[];
  return Array.isArray(data) ? data : [];
}
