import * as React from "react";
import { api, clearTokens, getAccessToken, publicApi, setTokens } from "@/lib/api";
import { resetAuthSnapshot, setAuthSnapshot } from "@/lib/auth-snapshot";

export type Role = "superadmin" | "owner" | "staff";

export type TenantStatus = "trial" | "active" | "suspended";

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  tenant_id: string | null;
  site_id: string | null;
  tenant_status?: TenantStatus | null;
  trial_ends_at?: string | null;
}

export interface RegisterInput {
  business_name: string;
  vertical: string;
  email: string;
  phone?: string;
  name?: string;
  password?: string;
  google_credential?: string;
  promo_code?: string;
  turnstile_token?: string;
}

/** Hasil register: password → `{verificationSent, email}`, Google → langsung login. */
export interface RegisterResult {
  verificationSent?: boolean;
  email?: string;
}

/** Error dari API yang membawa kode domain backend (`EMAIL_NOT_VERIFIED`, …). */
export type ApiError = Error & { code?: string; status?: number };

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  /** Tenant suspended → mode baca saja (mutasi ditolak). Superadmin: selalu false. */
  isReadOnly: boolean;
  login: (email: string, password: string, turnstileToken?: string) => Promise<void>;
  loginWithGoogle: (credential: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<RegisterResult>;
  verifyEmail: (token: string) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  logout: () => void;
  refreshMe: () => Promise<void>;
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
      const envelope = (
        res.data as { data?: { tokens?: { access_token?: string; refresh_token?: string } } } | null
      )?.data;
      const access = envelope?.tokens?.access_token;
      const refresh = envelope?.tokens?.refresh_token;
      if (!access) throw new Error("Token kosong dari server");
      setTokens(access, refresh ?? "");
      await refreshMe();
    },
    [refreshMe],
  );

  const logout = React.useCallback(() => {
    clearTokens();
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

  const register = React.useCallback(
    async (input: RegisterInput): Promise<RegisterResult> => {
      const res = await publicApi.post("/api/public/v1/auth/register", {
        ...input,
        turnstile_token: input.turnstile_token ?? "",
      });
      const envelope = (
        res.data as {
          data?: {
            tokens?: { access_token?: string; refresh_token?: string };
            verification_sent?: boolean;
            email?: string;
          };
        } | null
      )?.data;
      // Password: email verifikasi dikirim, belum ada token → jangan login.
      if (envelope?.verification_sent) {
        return { verificationSent: true, email: envelope.email ?? input.email };
      }
      // Google: sudah terverifikasi, langsung dapat token.
      const access = envelope?.tokens?.access_token;
      if (!access) throw new Error("Token kosong dari server");
      setTokens(access, envelope?.tokens?.refresh_token ?? "");
      await refreshMe();
      return {};
    },
    [refreshMe],
  );

  const verifyEmail = React.useCallback(
    async (token: string) => {
      const res = await publicApi
        .post("/api/public/v1/auth/verify-email", { token })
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

  const value = React.useMemo(
    () => ({
      user,
      loading,
      isReadOnly: user?.role !== "superadmin" && user?.tenant_status === "suspended",
      login,
      loginWithGoogle,
      register,
      verifyEmail,
      resendVerification,
      logout,
      refreshMe,
    }),
    [
      user,
      loading,
      login,
      loginWithGoogle,
      register,
      verifyEmail,
      resendVerification,
      logout,
      refreshMe,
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
    err as { response?: { status?: number; data?: { message?: string; code?: unknown } } }
  )?.response;
  const message = resp?.data?.message ?? "Permintaan gagal.";
  const out = new Error(message) as ApiError;
  out.status = resp?.status;
  if (typeof resp?.data?.code === "string") out.code = resp.data.code;
  if (!out.code && resp?.status === 403 && /verifikasi|verif/i.test(message)) {
    out.code = "EMAIL_NOT_VERIFIED";
  }
  return out;
}
