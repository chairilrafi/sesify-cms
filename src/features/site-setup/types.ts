import { countOpenDays, toDayMap, WEEK_DAYS, type WeekHours } from "@/shared/opening-hours";

export interface PendingPhoto {
  id: string;
  file?: File;
  previewUrl: string;
  alt: string;
  uploadedUrl?: string;
}

export type WizardStepId = "identity" | "photos" | "location" | "resources" | "schedule" | "review";

export const WIZARD_STEPS: { id: WizardStepId; label: string; hint: string }[] = [
  { id: "identity", label: "Identitas", hint: "Nama & slug cabang" },
  { id: "photos", label: "Foto", hint: "Opsional" },
  { id: "location", label: "Lokasi", hint: "Alamat & pin peta" },
  { id: "resources", label: "Resource", hint: "Minimal satu" },
  { id: "schedule", label: "Jadwal", hint: "Jam buka & rentang" },
  { id: "review", label: "Periksa", hint: "Siap dibuat" },
];

export type ResourceType = "court" | "doctor" | "room" | "class";

export interface WizardResource {
  id: string;
  name: string;
  type: ResourceType;
  capacity: number;
  duration_min: number;
  price: number;
}

export interface SiteSetupDraft {
  name: string;
  slug: string;
  badge: string;
  status: "active" | "disabled";
  is_primary: boolean;
  photos: PendingPhoto[];
  address: string;
  city: string;
  phone: string;
  lat: string;
  lng: string;
  landmark: string;
  resources: WizardResource[];
  openingHours: WeekHours;
  scheduleMonths: 1 | 2 | 3;
  startDate: string;
  timezone: string;
  confirmLocationOverride: boolean;
}

export const RESOURCE_TYPE_OPTIONS = [
  { value: "court", label: "Lapangan" },
  { value: "room", label: "Ruangan" },
  { value: "class", label: "Kelas" },
  { value: "doctor", label: "Dokter / Praktisi" },
];

export const TIMEZONE_OPTIONS = [
  { value: "Asia/Jakarta", label: "WIB (Asia/Jakarta)" },
  { value: "Asia/Makassar", label: "WITA (Asia/Makassar)" },
  { value: "Asia/Jayapura", label: "WIT (Asia/Jayapura)" },
];

export function defaultWeekHours(): WeekHours {
  const out: WeekHours = {};
  for (const d of WEEK_DAYS) {
    out[d.key] = { open: "08:00", close: "22:00", closed: false };
  }
  return out;
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function createInitialDraft(): SiteSetupDraft {
  return {
    name: "",
    slug: "",
    badge: "",
    status: "active",
    is_primary: false,
    photos: [],
    address: "",
    city: "",
    phone: "",
    lat: "",
    lng: "",
    landmark: "",
    resources: [
      {
        id: makeId("res"),
        name: "Lapangan 1",
        type: "court",
        capacity: 4,
        duration_min: 60,
        price: 150000,
      },
    ],
    openingHours: defaultWeekHours(),
    scheduleMonths: 1,
    startDate: todayISO(),
    timezone: "Asia/Jakarta",
    confirmLocationOverride: false,
  };
}

export function parseCoordPair(
  latRaw: string,
  lngRaw: string,
): {
  valid: boolean;
  empty: boolean;
  lat?: number;
  lng?: number;
  error?: string;
} {
  const latStr = latRaw.trim();
  const lngStr = lngRaw.trim();
  if (!latStr && !lngStr) return { valid: true, empty: true };
  if (!latStr || !lngStr) {
    return { valid: false, empty: false, error: "Isi latitude dan longitude secara berpasangan." };
  }
  const lat = Number(latStr);
  const lng = Number(lngStr);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { valid: false, empty: false, error: "Koordinat harus berupa angka yang valid." };
  }
  if (lat < -90 || lat > 90) {
    return { valid: false, empty: false, error: "Latitude harus di antara -90 dan 90." };
  }
  if (lng < -180 || lng > 180) {
    return { valid: false, empty: false, error: "Longitude harus di antara -180 dan 180." };
  }
  return { valid: true, empty: false, lat, lng };
}

export function validateStep(
  step: WizardStepId,
  draft: SiteSetupDraft,
  uploading: boolean,
): string | null {
  if (step === "identity") {
    if (!draft.name.trim()) return "Nama cabang wajib diisi.";
    if (!draft.slug.trim()) return "Slug cabang wajib diisi.";
    if (!/^[a-z0-9-]+$/.test(draft.slug.trim())) {
      return "Slug hanya boleh huruf kecil, angka, dan tanda hubung (-).";
    }
    return null;
  }
  if (step === "photos") {
    if (uploading) return "Tunggu unggahan foto selesai sebelum lanjut.";
    return null;
  }
  if (step === "location") {
    const pair = parseCoordPair(draft.lat, draft.lng);
    return pair.valid ? null : (pair.error ?? "Koordinat tidak valid.");
  }
  if (step === "resources") {
    if (draft.resources.length === 0) return "Tambahkan minimal satu resource.";
    for (let i = 0; i < draft.resources.length; i++) {
      const r = draft.resources[i];
      if (!r.name.trim()) return `Nama resource #${i + 1} wajib diisi.`;
      if (!Number.isFinite(r.capacity) || r.capacity < 1) {
        return `Kapasitas "${r.name}" minimal 1.`;
      }
      if (!Number.isFinite(r.duration_min) || r.duration_min < 1) {
        return `Durasi "${r.name}" minimal 1 menit.`;
      }
      if (!Number.isFinite(r.price) || r.price < 0) {
        return `Harga "${r.name}" tidak boleh negatif.`;
      }
    }
    return null;
  }
  if (step === "schedule") {
    if (countOpenDays(draft.openingHours) === 0) {
      return "Aktifkan minimal satu hari buka untuk membuat jadwal.";
    }
    for (const d of WEEK_DAYS) {
      const h = draft.openingHours[d.key];
      if (!h || h.closed) continue;
      if (!h.open || !h.close) return `Lengkapi jam buka/tutup hari ${d.label}.`;
      if (h.close <= h.open) return `Jam tutup ${d.label} harus setelah jam buka.`;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.startDate)) {
      return "Pilih tanggal mulai jadwal yang valid.";
    }
    return null;
  }
  return null;
}

export function buildSetupPayload(
  draft: SiteSetupDraft,
  resolvedPhotos?: { src: string; alt: string }[],
) {
  const pair = parseCoordPair(draft.lat, draft.lng);
  const arrivalGuide: Record<string, unknown> = {};
  if (!pair.empty && pair.valid && pair.lat !== undefined && pair.lng !== undefined) {
    arrivalGuide.lat = pair.lat;
    arrivalGuide.lng = pair.lng;
  }
  if (draft.landmark.trim()) {
    arrivalGuide.landmark = draft.landmark.trim();
  }

  return {
    site: {
      name: draft.name.trim(),
      slug: draft.slug.trim(),
      badge: draft.badge.trim() || undefined,
      address: draft.address.trim() || undefined,
      city: draft.city.trim() || undefined,
      phone: draft.phone.trim() || undefined,
      timezone: draft.timezone,
      status: draft.status,
      is_primary: draft.is_primary,
      opening_hours: toDayMap(draft.openingHours),
      arrival_guide: arrivalGuide,
      photos:
        resolvedPhotos ??
        draft.photos
          .filter((p): p is typeof p & { uploadedUrl: string } => Boolean(p.uploadedUrl?.trim()))
          .map((p) => ({ src: p.uploadedUrl.trim(), alt: p.alt.trim() })),
    },
    resources: draft.resources.map((r) => ({
      name: r.name.trim(),
      type: r.type,
      capacity: Math.round(r.capacity),
      duration_min: Math.round(r.duration_min),
      price: Math.round(r.price),
    })),
    schedule: {
      months: draft.scheduleMonths,
      start_date: draft.startDate,
      timezone: draft.timezone,
    },
    confirm_location_override: draft.confirmLocationOverride,
  };
}
