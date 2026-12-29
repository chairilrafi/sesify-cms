import * as React from "react";

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

type TurnstileRenderOptions = {
  sitekey: string;
  theme?: "light" | "dark" | "auto";
  callback?: (token: string) => void;
  "expired-callback"?: () => void;
  "error-callback"?: () => void;
};

type TurnstileApi = {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
  remove: (widgetId: string) => void;
  reset: (widgetId?: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-cf-turnstile="true"]');
    if (existing) {
      if (window.turnstile) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => {
          scriptPromise = null;
          reject(new Error("Gagal memuat Cloudflare Turnstile"));
        },
        { once: true },
      );
      return;
    }
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.dataset.cfTurnstile = "true";
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error("Gagal memuat Cloudflare Turnstile"));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

const SITE_KEY = ((import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) ?? "").trim();
export const TURNSTILE_ENABLED = SITE_KEY.length > 0;

/** Kosong (VITE_TURNSTILE_SITE_KEY tidak diset) → tidak render apa pun, token tidak dikirim. */
export function TurnstileWidget({
  onToken,
  resetKey = 0,
  theme = "auto",
  className,
}: {
  onToken: (token: string | null) => void;
  resetKey?: number;
  theme?: "light" | "dark" | "auto";
  className?: string;
}) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const widgetRef = React.useRef<string | null>(null);
  const onTokenRef = React.useRef(onToken);
  onTokenRef.current = onToken;

  React.useEffect(() => {
    if (!SITE_KEY) return;
    let cancelled = false;

    loadTurnstileScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) return;
        widgetRef.current = window.turnstile.render(containerRef.current, {
          sitekey: SITE_KEY,
          theme,
          callback: (token: string) => onTokenRef.current(token),
          "expired-callback": () => onTokenRef.current(null),
          "error-callback": () => onTokenRef.current(null),
        });
      })
      .catch(() => {
        // Script diblokir/offline; backend yang menolak bila Turnstile diwajibkan.
      });

    return () => {
      cancelled = true;
      if (widgetRef.current !== null && window.turnstile) {
        try {
          window.turnstile.remove(widgetRef.current);
          widgetRef.current = null;
        } catch {
          // Abaikan error teardown bila node sudah dilepas.
        }
      }
    };
  }, [theme]);

  // resetKey naik setelah submit gagal → minta token baru.
  const firstResetKey = React.useRef(resetKey);
  React.useEffect(() => {
    if (resetKey === firstResetKey.current) return;
    firstResetKey.current = resetKey;
    if (widgetRef.current !== null && window.turnstile) {
      onTokenRef.current(null);
      window.turnstile.reset(widgetRef.current);
    }
  }, [resetKey]);

  if (!SITE_KEY) return null;

  return <div ref={containerRef} className={className} />;
}

export default TurnstileWidget;
