const POST_AUTH_NEXT_KEY = "sesify.post_auth_next";
const POST_AUTH_TTL_MS = 30 * 60 * 1000;

export type RegisterIntent = "paid" | "trial";
export type BillingCycleParam = "monthly" | "annual";

export function sanitizeInternalPath(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed === "/login") {
    return null;
  }
  return trimmed;
}

export function billingPortalPath(plan: string, cycle: BillingCycleParam): string {
  const code = plan.trim().toLowerCase();
  if (!code) return "/billing/portal";
  const params = new URLSearchParams({ plan: code, cycle });
  return `/billing/portal?${params.toString()}`;
}

export function savePostAuthNext(path: string | null) {
  if (typeof window === "undefined") return;
  try {
    const safe = sanitizeInternalPath(path);
    if (!safe) {
      window.localStorage.removeItem(POST_AUTH_NEXT_KEY);
      return;
    }
    window.localStorage.setItem(
      POST_AUTH_NEXT_KEY,
      JSON.stringify({ path: safe, expiresAt: Date.now() + POST_AUTH_TTL_MS }),
    );
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
}

export function consumePostAuthNext(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(POST_AUTH_NEXT_KEY);
    if (!raw) return null;
    window.localStorage.removeItem(POST_AUTH_NEXT_KEY);
    const parsed = JSON.parse(raw) as { path?: unknown; expiresAt?: unknown };
    if (typeof parsed.expiresAt !== "number" || parsed.expiresAt < Date.now()) {
      return null;
    }
    return sanitizeInternalPath(parsed.path);
  } catch {
    return null;
  }
}
