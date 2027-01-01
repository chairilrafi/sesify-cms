import { useEffect, useRef } from "react";
import { type BillingSummary, getTenantBilling } from "@/features/subscription/service";

const POLL_INTERVAL_MS = 5000;
const MAX_POLL_ATTEMPTS = 36; // ~3 minutes while tab is visible

interface UseBillingPortalReturnOptions {
  active: boolean;
  onFresh: (fresh: BillingSummary) => void;
  onPageShow: () => void;
}

/**
 * Handles return from external gateway in the same tab:
 * - Resets redirecting state on bfcache restore (`pageshow`) and refreshes immediately.
 * - Auto-polls billing status while waiting for webhook callback (visible tab only, capped).
 */
export function useBillingPortalReturn({
  active,
  onFresh,
  onPageShow,
}: UseBillingPortalReturnOptions) {
  const onFreshRef = useRef(onFresh);
  const onPageShowRef = useRef(onPageShow);
  onFreshRef.current = onFresh;
  onPageShowRef.current = onPageShow;

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        onPageShowRef.current();
      }
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    let attempts = 0;

    const poll = async () => {
      if (cancelled || document.visibilityState !== "visible") return;
      if (attempts >= MAX_POLL_ATTEMPTS) return;
      attempts += 1;
      try {
        const fresh = await getTenantBilling();
        if (!cancelled) onFreshRef.current(fresh);
      } catch {
        // Silent retry on next tick; user still has manual refresh button.
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") void poll();
    };

    const timer = window.setInterval(() => void poll(), POLL_INTERVAL_MS);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [active]);
}
