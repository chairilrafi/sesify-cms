import { Link, useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { AuthCard } from "@/layout/AuthLayout";
import { homeForRole, useAuth } from "@/lib/auth";
import { Button } from "@/shared/Button";
import { GOOGLE_ENABLED, GoogleButton } from "@/shared/GoogleButton";
import { Field, Input } from "@/shared/Input";
import { IconArrowUpRight, IconEye, IconEyeOff } from "@/shared/icons";
import { TurnstileWidget } from "@/shared/TurnstileWidget";

export default function LoginPage() {
  const { login, loginWithGoogle, resendVerification, user } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [turnstileToken, setTurnstileToken] = React.useState<string | null>(null);
  const [turnstileKey, setTurnstileKey] = React.useState(0);
  const [needsVerify, setNeedsVerify] = React.useState(false);
  const [resendNote, setResendNote] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (user) void navigate({ to: homeForRole(user.role), replace: true });
  }, [user, navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNeedsVerify(false);
    setResendNote(null);
    try {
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
        await loginWithGoogle(credential);
      } catch (err) {
        /* Akun Google belum terdaftar → tawarkan daftar, email terisi. */
        if (isNotFound(err)) {
          const email = decodeGoogleEmail(credential);
          void navigate({
            to: "/register",
            search: email ? { email } : {},
            replace: true,
          });
          return;
        }
        setError("Login Google gagal.");
      } finally {
        setBusy(false);
      }
    },
    [loginWithGoogle, navigate],
  );

  const handleGoogleError = React.useCallback((message: string) => setError(message), []);

  return (
    <AuthCard>
      <h1 className="text-[26px] font-bold tracking-[-0.025em] text-inkPrimary dark:text-darkInk">
        Masuk Dashboard
      </h1>
      <p className="mt-1 text-[13px] text-inkSecondary dark:text-darkSecondary">
        Superadmin untuk operasional platform, owner &amp; staff untuk tenant.
      </p>

      {GOOGLE_ENABLED ? (
        <>
          <div className="mt-6">
            <GoogleButton onCredential={handleGoogle} onError={handleGoogleError} />
          </div>

          <div className="my-5 flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-hairline dark:bg-darkHairline" />
            <span className="text-[12px] font-medium text-inkSecondary dark:text-darkSecondary">
              atau
            </span>
            <span className="h-px flex-1 bg-hairline dark:bg-darkHairline" />
          </div>
        </>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        <Field label="Email">
          <Input
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@venue.id"
          />
        </Field>
        <Field label="Password">
          <div className="relative">
            <Input
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
              aria-pressed={showPassword}
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-inkSecondary dark:text-darkSecondary transition-[color,background-color,transform] ease-soft hover:text-inkPrimary dark:hover:text-darkInk active:scale-[0.94]"
            >
              {showPassword ? <IconEyeOff size={14} /> : <IconEye size={14} />}
            </button>
          </div>
        </Field>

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
          disabled={busy || email.length === 0 || password.length === 0}
          trailingIcon={<IconArrowUpRight size={13} />}
        >
          {busy ? "Memproses…" : "Masuk"}
        </Button>
      </form>

      <p className="mt-4 text-center text-[12px]">
        <Link
          to="/forgot-password"
          className="text-inkSecondary dark:text-darkSecondary hover:text-inkPrimary dark:hover:text-darkInk hover:underline"
        >
          Lupa password?
        </Link>
      </p>

      <p className="mt-5 text-center text-[12px] text-inkSecondary dark:text-darkSecondary">
        Belum punya akun?{" "}
        <Link to="/register" search={{}} className="text-tealAccent font-semibold hover:underline">
          Mulai trial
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
