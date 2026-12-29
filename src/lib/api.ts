import type { AxiosInstance, InternalAxiosRequestConfig } from "axios";
import axios from "axios";
import { getAuthSnapshot } from "@/lib/auth-snapshot";

const USE_MOCK = import.meta.env.VITE_USE_MOCK === "true";

export const API_URL =
  (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:3110";

const ACCESS_KEY = "sesify.access_token";
const REFRESH_KEY = "sesify.refresh_token";

export function getAccessToken(): string | null {
  return sessionStorage.getItem(ACCESS_KEY) ?? localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken(): string | null {
  return sessionStorage.getItem(REFRESH_KEY) ?? localStorage.getItem(REFRESH_KEY);
}

export function setRememberSession(remember: boolean): void {
  sessionStorage.setItem("sesify.remember_session", String(remember));
}

export function setTokens(access: string, refresh: string): void {
  const storage =
    sessionStorage.getItem("sesify.remember_session") === "false" ? sessionStorage : localStorage;
  clearTokens();
  storage.setItem(ACCESS_KEY, access);
  storage.setItem(REFRESH_KEY, refresh);
}

export function clearTokens(): void {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  sessionStorage.removeItem(ACCESS_KEY);
  sessionStorage.removeItem(REFRESH_KEY);
}

export const READ_ONLY_MESSAGE =
  "Masa demo habis — akun baca saja. Hubungi admin untuk mengaktifkan.";

const SAFE_METHODS = new Set(["get", "head", "options"]);

function attachAuth(client: AxiosInstance): void {
  client.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    const token = getAccessToken();
    if (token) config.headers.set("Authorization", `Bearer ${token}`);
    // Tenant suspended → tolak mutasi sebelum request (server juga 403).
    const user = getAuthSnapshot().user;
    const method = (config.method ?? "get").toLowerCase();
    if (
      user?.role !== "superadmin" &&
      user?.tenant_status === "suspended" &&
      !SAFE_METHODS.has(method) &&
      config.url?.startsWith("/api/tenant/v1")
    ) {
      const err = new Error(READ_ONLY_MESSAGE) as Error & { response?: unknown; status?: number };
      err.status = 403;
      err.response = {
        status: 403,
        data: { success: false, code: 403, message: READ_ONLY_MESSAGE },
      };
      return Promise.reject(err);
    }
    return config;
  });
}

// Mock bersifat OPT-IN dan dimuat lewat import() dinamis.
// Import statis membuat bundler ikut membawa seluruh modul mock ke produksi
// (terbukti: bundle produksi memuat "mock.local" dan "sesify.mock.session").
// Client dibuat sinkron dengan adapter default; adapter mock dipasang belakangan
// bila USE_MOCK=true. Tanpa mock, tidak ada satu byte pun modul mock di bundle.
export const api: AxiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 30_000,
  headers: { "Content-Type": "application/json" },
});

export const publicApi: AxiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 30_000,
  headers: { "Content-Type": "application/json" },
});

/** Selesai saat adapter mock (bila aktif) sudah terpasang. main.tsx menunggu ini
 *  sebelum render agar reload halaman tidak balapan dengan fetch /auth/me. */
export const mockReady: Promise<void> = USE_MOCK
  ? import("@/mock/adapter").then(({ mockAdapter }) => {
      api.defaults.adapter = mockAdapter;
      publicApi.defaults.adapter = mockAdapter;
    })
  : Promise.resolve();

attachAuth(api);

// API membungkus respons {success, code, data}. Buka envelope sekali di sini
// supaya semua halaman menerima payload mentah (array/objek data).
api.interceptors.response.use((res) => {
  const body = res.data as { data?: unknown; meta?: unknown } | null | undefined;
  if (body && typeof body === "object" && "data" in body) {
    if ("meta" in body && body.meta !== undefined) {
      (res as unknown as { meta?: unknown }).meta = body.meta;
    }
    res.data = (body as { data: unknown }).data;
  }
  return res;
});

let refreshing: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshing) {
    refreshing = (async () => {
      const refresh = getRefreshToken();
      if (!refresh) return null;
      try {
        const res = await publicApi.post("/api/public/v1/auth/refresh", { refresh_token: refresh });
        const pair = (
          res.data as { data?: { access_token?: string; refresh_token?: string } } | null
        )?.data;
        const access = pair?.access_token;
        const nextRefresh = pair?.refresh_token;
        if (access) {
          setTokens(access, nextRefresh ?? refresh);
          return access;
        }
        return null;
      } catch {
        clearTokens();
        return null;
      } finally {
        refreshing = null;
      }
    })();
  }
  return refreshing;
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error?.config;
    if (error?.response?.status === 401 && original && !original._retry) {
      original._retry = true;
      const next = await refreshAccessToken();
      if (next) {
        original.headers = original.headers ?? {};
        original.headers.Authorization = `Bearer ${next}`;
        return api(original);
      }
    }
    return Promise.reject(error);
  },
);
