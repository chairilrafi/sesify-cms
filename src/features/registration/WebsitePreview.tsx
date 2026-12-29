import * as React from "react";
import { Button } from "@/shared/Button";
import { Dialog } from "@/shared/Dialog";
import type { PublicTemplate, Vertical } from "./model";

const configured =
  (import.meta.env.VITE_WEB_URL as string | undefined)?.trim() ||
  (import.meta.env.DEV
    ? "http://localhost:3112"
    : (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined) || "https://sesify.id");
const WEB_ORIGIN = new URL(configured).origin;

interface Props {
  template?: PublicTemplate;
  businessName: string;
  vertical: Vertical;
  color: string;
  logo?: File;
}

export function PreviewFrame({
  template,
  businessName,
  vertical,
  color,
  logo,
  mobile,
}: Props & { mobile: boolean }) {
  const frame = React.useRef<HTMLIFrameElement>(null);
  const container = React.useRef<HTMLDivElement>(null);
  const [width, setWidth] = React.useState(700);
  const [status, setStatus] = React.useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = React.useState(0);
  const frameKey = template ? `${template.id}-${attempt}` : "";
  const payload = React.useRef({
    businessName,
    vertical,
    primaryColor: color,
    logoFile: logo ?? null,
  });
  payload.current = { businessName, vertical, primaryColor: color, logoFile: logo ?? null };

  React.useEffect(() => {
    if (!container.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    setStatus("loading");
    if (!frameKey) return;
    const timeout = window.setTimeout(() => setStatus("failed"), 10_000);
    function onMessage(event: MessageEvent) {
      if (
        event.origin !== WEB_ORIGIN ||
        event.source !== frame.current?.contentWindow ||
        event.data?.type !== "sesify:preview:ready" ||
        event.data?.version !== 1
      )
        return;
      window.clearTimeout(timeout);
      setStatus("ready");
      frame.current?.contentWindow?.postMessage(
        { type: "sesify:preview:update", version: 1, payload: payload.current },
        WEB_ORIGIN,
      );
    }
    window.addEventListener("message", onMessage);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener("message", onMessage);
    };
  }, [frameKey]);

  React.useEffect(() => {
    if (status !== "ready") return;
    const timeout = window.setTimeout(
      () =>
        frame.current?.contentWindow?.postMessage(
          {
            type: "sesify:preview:update",
            version: 1,
            payload: { businessName, vertical, primaryColor: color, logoFile: logo ?? null },
          },
          WEB_ORIGIN,
        ),
      160,
    );
    return () => window.clearTimeout(timeout);
  }, [businessName, vertical, color, logo, status]);

  const viewport = mobile ? 390 : 1180;
  const scale = Math.min(Math.max(width, 1) / viewport, 1);
  const height = mobile ? 560 : 520;

  return (
    <div
      ref={container}
      className="relative overflow-hidden rounded-[18px] border border-hairline bg-surface dark:border-darkHairline"
      style={{ height }}
    >
      {template && status !== "failed" ? (
        <iframe
          key={frameKey}
          ref={frame}
          src={`${WEB_ORIGIN}/preview/templates/${encodeURIComponent(template.id)}`}
          title={`Pratinjau website ${businessName || "bisnis Anda"}`}
          sandbox="allow-scripts allow-same-origin"
          referrerPolicy="no-referrer"
          className="absolute top-0 border-0 bg-surface"
          style={{
            width: viewport,
            height: height / scale,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
            left: Math.max(0, (width - viewport * scale) / 2),
          }}
          onError={() => setStatus("failed")}
        />
      ) : null}
      {!template || status === "loading" ? (
        <div
          role="status"
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-subtle text-inkSecondary dark:bg-darkSubtle dark:text-darkSecondary"
        >
          <span className="h-8 w-8 animate-pulse rounded-full bg-hairline motion-reduce:animate-none" />
          <p className="text-[12px]">Menyiapkan website Anda…</p>
        </div>
      ) : null}
      {template && status === "failed" ? (
        <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
          {template.thumbnail_url ? (
            <img
              src={template.thumbnail_url}
              alt={`Contoh template ${template.title}`}
              className="max-h-64 w-full rounded-[14px] object-cover"
              onError={(e) => {
                e.currentTarget.hidden = true;
              }}
            />
          ) : null}
          <div>
            <p className="text-[14px] font-semibold text-inkPrimary dark:text-darkInk">
              Preview belum tersedia
            </p>
            <p className="mt-1 text-[12px] text-inkSecondary dark:text-darkSecondary">
              Pilihan Anda tetap tersimpan. Pendaftaran bisa dilanjutkan.
            </p>
          </div>
          <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}>
            Coba lagi
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function WebsitePreview(props: Props) {
  const [mobile, setMobile] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const [expanded, setExpanded] = React.useState(false);
  const controls = (
    <fieldset
      className="flex gap-1 rounded-full bg-subtle p-1 dark:bg-darkSubtle"
      aria-label="Ukuran pratinjau"
    >
      {[false, true].map((value) => (
        <button
          key={String(value)}
          type="button"
          aria-pressed={mobile === value}
          onClick={() => setMobile(value)}
          className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${mobile === value ? "bg-surface text-inkPrimary shadow-card dark:bg-darkCard dark:text-darkInk" : "text-inkSecondary dark:text-darkSecondary"}`}
        >
          {value ? "Mobile" : "Desktop"}
        </button>
      ))}
    </fieldset>
  );
  return (
    <section
      className="min-w-0 rounded-[24px] border border-hairline bg-surface p-3 dark:border-darkHairline dark:bg-darkCard sm:p-4 lg:sticky lg:top-6"
      aria-label="Pratinjau website Anda"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-1">
        <div>
          <p className="text-[13px] font-bold">Website Anda</p>
          <p className="mt-0.5 text-[11px] text-inkSecondary dark:text-darkSecondary">
            Sedikit sentuhan, terasa milik sendiri.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {controls}
          <Button
            variant="ghost"
            size="xs"
            className="hidden sm:inline-flex"
            onClick={() => setExpanded(true)}
            aria-label="Perbesar pratinjau"
          >
            Perbesar ↗
          </Button>
        </div>
      </div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="mb-1 flex w-full items-center justify-between rounded-[14px] bg-subtle px-3 py-3 text-[12px] font-semibold dark:bg-darkSubtle lg:hidden"
      >
        {open ? "Tutup pratinjau" : "Lihat pratinjau website"}
        <span aria-hidden="true">{open ? "−" : "+"}</span>
      </button>
      <div className={`${open ? "block" : "hidden"} lg:block`}>
        {!expanded ? <PreviewFrame {...props} mobile={mobile} /> : null}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-inkSecondary dark:text-darkSecondary">
          <span>Pratinjau · Konten contoh</span>
          <span>Booking aktif setelah setup selesai</span>
        </div>
      </div>
      <Dialog
        open={expanded}
        onClose={() => setExpanded(false)}
        title="Pratinjau website Anda"
        description="Konten contoh. Booking belum diaktifkan."
        size="xl"
      >
        {expanded ? <PreviewFrame {...props} mobile={mobile} /> : null}
      </Dialog>
    </section>
  );
}
