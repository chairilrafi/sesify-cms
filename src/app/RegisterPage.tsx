import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import * as React from "react";
import { AuthCard } from "@/layout/AuthLayout";
import { homeForRole, useAuth } from "@/lib/auth";
import { Button } from "@/shared/Button";
import { GOOGLE_ENABLED, GoogleButton } from "@/shared/GoogleButton";
import { Field, Input, Select } from "@/shared/Input";
import { IconArrowUpRight, IconEye, IconEyeOff } from "@/shared/icons";
import { TurnstileWidget } from "@/shared/TurnstileWidget";

const VERTICALS = [
  { value: "padel", label: "Padel" },
  { value: "yoga", label: "Yoga" },
  { value: "pilates", label: "Pilates / studio" },
  { value: "clinic", label: "Klinik / dokter" },
  { value: "other", label: "Lainnya" },
];

const STEPS = ["Kode promo", "Data bisnis", "Cek email"];

/** Input lebih ringkas khusus halaman ini (shared Input tetap default). */
const inputCls = "py-2";

export default function RegisterPage() {
  const { register, resendVerification, user } = useAuth();
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as {
    vertical?: string;
    email?: string;
    promo?: string;
  };

  const [step, setStep] = React.useState(1);
  const [promo, setPromo] = React.useState(
    search.promo === undefined ? "" : search.promo || "DEMO1BULAN",
  );
  const [businessName, setBusinessName] = React.useState("");
  const [vertical, setVertical] = React.useState(
    VERTICALS.some((v) => v.value === search.vertical) ? String(search.vertical) : "padel",
  );
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState(search.email ?? "");
  const [phone, setPhone] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [turnstileToken, setTurnstileToken] = React.useState<string | null>(null);
  const [turnstileKey, setTurnstileKey] = React.useState(0);

  // Step 3 (cek email): email yang verifikasinya dikirim + status kirim ulang.
  const [sentTo, setSentTo] = React.useState("");
  const [resendNote, setResendNote] = React.useState<string | null>(null);

  // Hanya pendaftaran BARU (Google) yang diarahkan ke onboarding; owner yang
  // sudah login dan membuka /register tetap ke halaman biasanya.
  const justRegistered = React.useRef(false);
  React.useEffect(() => {
    if (!user) return;
    if (justRegistered.current && user.role === "owner") {
      void navigate({ to: "/onboarding", replace: true });
      return;
    }
    void navigate({ to: homeForRole(user.role), replace: true });
  }, [user, navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await register({
        business_name: businessName,
        vertical,
        email,
        name,
        phone,
        password,
        promo_code: promo.trim() || undefined,
        turnstile_token: turnstileToken ?? "",
      });
      if (result.verificationSent) {
        // Password path: tidak ada token; tunggu user klik tautan di email.
        setSentTo(result.email ?? email);
        setResendNote(null);
        setStep(3);
      }
    } catch (err) {
      setError(messageFor(err));
      setTurnstileKey((k) => k + 1);
    } finally {
      setBusy(false);
    }
  }

  const handleGoogle = React.useCallback(
    async (credential: string) => {
      if (!businessName.trim()) {
        setError("Isi nama usaha dulu sebelum mendaftar dengan Google.");
        return;
      }
      setBusy(true);
      setError(null);
      try {
        justRegistered.current = true;
        await register({
          business_name: businessName,
          vertical,
          email,
          name,
          phone,
          promo_code: promo.trim() || undefined,
          google_credential: credential,
          turnstile_token: turnstileToken ?? "",
        });
      } catch (err) {
        setError(messageFor(err));
      } finally {
        setBusy(false);
      }
    },
    [register, businessName, vertical, email, name, phone, promo, turnstileToken],
  );

  const handleGoogleError = React.useCallback((message: string) => setError(message), []);

  async function handleResend() {
    setBusy(true);
    setError(null);
    setResendNote(null);
    try {
      await resendVerification(sentTo || email);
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

  return (
    <AuthCard>
      <StepIndicator step={step} />

      {step === 1 ? (
        <>
          <h1 className="text-[26px] font-bold tracking-[-0.025em] text-inkPrimary dark:text-darkInk">
            Klaim demo gratis
          </h1>
          <p className="mt-1 text-[13px] text-inkSecondary dark:text-darkSecondary">
            Demo 30 hari gratis, semua fitur. 1× per email, tanpa kartu kredit.
          </p>

          <div className="mt-4">
            <Field label="Kode promo">
              <Input
                className={inputCls}
                value={promo}
                onChange={(e) => setPromo(e.target.value.toUpperCase())}
                placeholder="DEMO1BULAN"
                autoCapitalize="characters"
              />
            </Field>
          </div>

          <Button
            type="button"
            size="lg"
            block
            className="mt-4"
            onClick={() => setStep(2)}
            trailingIcon={<IconArrowUpRight size={13} />}
          >
            Lanjut
          </Button>

          <p className="mt-4 text-center text-[12px] text-inkSecondary dark:text-darkSecondary">
            Sudah punya akun?{" "}
            <Link to="/login" className="text-tealAccent font-semibold hover:underline">
              Masuk
            </Link>
          </p>
        </>
      ) : null}

      {step === 2 ? (
        <>
          <h1 className="text-[26px] font-bold tracking-[-0.025em] text-inkPrimary dark:text-darkInk">
            Tentang bisnis Anda
          </h1>
          <p className="mt-1 text-[13px] text-inkSecondary dark:text-darkSecondary">
            Buat akun owner dan situs booking Anda. Tanpa kartu kredit.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Nama usaha" htmlFor="reg-business-name" required>
              <Input
                id="reg-business-name"
                className={inputCls}
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Padel Kuningan"
              />
            </Field>

            <Field label="Segmen" required>
              <Select
                className="w-full py-2"
                options={VERTICALS}
                value={vertical}
                onChange={setVertical}
              />
            </Field>

            <Field label="Nama kamu (opsional)" htmlFor="reg-name">
              <Input
                id="reg-name"
                className={inputCls}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Budi"
                autoComplete="name"
              />
            </Field>

            <Field label="WhatsApp (opsional)" htmlFor="reg-phone">
              <Input
                id="reg-phone"
                className={inputCls}
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812xxxxxxx"
              />
            </Field>

            <div className="sm:col-span-2">
              <Field label="Email" htmlFor="reg-email" required>
                <Input
                  id="reg-email"
                  className={inputCls}
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@venue.id"
                />
              </Field>
            </div>

            <div className="sm:col-span-2">
              <Field label="Password" htmlFor="reg-password" required hint="Minimal 8 karakter.">
                <div className="relative">
                  <Input
                    id="reg-password"
                    className="py-2 pr-10"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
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
            </div>
          </div>

          <TurnstileWidget
            onToken={setTurnstileToken}
            resetKey={turnstileKey}
            className="mt-3 flex justify-center"
          />

          {error ? <ErrorNote message={error} /> : null}

          <Button
            type="button"
            size="lg"
            block
            className="mt-4"
            disabled={busy || !businessName || !email || password.length < 8}
            onClick={handleSubmit}
            trailingIcon={<IconArrowUpRight size={13} />}
          >
            {busy ? "Memproses…" : "Daftar"}
          </Button>

          {GOOGLE_ENABLED ? (
            <>
              <div className="my-3 flex items-center gap-3" aria-hidden="true">
                <span className="h-px flex-1 bg-hairline dark:bg-darkHairline" />
                <span className="text-[12px] font-medium text-inkSecondary dark:text-darkSecondary">
                  atau
                </span>
                <span className="h-px flex-1 bg-hairline dark:bg-darkHairline" />
              </div>

              <GoogleButton onCredential={handleGoogle} onError={handleGoogleError} />
            </>
          ) : null}

          <p className="mt-3 text-center text-[12px] text-inkSecondary dark:text-darkSecondary">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep(1);
              }}
              className="text-tealAccent font-semibold hover:underline"
            >
              ← Ganti kode demo
            </button>
          </p>
        </>
      ) : null}

      {step === 3 ? (
        <>
          <h1 className="text-[26px] font-bold tracking-[-0.025em] text-inkPrimary dark:text-darkInk">
            Cek email Anda
          </h1>
          <p className="mt-1 text-[13px] text-inkSecondary dark:text-darkSecondary">
            Kami mengirim tautan verifikasi ke{" "}
            <span className="font-semibold text-inkPrimary dark:text-darkInk">
              {sentTo || email}
            </span>
            . Klik tautan itu untuk mengaktifkan akun dan mulai demo.
          </p>

          <div
            className="mt-3 rounded-[14px] px-3 py-2.5 text-[12px] leading-relaxed"
            style={{ background: "var(--status-ok-bg)", color: "var(--status-ok-fg)" }}
          >
            Tautan berlaku 24 jam. Tidak ada di kotak masuk? Cek spam atau kirim ulang.
          </div>

          {resendNote ? (
            <div
              role="status"
              className="mt-3 rounded-[14px] px-3 py-2.5 text-[12px] leading-relaxed"
              style={{ background: "var(--status-ok-bg)", color: "var(--status-ok-fg)" }}
            >
              {resendNote}
            </div>
          ) : null}

          {error ? <ErrorNote message={error} /> : null}

          <Button
            type="button"
            size="lg"
            block
            className="mt-4"
            disabled={busy || (!sentTo && !email)}
            onClick={handleResend}
            trailingIcon={<IconArrowUpRight size={13} />}
          >
            {busy ? "Mengirim…" : "Kirim ulang email"}
          </Button>

          <p className="mt-4 text-center text-[12px] text-inkSecondary dark:text-darkSecondary">
            Sudah verifikasi?{" "}
            <Link to="/login" className="text-tealAccent font-semibold hover:underline">
              Masuk
            </Link>
          </p>
        </>
      ) : null}
    </AuthCard>
  );
}

function StepIndicator({ step }: { step: number }) {
  return (
    <ol className="mb-3.5 flex items-center gap-1.5" aria-label="Langkah pendaftaran">
      {STEPS.map((label, i) => {
        const n = i + 1;
        return (
          <li key={label} className="flex flex-1 items-center gap-1.5">
            <span
              aria-current={n === step ? "step" : undefined}
              className={
                n <= step
                  ? "h-1 flex-1 rounded-full bg-inkPrimary dark:bg-limeAccent"
                  : "h-1 flex-1 rounded-full bg-hairline dark:bg-darkHairline"
              }
            >
              <span className="sr-only">
                Langkah {n} dari {STEPS.length}: {label}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function ErrorNote({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="mt-4 flex items-start gap-2.5 rounded-[14px] px-3 py-2.5 text-[12px] leading-relaxed"
      style={{
        background: "var(--status-danger-bg)",
        color: "var(--status-danger-fg)",
      }}
    >
      <span
        className="mt-[6px] h-[5px] w-[5px] shrink-0 rotate-45"
        style={{ background: "currentColor" }}
        aria-hidden="true"
      />
      {message}
    </div>
  );
}

/** Terjemahkan error axios/backend menjadi pesan yang ramah. */
function messageFor(err: unknown): string {
  const resp = (err as { response?: { status?: number; data?: { message?: string } } })?.response;
  const msg = resp?.data?.message;
  if (msg) {
    if (resp?.status === 409) return "Email sudah terdaftar. Coba masuk.";
    if (resp?.status === 503) return "Pendaftaran Google belum aktif. Pakai password.";
    return msg;
  }
  return "Pendaftaran gagal. Coba lagi.";
}
