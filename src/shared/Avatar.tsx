import { clsx } from "clsx";
import * as React from "react";
import { twMerge } from "tailwind-merge";
import { IconUsers } from "@/shared/icons";

/**
 * Avatar SSOT — dipakai untuk identitas user di tabel, header, dan sidebar.
 *
 * Prioritas tampilan: `src` → inisial (`name` atau `email`) dengan warna token
 * deterministik → ikon user. Bila `src` gagal dimuat (404/broken), fallback
 * otomatis ke inisial tanpa ikon rusak browser.
 */

const TONE_STYLES: React.CSSProperties[] = [
  { backgroundColor: "var(--accent-soft)", color: "var(--fg)" },
  {
    backgroundColor: "color-mix(in oklab, var(--accent) 14%, var(--control-bg))",
    color: "var(--fg)",
  },
  { backgroundColor: "var(--accent-soft-strong)", color: "var(--fg)" },
  { backgroundColor: "var(--control-bg)", color: "var(--fg)" },
];

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i += 1) {
    h = (h * 31 + value.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function avatarInitials(name?: string | null, email?: string | null): string {
  const cleanName = (name ?? "").trim();
  if (cleanName) {
    const words = cleanName.split(/\s+/).filter(Boolean);
    if (words.length >= 2) return `${words[0][0] ?? ""}${words[1][0] ?? ""}`.toUpperCase();
    return cleanName.slice(0, 2).toUpperCase();
  }
  const local = (email ?? "").split("@")[0]?.trim() ?? "";
  if (!local) return "";
  const parts = local.split(/[._-]+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  return local.slice(0, 2).toUpperCase();
}

export type AvatarSize = "xs" | "sm" | "md" | "lg";

const sizeClass: Record<AvatarSize, string> = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-8 w-8 text-[11px]",
  md: "h-10 w-10 text-xs",
  lg: "h-12 w-12 text-sm",
};

export function Avatar({
  name,
  email,
  src,
  size = "sm",
  alt,
  className,
}: {
  name?: string | null;
  email?: string | null;
  src?: string | null;
  size?: AvatarSize;
  alt?: string;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);
  const seed = (email ?? name ?? "").trim().toLowerCase();
  const initials = avatarInitials(name, email);
  const showImage = Boolean(src) && failedSrc !== src;
  const label = alt ?? (name?.trim() || email?.trim() || "User");

  return (
    <span
      className={twMerge(
        clsx(
          "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold select-none ring-1 ring-inset ring-[var(--hairline)]",
          sizeClass[size],
          className,
        ),
      )}
      style={showImage ? undefined : TONE_STYLES[hash(seed) % TONE_STYLES.length]}
    >
      {showImage ? (
        <img
          src={src ?? undefined}
          alt={label}
          loading="lazy"
          onError={() => setFailedSrc(src ?? null)}
          className="h-full w-full object-cover"
        />
      ) : initials ? (
        <span aria-hidden>{initials}</span>
      ) : (
        <IconUsers size={size === "xs" ? 12 : size === "sm" ? 14 : 18} aria-hidden />
      )}
    </span>
  );
}
