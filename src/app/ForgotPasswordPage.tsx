import { Link } from "@tanstack/react-router";
import * as React from "react";
import { OtpInput, PasswordField } from "@/features/registration/AuthFields";
import { AuthFlow } from "@/layout/AuthLayout";
import { publicApi } from "@/lib/api";
import { Button } from "@/shared/Button";
import { Field, Input } from "@/shared/Input";
import { TURNSTILE_ENABLED, TurnstileWidget } from "@/shared/TurnstileWidget";

type Challenge = { challenge_id: string; expires_at: string; resend_available_at: string };
type Grant = { reset_token: string; expires_at: string };
const ROOT = "/api/public/v1/auth/password-reset";

function errorMessage(err: unknown): string {
  const response = (
    err as {
      response?: {
        data?: { error_code?: string; message?: string; data?: { retry_after_seconds?: number } };
      };
    }
  ).response;
  const retry = response?.data?.data?.retry_after_seconds;
  switch (response?.data?.error_code) {
    case "OTP_INVALID":
      return "Kode tidak valid. Periksa email dan coba lagi.";
    case "CHALLENGE_EXPIRED":
      return "Kode kedaluwarsa. Mulai ulang permintaan reset.";
    case "OTP_ATTEMPTS_EXCEEDED":
      return "Batas percobaan tercapai. Mulai ulang permintaan reset.";
    case "RESEND_COOLDOWN":
      return `Tunggu ${retry ?? "beberapa"} detik sebelum mengirim ulang.`;
    case "RATE_LIMITED":
      return `Terlalu banyak permintaan. Coba lagi dalam ${retry ?? "beberapa"} detik.`;
    case "RESET_ALREADY_COMPLETED":
      return "Kata sandi sudah diubah. Silakan masuk kembali.";
    case "AUTH_STORE_UNAVAILABLE":
    case "EMAIL_DISABLED":
      return "Layanan reset sedang tidak tersedia. Coba lagi nanti.";
    default:
      return response?.data?.message ?? "Permintaan gagal. Coba lagi.";
  }
}

export default function ForgotPasswordPage() {
  const [step, setStep] = React.useState(1);
  const [email, setEmail] = React.useState("");
  const [otp, setOtp] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [challenge, setChallenge] = React.useState<Challenge | null>(null);
  const [grant, setGrant] = React.useState<Grant | null>(null);
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [turnstile, setTurnstile] = React.useState<string | null>(null);
  const [resetKey, setResetKey] = React.useState(0);
  const [now, setNow] = React.useState(Date.now());
  React.useEffect(() => {
    if (step !== 2 && step !== 3) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [step]);
  const expired = !!challenge && new Date(challenge.expires_at).getTime() <= now;
  const resendSeconds = challenge
    ? Math.max(0, Math.ceil((new Date(challenge.resend_available_at).getTime() - now) / 1000))
    : 0;
  const grantExpired = !!grant && new Date(grant.expires_at).getTime() <= now;

  async function request(e: React.FormEvent) {
    e.preventDefault();
    if (TURNSTILE_ENABLED && !turnstile) {
      setError("Selesaikan verifikasi keamanan terlebih dahulu.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await publicApi.post(`${ROOT}/request`, {
        email,
        turnstile_token: turnstile ?? "",
      });
      setChallenge((res.data as { data: Challenge }).data);
      setOtp("");
      setStep(2);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setTurnstile(null);
      setResetKey((k) => k + 1);
      setBusy(false);
    }
  }
  async function resend() {
    if (!challenge || expired || resendSeconds > 0) return;
    if (TURNSTILE_ENABLED && !turnstile) {
      setError("Selesaikan verifikasi keamanan untuk kirim ulang.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await publicApi.post(`${ROOT}/resend`, {
        challenge_id: challenge.challenge_id,
        turnstile_token: turnstile ?? "",
      });
      setChallenge((res.data as { data: Challenge }).data);
      setOtp("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setTurnstile(null);
      setResetKey((k) => k + 1);
      setBusy(false);
    }
  }
  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (!challenge || expired || !/^\d{6}$/.test(otp)) return;
    setBusy(true);
    setError("");
    try {
      const res = await publicApi.post(`${ROOT}/verify`, {
        challenge_id: challenge.challenge_id,
        code: otp,
      });
      setGrant((res.data as { data: Grant }).data);
      setStep(3);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  async function complete(e: React.FormEvent) {
    e.preventDefault();
    if (!grant || grantExpired) {
      setError("Waktu reset habis. Mulai ulang permintaan.");
      return;
    }
    if (password.length < 8 || password !== confirm) {
      setError("Kata sandi minimal 8 karakter dan konfirmasi harus sama.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await publicApi.post(`${ROOT}/complete`, { reset_token: grant.reset_token, password });
      setGrant(null);
      setChallenge(null);
      setPassword("");
      setConfirm("");
      setStep(4);
    } catch (err) {
      const code = (err as { response?: { data?: { error_code?: string } } }).response?.data
        ?.error_code;
      if (code === "RESET_ALREADY_COMPLETED") {
        setGrant(null);
        setStep(4);
      } else setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  function restart() {
    setStep(1);
    setChallenge(null);
    setGrant(null);
    setOtp("");
    setError("");
  }

  return (
    <AuthFlow steps={["Email", "Verifikasi OTP", "Sandi Baru"]} step={Math.min(step, 3)}>
      <section className="auth-card auth-stack">
        {step === 1 && (
          <>
            <h1>Reset kata sandi</h1>
            <p className="auth-description">
              Masukkan email akun SESIFY Anda. Kami akan mengirim kode verifikasi 6 digit.
            </p>
            <form className="auth-stack" onSubmit={request}>
              <Field label="Email Workspace" htmlFor="forgot-email" required>
                <Input
                  id="forgot-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              <TurnstileWidget onToken={setTurnstile} resetKey={resetKey} />
              <Button
                type="submit"
                className="auth-primary"
                loading={busy}
                loadingLabel="Mengirim kode verifikasi"
              >
                Kirim kode verifikasi →
              </Button>
            </form>
          </>
        )}
        {step === 2 && (
          <>
            <h1>Cek email Anda</h1>
            <p className="auth-description">
              Jika <strong>{email}</strong> terdaftar, kode reset sudah dikirim. Kode berlaku sampai{" "}
              {challenge
                ? new Date(challenge.expires_at).toLocaleTimeString("id-ID", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "—"}
              .
            </p>
            {expired ? (
              <p role="alert" className="auth-error">
                Kode kedaluwarsa. Mulai permintaan baru.
              </p>
            ) : (
              <form className="auth-stack" onSubmit={verify}>
                <OtpInput value={otp} onChange={setOtp} />
                <Button
                  type="submit"
                  className="auth-primary"
                  disabled={busy || !/^\d{6}$/.test(otp)}
                >
                  Verifikasi kode →
                </Button>
              </form>
            )}
            <button
              type="button"
              className="auth-link"
              disabled={busy || expired || resendSeconds > 0}
              onClick={() => void resend()}
            >
              {resendSeconds ? `Kirim ulang dalam ${resendSeconds} detik` : "Kirim ulang kode"}
            </button>
            <TurnstileWidget onToken={setTurnstile} resetKey={resetKey} />
            <button type="button" className="auth-back" onClick={restart}>
              Ubah email / mulai ulang
            </button>
          </>
        )}
        {step === 3 && (
          <>
            <h1>Buat kata sandi baru</h1>
            <p className="auth-description">
              Grant reset berlaku sampai{" "}
              {grant
                ? new Date(grant.expires_at).toLocaleTimeString("id-ID", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "—"}
              .
            </p>
            {grantExpired ? (
              <button type="button" className="auth-link" onClick={restart}>
                Mulai ulang reset
              </button>
            ) : (
              <form className="auth-stack" onSubmit={complete}>
                <PasswordField value={password} onChange={setPassword} label="Kata Sandi Baru" />
                <PasswordField
                  value={confirm}
                  onChange={setConfirm}
                  label="Konfirmasi Kata Sandi Baru"
                  meter={false}
                />
                <Button
                  type="submit"
                  className="auth-primary"
                  loading={busy}
                  loadingLabel="Menyimpan kata sandi"
                >
                  Simpan kata sandi baru
                </Button>
              </form>
            )}
          </>
        )}
        {step === 4 && (
          <>
            <h1>Kata sandi diperbarui</h1>
            <p className="auth-description">Silakan masuk kembali dengan kata sandi baru Anda.</p>
          </>
        )}
        {error && (
          <p role="alert" className="auth-error">
            {error}
          </p>
        )}
        <Link to="/login" className="auth-link text-center">
          Kembali ke Masuk
        </Link>
      </section>
    </AuthFlow>
  );
}
