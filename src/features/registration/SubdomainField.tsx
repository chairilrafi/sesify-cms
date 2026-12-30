import axios from "axios";
import * as React from "react";
import { publicApi } from "@/lib/api";
import { Badge } from "@/shared/Badge";

export const TENANT_DOMAIN_SUFFIX = ".sesify.id";
export const MAX_SLUG_LENGTH = 63;

export type SlugReason = "" | "reserved" | "taken" | "invalid";

export interface SlugCheckData {
  slug: string;
  domain: string;
  available: boolean;
  reason: SlugReason;
  suggestion: string;
}

export interface SlugCheckState {
  status: "idle" | "checking" | "available" | "unavailable" | "error";
  data: SlugCheckData | null;
  errorMessage: string | null;
  queryKey: string;
}

export interface SlugServerError {
  slug: string;
  reason: Exclude<SlugReason, "">;
  message: string;
  suggestion: string;
}

export function slugifyTenant(input: string, maxLength = MAX_SLUG_LENGTH): string {
  const normalized = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (maxLength <= 0 || normalized.length <= maxLength) return normalized;
  return normalized.slice(0, maxLength).replace(/-+$/g, "");
}

const IDLE_STATE: SlugCheckState = {
  status: "idle",
  data: null,
  errorMessage: null,
  queryKey: "",
};

function buildSlugQuery(slug: string, businessName: string) {
  const cleanSlug = slug.trim();
  if (cleanSlug) {
    return {
      key: `slug:${cleanSlug}`,
      params: { slug: cleanSlug },
    };
  }
  const cleanName = businessName.trim();
  if (cleanName) {
    return {
      key: `name:${cleanName}`,
      params: { name: cleanName },
    };
  }
  return null;
}

export function useSlugAvailability({
  businessName,
  slug,
  enabled,
  paused,
}: {
  businessName: string;
  slug: string;
  enabled: boolean;
  paused: boolean;
}): SlugCheckState {
  const [state, setState] = React.useState<SlugCheckState>(IDLE_STATE);
  const lastCheckedKeyRef = React.useRef("");
  const query = buildSlugQuery(slug, businessName);
  const queryKey = query?.key ?? "";

  React.useEffect(() => {
    if (paused) {
      lastCheckedKeyRef.current = "";
      return;
    }
    if (!queryKey) {
      lastCheckedKeyRef.current = "";
      setState(IDLE_STATE);
      return;
    }
    if (!enabled) return;
    if (lastCheckedKeyRef.current === queryKey) return;

    const currentQuery = buildSlugQuery(slug, businessName);
    if (!currentQuery) return;

    const controller = new AbortController();
    setState({
      status: "checking",
      data: null,
      errorMessage: null,
      queryKey: currentQuery.key,
    });

    const timer = window.setTimeout(() => {
      void publicApi
        .get("/api/public/v1/tenants/check-slug", {
          params: currentQuery.params,
          signal: controller.signal,
        })
        .then((res) => {
          if (controller.signal.aborted) return;
          const data = (res.data as { data?: SlugCheckData } | null)?.data;
          if (!data || typeof data.available !== "boolean") {
            lastCheckedKeyRef.current = currentQuery.key;
            setState({
              status: "error",
              data: null,
              errorMessage: "Gagal memeriksa ketersediaan subdomain.",
              queryKey: currentQuery.key,
            });
            return;
          }
          lastCheckedKeyRef.current = currentQuery.key;
          setState({
            status: data.available ? "available" : "unavailable",
            data,
            errorMessage: null,
            queryKey: currentQuery.key,
          });
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted || axios.isCancel(err)) return;
          const response = (err as { response?: { status?: number; data?: { message?: string } } })
            ?.response;
          lastCheckedKeyRef.current = currentQuery.key;
          const fallback =
            response?.status === 429
              ? "Terlalu banyak percobaan. Coba lagi sebentar."
              : "Gagal memeriksa ketersediaan subdomain.";
          setState({
            status: "error",
            data: null,
            errorMessage: response?.data?.message || fallback,
            queryKey: currentQuery.key,
          });
        });
    }, 400);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [businessName, slug, enabled, paused, queryKey]);

  return state;
}

export function SubdomainField({
  slug,
  businessName,
  slugEdited,
  state,
  serverError,
  onChange,
  onReset,
  onUseSuggestion,
}: {
  slug: string;
  businessName: string;
  slugEdited: boolean;
  state: SlugCheckState;
  serverError: SlugServerError | null;
  onChange: (value: string) => void;
  onReset: () => void;
  onUseSuggestion: (suggestion: string) => void;
}) {
  const id = React.useId();
  const statusId = `${id}-status`;
  const activeReason: SlugReason =
    serverError?.reason ?? (state.status === "unavailable" ? (state.data?.reason ?? "") : "");
  const isInvalid = activeReason === "invalid";
  const suggestion = serverError?.suggestion || state.data?.suggestion || "";
  const canReset = slugEdited && businessName.trim().length > 0;
  const domainLabel =
    state.data?.domain || (state.data?.slug ? `${state.data.slug}${TENANT_DOMAIN_SUFFIX}` : "");

  return (
    <div className="block">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-[12px] font-semibold text-inkPrimary dark:text-darkInk">
          Alamat Website
        </label>
        {canReset ? (
          <button
            type="button"
            className="auth-link text-xs underline-offset-2 hover:underline"
            onClick={onReset}
          >
            Reset
          </button>
        ) : null}
      </div>

      <div className="auth-subdomain" data-invalid={isInvalid || undefined}>
        <span aria-hidden="true">https://</span>
        <input
          id={id}
          type="text"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          inputMode="url"
          maxLength={160}
          placeholder="padel-bali"
          value={slug}
          aria-invalid={isInvalid || undefined}
          aria-describedby={statusId}
          onChange={(e) => onChange(e.target.value)}
        />
        <span aria-hidden="true">{TENANT_DOMAIN_SUFFIX}</span>
      </div>

      <div id={statusId} className="mt-2 min-h-[22px]">
        {serverError ? (
          serverError.reason === "invalid" ? (
            <p role="alert" className="text-xs text-[var(--status-danger-fg)]">
              {serverError.message}
            </p>
          ) : (
            <div role="alert" className="flex flex-wrap items-center gap-2">
              <Badge tone={serverError.reason === "taken" ? "warn" : "danger"}>
                {serverError.reason === "taken" ? "Sudah dipakai" : "Subdomain tidak dapat dipakai"}
              </Badge>
              <span className="text-xs text-inkSecondary dark:text-darkSecondary">
                {serverError.message}
              </span>
              {suggestion ? (
                <button
                  type="button"
                  className="auth-link break-all text-left text-xs underline-offset-2 hover:underline"
                  onClick={() => onUseSuggestion(suggestion)}
                >
                  Pakai {suggestion}?
                </button>
              ) : null}
            </div>
          )
        ) : state.status === "checking" ? (
          <div role="status" className="flex items-center gap-2">
            <Badge tone="neutral">Memeriksa ketersediaan…</Badge>
          </div>
        ) : state.status === "available" && state.data ? (
          <div role="status" className="flex flex-wrap items-center gap-2">
            <Badge tone="ok" className="max-w-full break-all">
              Tersedia — https://{domainLabel}
            </Badge>
          </div>
        ) : state.status === "unavailable" && state.data ? (
          state.data.reason === "invalid" ? (
            <p role="alert" className="text-xs text-[var(--status-danger-fg)]">
              Subdomain tidak valid. Gunakan huruf kecil, angka, dan tanda hubung (maks. 63
              karakter).
            </p>
          ) : (
            <div role="status" className="flex flex-wrap items-center gap-2">
              <Badge tone={state.data.reason === "taken" ? "warn" : "danger"}>
                {state.data.reason === "taken" ? "Sudah dipakai" : "Subdomain tidak dapat dipakai"}
              </Badge>
              {suggestion ? (
                <button
                  type="button"
                  className="auth-link break-all text-left text-xs underline-offset-2 hover:underline"
                  onClick={() => onUseSuggestion(suggestion)}
                >
                  Pakai {suggestion}?
                </button>
              ) : null}
            </div>
          )
        ) : state.status === "error" ? (
          <p role="status" className="text-xs text-inkSecondary dark:text-darkSecondary">
            {state.errorMessage}
          </p>
        ) : (
          <p className="text-xs text-inkSecondary dark:text-darkSecondary">
            Otomatis dibuat dari nama perusahaan. Bisa diubah kapan saja.
          </p>
        )}
      </div>
    </div>
  );
}
