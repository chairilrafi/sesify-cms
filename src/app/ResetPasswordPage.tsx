import { Link, useSearch } from "@tanstack/react-router";
import * as React from "react";
import { PasswordField } from "@/features/registration/AuthFields";
import { AuthFlow } from "@/layout/AuthLayout";
import { publicApi } from "@/lib/api";
import { Button } from "@/shared/Button";
import { StatePanel } from "@/shared/StatePanel";
export default function ResetPasswordPage() {
  const search = useSearch({ strict: false }) as { token?: string };
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [done, setDone] = React.useState(false);
  const token = search.token ?? "";
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8 || password !== confirm) {
      setError("Kata sandi minimal 8 karakter dan konfirmasi harus sama.");
      return;
    }
    setBusy(true);
    try {
      await publicApi.post("/api/public/v1/auth/reset-password", { token, password });
      setPassword("");
      setConfirm("");
      setDone(true);
    } catch (err) {
      const res = (err as { response?: { status?: number; data?: { message?: string } } })
        ?.response;
      setError(
        res?.status === 400
          ? "Tautan reset tidak valid atau sudah kedaluwarsa. Minta tautan baru."
          : (res?.data?.message ?? "Reset kata sandi gagal. Coba lagi."),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthFlow steps={["Email", "Verifikasi", "Sandi Baru"]} step={3}>
      <section className="auth-card auth-stack">
        {!token ? (
          <>
            <StatePanel
              kind="expired"
              compact
              role="alert"
              title="Tautan tidak lengkap"
              description="Token reset tidak ada. Buka ulang tautan dari email Anda."
            />
            <Link to="/forgot-password" className="auth-link">
              Minta tautan baru
            </Link>
          </>
        ) : done ? (
          <div className="text-center auth-stack">
            <span aria-hidden="true" className="text-4xl auth-link">
              ✓
            </span>
            <h1>Kata Sandi Diperbarui!</h1>
            <p role="status" className="auth-description">
              Kata sandi Anda berhasil diubah. Silakan masuk kembali menggunakan kata sandi baru.
            </p>
            <Link to="/login" className="auth-primary">
              Masuk Kembali →
            </Link>
          </div>
        ) : (
          <>
            <h1>Buat kata sandi baru</h1>
            <p className="auth-description">
              Gunakan kata sandi yang kuat dan berbeda dari kata sandi sebelumnya.
            </p>
            <form onSubmit={submit} className="auth-stack">
              <PasswordField value={password} onChange={setPassword} label="Kata Sandi Baru" />
              <PasswordField
                value={confirm}
                onChange={setConfirm}
                label="Konfirmasi Kata Sandi Baru"
                meter={false}
              />
              {confirm ? (
                <p className="auth-description">
                  {confirm === password ? "✓ Kata sandi cocok" : "Kata sandi belum cocok"}
                </p>
              ) : null}
              {error ? (
                <p role="alert" className="auth-error">
                  {error}
                </p>
              ) : null}
              <Button
                type="submit"
                className="auth-primary"
                loading={busy}
                loadingLabel="Menyimpan kata sandi"
              >
                Simpan Kata Sandi Baru
              </Button>
            </form>
            <Link to="/login" className="auth-back">
              Kembali ke Masuk
            </Link>
          </>
        )}
      </section>
    </AuthFlow>
  );
}
