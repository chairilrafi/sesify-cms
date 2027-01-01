import type { Site, SitePayload } from "./service";

export type SiteEditSection = "identity" | "location" | "photos";

export function sectionValues(site: Site, section: SiteEditSection) {
  if (section === "identity") return [site.name, site.slug, site.status];
  if (section === "location") return [site.city ?? "", site.address ?? "", site.phone ?? ""];
  return site.photos ?? [];
}

export function sectionUpdate(section: SiteEditSection, draft: SitePayload): Partial<SitePayload> {
  if (section === "identity") {
    return { name: draft.name.trim(), slug: draft.slug.trim(), status: draft.status };
  }
  if (section === "location") {
    return {
      city: draft.city?.trim() ?? "",
      address: draft.address?.trim() ?? "",
      phone: draft.phone?.trim() ?? "",
    };
  }
  return {
    photos: draft.photos
      .filter((photo) => photo.src.trim())
      .map((photo) => ({ src: photo.src.trim(), alt: photo.alt.trim() })),
  };
}
