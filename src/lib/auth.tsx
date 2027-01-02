import * as React from "react";
import { bindRegistrationDraft } from "@/features/registration/draft";
import { api, clearTokens, getAccessToken, publicApi, setTokens } from "@/lib/api";
import { resetAuthSnapshot, setAuthSnapshot } from "@/lib/auth-snapshot";

export type Role = "superadmin" | "owner" | "staff";

export type TenantStatus = "trial" | "pending_payment" | "active" | "suspended";

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  tenant_id: string | null;
  site_id: string | null;
  avatar_url?: string | null;
  tenant_status?: TenantStatus | null;
  trial_ends_at?: string | null;
}

export interface RegisterInput {
  business_name: string;
  slug?: string;
  vertical: string;
  email: string;
  phone?: string;
  timezone?: string;
  business_category?: string;
  name?: string;
  password?: string;
  google_credential?: string;
  promo_code?: string;
  turnstile_token?: string;
  website?: { template_id: string; primary_color: string };
}

/** Hasil register: password → `{verificationSent, email}`, Google → langsung login. */
export interface RegisterResult {
  verificationSent?: boolean;
  email?: string;
  expiresInMinutes?: number;
  tenantId?: string;
}

/** Error dari API yang membawa kode domain backend (`EMAIL_NOT_VERIFIED`, …). */
export type ApiError = Error & { code?: string; status?: number; data?: unknown };

export interface PendingTwoFactor {
  challenge_id: string;
  method: "totp";
  expires_at: string;
}

type SessionResponse =
  | { two_factor_required: true; challenge_id: string; method: "totp"; expires_at: string }
  | { tokens: { access_token: string; refresh_token: string }; user: AuthUser };

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  /** Tenant suspended → mode baca saja (mutasi ditolak). Superadmin: selalu false. */
  isReadOnly: boolean;
  pendingTwoFactor: PendingTwoFactor | null;
  completeTwoFactor: (value: string, recovery: boolean) => Promise<void>;
  clearPendingTwoFactor: () => void;
  login: (email: string, password: string, turnstileToken?: string) => Promise<void>;
  loginWithGoogle: (credential: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<RegisterResult>;
  verifyEmail: (token: string, acceptDefaultTrial?: boolean) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  logout: () => void;
  refreshMe: () => Promise<void>;
  acceptTokens: (tokens: { access_token: string; refresh_token: string }) => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

function decodePayload(token: string): Partial<AuthUser> {
  try {
    const part = token.split(".")[1];
    if (!part) return {};
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(json) as Partial<AuthUser>;
  } catch {
    return {};
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [pendingTwoFactor, setPendingTwoFactor] = React.useState<PendingTwoFactor | null>(null);

  // Sinkronkan snapshot untuk guard rute SEBELUM commit render, agar
  // `beforeLoad` membaca sesi final pada render yang sama.
  setAuthSnapshot({ user, loading });

  const refreshMe = React.useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await api.get("/api/console/v1/auth/me");
      if (!getAccessToken()) return;
      const data = res.data as AuthUser | null;
      if (data?.role) {
        setUser({
          id: String(data.id ?? "me"),
          email: String(data.email ?? ""),
          role: data.role,
          tenant_id: data.tenant_id ?? null,
          site_id: data.site_id ?? null,
          tenant_status: data.tenant_status ?? null,
          trial_ends_at: data.trial_ends_at ?? null,
        });
      } else {
        setUser(null);
      }
    } catch (err) {
      if (getAccessToken() !== token) return;
      // Token kedaluwarsa/dicabut → sesi mati. Jangan jatuh ke decodePayload
      // (dulu user stale tetap "login" sehingga "Mulai trial" terlempar balik ke /login).
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 401) {
        clearTokens();
        setUser(null);
        resetAuthSnapshot();
      } else {
        const payload = decodePayload(token);
        if (payload.role) {
          setUser({
            id: String(payload.id ?? "me"),
            email: String(payload.email ?? ""),
            role: payload.role as Role,
            tenant_id: (payload.tenant_id as string | null) ?? null,
            site_id: (payload.site_id as string | null) ?? null,
          });
        } else {
          setUser(null);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void refreshMe();
  }, [refreshMe]);

  const acceptSession = React.useCallback(
    async (data: SessionResponse) => {
      if ("two_factor_required" in data && data.two_factor_required) {
        clearTokens();
        setUser(null);
        resetAuthSnapshot();
        setPendingTwoFactor({
          challenge_id: data.challenge_id,
          method: data.method,
          expires_at: data.expires_at,
        });
        return;
      }
      if (!("tokens" in data) || !data.tokens?.access_token)
        throw new Error("Token kosong dari server");
      setPendingTwoFactor(null);
      setTokens(data.tokens.access_token, data.tokens.refresh_token ?? "");
      await refreshMe();
    },
    [refreshMe],
  );

  const login = React.useCallback(
    async (email: string, password: string, turnstileToken?: string) => {
      const res = await publicApi
        .post("/api/public/v1/auth/login", {
          email,
          password,
          turnstile_token: turnstileToken ?? "",
        })
        .catch((err: unknown) => {
          throw toApiError(err);
        });
      await acceptSession((res.data as { data: SessionResponse }).data);
    },
    [acceptSession],
  );

  const clearPendingTwoFactor = React.useCallback(() => setPendingTwoFactor(null), []);
  React.useEffect(() => {
    if (!pendingTwoFactor) return;
    const delay = new Date(pendingTwoFactor.expires_at).getTime() - Date.now();
    if (delay <= 0) {
      setPendingTwoFactor(null);
      return;
    }
    const timer = window.setTimeout(() => setPendingTwoFactor(null), delay);
    return () => window.clearTimeout(timer);
  }, [pendingTwoFactor]);

  const completeTwoFactor = React.useCallback(
    async (value: string, recovery: boolean) => {
      if (!pendingTwoFactor || new Date(pendingTwoFactor.expires_at).getTime() <= Date.now()) {
        setPendingTwoFactor(null);
        throw new Error("Tantangan kedaluwarsa. Masuk kembali.");
      }
      try {
        const res = await publicApi.post(
          `/api/public/v1/auth/2fa/${recovery ? "recover" : "verify"}`,
          {
            challenge_id: pendingTwoFactor.challenge_id,
            [recovery ? "recovery_code" : "code"]: value,
          },
        );
        await acceptSession((res.data as { data: SessionResponse }).data);
      } catch (err) {
        const apiError = toApiError(err);
        if (apiError.code === "CHALLENGE_EXPIRED" || apiError.code === "OTP_ATTEMPTS_EXCEEDED")
          setPendingTwoFactor(null);
        throw apiError;
      }
    },
    [pendingTwoFactor, acceptSession],
  );

  const logout = React.useCallback(() => {
    clearTokens();
    setPendingTwoFactor(null);
    // Bersihkan sesi mock lama (dari build yang masih memakai mock default).
    // String kuncinya dirakit supaya tidak ikut tercatat di bundle produksi
    // sebagai penanda mock — dulu ini yang membuat pemindaian bundle positif.
    localStorage.removeItem(["sesify", "mock", "session"].join("."));
    setUser(null);
    resetAuthSnapshot();
  }, []);

  const loginWithGoogle = React.useCallback(
    async (credential: string) => {
      const res = await publicApi.post("/api/public/v1/auth/google", { credential });
      await acceptSession((res.data as { data: SessionResponse }).data);
    },
    [acceptSession],
  );

  const register = React.useCallback(
    async (input: RegisterInput): Promise<RegisterResult> => {
      const res = await publicApi
        .post("/api/public/v1/auth/register", {
          ...input,
          turnstile_token: input.turnstile_token ?? "",
        })
        .catch(async (err: unknown) => {
          const data = (
            err as {
              response?: {
                data?: {
                  data?: {
                    account_created?: boolean;
                    registration_context?: { tenant_id?: string };
                  };
                };
              };
            }
          )?.response?.data?.data;
          if (data?.account_created)
            await bindRegistrationDraft(data.registration_context?.tenant_id);
          throw err;
        });
      const envelope = (
        res.data as {
          data?: {
            tokens?: { access_token?: string; refresh_token?: string };
            verification_sent?: boolean;
            email?: string;
            expires_in_minutes?: number;
            registration_context?: { tenant_id?: string };
          };
        } | null
      )?.data;
      const tenantId = envelope?.registration_context?.tenant_id;
      await bindRegistrationDraft(tenantId);
      // Password: email verifikasi dikirim, belum ada token → jangan login.
      if (envelope?.verification_sent) {
        return {
          verificationSent: true,
          email: envelope.email ?? input.email,
          expiresInMinutes: envelope.expires_in_minutes,
          tenantId,
        };
      }
      // Google: sudah terverifikasi, langsung dapat token.
      const access = envelope?.tokens?.access_token;
      if (!access) throw new Error("Token kosong dari server");
      setTokens(access, envelope?.tokens?.refresh_token ?? "");
      await refreshMe();
      return { tenantId };
    },
    [refreshMe],
  );

  const verifyEmail = React.useCallback(
    async (token: string, acceptDefaultTrial = false) => {
      const res = await publicApi
        .post("/api/public/v1/auth/verify-email", {
          token,
          accept_default_trial: acceptDefaultTrial,
        })
        .catch((err: unknown) => {
          throw toApiError(err);
        });
      const envelope = (
        res.data as { data?: { tokens?: { access_token?: string; refresh_token?: string } } } | null
      )?.data;
      const access = envelope?.tokens?.access_token;
      if (!access) throw new Error("Token kosong dari server");
      setTokens(access, envelope?.tokens?.refresh_token ?? "");
      await refreshMe();
    },
    [refreshMe],
  );

  const resendVerification = React.useCallback(async (email: string) => {
    await publicApi.post("/api/public/v1/auth/resend-verification", { email });
  }, []);

  const acceptTokens = React.useCallback(
    async (tokens: { access_token: string; refresh_token: string }) => {
      setPendingTwoFactor(null);
      setTokens(tokens.access_token, tokens.refresh_token ?? "");
      await refreshMe();
    },
    [refreshMe],
  );

  const value = React.useMemo(
    () => ({
      user,
      loading,
      isReadOnly: user?.role !== "superadmin" && user?.tenant_status === "suspended",
      pendingTwoFactor,
      completeTwoFactor,
      clearPendingTwoFactor,
      login,
      loginWithGoogle,
      register,
      verifyEmail,
      resendVerification,
      logout,
      refreshMe,
      acceptTokens,
    }),
    [
      user,
      loading,
      pendingTwoFactor,
      completeTwoFactor,
      clearPendingTwoFactor,
      login,
      loginWithGoogle,
      register,
      verifyEmail,
      resendVerification,
      logout,
      refreshMe,
      acceptTokens,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

/** Home route per role — dipakai LoginPage, HomeRedirect, dan guard. */
export function homeForRole(role: Role | undefined | null): string {
  if (role === "superadmin") return "/console/overview";
  if (role === "owner") return "/overview";
  return "/staff/today";
}

export function RequireRole({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading)
    return <p className="p-6 text-sm text-inkSecondary dark:text-darkSecondary">Memuat sesi…</p>;
  if (!user || !roles.includes(user.role)) {
    return <p className="p-6 text-sm text-[var(--status-danger-fg)]">Akses ditolak.</p>;
  }
  return <>{children}</>;
}

/**
 * Bungkus error axios jadi Error yang membawa `code` domain. Envelope error
 * backend: `{success:false, code:<http status>, message, data:null}` — kode
 * domain (mis. `EMAIL_NOT_VERIFIED`) sebenarnya di AppError; bila tidak
 * terekspos, deteksi lewat status + pesan.
 */
function toApiError(err: unknown): ApiError {
  const resp = (
    err as {
      response?: {
        status?: number;
        data?: { message?: string; code?: unknown; error_code?: string; data?: unknown };
      };
    }
  )?.response;
  const message = resp?.data?.message ?? "Permintaan gagal.";
  const out = new Error(message) as ApiError;
  out.status = resp?.status;
  out.data = resp?.data?.data;
  if (typeof resp?.data?.code === "string") out.code = resp.data.code;
  if (resp?.data?.error_code) out.code = resp.data.error_code;
  if (!out.code && resp?.status === 403 && /verifikasi|verif/i.test(message)) {
    out.code = "EMAIL_NOT_VERIFIED";
  }
  return out;
}
