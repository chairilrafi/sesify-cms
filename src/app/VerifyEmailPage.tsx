import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import * as React from "react";
import { classifyVerifyError } from "@/features/registration/verifyState";
import { AuthCard } from "@/layout/AuthLayout";
import { type ApiError, homeForRole, useAuth } from "@/lib/auth";
import { Button, buttonClass } from "@/shared/Button";
import { Field, Input } from "@/shared/Input";
import { IconArrowUpRight, IconCheck } from "@/shared/icons";
import { StatePanel } from "@/shared/StatePanel";
import { LoadingState } from "@/shared/States";

type State =
  | "loading"
  | "invalid"
  | "used"
  | "failure"
  | "already"
  | "fallback"
  | "resend-form"
  | "sent";

export default function VerifyEmailPage() {
  const { verifyEmail, resendVerification, user } = useAuth();
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { token?: string };
  const token = search.token ?? "";

  const [state, setState] = React.useState<State>(token ? "loading" : "resend-form");
  const [error, setError] = React.useState<string | null>(null);
  const [inactive, setInactive] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [fallbackDays, setFallbackDays] = React.useState<number | null>(null);

  // StrictMode memanggil effect 2x; token verifikasi sekali pakai → jaga agar
  // POST /verify-email hanya sekali.
  const fired = React.useRef(false);

  React.useEffect(() => {
    const previous = document.title;
    document.title = "Verifikasi email — SESIFY";
    return () => {
      document.title = previous;
    };
  }, []);

  React.useEffect(() => {
    if (!token) {
      setState("resend-form");
      return;
    }
    if (fired.current) return;
    fired.current = true;
    verifyEmail(token)
      .then(() => {
        // Pelanggan role owner; role lain ke home masing-masing.
        void navigate({ to: "/onboarding", replace: true });
      })
      .catch((err: unknown) => {
        const kind = classifyVerifyError((err ?? {}) as ApiError);
        if (kind === "access") {
          setInactive(true);
          setState("invalid");
        } else if (kind === "fallback") {
          const fallback = (err as ApiError & { data?: { fallback?: { trial_days?: number } } })
            .data?.fallback;
          setFallbackDays(fallback?.trial_days ?? null);
          setState("fallback");
        } else {
          setState(kind);
        }
      });
  }, [token, verifyEmail, navigate]);

  // Sudah login dan tidak ada token → tidak perlu verifikasi.
  React.useEffect(() => {
    if (user && !token) void navigate({ to: homeForRole(user.role), replace: true });
  }, [user, token, navigate]);

  async function handleResend(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await resendVerification(email);
      setState("sent");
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
  async function acceptFallback() {
    setBusy(true);
    setError(null);
    try {
      await verifyEmail(token, true);
      void navigate({ to: "/onboarding", replace: true });
    } catch (err) {
      setError((err as Error).message || "Aktivasi gagal. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard>
      <h1 className="text-[26px] font-bold tracking-[-0.025em] text-inkPrimary dark:text-darkInk">
        Verifikasi email
      </h1>

      {state === "loading" ? (
        <div className="mt-4">
          <p className="sr-only" role="status">
            Memverifikasi tautan email
          </p>
          <LoadingState rows={2} />
        </div>
      ) : null}

      {state === "invalid" ? (
        <StatePanel
          kind={inactive ? "access" : "expired"}
          compact
          role="alert"
          className="mt-4"
          title={inactive ? "Akses dibatasi" : "Tautan tidak valid"}
          description={
            inactive
              ? "Verifikasi tidak diizinkan. Hubungi admin untuk bantuan."
              : "Tautan tidak valid atau sudah kedaluwarsa. Minta email verifikasi baru di bawah ini."
          }
        />
      ) : null}

      {state === "used" ? (
        <StatePanel
          kind="expired"
          compact
          role="alert"
          className="mt-4"
          title="Tautan sudah dipakai"
          description="Minta tautan verifikasi baru di bawah ini."
        />
      ) : null}
      {state === "failure" ? (
        <StatePanel
          kind="error"
          compact
          role="alert"
          className="mt-4"
          title="Verifikasi belum dapat dipastikan"
          description="Periksa koneksi atau coba masuk. Jika perlu, minta tautan verifikasi baru di bawah ini."
        />
      ) : null}

      {state === "already" ? (
        <>
          <div
            role="status"
            className="mt-4 flex items-start gap-2 rounded-[14px] px-3 py-2.5 text-[12px] leading-relaxed"
            style={{ background: "var(--status-ok-bg)", color: "var(--status-ok-fg)" }}
          >
            <IconCheck size={16} aria-hidden="true" />
            <span>Email ini sudah terverifikasi. Silakan masuk.</span>
          </div>
          <Link to="/login" className={buttonClass({ size: "lg", block: true, className: "mt-6" })}>
            Masuk
          </Link>
        </>
      ) : null}
      {state === "fallback" ? (
        <div className="mt-4 space-y-3">
          <p role="alert">
            Promo yang dipilih sudah tidak tersedia. Trial default {fallbackDays ?? ""} hari dapat
            diaktifkan dengan persetujuan Anda.
          </p>
          <Button
            type="button"
            loading={busy}
            loadingLabel="Mengaktifkan trial"
            onClick={() => void acceptFallback()}
          >
            Lanjut dengan trial default
          </Button>
          {error && (
            <p role="alert" className="auth-error">
              {error}
            </p>
          )}
        </div>
      ) : null}

      {state === "sent" ? (
        <div
          role="status"
          className="mt-4 flex items-start gap-2 rounded-[14px] px-3 py-2.5 text-[12px] leading-relaxed"
          style={{ background: "var(--status-ok-bg)", color: "var(--status-ok-fg)" }}
        >
          <IconCheck size={16} aria-hidden="true" />
          <span>
            Jika email tersebut terdaftar dan belum terverifikasi, email verifikasi sudah dikirim.
            Periksa kotak masuk Anda (tautan berlaku 24 jam).
          </span>
        </div>
      ) : null}

      {state === "invalid" || state === "used" || state === "failure" || state === "resend-form" ? (
        <>
          <p className="mt-1 text-[13px] text-inkSecondary dark:text-darkSecondary">
            Masukkan email akun Anda untuk menerima tautan verifikasi baru.
          </p>
          <form onSubmit={handleResend} className="mt-6 flex flex-col gap-4">
            <Field label="Email" required>
              <Input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@venue.id"
              />
            </Field>

            {error ? (
              <div
                role="alert"
                className="rounded-[14px] px-3 py-2.5 text-[12px] leading-relaxed"
                style={{ background: "var(--status-danger-bg)", color: "var(--status-danger-fg)" }}
              >
                {error}
              </div>
            ) : null}

            <Button
              type="submit"
              size="lg"
              block
              loading={busy}
              loadingLabel="Mengirim email verifikasi"
              disabled={email.length === 0}
              trailingIcon={<IconArrowUpRight size={13} />}
            >
              Kirim ulang email verifikasi
            </Button>
          </form>
        </>
      ) : null}

      <p className="mt-5 text-center text-[12px] text-inkSecondary dark:text-darkSecondary">
        <Link to="/login" className="text-tealAccent font-semibold hover:underline">
          Kembali ke halaman masuk
        </Link>
      </p>
    </AuthCard>
  );
}
