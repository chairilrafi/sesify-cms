import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import * as React from "react";
import { PasswordField } from "@/features/registration/AuthFields";
import { readRegistrationDraft, saveRegistrationDraft } from "@/features/registration/draft";
import {
  BUSINESS_CATEGORIES,
  isColor,
  isVertical,
  logoError,
  normalizeWhatsApp,
  type PublicTemplate,
  type RegistrationDraft,
  TEMPLATE_IDS,
  TIMEZONES,
  validStep,
} from "@/features/registration/model";
import {
  type SlugServerError,
  SubdomainField,
  slugifyTenant,
  TENANT_DOMAIN_SUFFIX,
  useSlugAvailability,
} from "@/features/registration/SubdomainField";
import { TemplateThumbnail } from "@/features/registration/templateThumbnail";
import { PreviewFrame } from "@/features/registration/WebsitePreview";
import { AuthFlow } from "@/layout/AuthLayout";
import { publicApi } from "@/lib/api";
import { homeForRole, useAuth } from "@/lib/auth";
import { Button } from "@/shared/Button";
import { Dialog } from "@/shared/Dialog";
import { GOOGLE_ENABLED, GoogleButton } from "@/shared/GoogleButton";
import { Field, Input } from "@/shared/Input";
import { IconEye, IconGoogle } from "@/shared/icons";
import { StatePanel } from "@/shared/StatePanel";
import { LoadingState } from "@/shared/States";
import { TURNSTILE_ENABLED, TurnstileWidget } from "@/shared/TurnstileWidget";

const STEPS = ["Akun", "Perusahaan", "Template", "Aktivasi"];
const SIX = ["sporty", "clinical", "wellness", "athletic", "daun-raga", "korta"];
type Promo = {
  promo_code: string;
  trial_days: number;
  remaining_activations?: number;
  expires_at?: string;
  confirmed_on_activation: true;
};
async function validatePromo(code: string): Promise<Promo> {
  const res = await publicApi.post("/api/public/v1/auth/registration-promos/validate", {
    promo_code: code || undefined,
  });
  return (res.data as { data: Promo }).data;
}
async function fetchTemplates(): Promise<PublicTemplate[]> {
  const res = await publicApi.get("/api/public/v1/templates");
  const items = (res.data as { data?: { items?: PublicTemplate[] } })?.data?.items;
  if (!Array.isArray(items)) throw new Error("Katalog belum tersedia.");
  return items.filter(
    (item) =>
      TEMPLATE_IDS.includes(item.id) &&
      isColor(item.primary_color) &&
      typeof item.font === "string",
  );
}
export default function RegisterPage() {
  const { register, resendVerification, user } = useAuth();
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as {
    vertical?: string;
    email?: string;
    promo?: string;
    step?: number;
  };
  const [step, setStep] = React.useState(1);
  const [draft, setDraft] = React.useState<RegistrationDraft>(() => ({
    version: 1,
    expiresAt: Date.now() + 86_400_000,
    businessName: "",
    slug: "",
    slugEdited: false,
    vertical: isVertical(search.vertical) ? search.vertical : "padel",
    templateId: "",
    color: "#2365CE",
    explicitTemplate: false,
    deferred: false,
    promo: search.promo?.trim().toUpperCase() ?? "",
    step: 1,
    category: "padel-sports",
    timezone: "Asia/Jakarta",
  }));
  const [hydrated, setHydrated] = React.useState(false);
  const [storageUnavailable, setStorageUnavailable] = React.useState(false);
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState(search.email ?? "");
  const [phone, setPhone] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [google, setGoogle] = React.useState<{ credential: string; expires: number } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [accountCreated, setAccountCreated] = React.useState(false);
  const [sentTo, setSentTo] = React.useState("");
  const [resendNote, setResendNote] = React.useState("");
  const [token, setToken] = React.useState<string | null>(null);
  const [turnstileKey, setTurnstileKey] = React.useState(0);
  const [logoUrl, setLogoUrl] = React.useState("");
  const [preview, setPreview] = React.useState<PublicTemplate | null>(null);
  const [agree, setAgree] = React.useState(false);
  const [promoInput, setPromoInput] = React.useState(draft.promo);
  const [promoNote, setPromoNote] = React.useState("");
  const [validatedPromo, setValidatedPromo] = React.useState<Promo | null>(null);
  const [promoFallback, setPromoFallback] = React.useState<Promo | null>(null);
  const [slugServerError, setSlugServerError] = React.useState<SlugServerError | null>(null);
  const justRegistered = React.useRef(false);
  const submitting = React.useRef(false);
  const templates = useQuery({ queryKey: ["registration-templates"], queryFn: fetchTemplates });
  const slugCheck = useSlugAvailability({
    businessName: draft.businessName,
    slug: draft.slug ?? "",
    enabled: hydrated && step === 2 && !accountCreated,
    paused: !!slugServerError,
  });
  const slugBlockedReason = slugServerError
    ? slugServerError.message
    : slugCheck.status === "unavailable" && slugCheck.data
      ? slugCheck.data.reason === "taken"
        ? "Subdomain sudah dipakai. Pilih subdomain lain atau gunakan saran yang tersedia."
        : slugCheck.data.reason === "reserved"
          ? "Subdomain tidak dapat dipakai. Pilih subdomain lain atau gunakan saran yang tersedia."
          : "Subdomain tidak valid. Gunakan huruf kecil, angka, dan tanda hubung (maks. 63 karakter)."
      : null;
  const resolvedSlug =
    slugCheck.status === "available" && slugCheck.data?.slug
      ? slugCheck.data.slug
      : draft.slug?.trim()
        ? slugifyTenant(draft.slug.trim())
        : slugifyTenant(draft.businessName);
  const websitePreviewUrl = resolvedSlug ? `https://${resolvedSlug}${TENANT_DOMAIN_SUFFIX}` : "—";
  React.useEffect(() => {
    if (step !== 4 || accountCreated) return;
    let cancelled = false;
    void validatePromo(draft.promo)
      .then((promo) => {
        if (!cancelled) {
          setValidatedPromo(promo);
          setPromoNote("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setValidatedPromo(null);
          setPromoNote(
            (err as { response?: { data?: { message?: string } } }).response?.data?.message ??
              "Promo tidak dapat divalidasi.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [step, draft.promo, accountCreated]);
  const items = SIX.map((id) => templates.data?.find((t) => t.id === id)).filter(
    (t): t is PublicTemplate => !!t,
  );
  const selected = items.find((t) => t.id === draft.templateId);
  const category =
    BUSINESS_CATEGORIES.find((c) => c.value === draft.category) ?? BUSINESS_CATEGORIES[0];
  const timezone = TIMEZONES.find((t) => t.value === draft.timezone) ?? TIMEZONES[0];
  React.useEffect(() => {
    let cancelled = false;
    void readRegistrationDraft().then((stored) => {
      if (cancelled) return;
      if (stored) {
        const slugEdited = stored.slugEdited ?? false;
        setDraft({
          ...stored,
          slug: stored.slug ?? (slugEdited ? "" : slugifyTenant(stored.businessName)),
          slugEdited,
          category: stored.category ?? "padel-sports",
          timezone: stored.timezone ?? "Asia/Jakarta",
          step: 1,
        });
        setPromoInput(stored.promo);
        if (stored.tenantId) setAccountCreated(true);
      }
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  React.useEffect(() => {
    if (!hydrated || busy || accountCreated || user) return;
    const timer = window.setTimeout(() => {
      void saveRegistrationDraft({ ...draft, step }).then((saved) => setStorageUnavailable(!saved));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draft, step, hydrated, busy, accountCreated, user]);
  React.useEffect(() => {
    if (!draft.logo) {
      setLogoUrl("");
      return;
    }
    const url = URL.createObjectURL(draft.logo);
    setLogoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [draft.logo]);
  React.useEffect(() => {
    if (!hydrated || !templates.data?.length) return;
    if (!draft.templateId || !templates.data.some((t) => t.id === draft.templateId)) {
      const first = templates.data.find((t) => t.id === "sporty") ?? templates.data[0];
      setDraft((d) => ({ ...d, templateId: first.id, color: first.primary_color }));
    }
  }, [hydrated, templates.data, draft.templateId]);
  React.useEffect(() => {
    if (user)
      void navigate({
        to:
          justRegistered.current && user.role === "owner" ? "/onboarding" : homeForRole(user.role),
        replace: true,
      });
  }, [user, navigate]);
  React.useEffect(() => {
    const title = document.title;
    document.title = accountCreated ? "Verifikasi email — SESIFY" : "Daftar — SESIFY";
    return () => {
      document.title = title;
    };
  }, [accountCreated]);
  function accountValid() {
    return (
      !!name.trim() &&
      /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) &&
      /^\+62\d{8,13}$/.test(normalizeWhatsApp(phone)) &&
      (google ? google.expires > Date.now() : password.length >= 8)
    );
  }
  function goTo(next: number) {
    setError(null);
    if (next > 1 && !accountValid()) {
      setStep(1);
      setError("Lengkapi nama, email, WhatsApp, dan kata sandi atau hubungkan ulang Google.");
      return;
    }
    if (next >= 3 && draft.businessName.trim() && slugBlockedReason) {
      setStep(2);
      setError(slugBlockedReason);
      return;
    }
    setStep(validStep(next, draft));
  }
  function chooseTemplate(item: PublicTemplate) {
    setDraft((d) => ({
      ...d,
      templateId: item.id,
      color: item.primary_color,
      explicitTemplate: true,
      deferred: false,
    }));
  }
  const handleGoogle = React.useCallback((credential: string) => {
    try {
      const part = credential.split(".")[1];
      const claims = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/"))) as {
        email?: string;
        name?: string;
        exp?: number;
      };
      if (!claims.email || !claims.exp || claims.exp * 1000 <= Date.now()) throw new Error();
      setGoogle({ credential, expires: claims.exp * 1000 });
      setEmail(claims.email);
      if (claims.name) setName(claims.name);
      setPassword("");
      setError(null);
    } catch {
      setError("Kredensial Google tidak tersedia. Hubungkan ulang Google.");
    }
  }, []);
  const handleGoogleError = React.useCallback((message: string) => setError(message), []);
  async function submit() {
    if (submitting.current || accountCreated) return;
    if (!accountValid()) {
      goTo(1);
      return;
    }
    if (slugBlockedReason) {
      setStep(2);
      setError(slugBlockedReason);
      return;
    }
    if (!selected) {
      goTo(3);
      setError("Pilih template yang tersedia.");
      return;
    }
    if (!agree) {
      setError("Setujui syarat dan kebijakan privasi untuk melanjutkan.");
      return;
    }
    if (TURNSTILE_ENABLED && !token) {
      setError("Selesaikan verifikasi keamanan terlebih dahulu.");
      return;
    }
    if (
      !validatedPromo ||
      promoInput.trim().toUpperCase() !== draft.promo ||
      (draft.promo && validatedPromo.promo_code !== draft.promo)
    ) {
      setError("Tunggu validasi promo sebelum aktivasi.");
      return;
    }
    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      await saveRegistrationDraft({ ...draft, step: 4 });
      justRegistered.current = true;
      const result = await register({
        business_name: draft.businessName.trim(),
        slug: draft.slug?.trim() || undefined,
        vertical: draft.vertical,
        name: name.trim(),
        email,
        phone: normalizeWhatsApp(phone),
        timezone: timezone.value,
        business_category: category.value,
        ...(google ? { google_credential: google.credential } : { password }),
        promo_code: draft.promo || undefined,
        turnstile_token: token ?? "",
        website: { template_id: selected.id, primary_color: selected.primary_color },
      });
      setAccountCreated(true);
      setPassword("");
      setGoogle(null);
      if (result.verificationSent) setSentTo(result.email ?? email);
    } catch (err) {
      justRegistered.current = false;
      const response = (
        err as {
          response?: {
            status?: number;
            data?: {
              message?: string;
              code?: unknown;
              error_code?: string;
              data?: {
                account_created?: boolean;
                email?: string;
                slug?: string;
                suggestion?: string;
                fallback?: Promo;
              };
            };
          };
        }
      )?.response;
      const errorCode =
        response?.data?.error_code ??
        (typeof response?.data?.code === "string" ? response.data.code : undefined);
      if (response?.data?.data?.account_created) {
        setAccountCreated(true);
        setPassword("");
        setGoogle(null);
        setSentTo(response.data.data.email ?? email);
        setError(
          "Akun sudah dibuat, tetapi email belum terkirim. Kirim ulang verifikasi di bawah.",
        );
      } else if (
        errorCode === "INVALID_SLUG" ||
        errorCode === "RESERVED_SLUG" ||
        errorCode === "SLUG_TAKEN"
      ) {
        const reason =
          errorCode === "INVALID_SLUG"
            ? "invalid"
            : errorCode === "RESERVED_SLUG"
              ? "reserved"
              : "taken";
        const fallbackMessage =
          reason === "invalid"
            ? "Subdomain tidak valid."
            : reason === "reserved"
              ? "Subdomain tidak dapat dipakai."
              : "Subdomain sudah dipakai.";
        setSlugServerError({
          slug: response?.data?.data?.slug ?? draft.slug ?? "",
          reason,
          message: response?.data?.message || fallbackMessage,
          suggestion: response?.data?.data?.suggestion ?? "",
        });
        setError(null);
        setStep(2);
      } else if (errorCode === "REGISTRATION_PROMO_UNAVAILABLE") {
        setPromoFallback(response?.data?.data?.fallback ?? null);
        setError(
          "Promo tidak lagi tersedia. Pilih trial default secara eksplisit untuk melanjutkan.",
        );
      } else if (errorCode === "REGISTRATION_TEMPLATE_UNAVAILABLE") {
        await templates.refetch();
        setStep(3);
        setError("Template ini sudah tidak tersedia. Pilih tampilan lain.");
      } else
        setError(
          response?.status === 409
            ? "Email sudah terdaftar. Silakan masuk."
            : (response?.data?.message ?? "Pendaftaran gagal. Coba lagi."),
        );
      setToken(null);
      setTurnstileKey((k) => k + 1);
    } finally {
      setBusy(false);
      submitting.current = false;
    }
  }
  async function acceptFallback() {
    if (!promoFallback) return;
    if (google && google.expires <= Date.now()) {
      setStep(1);
      setError(
        "Kredensial Google kedaluwarsa. Hubungkan ulang Google; data perusahaan dan template tetap tersimpan.",
      );
      return;
    }
    setDraft((d) => ({ ...d, promo: promoFallback.promo_code }));
    setPromoInput(promoFallback.promo_code);
    setPromoFallback(null);
    setError("");
  }
  async function resend() {
    setBusy(true);
    setError(null);
    try {
      await resendVerification(sentTo || email);
      setResendNote("Email verifikasi terkirim. Cek kotak masuk atau spam.");
    } catch {
      setError("Email belum berhasil dikirim. Coba lagi beberapa menit lagi.");
    } finally {
      setBusy(false);
    }
  }
  function upload(file?: File) {
    if (!file) return;
    const message = logoError(file);
    if (message) {
      setError(message);
      return;
    }
    setError(null);
    setDraft((d) => ({ ...d, logo: file }));
  }
  const badge = (template: PublicTemplate) =>
    template.plans?.length ? template.plans.join(" / ") : "";
  return (
    <AuthFlow
      steps={STEPS}
      step={step}
      onStep={accountCreated ? undefined : goTo}
      width={accountCreated || step === 1 ? 490 : step === 2 ? 580 : step === 3 ? 1040 : 920}
    >
      {accountCreated ? (
        <section className="auth-card auth-stack">
          <h1>Cek email Anda</h1>
          <p className="auth-description">
            Klik tautan verifikasi yang dikirim ke {sentTo || "alamat email pendaftaran Anda"} untuk
            mengaktifkan akun. Pilihan website dan logo Anda tetap tersimpan.
          </p>
          {!sentTo ? (
            <Field label="Email pendaftaran" htmlFor="register-resend-email">
              <Input
                id="register-resend-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
          ) : null}
          {error ? (
            <p role="alert" className="auth-error">
              {error}
            </p>
          ) : null}
          {resendNote ? <p role="status">{resendNote}</p> : null}
          <Button className="auth-primary" disabled={busy || !email} onClick={() => void resend()}>
            Kirim ulang email
          </Button>
          <Link to="/login" className="auth-back">
            Sudah verifikasi? Masuk →
          </Link>
        </section>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (step < 4) goTo(step + 1);
            else void submit();
          }}
        >
          {step === 1 ? (
            <section className="auth-card">
              <h1>Buat akun pemilik</h1>
              <p className="auth-description">
                Trial gratis 1 bulan penuh · Tanpa kartu kredit · 0% potongan komisi.
              </p>
              <div className="mt-5">
                {GOOGLE_ENABLED ? (
                  <GoogleButton onCredential={handleGoogle} onError={handleGoogleError} />
                ) : (
                  <Button
                    block
                    disabled
                    className="auth-sso"
                    title="Google belum tersedia: konfigurasi Google Client ID belum diisi."
                  >
                    <IconGoogle size={16} />
                    Daftar Cepat dengan Google
                  </Button>
                )}
              </div>
              <div className="auth-divider">atau isi manual</div>
              {google ? (
                <p role="status" className="mb-4 auth-link">
                  Google terhubung · {email}{" "}
                  <button type="button" className="underline" onClick={() => setGoogle(null)}>
                    Ganti
                  </button>
                </p>
              ) : null}
              <div className="auth-stack">
                <Field label="Nama Lengkap" htmlFor="register-name" required>
                  <Input
                    id="register-name"
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Raka Pratama"
                  />
                </Field>
                <Field label="Email" htmlFor="register-email" required>
                  <Input
                    id="register-email"
                    required
                    type="email"
                    autoComplete="email"
                    readOnly={!!google}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@perusahaan.id"
                  />
                </Field>
                <Field
                  label="Nomor WhatsApp"
                  htmlFor="register-phone"
                  required
                  hint="Digunakan untuk notifikasi booking masuk & aktivasi akun."
                >
                  <div className="auth-phone">
                    <span>+62</span>
                    <Input
                      id="register-phone"
                      required
                      type="tel"
                      autoComplete="tel-national"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/[^\d -]/g, ""))}
                      placeholder="812-3456-7890"
                    />
                  </div>
                </Field>
                {!google ? (
                  <PasswordField value={password} onChange={setPassword} label="Kata Sandi" />
                ) : null}
                <Button type="submit" className="auth-primary" disabled={!hydrated || busy}>
                  Lanjutkan ke Profil Perusahaan →
                </Button>
              </div>
            </section>
          ) : null}
          {step === 2 ? (
            <section className="auth-card">
              <h1>Profil &amp; branding perusahaan</h1>
              <p className="auth-description">
                Lengkapi identitas bisnis untuk workspace & halaman booking Anda.
              </p>
              <div className="auth-stack mt-6">
                <Field label="Nama Perusahaan" htmlFor="register-company" required>
                  <Input
                    id="register-company"
                    required
                    maxLength={160}
                    value={draft.businessName}
                    onChange={(e) => {
                      const businessName = e.target.value;
                      setSlugServerError(null);
                      setError(null);
                      setDraft((d) => ({
                        ...d,
                        businessName,
                        slug: d.slugEdited ? d.slug : slugifyTenant(businessName),
                      }));
                    }}
                    placeholder="Contoh: Padel Kuningan"
                  />
                </Field>
                <SubdomainField
                  slug={draft.slug ?? ""}
                  businessName={draft.businessName}
                  slugEdited={!!draft.slugEdited}
                  state={slugCheck}
                  serverError={slugServerError}
                  onChange={(raw) => {
                    setSlugServerError(null);
                    setError(null);
                    setDraft((d) =>
                      raw === ""
                        ? { ...d, slug: "", slugEdited: false }
                        : { ...d, slug: raw.toLowerCase().replace(/\s+/g, "-"), slugEdited: true },
                    );
                  }}
                  onReset={() => {
                    setSlugServerError(null);
                    setError(null);
                    setDraft((d) => ({
                      ...d,
                      slug: slugifyTenant(d.businessName),
                      slugEdited: false,
                    }));
                  }}
                  onUseSuggestion={(suggestion) => {
                    setSlugServerError(null);
                    setError(null);
                    setDraft((d) => ({ ...d, slug: suggestion, slugEdited: true }));
                  }}
                />
                <fieldset>
                  <legend className="mb-1.5 text-[12px] font-semibold">Kategori Bisnis</legend>
                  <div className="flex flex-wrap gap-2">
                    {BUSINESS_CATEGORIES.map((c) => (
                      <button
                        type="button"
                        className="auth-category"
                        key={c.value}
                        aria-pressed={category.value === c.value}
                        onClick={() =>
                          setDraft((d) => ({ ...d, category: c.value, vertical: c.vertical }))
                        }
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend className="mb-1.5 text-[12px] font-semibold">
                    Zona Waktu Operasional
                  </legend>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {TIMEZONES.map((t, i) => (
                      <button
                        type="button"
                        className="auth-timezone"
                        key={t.value}
                        aria-pressed={timezone.value === t.value}
                        onClick={() => setDraft((d) => ({ ...d, timezone: t.value }))}
                      >
                        <div className="flex items-baseline gap-1.5">
                          <strong>{t.label}</strong>
                          <small>{t.hint}</small>
                          <span className="ml-auto">{timezone.value === t.value ? "●" : "○"}</span>
                        </div>
                        <p>{["Jawa & Sumatra", "Bali & Sulawesi", "Maluku & Papua"][i]}</p>
                      </button>
                    ))}
                  </div>
                </fieldset>
                <div>
                  <p className="mb-2 text-xs font-semibold">
                    Logo Perusahaan{" "}
                    <span className="font-normal auth-description">
                      Opsional · Bisa diisi nanti
                    </span>
                  </p>
                  <label
                    htmlFor="register-logo"
                    className="flex items-center gap-4 rounded-[18px] border border-dashed border-hairline p-5 cursor-pointer"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      upload(e.dataTransfer.files[0]);
                    }}
                  >
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-subtle">
                      {logoUrl ? (
                        <img
                          src={logoUrl}
                          className="h-full w-full object-cover"
                          alt="Logo perusahaan"
                        />
                      ) : (
                        (draft.businessName || "SS")
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((s) => s[0])
                          .join("")
                          .toUpperCase()
                      )}
                    </span>
                    <span>
                      <strong>Klik untuk unggah atau drag & drop</strong>
                      <small className="block mt-1 auth-description">
                        PNG, JPG, WebP · Maks. 2 MB
                      </small>
                    </span>
                    <input
                      id="register-logo"
                      className="sr-only"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => {
                        upload(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {draft.logo ? (
                    <button
                      type="button"
                      className="auth-link mt-2 text-xs"
                      onClick={() => setDraft((d) => ({ ...d, logo: undefined }))}
                    >
                      Hapus logo
                    </button>
                  ) : null}
                </div>
                <div className="flex items-center justify-between gap-3 pt-2">
                  <button type="button" className="auth-pill !py-3" onClick={() => goTo(1)}>
                    ← Kembali
                  </button>
                  <Button type="submit" className="auth-primary !w-auto">
                    Pilih Template Website →
                  </Button>
                </div>
              </div>
            </section>
          ) : null}
          {step === 3 ? (
            <section className="auth-card !p-5 sm:!p-7">
              <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <h1>Pilih template halaman publik</h1>
                  <p className="auth-description">
                    Klik ikon mata untuk melihat pratinjau langsung dengan nama{" "}
                    <strong>{draft.businessName || "perusahaan Anda"}</strong>.
                  </p>
                </div>
                <span className="auth-description shrink-0">6 gaya visual</span>
              </div>
              {templates.isPending ? (
                <LoadingState rows={3} />
              ) : templates.isError ? (
                <StatePanel
                  kind="error"
                  title="Katalog gagal dimuat"
                  description="Periksa koneksi lalu coba lagi."
                  role="alert"
                  action={
                    <Button type="button" onClick={() => void templates.refetch()}>
                      Coba lagi
                    </Button>
                  }
                />
              ) : !items.length ? (
                <StatePanel
                  kind="empty"
                  title="Template belum tersedia"
                  description="Saat ini belum ada template yang dapat dipilih. Silakan periksa kembali nanti."
                  action={
                    <Button type="button" onClick={() => void templates.refetch()}>
                      Muat ulang
                    </Button>
                  }
                />
              ) : (
                <div className="auth-template-grid">
                  {items.map((t) => (
                    <article
                      key={t.id}
                      className="auth-template"
                      data-selected={selected?.id === t.id}
                    >
                      <button
                        type="button"
                        className="block w-full text-left"
                        onClick={() => chooseTemplate(t)}
                        aria-label={`Pilih template ${t.title}`}
                      >
                        <TemplateThumbnail id={t.id} />
                        <div className="auth-template-info">
                          <div className="flex items-center justify-between gap-2">
                            <h2>{t.title}</h2>
                            {selected?.id === t.id ? (
                              <small className="auth-link text-[10.5px]">✓ Dipilih</small>
                            ) : t.id ===
                              {
                                "padel-sports": "sporty",
                                "pilates-yoga": "wellness",
                                klinik: "clinical",
                                "gym-fitness": "athletic",
                                "wellness-spa": "daun-raga",
                              }[category.value] ? (
                              <small className="text-[10px] auth-pill">Direkomendasikan</small>
                            ) : null}
                          </div>
                          <p>{t.description}</p>
                          <span className="flex flex-wrap gap-1.5">
                            {badge(t)
                              ? t.plans?.map((plan) => (
                                  <small className="auth-tier" key={plan}>
                                    {plan}
                                  </small>
                                ))
                              : null}
                          </span>
                        </div>
                      </button>
                      <button
                        type="button"
                        className="auth-preview-eye absolute grid place-items-center"
                        aria-label={`Pratinjau ${t.title}`}
                        onClick={() => setPreview(t)}
                      >
                        <IconEye size={16} />
                      </button>
                    </article>
                  ))}
                </div>
              )}
              <div className="mt-7 flex items-center justify-between gap-4">
                <button type="button" className="auth-back" onClick={() => goTo(2)}>
                  ← Kembali
                </button>
                <Button type="submit" className="auth-primary max-w-[300px]" disabled={!selected}>
                  Lanjutkan ke Aktivasi →
                </Button>
              </div>
            </section>
          ) : null}
          {step === 4 ? (
            <section>
              <div className="mb-6 text-center">
                <h1>Workspace Anda siap diaktifkan</h1>
                <p className="auth-description">
                  Periksa ringkasan, lalu mulai trial gratis SESIFY.
                </p>
              </div>
              <div className="auth-summary">
                <div className="auth-card">
                  <div className="flex items-center gap-3 mb-5">
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt="Logo perusahaan"
                        className="h-14 w-14 rounded-[14px] object-cover"
                      />
                    ) : null}
                    <div>
                      <h2 className="text-lg">{draft.businessName}</h2>
                      <p className="auth-description">{email}</p>
                    </div>
                    <button
                      type="button"
                      className="auth-link ml-auto text-xs"
                      onClick={() => goTo(2)}
                    >
                      Ubah
                    </button>
                  </div>
                  <dl>
                    {[
                      ["Kategori", category.label],
                      ["Zona waktu", `${timezone.label} · ${timezone.hint}`],
                      ["Template", selected?.title ?? "—"],
                      ["Website", websitePreviewUrl],
                    ].map(([label, value]) => (
                      <div className="auth-summary-row" key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <button type="button" className="auth-link text-xs mt-3" onClick={() => goTo(3)}>
                    Ganti template →
                  </button>
                  <div className="rounded-[16px] bg-subtle dark:bg-darkSubtle p-4 mt-5">
                    <h2>
                      {validatedPromo
                        ? `Trial gratis ${validatedPromo.trial_days} hari`
                        : "Memvalidasi trial…"}
                    </h2>
                    <p className="auth-description">
                      {validatedPromo?.promo_code ? `Kode ${validatedPromo.promo_code}. ` : ""}
                      {validatedPromo?.remaining_activations !== undefined
                        ? `Sisa ${validatedPromo.remaining_activations} aktivasi. `
                        : ""}
                      Manfaat dikonfirmasi saat aktivasi. Alamat booking ditetapkan setelah
                      aktivasi.
                    </p>
                  </div>
                </div>
                <div className="auth-card auth-stack">
                  <h2 className="text-lg">Aktivasi Workspace</h2>
                  <p className="auth-description">
                    Tanpa kartu kredit. Semua pengaturan dapat diubah nanti.
                  </p>
                  <details className="rounded-[16px] border border-hairline p-4">
                    <summary className="cursor-pointer font-bold">Punya kode promo?</summary>
                    <div className="flex gap-2 mt-3">
                      <label htmlFor="register-promo" className="sr-only">
                        Kode promo
                      </label>
                      <Input
                        id="register-promo"
                        value={promoInput}
                        placeholder="Kode promo"
                        onChange={(e) => {
                          setPromoInput(e.target.value.toUpperCase());
                          setValidatedPromo(null);
                        }}
                      />
                      <Button
                        type="button"
                        onClick={async () => {
                          setBusy(true);
                          setPromoNote("");
                          try {
                            const code = promoInput.trim().toUpperCase();
                            const promo = await validatePromo(code);
                            setDraft((d) => ({ ...d, promo: code }));
                            setValidatedPromo(promo);
                            setPromoNote(
                              `${promo.trial_days} hari trial; dikonfirmasi saat aktivasi.`,
                            );
                          } catch (err) {
                            const response = (
                              err as {
                                response?: { data?: { error_code?: string; message?: string } };
                              }
                            ).response?.data;
                            setPromoNote(
                              response?.error_code === "REGISTRATION_PROMO_NOT_SUPPORTED"
                                ? "SESIFY20 belum didukung untuk langganan."
                                : response?.error_code === "REGISTRATION_PROMO_INVALID"
                                  ? "Kode promo tidak valid."
                                  : (response?.message ?? "Validasi promo gagal."),
                            );
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        Terapkan
                      </Button>
                    </div>
                    {promoNote ? (
                      <p role="status" className="auth-description">
                        {promoNote}
                      </p>
                    ) : null}
                  </details>
                  {promoFallback && (
                    <div role="alert" className="auth-error">
                      Promo tidak lagi tersedia. Trial default {promoFallback.trial_days} hari
                      tersedia.
                      <Button type="button" onClick={() => void acceptFallback()}>
                        Lanjut dengan trial default
                      </Button>
                    </div>
                  )}
                  <label className="flex items-start gap-2.5 leading-relaxed">
                    <input
                      className="mt-1"
                      type="checkbox"
                      checked={agree}
                      onChange={(e) => setAgree(e.target.checked)}
                    />
                    <span>
                      Saya menyetujui{" "}
                      <a
                        href="https://sesify.id/terms"
                        target="_blank"
                        rel="noreferrer"
                        className="auth-link"
                      >
                        Syarat &amp; Ketentuan
                      </a>{" "}
                      serta{" "}
                      <a
                        href="https://sesify.id/privacy"
                        target="_blank"
                        rel="noreferrer"
                        className="auth-link"
                      >
                        Kebijakan Privasi
                      </a>{" "}
                      SESIFY.
                    </span>
                  </label>
                  <TurnstileWidget onToken={setToken} resetKey={turnstileKey} />
                  <Button
                    type="submit"
                    className="auth-primary"
                    loading={busy}
                    loadingLabel="Mengaktifkan workspace"
                    disabled={
                      !agree ||
                      !validatedPromo ||
                      promoInput.trim().toUpperCase() !== draft.promo ||
                      !!promoFallback
                    }
                  >
                    Aktifkan Workspace & Mulai Trial
                  </Button>
                  <button type="button" className="auth-back" onClick={() => goTo(3)}>
                    ← Kembali ke Pilih Template
                  </button>
                </div>
              </div>
            </section>
          ) : null}
          {error ? (
            <p role="alert" className="auth-error mt-4">
              {error}
            </p>
          ) : null}
          {storageUnavailable ? (
            <p role="status" className="auth-description text-center mt-4">
              Draft hanya tersedia selama tab ini terbuka.
            </p>
          ) : null}
        </form>
      )}
      <Dialog
        open={!!preview}
        onClose={() => setPreview(null)}
        title={`Pratinjau ${preview?.title ?? "website"}`}
        description="Konten contoh · booking aktif setelah setup selesai."
        size="xl"
      >
        {preview ? (
          <div className="auth-suite !min-h-0">
            <PreviewFrame
              template={preview}
              businessName={draft.businessName}
              vertical={draft.vertical}
              color={preview.primary_color}
              logo={draft.logo}
              mobile={false}
            />
            <div className="flex justify-between items-center gap-3 mt-4">
              <span className="auth-description">Pratinjau website bisnis Anda</span>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setPreview(null)}>
                  Tutup
                </Button>
                <Button
                  onClick={() => {
                    chooseTemplate(preview);
                    setPreview(null);
                  }}
                >
                  Gunakan Template Ini
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </Dialog>
    </AuthFlow>
  );
}
