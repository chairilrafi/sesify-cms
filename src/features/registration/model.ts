export const VERTICALS = [
  { value: "padel", label: "Padel", hint: "Lapangan & sport club" },
  { value: "yoga", label: "Yoga", hint: "Kelas & studio yoga" },
  { value: "pilates", label: "Pilates", hint: "Reformer & movement" },
  { value: "clinic", label: "Klinik / dokter", hint: "Konsultasi & perawatan" },
  { value: "other", label: "Lainnya", hint: "Bisnis berbasis jadwal" },
] as const;

export type Vertical = (typeof VERTICALS)[number]["value"];
export function normalizeWhatsApp(value: string): string {
  const digits = value.replace(/\D/g, "").replace(/^(62|0)/, "");
  return digits ? `+62${digits}` : "";
}
export interface PublicTemplate {
  id: string;
  title: string;
  description: string;
  thumbnail_url: string;
  primary_color: string;
  font: string;
  plans?: string[];
}

export const BUSINESS_CATEGORIES = [
  { value: "padel-sports", label: "Padel & Sports", vertical: "padel" },
  { value: "pilates-yoga", label: "Pilates & Yoga", vertical: "pilates" },
  { value: "klinik", label: "Klinik & Praktik", vertical: "clinic" },
  { value: "gym-fitness", label: "Gym & Fitness", vertical: "other" },
  { value: "wellness-spa", label: "Wellness & Spa", vertical: "other" },
] as const;
export const TIMEZONES = [
  { value: "Asia/Jakarta", label: "WIB", hint: "UTC+7" },
  { value: "Asia/Makassar", label: "WITA", hint: "UTC+8" },
  { value: "Asia/Jayapura", label: "WIT", hint: "UTC+9" },
] as const;

export const TEMPLATE_IDS = [
  "sporty",
  "clinical",
  "wellness",
  "athletic",
  "daun-raga",
  "korta",
  "teduh",
  "apex",
];

export function isVertical(value: unknown): value is Vertical {
  return VERTICALS.some((vertical) => vertical.value === value);
}

export function isColor(value: unknown): value is string {
  return typeof value === "string" && /^#[\da-f]{6}$/i.test(value);
}

export function logoError(file: File): string | null {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    return "Pilih gambar PNG, JPEG, atau WebP.";
  }
  if (!file.size || file.size > 2 * 1024 * 1024)
    return "Ukuran logo maksimal 2 MB dan tidak kosong.";
  return null;
}

export function recommendedTemplates(
  items: PublicTemplate[],
  vertical: Vertical,
): PublicTemplate[] {
  const ids =
    vertical === "padel"
      ? ["korta", "athletic", "sporty"]
      : vertical === "clinic"
        ? ["clinical", "wellness"]
        : vertical === "yoga" || vertical === "pilates"
          ? ["teduh", "wellness", "daun-raga"]
          : [];
  return [
    ...ids
      .map((id) => items.find((item) => item.id === id))
      .filter((item): item is PublicTemplate => !!item),
    ...items.filter((item) => !ids.includes(item.id)),
  ];
}

export interface RegistrationDraft {
  version: 1;
  expiresAt: number;
  businessName: string;
  slug?: string;
  slugEdited?: boolean;
  vertical: Vertical;
  templateId: string;
  color: string;
  explicitTemplate: boolean;
  deferred: boolean;
  promo: string;
  step: number;
  logo?: File;
  tenantId?: string;
  category?: string;
  timezone?: string;
}

export function validDraft(value: unknown, now = Date.now()): value is RegistrationDraft {
  if (!value || typeof value !== "object") return false;
  const d = value as Partial<RegistrationDraft>;
  const keys = [
    "version",
    "expiresAt",
    "businessName",
    "slug",
    "slugEdited",
    "vertical",
    "templateId",
    "color",
    "explicitTemplate",
    "deferred",
    "promo",
    "step",
    "logo",
    "tenantId",
    "category",
    "timezone",
  ];
  return (
    Object.keys(d).every((key) => keys.includes(key)) &&
    d.version === 1 &&
    typeof d.expiresAt === "number" &&
    d.expiresAt > now &&
    d.expiresAt <= now + 24 * 60 * 60 * 1000 &&
    typeof d.businessName === "string" &&
    d.businessName.length <= 160 &&
    (d.slug === undefined || (typeof d.slug === "string" && d.slug.length <= 160)) &&
    (d.slugEdited === undefined || typeof d.slugEdited === "boolean") &&
    isVertical(d.vertical) &&
    typeof d.templateId === "string" &&
    (!d.templateId || TEMPLATE_IDS.includes(d.templateId)) &&
    isColor(d.color) &&
    typeof d.explicitTemplate === "boolean" &&
    typeof d.deferred === "boolean" &&
    typeof d.promo === "string" &&
    [1, 2, 3, 4].includes(d.step ?? 0) &&
    (d.category === undefined || BUSINESS_CATEGORIES.some((c) => c.value === d.category)) &&
    (d.timezone === undefined || TIMEZONES.some((t) => t.value === d.timezone)) &&
    (d.tenantId === undefined || typeof d.tenantId === "string") &&
    (d.logo === undefined ||
      (typeof File !== "undefined" && d.logo instanceof File && !logoError(d.logo)))
  );
}

export function validStep(
  requested: number,
  draft: Pick<RegistrationDraft, "businessName" | "templateId" | "deferred">,
): number {
  if (requested >= 3 && !draft.businessName.trim()) return 2;
  if (requested >= 4 && !draft.templateId && !draft.deferred) return 3;
  return [1, 2, 3, 4].includes(requested) ? requested : 1;
}
