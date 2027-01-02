import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import * as React from "react";
import { AuthCard } from "@/layout/AuthLayout";
import { setRememberSession } from "@/lib/api";
import { homeForRole, useAuth } from "@/lib/auth";
import { consumePostAuthNext, sanitizeInternalPath, savePostAuthNext } from "@/lib/post-auth";
import { Button } from "@/shared/Button";
import { GOOGLE_ENABLED, GoogleButton } from "@/shared/GoogleButton";
import { Field, Input } from "@/shared/Input";
import { IconArrowUpRight, IconGoogle } from "@/shared/icons";
import { TurnstileWidget } from "@/shared/TurnstileWidget";

export default function LoginPage() {
  const { login, loginWithGoogle, resendVerification, pendingTwoFactor, user } = useAuth();
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { next?: string; email?: string };
  const safeNext = sanitizeInternalPath(search.next);
  const [email, setEmail] = React.useState(search.email ?? "");
  const [password, setPassword] = React.useState("");
  const [remember, setRemember] = React.useState(true);
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [turnstileToken, setTurnstileToken] = React.useState<string | null>(null);
  const [turnstileKey, setTurnstileKey] = React.useState(0);
  const [needsVerify, setNeedsVerify] = React.useState(false);
  const [resendNote, setResendNote] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!user) return;
    if (user.role === "owner" || user.role === "superadmin") {
      const targetPath = safeNext ?? consumePostAuthNext();
      if (
        targetPath &&
        (user.tenant_status !== "pending_payment" || targetPath.startsWith("/billing/portal"))
      ) {
        if (safeNext) savePostAuthNext(null);
        const target = new URL(targetPath, window.location.origin);
        void navigate({
          to: target.pathname as never,
          search: Object.fromEntries(target.searchParams.entries()) as never,
          replace: true,
        });
        return;
      }
      if (user.role === "owner" && user.tenant_status === "pending_payment") {
        void navigate({ to: "/billing/portal", replace: true });
        return;
      }
    }
    void navigate({ to: homeForRole(user.role), replace: true });
  }, [user, safeNext, navigate]);
  React.useEffect(() => {
    if (pendingTwoFactor) void navigate({ to: "/two-factor", replace: true });
  }, [pendingTwoFactor, navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNeedsVerify(false);
    setResendNote(null);
    try {
      setRememberSession(remember);
      await login(email, password, turnstileToken ?? "");
    } catch (err) {
      if ((err as { code?: string })?.code === "EMAIL_NOT_VERIFIED") {
        setError("Email belum diverifikasi. Cek kotak masuk Anda.");
        setNeedsVerify(true);
      } else {
        setError("Login gagal. Periksa email / password.");
      }
      setTurnstileKey((k) => k + 1);
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    setBusy(true);
    setResendNote(null);
    try {
      await resendVerification(email);
      setResendNote("Email verifikasi terkirim. Cek kotak masuk atau folder spam.");
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      setError(
        status === 429
          ? "Terlalu banyak permintaan kirim ulang. Coba lagi beberapa menit lagi."
          : "Gagal mengirim ulang email. Coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }

  const handleGoogle = React.useCallback(
    async (credential: string) => {
      setBusy(true);
      setError(null);
      try {
        setRememberSession(remember);
        await loginWithGoogle(credential);
      } catch (err) {
        /* Akun Google belum terdaftar → tawarkan daftar, email terisi. */
        if (isNotFound(err)) {
          const email = decodeGoogleEmail(credential);
          void navigate({
            to: "/register",
            search: {
              ...(email ? { email } : {}),
              ...(safeNext ? { next: safeNext } : {}),
            },
            replace: true,
          });
          return;
        }
        setError("Login Google gagal.");
      } finally {
        setBusy(false);
      }
    },
    [loginWithGoogle, navigate, remember, safeNext],
  );

  const handleGoogleError = React.useCallback((message: string) => setError(message), []);

  return (
    <AuthCard>
      <h1 className="text-[26px] font-bold tracking-[-0.025em] text-inkPrimary dark:text-darkInk">
        Masuk ke SESIFY
      </h1>
      <p className="mt-1 text-[13px] text-inkSecondary dark:text-darkSecondary">
        Kelola jadwal cabang, pantau okupansi, dan konfirmasi booking pelanggan.
      </p>

      {GOOGLE_ENABLED ? (
        <>
          <div className="mt-6">
            <GoogleButton onCredential={handleGoogle} onError={handleGoogleError} />
          </div>

          <div className="my-5 flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-hairline dark:bg-darkHairline" />
            <span className="text-[12px] font-medium text-inkSecondary dark:text-darkSecondary">
              atau masuk dengan email
            </span>
            <span className="h-px flex-1 bg-hairline dark:bg-darkHairline" />
          </div>
        </>
      ) : (
        <>
          <Button
            block
            disabled
            className="auth-sso mt-5"
            title="Google belum tersedia: konfigurasi Google Client ID belum diisi."
          >
            <IconGoogle size={16} />
            Lanjutkan dengan Google
          </Button>
          <div className="auth-divider">atau masuk dengan email</div>
        </>
      )}

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        <Field label="Email Workspace" htmlFor="login-email">
          <Input
            id="login-email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@venue.id"
          />
        </Field>
        <Field label="Kata Sandi" htmlFor="login-password">
          <div className="relative">
            <Input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="!pr-24"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
              aria-pressed={showPassword}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-inkSecondary dark:text-darkSecondary"
            >
              {showPassword ? "Sembunyikan" : "Tampilkan"}
            </button>
          </div>
        </Field>

        <div className="flex items-center justify-between gap-2 text-[12px]">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
            />{" "}
            Ingat saya
          </label>
          <Link to="/forgot-password" className="auth-link">
            Lupa kata sandi?
          </Link>
        </div>

        <TurnstileWidget
          onToken={setTurnstileToken}
          resetKey={turnstileKey}
          className="flex justify-center"
        />

        {error ? (
          <div
            role="alert"
            className="flex flex-col gap-2 rounded-[14px] px-3 py-2.5 text-[12px] leading-relaxed"
            style={{ background: "var(--status-danger-bg)", color: "var(--status-danger-fg)" }}
          >
            <span className="flex items-start gap-2.5">
              <span
                className="mt-[6px] h-[5px] w-[5px] shrink-0 rotate-45"
                style={{ background: "currentColor" }}
                aria-hidden="true"
              />
              {error}
            </span>
            {needsVerify ? (
              <button
                type="button"
                onClick={handleResend}
                disabled={busy || email.length === 0}
                className="self-start font-semibold underline underline-offset-2 disabled:opacity-50"
              >
                Kirim ulang verifikasi
              </button>
            ) : null}
          </div>
        ) : null}

        {resendNote ? (
          <div
            role="status"
            className="rounded-[14px] px-3 py-2.5 text-[12px] leading-relaxed"
            style={{ background: "var(--status-ok-bg)", color: "var(--status-ok-fg)" }}
          >
            {resendNote}
          </div>
        ) : null}

        <Button
          type="submit"
          size="lg"
          block
          className="auth-primary"
          loading={busy}
          loadingLabel="Memproses login"
          disabled={email.length === 0 || password.length === 0}
          trailingIcon={<IconArrowUpRight size={13} />}
        >
          Masuk
        </Button>
      </form>

      <p className="mt-5 border-t border-hairline pt-4 text-center text-[12.5px] text-inkSecondary dark:text-darkSecondary">
        Belum punya workspace?{" "}
        <Link
          to="/register"
          search={safeNext ? { next: safeNext } : {}}
          className="text-tealAccent font-semibold hover:underline"
        >
          Daftar Sekarang →
        </Link>
      </p>
    </AuthCard>
  );
}

/** Google 404 dari backend = akun belum terdaftar. */
function isNotFound(err: unknown): boolean {
  return (err as { response?: { status?: number } })?.response?.status === 404;
}

/** Baca klaim `email` dari ID token Google tanpa verifikasi (hanya untuk prefill). */
function decodeGoogleEmail(credential: string): string | null {
  try {
    const part = credential.split(".")[1];
    if (!part) return null;
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
    const email = (JSON.parse(json) as { email?: string }).email;
    return typeof email === "string" && email ? email : null;
  } catch {
    return null;
  }
}
