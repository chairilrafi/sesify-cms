import { Link, Outlet } from "@tanstack/react-router";
import * as React from "react";
import { initSesifySpringCanvas } from "@/features/registration/authCanvas";
import { useTheme } from "@/lib/theme";
import { IconMoon, IconSun } from "@/shared/icons";
import { LogoMark } from "@/shared/Logo";
import "@/styles/auth.css";

export function AuthThemeToggle() {
  const { resolved, setMode } = useTheme();
  return (
    <button
      type="button"
      className="auth-theme"
      aria-label="Ubah tema"
      onClick={() => setMode(resolved === "dark" ? "light" : "dark")}
    >
      {resolved === "dark" ? <IconSun size={16} /> : <IconMoon size={16} />}
    </button>
  );
}
export function AuthBrand() {
  return (
    <Link to="/login" className="auth-brand">
      <span>
        <LogoMark size={18} />
      </span>
      <strong>SESIFY</strong>
    </Link>
  );
}
export function AuthFooter() {
  return <footer className="auth-footer">© 2026 Sesify · Part of PT. Alpha Cipta Teknologi</footer>;
}
export function AuthFlow({
  children,
  steps,
  step = 1,
  onStep,
  width = 490,
  center = false,
}: {
  children: React.ReactNode;
  steps?: string[];
  step?: number;
  onStep?: (n: number) => void;
  width?: number;
  center?: boolean;
}) {
  return (
    <div className="auth-suite auth-flow">
      <div className="auth-atmosphere" aria-hidden="true" />
      <header className="auth-header">
        <AuthBrand />
        {steps?.length ? (
          <nav className="auth-stepper" aria-label="Tahapan">
            {steps.map((label, i) => (
              <button
                type="button"
                key={label}
                disabled={!onStep || i + 1 >= step}
                aria-current={i + 1 === step ? "step" : undefined}
                onClick={() => onStep?.(i + 1)}
              >
                <b>{i + 1 < step ? "✓" : String(i + 1).padStart(2, "0")}</b>
                {label}
              </button>
            ))}
          </nav>
        ) : null}
        <div className="flex items-center gap-2">
          <Link to="/login" className="auth-pill">
            Masuk
          </Link>
          <AuthThemeToggle />
        </div>
      </header>
      {steps?.length ? (
        <div className="auth-mobile-step">
          {String(step).padStart(2, "0")} · {steps[step - 1]}
          <span>
            {step} / {steps.length}
          </span>
          <progress value={step} max={steps.length} />
        </div>
      ) : null}
      <main
        className="auth-main"
        style={{
          maxWidth: width,
          ...(center ? { display: "flex", flexDirection: "column", justifyContent: "center" } : {}),
        }}
      >
        {children}
      </main>
      <AuthFooter />
    </div>
  );
}
export function AuthLayout({ children }: { children?: React.ReactNode }) {
  const panel = React.useRef<HTMLDivElement>(null);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    if (panel.current && canvas.current)
      return initSesifySpringCanvas(canvas.current, panel.current);
  }, []);
  return (
    <div className="auth-suite auth-split">
      <div className="auth-floating">
        <AuthThemeToggle />
      </div>
      <div ref={panel} className="auth-visual">
        <canvas ref={canvas} role="img" aria-label="Animasi jadwal SESIFY" />
        <div className="auth-visual-brand">
          <AuthBrand />
          <small>BOOKING CMS</small>
        </div>
        <div className="auth-hero">
          <h2>Kelola jadwal lapangan &amp; studio tanpa bentrok.</h2>
          <p>
            Kalender real-time anti-bentrok, rekap booking online &amp; WhatsApp dalam satu tempat,
            dan 0% potongan komisi.
          </p>
        </div>
        <AuthFooter />
      </div>
      <main className="auth-form-side">
        <div className="auth-card auth-login-card">{children ?? <Outlet />}</div>
      </main>
    </div>
  );
}
export function AuthCard({ children }: { children: React.ReactNode }) {
  return <div className="auth-screen-enter w-full">{children}</div>;
}
