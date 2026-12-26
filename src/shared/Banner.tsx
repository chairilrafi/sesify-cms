import { clsx } from "clsx";
import type * as React from "react";
import { twMerge } from "tailwind-merge";
import { IconAlert, IconCheck, IconClose } from "@/shared/icons";

export type BannerTone = "ok" | "danger" | "warn" | "info";

const TONE: Record<BannerTone, string> = {
  ok: "bg-sageCard dark:bg-sageDark text-sageInk dark:text-sageInkDark",
  danger: "bg-red-50 dark:bg-red-950/40 text-danger",
  warn: "bg-limeAccent/30 dark:bg-limeAccent/15 text-inkPrimary dark:text-limeAccent",
  info: "bg-promoLight dark:bg-promoDark text-indigo-600 dark:text-periwinkle",
};

/**
 * Banner hasil aksi (sukses/gagal/peringatan). Dipakai halaman yang harus
 * menampilkan pesan server apa adanya, bukan hanya toast yang lewat.
 */
export function Banner({
  tone = "info",
  title,
  children,
  onDismiss,
  className,
}: {
  tone?: BannerTone;
  title: React.ReactNode;
  children?: React.ReactNode;
  onDismiss?: () => void;
  className?: string;
}) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      aria-live="polite"
      className={twMerge(
        clsx(
          "flex items-start gap-2.5 rounded-[16px] px-4 py-3 text-[13px] font-medium",
          TONE[tone],
          className,
        ),
      )}
    >
      <span className="mt-0.5 shrink-0">
        {tone === "ok" ? <IconCheck size={14} /> : <IconAlert size={14} />}
      </span>
      <div className="flex-1">
        <p className="text-xs font-semibold">{title}</p>
        {children ? <div className="mt-0.5 text-[12px] leading-relaxed">{children}</div> : null}
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup pesan"
          className="rounded p-0.5 opacity-60 transition-opacity hover:opacity-100"
        >
          <IconClose size={12} />
        </button>
      ) : null}
    </div>
  );
}
