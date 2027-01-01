import { Link, useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { OtpInput } from "@/features/registration/AuthFields";
import { homeForRole, useAuth } from "@/lib/auth";
import { Button } from "@/shared/Button";
import { Input } from "@/shared/Input";

export default function TwoFactorPage() {
  const { pendingTwoFactor, completeTwoFactor, clearPendingTwoFactor, user } = useAuth();
  const navigate = useNavigate();
  const [value, setValue] = React.useState("");
  const [recovery, setRecovery] = React.useState(false);
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => {
    if (user) void navigate({ to: homeForRole(user.role), replace: true });
  }, [user, navigate]);
  const expired =
    !pendingTwoFactor || new Date(pendingTwoFactor.expires_at).getTime() <= Date.now();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (expired || !value.trim()) return;
    if (!recovery && !/^\d{6}$/.test(value)) {
      setError("Masukkan kode 6 digit.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await completeTwoFactor(value.trim(), recovery);
    } catch (err) {
      const code = (err as { code?: string }).code;
      setError(
        code === "CHALLENGE_EXPIRED" || code === "OTP_ATTEMPTS_EXCEEDED"
          ? "Verifikasi kedaluwarsa atau percobaan habis. Masuk kembali."
          : code === "OTP_INVALID"
            ? "Kode tidak valid. Coba lagi."
            : "Verifikasi gagal. Coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-stack" onSubmit={submit}>
      <h1>Verifikasi dua faktor</h1>
      <p className="auth-description">
        {expired
          ? "Sesi verifikasi tidak tersedia atau sudah kedaluwarsa. Masuk kembali."
          : recovery
            ? "Masukkan salah satu kode pemulihan yang belum digunakan."
            : "Masukkan kode 6 digit dari aplikasi authenticator Anda."}
      </p>
      {!expired &&
        (recovery ? (
          <Input
            aria-label="Kode pemulihan"
            autoComplete="one-time-code"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        ) : (
          <OtpInput value={value} onChange={setValue} />
        ))}
      {!expired && (
        <>
          <Button
            type="submit"
            className="auth-primary"
            loading={busy}
            loadingLabel="Memverifikasi kode"
            disabled={!value.trim()}
          >
            Verifikasi & lanjutkan
          </Button>
          <button
            type="button"
            className="auth-link text-center"
            onClick={() => {
              setRecovery(!recovery);
              setValue("");
              setError("");
            }}
          >
            {recovery ? "Gunakan kode authenticator" : "Gunakan kode pemulihan"}
          </button>
        </>
      )}
      {error && (
        <p role="alert" className="auth-error">
          {error}
        </p>
      )}
      <Link to="/login" className="auth-link text-center" onClick={clearPendingTwoFactor}>
        Kembali ke Masuk
      </Link>
    </form>
  );
}
