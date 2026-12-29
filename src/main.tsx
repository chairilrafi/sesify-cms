import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/styles/globals.css";
import { router } from "@/app/router";
import { PendingRegistrationLogo } from "@/features/registration/PendingLogo";
import { mockReady } from "@/lib/api";
import { AuthProvider, useAuth } from "@/lib/auth";
import { ThemeProvider } from "@/lib/theme";
import { LogoMark } from "@/shared/Logo";
import { ToastProvider } from "@/shared/Toast";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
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
        </QueryClientProvider>
      </ThemeProvider>
    </StrictMode>,
  );
});
