import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { handleMock, parseMockBody } from "@/mock/handlers";

// Mock bersifat OPT-IN. Sebelumnya `?? "true"` membuat mock aktif secara default
// di setiap build yang tidak set env — termasuk produksi, sehingga CMS produksi
// menjawab dari data palsu tanpa ada yang menyadari.
export const USE_MOCK = import.meta.env.VITE_USE_MOCK === "true";

export const MOCK_LATENCY_MS = 220;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Adapter axios yang menjawab dari store mock, bukan jaringan.
 * Bentuk respons (`{success, code, data}`) sama dengan API asli sehingga
 * interceptor unwrap di `lib/api.ts` tetap bekerja tanpa perubahan.
 */
export const mockAdapter: AxiosAdapter = async (config) => {
  const method = (config.method ?? "get").toUpperCase();
  const base = config.baseURL ?? "";
  const url = `${base}${config.url ?? ""}`;
  const body = parseMockBody(config.data);

  await delay(MOCK_LATENCY_MS);

  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(config.params ?? {})) {
    if (value !== undefined && value !== null) query.set(key, String(value));
  }
  const fullUrl = query.toString() ? `${url}?${query.toString()}` : url;

  let result: ReturnType<typeof handleMock>;
  try {
    result = handleMock(method, fullUrl, body);
  } catch (err) {
    result = { status: 500, data: { success: false, message: String(err) } };
  }

  const response: AxiosResponse = {
    data: result.data,
    status: result.status,
    statusText: result.status >= 400 ? "Error" : "OK",
    headers: { "content-type": "application/json" },
    config: config as InternalAxiosRequestConfig,
  };

  if (result.status >= 400) {
    const error = Object.assign(new Error(`Mock ${result.status} ${method} ${url}`), {
      isAxiosError: true,
      config: config as InternalAxiosRequestConfig,
      response,
    });
    throw error;
  }

  return response;
};
