import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import * as React from "react";
import { OtpInput, PasswordField } from "@/features/registration/AuthFields";
import {
  BUSINESS_CATEGORIES,
  isColor,
  isVertical,
  normalizeWhatsApp,
  type PublicTemplate,
  TEMPLATE_IDS,
  TIMEZONES,
} from "@/features/registration/model";
import { RegisterTemplateStep } from "@/features/registration/RegisterTemplateStep";
import {
  type SlugServerError,
  SubdomainField,
  slugifyTenant,
  useSlugAvailability,
} from "@/features/registration/SubdomainField";
import { AuthFlow } from "@/layout/AuthLayout";
import { publicApi } from "@/lib/api";
import { homeForRole, useAuth } from "@/lib/auth";
import { type BillingCycleParam, billingPortalPath } from "@/lib/post-auth";
import { Button } from "@/shared/Button";
import { FilterDropdown } from "@/shared/FilterDropdown";
import { GOOGLE_ENABLED, GoogleButton } from "@/shared/GoogleButton";
import { Field, Input } from "@/shared/Input";
import { IconGoogle } from "@/shared/icons";
import { TURNSTILE_ENABLED, TurnstileWidget } from "@/shared/TurnstileWidget";

const REG_GRANT_KEY = "sesify.reg_grant";
const SIX = ["sporty", "clinical", "wellness", "athletic", "daun-raga", "korta"];

type StoredGrant = { grant: string; email: string; expiresAt: number };
type Screen = "email" | "otp" | "personal" | "company" | "template";

function readStoredGrant(): StoredGrant | null {
  try {
    const raw = window.localStorage.getItem(REG_GRANT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredGrant>;
    if (
      typeof parsed.grant !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.expiresAt !== "number" ||
      parsed.expiresAt <= Date.now()
    ) {
      window.localStorage.removeItem(REG_GRANT_KEY);
      return null;
    }
    return { grant: parsed.grant, email: parsed.email, expiresAt: parsed.expiresAt };
  } catch {
    return null;
  }
}

function saveStoredGrant(data: StoredGrant | null) {
  try {
    if (!data) window.localStorage.removeItem(REG_GRANT_KEY);
    else window.localStorage.setItem(REG_GRANT_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
}

function apiErr(err: unknown): { code?: string; message: string; data?: Record<string, unknown> } {
  const resp = (
    err as {
      response?: {
        data?: { error_code?: string; message?: string; data?: Record<string, unknown> };
      };
    }
  )?.response?.data;
  return {
    code: resp?.error_code,
    message: resp?.message ?? "Permintaan gagal. Silakan coba lagi.",
    data: resp?.data,
  };
}

async function fetchTemplates(): Promise<PublicTemplate[]> {
  const res = await publicApi.get("/api/public/v1/templates");
  const items = (res.data as { data?: { items?: PublicTemplate[] } })?.data?.items;
  if (!Array.isArray(items)) return [];
  return items.filter(
    (item) =>
      TEMPLATE_IDS.includes(item.id) &&
      isColor(item.primary_color) &&
      typeof item.font === "string",
  );
}

function MailIconBadge() {
  return (
    <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-[14px] bg-tealTint text-tealDeep dark:bg-tealDeep/30 dark:text-mint">
      <svg
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75"
        />
      </svg>
    </div>
  );
}

export default function RegisterPage() {
  const { user, acceptTokens } = useAuth();
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as {
    vertical?: string;
    email?: string;
    plan?: string;
    cycle?: BillingCycleParam;
  };
  const planParam = search.plan?.trim().toLowerCase() ?? "";
  const cycleParam: BillingCycleParam | undefined =
    search.cycle === "annual" || search.cycle === "monthly" ? search.cycle : undefined;
  const portalSearch = React.useMemo(
    () => (planParam ? { plan: planParam, ...(cycleParam ? { cycle: cycleParam } : {}) } : {}),
    [planParam, cycleParam],
  );
  const loginNext = planParam
    ? billingPortalPath(planParam, cycleParam ?? "monthly")
    : "/billing/portal";

  const [screen, setScreen] = React.useState<Screen>("email");
  const [email, setEmail] = React.useState(search.email ?? "");
  const [challengeId, setChallengeId] = React.useState("");
  const [otpCode, setOtpCode] = React.useState("");
  const [cooldown, setCooldown] = React.useState(0);
  const [grant, setGrant] = React.useState<StoredGrant | null>(null);
  const [google, setGoogle] = React.useState<{ credential: string; expires: number } | null>(null);
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [businessName, setBusinessName] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [slugEdited, setSlugEdited] = React.useState(false);
  const [vertical] = React.useState(isVertical(search.vertical) ? search.vertical : "padel");
  const [category, setCategory] = React.useState("padel-sports");
  const [timezone, setTimezone] = React.useState("Asia/Jakarta");
  const [templateId, setTemplateId] = React.useState("");
  const [token, setToken] = React.useState<string | null>(null);
  const [turnstileKey, setTurnstileKey] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [emailTaken, setEmailTaken] = React.useState<string | null>(null);
  const [slugServerError, setSlugServerError] = React.useState<SlugServerError | null>(null);
  const completingRef = React.useRef(false);
  const googleAutoSentRef = React.useRef<string | null>(null);

  const templates = useQuery({ queryKey: ["registration-templates"], queryFn: fetchTemplates });
  const items = React.useMemo(
    () =>
      SIX.map((id) => templates.data?.find((t) => t.id === id)).filter(
        (t): t is PublicTemplate => !!t,
      ),
    [templates.data],
  );
  const selectedTemplate = items.find((t) => t.id === templateId) ?? items[0];

  React.useEffect(() => {
    const existing = readStoredGrant();
    if (existing) {
      setGrant(existing);
      setEmail(existing.email);
      setScreen("personal");
    }
  }, []);

  React.useEffect(() => {
    if (!user || completingRef.current) return;
    if (user.role === "owner" && user.tenant_status === "pending_payment") {
      void navigate({ to: "/billing/portal", search: portalSearch, replace: true });
      return;
    }
    void navigate({ to: homeForRole(user.role), replace: true });
  }, [user, navigate, portalSearch]);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  const slugCheck = useSlugAvailability({
    businessName,
    slug,
    enabled: screen === "company",
    paused: !!slugServerError,
  });

  function resetEmail() {
    saveStoredGrant(null);
    googleAutoSentRef.current = null;
    setGrant(null);
    setGoogle(null);
    setChallengeId("");
    setOtpCode("");
    setError(null);
    setEmailTaken(null);
    setScreen("email");
  }

  const sendOtpForEmail = React.useCallback(
    async (rawEmail: string) => {
      const cleaned = rawEmail.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleaned)) {
        setError("Masukkan alamat email yang valid.");
        return;
      }
      if (TURNSTILE_ENABLED && !token) {
        setError("Selesaikan verifikasi keamanan terlebih dahulu.");
        return;
      }
      setBusy(true);
      setError(null);
      setEmailTaken(null);
      try {
        const res = await publicApi.post("/api/public/v1/auth/register/otp/request", {
          email: cleaned,
          turnstile_token: token ?? "",
        });
        const data = (res.data as { data: { challenge_id: string; resend_after_seconds: number } })
          .data;
        setEmail(cleaned);
        setChallengeId(data.challenge_id);
        setCooldown(data.resend_after_seconds || 60);
        setOtpCode("");
        setScreen("otp");
      } catch (err) {
        const e2 = apiErr(err);
        if (e2.code === "EMAIL_TAKEN") setEmailTaken(cleaned);
        else setError(e2.message);
        setToken(null);
        setTurnstileKey((k) => k + 1);
      } finally {
        setBusy(false);
      }
    },
    [token],
  );

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    const code = otpCode.replace(/\D/g, "");
    if (code.length !== 6) {
      setError("Masukkan 6 digit kode verifikasi.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await publicApi.post("/api/public/v1/auth/register/otp/verify", {
        challenge_id: challengeId,
        code,
      });
      const data = (
        res.data as {
          data: { registration_grant: string; email: string; expires_in_minutes: number };
        }
      ).data;
      const saved: StoredGrant = {
        grant: data.registration_grant,
        email: data.email,
        expiresAt: Date.now() + (data.expires_in_minutes || 30) * 60_000,
      };
      saveStoredGrant(saved);
      setGrant(saved);
      setEmail(saved.email);
      setError(null);
      setScreen("personal");
    } catch (err) {
      setError(apiErr(err).message);
    } finally {
      setBusy(false);
    }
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
      saveStoredGrant(null);
      setGrant(null);
      setGoogle({ credential, expires: claims.exp * 1000 });
      setEmail(claims.email.trim().toLowerCase());
      if (claims.name) setName(claims.name);
      setError(null);
      setEmailTaken(null);
    } catch {
      setError("Kredensial Google tidak tersedia. Coba ulang.");
    }
  }, []);

  React.useEffect(() => {
    if (
      google &&
      screen === "email" &&
      (!TURNSTILE_ENABLED || token) &&
      googleAutoSentRef.current !== google.credential
    ) {
      googleAutoSentRef.current = google.credential;
      void sendOtpForEmail(email);
    }
  }, [google, screen, token, email, sendOtpForEmail]);

  function nextFromPersonal(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Nama lengkap wajib diisi.");
      return;
    }
    if (!/^\+62\d{8,13}$/.test(normalizeWhatsApp(phone))) {
      setError("Nomor WhatsApp belum valid (contoh: 812-3456-7890).");
      return;
    }
    if (password.length < 8) {
      setError("Kata sandi minimal 8 karakter.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Konfirmasi kata sandi tidak sama.");
      return;
    }
    setError(null);
    setScreen("company");
  }

  function nextFromCompany(e: React.FormEvent) {
    e.preventDefault();
    if (!businessName.trim()) {
      setError("Nama perusahaan / venue wajib diisi.");
      return;
    }
    if (slugServerError || slugCheck.status === "unavailable") {
      setError(slugServerError?.message ?? "Subdomain belum tersedia. Pilih yang lain.");
      return;
    }
    setError(null);
    setScreen("template");
  }

  async function completeRegistration() {
    setBusy(true);
    setError(null);
    setSlugServerError(null);
    completingRef.current = true;
    try {
      const res = await publicApi.post("/api/public/v1/auth/register/complete", {
        registration_grant: grant?.grant,
        ...(google ? { google_credential: google.credential } : {}),
        password,
        business_name: businessName.trim(),
        slug: slug.trim() || undefined,
        vertical,
        name: name.trim(),
        phone: normalizeWhatsApp(phone),
        timezone,
        business_category: category,
        turnstile_token: token ?? "",
        ...(selectedTemplate
          ? {
              website: {
                template_id: selectedTemplate.id,
                primary_color: selectedTemplate.primary_color,
              },
            }
          : {}),
      });
      const data = (
        res.data as { data: { tokens: { access_token: string; refresh_token: string } } }
      ).data;
      saveStoredGrant(null);
      setGrant(null);
      await acceptTokens(data.tokens);
      void navigate({ to: "/billing/portal", search: portalSearch, replace: true });
    } catch (err) {
      completingRef.current = false;
      const e2 = apiErr(err);
      if (e2.code === "INVALID_GRANT" || e2.code === "GRANT_EXPIRED") {
        resetEmail();
        setError(e2.message);
      } else if (e2.code === "EMAIL_TAKEN") {
        setEmailTaken(email.trim().toLowerCase());
        setError(e2.message);
      } else if (
        e2.code === "INVALID_SLUG" ||
        e2.code === "RESERVED_SLUG" ||
        e2.code === "SLUG_TAKEN"
      ) {
        setSlugServerError({
          slug: String(e2.data?.slug ?? slug),
          reason:
            e2.code === "INVALID_SLUG"
              ? "invalid"
              : e2.code === "RESERVED_SLUG"
                ? "reserved"
                : "taken",
          message: e2.message,
          suggestion: String(e2.data?.suggestion ?? ""),
        });
        setScreen("company");
      } else {
        setError(e2.message);
      }
      setToken(null);
      setTurnstileKey((k) => k + 1);
    } finally {
      setBusy(false);
    }
  }

  const flowWidth =
    screen === "template" ? 1180 : screen === "personal" || screen === "company" ? 620 : 500;

  return (
    <AuthFlow center={screen !== "template"} width={flowWidth}>
      <div key={screen} className="auth-screen-enter w-full">
        {screen === "email" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendOtpForEmail(email);
            }}
            className="auth-card auth-stack"
          >
            <div>
              <h1>Buat akun Sesify</h1>
              <p className="auth-description">
                Verifikasi email dulu untuk memulai. Setelah profil siap, lanjutkan pilih paket
                &amp; pembayaran.
              </p>
            </div>
            {GOOGLE_ENABLED ? (
              <>
                <GoogleButton onCredential={handleGoogle} onError={(msg) => setError(msg)} />
                <div className="auth-divider">atau dengan email</div>
              </>
            ) : (
              <Button block disabled className="auth-sso">
                <IconGoogle size={16} />
                Daftar dengan Google (belum aktif)
              </Button>
            )}
            {google ? (
              <p role="status" className="text-[12.5px] font-medium text-tealDeep dark:text-mint">
                Google terhubung ({email}). Selesaikan verifikasi keamanan untuk mengirim kode OTP.
              </p>
            ) : (
              <Field label="Email Pemilik" htmlFor="reg-email" required>
                <Input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailTaken) setEmailTaken(null);
                  }}
                  placeholder="owner@venue.id"
                />
              </Field>
            )}
            {emailTaken ? (
              <div
                role="alert"
                className="auth-error flex flex-wrap items-center justify-between gap-2"
              >
                <span>Email {emailTaken} sudah terdaftar.</span>
                <Link
                  to="/login"
                  search={{ email: emailTaken, next: loginNext }}
                  className="font-bold underline"
                >
                  Masuk →
                </Link>
              </div>
            ) : null}
            {error ? (
              <p role="alert" className="auth-error">
                {error}
              </p>
            ) : null}
            {TURNSTILE_ENABLED ? (
              <TurnstileWidget key={turnstileKey} onToken={(t) => setToken(t)} />
            ) : null}
            <Button
              type="submit"
              className="auth-primary"
              loading={busy}
              loadingLabel="Mengirim OTP"
            >
              Kirim Kode Verifikasi →
            </Button>
            <p className="text-center text-[12.5px] text-inkSecondary dark:text-darkSecondary">
              Sudah punya akun?{" "}
              <Link
                to="/login"
                search={{ next: loginNext }}
                className="font-semibold text-tealAccent hover:underline"
              >
                Masuk
              </Link>
            </p>
          </form>
        ) : null}

        {screen === "otp" ? (
          <div className="auth-card">
            <div className="mb-6">
              <MailIconBadge />
              <h1 className="text-[24px] font-extrabold tracking-[-0.025em]">Cek email Anda</h1>
              <p className="mt-1.5 text-[13px] leading-relaxed text-inkSecondary dark:text-darkSecondary">
                Kami telah mengirim kode 6 digit ke{" "}
                <strong className="text-inkPrimary dark:text-white">{email}</strong>.
                <button
                  type="button"
                  onClick={resetEmail}
                  className="ml-1 font-semibold text-tealDeep hover:underline dark:text-mint"
                >
                  Ubah email
                </button>
              </p>
            </div>
            {error ? (
              <div role="alert" className="auth-error mb-4">
                {error}
              </div>
            ) : null}
            <form onSubmit={(e) => void verifyOtp(e)} className="space-y-5" noValidate>
              <div>
                <p className="mb-2 text-[12px] font-semibold">Kode Verifikasi 6 Digit</p>
                <OtpInput value={otpCode} onChange={setOtpCode} disabled={busy} />
              </div>
              <Button
                type="submit"
                className="auth-primary"
                loading={busy}
                loadingLabel="Memverifikasi"
              >
                Verifikasi Kode →
              </Button>
            </form>
            <div className="mt-5 flex items-center justify-between gap-2 border-t border-hairline pt-4 text-[12px] text-inkSecondary dark:border-darkHairline">
              <span>Belum menerima email?</span>
              {cooldown > 0 ? (
                <span className="tabular-nums">
                  Kirim ulang dalam{" "}
                  <strong className="text-inkPrimary dark:text-white">{cooldown}</strong>d
                </span>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void sendOtpForEmail(email)}
                  className="font-bold text-tealDeep hover:underline dark:text-mint"
                >
                  Kirim Ulang Kode
                </button>
              )}
            </div>
          </div>
        ) : null}

        {screen === "personal" ? (
          <form onSubmit={nextFromPersonal} className="auth-card auth-stack">
            <div>
              <h1>Data pribadi pemilik</h1>
              <p className="auth-description">
                Email sudah terverifikasi. Lengkapi data akun Anda untuk melanjutkan.
              </p>
            </div>
            <Field label="Email Terverifikasi" htmlFor="reg-email-locked">
              <Input id="reg-email-locked" value={email} disabled readOnly />
            </Field>
            <Field label="Nama Lengkap" htmlFor="reg-name" required>
              <Input
                id="reg-name"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Raka Pratama"
              />
            </Field>
            <Field label="Nomor WhatsApp" htmlFor="reg-phone" required>
              <div className="auth-phone">
                <span>+62</span>
                <Input
                  id="reg-phone"
                  required
                  type="tel"
                  autoComplete="tel-national"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/[^\d -]/g, ""))}
                  placeholder="812-3456-7890"
                />
              </div>
            </Field>
            <PasswordField value={password} onChange={setPassword} label="Kata Sandi" />
            <PasswordField
              value={confirmPassword}
              onChange={setConfirmPassword}
              label="Konfirmasi Kata Sandi"
              meter={false}
            />
            {error ? (
              <p role="alert" className="auth-error">
                {error}
              </p>
            ) : null}
            <Button type="submit" className="auth-primary">
              Lanjutkan ke Profil Perusahaan →
            </Button>
          </form>
        ) : null}

        {screen === "company" ? (
          <form onSubmit={nextFromCompany} className="auth-card auth-stack">
            <div>
              <h1>Profil perusahaan</h1>
              <p className="auth-description">
                Atur identitas venue dan alamat website booking Anda.
              </p>
            </div>
            <Field label="Nama Perusahaan / Venue" htmlFor="reg-company" required>
              <Input
                id="reg-company"
                required
                maxLength={160}
                value={businessName}
                onChange={(e) => {
                  const v = e.target.value;
                  setBusinessName(v);
                  setSlugServerError(null);
                  if (!slugEdited) setSlug(slugifyTenant(v));
                }}
                placeholder="Contoh: Padel Kuningan"
              />
            </Field>
            <SubdomainField
              slug={slug}
              businessName={businessName}
              slugEdited={slugEdited}
              state={slugCheck}
              serverError={slugServerError}
              onChange={(raw) => {
                setSlugServerError(null);
                if (raw === "") {
                  setSlug("");
                  setSlugEdited(false);
                } else {
                  setSlug(raw.toLowerCase().replace(/\s+/g, "-"));
                  setSlugEdited(true);
                }
              }}
              onReset={() => {
                setSlugServerError(null);
                setSlugEdited(false);
                setSlug(slugifyTenant(businessName));
              }}
              onUseSuggestion={(suggestion) => {
                setSlugServerError(null);
                setSlugEdited(true);
                setSlug(suggestion);
              }}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Kategori Bisnis">
                <FilterDropdown
                  fullWidth
                  hideEmptyOption
                  ariaLabel="Pilih kategori bisnis"
                  placeholder="Pilih kategori"
                  value={category}
                  onChange={setCategory}
                  options={BUSINESS_CATEGORIES.map((c) => ({ value: c.value, label: c.label }))}
                />
              </Field>
              <Field label="Zona Waktu">
                <FilterDropdown
                  fullWidth
                  hideEmptyOption
                  ariaLabel="Pilih zona waktu"
                  placeholder="Pilih zona waktu"
                  value={timezone}
                  onChange={setTimezone}
                  options={TIMEZONES.map((z) => ({ value: z.value, label: z.label }))}
                />
              </Field>
            </div>
            {error ? (
              <p role="alert" className="auth-error">
                {error}
              </p>
            ) : null}
            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                className="auth-pill !py-3"
                onClick={() => setScreen("personal")}
              >
                ← Kembali
              </button>
              <Button type="submit" className="auth-primary !w-auto">
                Pilih Template Website →
              </Button>
            </div>
          </form>
        ) : null}

        {screen === "template" ? (
          <RegisterTemplateStep
            businessName={businessName}
            category={category}
            vertical={vertical}
            items={items}
            selectedId={selectedTemplate?.id ?? ""}
            isPending={templates.isPending}
            isError={templates.isError}
            busy={busy}
            error={error}
            onRetry={() => void templates.refetch()}
            onSelect={setTemplateId}
            onBack={() => setScreen("company")}
            onSubmit={() => void completeRegistration()}
          />
        ) : null}
      </div>
    </AuthFlow>
  );
}
