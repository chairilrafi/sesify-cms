import { Outlet, useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { useTheme } from "@/lib/theme";
import { IconMoon, IconSun } from "@/shared/icons";
import { LogoMark } from "@/shared/Logo";

const TILE_PALETTE = [
  { bg: "var(--color-tealAccent)", glow: "0 0 18px rgba(46,196,190,0.75)" },
  { bg: "var(--color-limeAccent)", glow: "0 0 18px rgba(228,230,74,0.75)" },
  { bg: "#818CF8", glow: "0 0 18px rgba(129,140,248,0.75)" },
  { bg: "rgba(255,255,255,0.55)", glow: "0 0 14px rgba(255,255,255,0.45)" },
];

const INITIAL_COORDS: [number, number][] = [
  [1, 1],
  [3, 0],
  [5, 2],
  [8, 1],
  [11, 2],
  [14, 1],
  [0, 4],
  [2, 5],
  [6, 4],
  [9, 5],
  [12, 4],
  [15, 5],
  [1, 8],
  [4, 7],
  [7, 9],
  [10, 8],
  [13, 7],
  [16, 9],
  [2, 11],
  [5, 12],
  [8, 11],
  [11, 13],
  [14, 12],
  [3, 15],
];

function AuthThemeToggle() {
  const { resolved, setMode } = useTheme();
  return (
    <button
      type="button"
      onClick={() => setMode(resolved === "dark" ? "light" : "dark")}
      aria-label="Toggle theme"
      className="pointer-events-auto w-9 h-9 rounded-full bg-surface/95 dark:bg-darkCard/95 backdrop-blur-md border border-hairline dark:border-darkHairline flex items-center justify-center shadow-card text-inkPrimary dark:text-limeAccent transition-all active:scale-95"
    >
      <span className="hidden dark:block">
        <IconSun size={15} />
      </span>
      <span className="block dark:hidden">
        <IconMoon size={15} />
      </span>
    </button>
  );
}

export function AuthLayout({ children }: { children?: React.ReactNode }) {
  const navigate = useNavigate();
  const [coords, setCoords] = React.useState<[number, number][]>(INITIAL_COORDS);
  const spotlightRef = React.useRef<HTMLDivElement>(null);
  const hoverTileRef = React.useRef<HTMLDivElement>(null);
  const leftPanelRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const interval = window.setInterval(() => {
      setCoords((prev) => {
        const next = [...prev];
        for (let k = 0; k < 4; k++) {
          const idx = Math.floor(Math.random() * next.length);
          next[idx] = [Math.floor(Math.random() * 17), Math.floor(Math.random() * 18)];
        }
        return next;
      });
    }, 1800);
    return () => window.clearInterval(interval);
  }, []);

  React.useEffect(() => {
    const panel = leftPanelRef.current;
    if (!panel) return;
    function onMove(e: MouseEvent) {
      const p = leftPanelRef.current;
      const spotlight = spotlightRef.current;
      const hoverTile = hoverTileRef.current;
      if (!p || !spotlight || !hoverTile) return;
      const rect = p.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      spotlight.style.opacity = "1";
      spotlight.style.background = `radial-gradient(300px circle at ${x}px ${y}px, rgba(46, 196, 190, 0.22), transparent 70%)`;
      const snapX = Math.floor(x / 36) * 36 + 1;
      const snapY = Math.floor(y / 36) * 36 + 1;
      hoverTile.style.opacity = "1";
      hoverTile.style.transform = `translate3d(${snapX}px, ${snapY}px, 0)`;
    }
    function onLeave() {
      if (spotlightRef.current) spotlightRef.current.style.opacity = "0";
      if (hoverTileRef.current) hoverTileRef.current.style.opacity = "0";
    }
    panel.addEventListener("mousemove", onMove);
    panel.addEventListener("mouseleave", onLeave);
    return () => {
      panel.removeEventListener("mousemove", onMove);
      panel.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  return (
    <div className="min-h-screen w-full bg-canvas dark:bg-darkCanvas relative">
      {/* Floating Top Auth Navigation Bar */}
      <div className="fixed top-3.5 left-3.5 right-3.5 z-50 flex items-center justify-between gap-2 pointer-events-none">
        <button
          type="button"
          onClick={() => void navigate({ to: "/" })}
          className="pointer-events-auto inline-flex items-center gap-1.5 bg-surface/95 dark:bg-darkCard/95 backdrop-blur-md border border-hairline dark:border-darkHairline px-3.5 py-2 rounded-full text-[12px] font-semibold text-inkPrimary dark:text-darkInk shadow-card hover:-translate-x-0.5 transition-all cursor-pointer"
        >
          ← Kembali ke Dashboard
        </button>
        <AuthThemeToggle />
      </div>

      <div className="min-h-screen grid grid-cols-1 md:grid-cols-12">
        {/* Left Animated Visual Panel */}
        <div
          ref={leftPanelRef}
          className="md:col-span-6 bg-authVoid text-white p-5 sm:p-8 lg:p-12 xl:p-14 flex flex-col justify-between relative overflow-hidden h-52 md:h-auto md:min-h-screen"
        >
          <div
            className="pointer-events-none absolute -top-24 -left-20 w-[380px] h-[380px] rounded-full bg-tealAccent/20 blur-[100px]"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-24 -right-20 w-[360px] h-[360px] rounded-full bg-limeAccent/15 blur-[100px]"
            aria-hidden="true"
          />
          <div className="pointer-events-none absolute inset-0 auth-grid-bg" aria-hidden="true" />
          <div
            ref={spotlightRef}
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200"
            aria-hidden="true"
          />
          <div ref={hoverTileRef} className="auth-hover-tile" aria-hidden="true" />
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {coords.map(([col, row], i) => {
              const p = TILE_PALETTE[i % TILE_PALETTE.length];
              const dur = `${(1.6 + (i % 5) * 0.35).toFixed(2)}s`;
              const delay = `${((i % 7) * 0.25).toFixed(2)}s`;
              return (
                <span
                  key={i}
                  className="auth-micro-tile"
                  style={
                    {
                      left: `${col * 36 + 1}px`,
                      top: `${row * 36 + 1}px`,
                      background: p.bg,
                      boxShadow: p.glow,
                      "--tile-dur": dur,
                      "--tile-delay": delay,
                    } as React.CSSProperties
                  }
                />
              );
            })}
            <span
              className="auth-beam-h"
              style={
                { top: "107px", "--beam-dur": "4.4s", "--beam-delay": "0s" } as React.CSSProperties
              }
            />
            <span
              className="auth-beam-h"
              style={
                {
                  top: "359px",
                  "--beam-dur": "5.4s",
                  "--beam-delay": "2.1s",
                } as React.CSSProperties
              }
            />
            <span
              className="auth-beam-v"
              style={
                {
                  left: "179px",
                  "--beam-dur": "4.8s",
                  "--beam-delay": "0.8s",
                } as React.CSSProperties
              }
            />
            <span
              className="auth-beam-v"
              style={
                {
                  left: "395px",
                  "--beam-dur": "5.8s",
                  "--beam-delay": "2.7s",
                } as React.CSSProperties
              }
            />
          </div>

          <div className="relative z-10 flex items-center gap-2.5 pt-12 md:pt-10">
            <div className="w-9 h-9 rounded-full bg-limeAccent text-inkPrimary flex items-center justify-center shadow-lg">
              <LogoMark size={16} />
            </div>
            <span className="text-[17px] font-bold tracking-[-0.02em]">SESIFY</span>
          </div>

          <div className="relative z-10 mt-auto mb-10 max-w-[460px] hidden md:block">
            <h2 className="text-[36px] xl:text-[42px] font-extrabold leading-[1.08] tracking-[-0.03em] text-white">
              Operasional venue,
              <br />
              terlihat dalam satu layar.
            </h2>
            <p className="mt-4 text-[14.5px] text-slate-300/85 leading-relaxed">
              Kelola lapangan, slot, booking, dan pembayaran dari satu dashboard yang rapi.
            </p>
          </div>

          <div className="relative z-10 hidden md:flex items-center text-[11.5px] font-medium text-white/50">
            <span>© 2026 SESIFY · Booking operations platform</span>
          </div>

          <div className="relative z-10 md:hidden pb-2">
            <p className="text-[12px] text-slate-300/85">
              Kelola lapangan, booking, dan pembayaran dari satu layar.
            </p>
          </div>
        </div>

        {/* Right Auth Form Card */}
        <div className="md:col-span-6 flex items-center justify-center p-5 sm:p-8 lg:p-12 bg-canvas dark:bg-darkCanvas">
          <div className="w-full max-w-[430px] bg-surface dark:bg-darkCard rounded-[24px] p-6 sm:p-8 border border-hairline dark:border-darkHairline shadow-card dark:shadow-cardDark">
            {children ?? <Outlet />}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AuthCard({ children }: { children: React.ReactNode }) {
  return <div className="w-full">{children}</div>;
}
