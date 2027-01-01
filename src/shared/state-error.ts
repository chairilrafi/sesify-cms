import type { StateArtworkKind } from "@/shared/StateArtwork";

export interface RequestErrorState {
  kind: StateArtworkKind;
  title: string;
  description: string;
  retryAllowed: boolean;
  retryAt?: number;
}

/** Classify only explicit server signals; never expose raw server messages. */
export function classifyRequestError(
  error: unknown,
  online = typeof navigator === "undefined" || navigator.onLine,
  now = Date.now(),
): RequestErrorState {
  const value = (error && typeof error === "object" ? error : {}) as {
    isAxiosError?: boolean;
    code?: unknown;
    status?: unknown;
    response?: {
      status?: unknown;
      data?: { error_code?: unknown; data?: { retry_after_seconds?: unknown } };
      headers?: Record<string, unknown> & { get?: (name: string) => unknown };
    };
  };
  const response = value.response;
  const status = response?.status ?? value.status;
  const code = response?.data?.error_code;
  if (!online && !response && value.isAxiosError === true && value.code !== "ERR_CANCELED") {
    return {
      kind: "offline",
      title: "Tidak ada koneksi",
      description: "Periksa koneksi internet Anda dan coba lagi.",
      retryAllowed: true,
    };
  }
  if (status === 401) {
    return {
      kind: "expired",
      title: "Sesi berakhir",
      description: "Silakan masuk kembali untuk melanjutkan.",
      retryAllowed: false,
    };
  }
  if (status === 403) {
    return code === "TENANT_SUSPENDED"
      ? {
          kind: "access",
          title: "Akun dalam mode baca saja",
          description: "Masa demo berakhir. Hubungi admin untuk mengaktifkan kembali.",
          retryAllowed: false,
        }
      : {
          kind: "access",
          title: "Akses dibatasi",
          description: "Akun Anda tidak memiliki akses ke bagian ini.",
          retryAllowed: false,
        };
  }
  if (status === 404) {
    return {
      kind: "missing",
      title: "Data tidak ditemukan",
      description: "Data mungkin sudah dipindahkan atau tidak tersedia.",
      retryAllowed: false,
    };
  }
  if (status === 429) {
    const headers = response?.headers;
    const raw =
      headers?.get?.("retry-after") ??
      headers?.["retry-after"] ??
      headers?.["Retry-After"] ??
      response?.data?.data?.retry_after_seconds;
    let retryAt: number | undefined;
    if (
      (typeof raw === "number" && Number.isFinite(raw) && raw >= 0) ||
      (typeof raw === "string" && /^\d+$/.test(raw.trim()))
    ) {
      const target = now + Number(raw) * 1000;
      if (Number.isFinite(target)) retryAt = target;
    } else if (typeof raw === "string") {
      const target = Date.parse(raw);
      if (Number.isFinite(target) && target > now) retryAt = target;
    }
    return {
      kind: "limit",
      title: "Terlalu banyak permintaan",
      description: "Tunggu sebentar sebelum mencoba kembali.",
      retryAllowed: true,
      retryAt,
    };
  }
  return {
    kind: "error",
    title: "Gagal memuat data",
    description: "Data belum dapat ditampilkan. Silakan coba lagi.",
    retryAllowed: true,
  };
}
