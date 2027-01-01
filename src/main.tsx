import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import "@/styles/globals.css";
import { router } from "@/app/router";
import { PendingRegistrationLogo } from "@/features/registration/PendingLogo";
import { mockReady } from "@/lib/api";
import { AuthProvider, useAuth } from "@/lib/auth";
import { ThemeProvider } from "@/lib/theme";
import { LogoMark } from "@/shared/Logo";
import { ToastProvider } from "@/shared/Toast";

const QueryDevtools = import.meta.env.DEV
  ? lazy(() =>
      import("@tanstack/react-query-devtools").then((m) => ({ default: m.ReactQueryDevtools })),
    )
  : null;

function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  const status = (error as { response?: { status?: number } })?.response?.status;
  if (status !== undefined && status >= 400 && status < 500) return false;
  return failureCount < 1;
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: shouldRetryQuery, refetchOnWindowFocus: false },
  },
});

function Splash() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-canvas dark:bg-darkCanvas">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-inkPrimary dark:bg-limeAccent text-white dark:text-inkPrimary">
        <LogoMark size={18} />
      </span>
      <p className="text-[12px] font-medium text-inkSecondary dark:text-darkSecondary">
        Memuat sesi…
      </p>
    </div>
  );
}

/**
 * Router hanya dirender setelah AuthProvider selesai `loading`, sehingga
 * `beforeLoad` dapat membaca sesi final dari snapshot tanpa race.
 */
function RouterGate() {
  const { loading } = useAuth();
  if (loading) return <Splash />;
  return (
    <>
      <RouterProvider router={router} />
      <PendingRegistrationLogo />
    </>
  );
}

const rootEl = document.getElementById("root");
if (!rootEl) throw new Error("Root element #root not found");

void mockReady.then(() => {
  createRoot(rootEl).render(
    <StrictMode>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <AuthProvider>
              <RouterGate />
            </AuthProvider>
          </ToastProvider>
          {QueryDevtools ? (
            <Suspense fallback={null}>
              <QueryDevtools buttonPosition="bottom-left" initialIsOpen={false} />
            </Suspense>
          ) : null}
        </QueryClientProvider>
      </ThemeProvider>
    </StrictMode>,
  );
});
