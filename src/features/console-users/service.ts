import { api } from "@/lib/api";
import type { BadgeTone } from "@/shared/Badge";
import type { FilterDropdownOption } from "@/shared/FilterDropdown";
import { IMAGE_TYPES } from "@/shared/ImageDropzone";

export type UserRole = "superadmin" | "owner" | "staff" | "customer";

export interface ConsoleUser {
  id: string;
  tenant_id: string | null;
  site_id?: string | null;
  role: UserRole | string;
  email: string;
  name: string | null;
  phone?: string | null;
  avatar_url?: string | null;
  is_active?: boolean;
  created_at?: string;
}

export interface TenantOption {
  id: string;
  name: string;
}

export interface ListConsoleUsersParams {
  tenantId?: string;
  role?: string;
  q?: string;
  page?: number;
  limit?: number;
  offset?: number;
}

export interface CreateConsoleUserPayload {
  email: string;
  password: string;
  name: string;
  phone?: string;
  role: UserRole;
  tenant_id?: string | null;
  site_id?: string | null;
  avatar_url?: string | null;
  is_active?: boolean;
}

export interface UpdateConsoleUserPayload {
  name?: string;
  phone?: string;
  role?: UserRole;
  tenant_id?: string;
  site_id?: string;
  is_active?: boolean;
  avatar_url?: string;
}

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export const ROLE_OPTIONS: FilterDropdownOption[] = [
  { value: "superadmin", label: "Superadmin", dotColor: "var(--status-danger-fg)" },
  { value: "owner", label: "Owner", dotColor: "var(--status-info-fg)" },
  { value: "staff", label: "Staff", dotColor: "var(--status-warn-fg)" },
  { value: "customer", label: "Customer", dotColor: "var(--status-neutral-fg)" },
];

export const STATUS_OPTIONS: FilterDropdownOption[] = [
  { value: "active", label: "Aktif", dotColor: "var(--status-ok-fg)" },
  { value: "inactive", label: "Nonaktif", dotColor: "var(--status-neutral-fg)" },
];

export function roleBadgeTone(role: string): BadgeTone {
  switch (role) {
    case "superadmin":
      return "danger";
    case "owner":
      return "info";
    case "staff":
      return "warn";
    default:
      return "neutral";
  }
}

export function statusBadgeTone(isActive?: boolean): BadgeTone {
  return isActive === false ? "neutral" : "ok";
}

export function roleRequiresTenant(role: string): boolean {
  return role === "owner" || role === "staff";
}

export function isUserRole(value: string): value is UserRole {
  return value === "superadmin" || value === "owner" || value === "staff" || value === "customer";
}

export function validateAvatarFile(file: File): string | null {
  if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return `Format ${file.type || "tidak dikenal"} tidak didukung. Pakai PNG, JPG, atau WebP.`;
  }
  if (file.size === 0) {
    return "Berkas kosong.";
  }
  if (file.size > MAX_AVATAR_BYTES) {
    return `Ukuran ${(file.size / 1024 / 1024).toFixed(1)} MB melebihi batas 2 MB.`;
  }
  return null;
}

export function getConsoleUserErrorMessage(err: unknown, fallback: string): string {
  const e = err as {
    response?: { status?: number; data?: { message?: unknown; error?: unknown } | string };
    message?: string;
  };
  const body = e?.response?.data;
  if (body && typeof body === "object") {
    for (const candidate of [body.message, body.error]) {
      if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
    }
  }
  if (typeof body === "string" && body.trim() && body.trim().length <= 200) {
    return body.trim();
  }
  if (e?.response?.status === 409) return "Email sudah terdaftar.";
  if (e?.response?.status === 413) return "Ukuran avatar melebihi batas 2 MB.";
  if (e?.response?.status === 415) return "Format file harus PNG, JPG, atau WebP.";
  if (e?.response?.status === 503) return "Layanan penyimpanan belum tersedia.";
  if (e?.response?.status) return `${fallback} (HTTP ${e.response.status}).`;
  if (e?.message) return e.message;
  return fallback;
}

export async function fetchConsoleUsers(params: ListConsoleUsersParams): Promise<ConsoleUser[]> {
  const qs = new URLSearchParams();
  if (params.tenantId) qs.set("tenant_id", params.tenantId);
  if (params.role) qs.set("role", params.role);
  if (params.q?.trim()) qs.set("q", params.q.trim());
  if (params.page !== undefined) qs.set("page", String(params.page));
  if (params.limit !== undefined) qs.set("limit", String(params.limit));
  if (params.offset !== undefined) qs.set("offset", String(params.offset));
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  const res = await api.get(`/api/console/v1/users${suffix}`);
  const payload = res.data as { items?: ConsoleUser[] } | ConsoleUser[] | null;
  return Array.isArray(payload) ? payload : (payload?.items ?? []);
}

export async function fetchConsoleTenants(): Promise<TenantOption[]> {
  const res = await api.get("/api/console/v1/tenants");
  const payload = res.data as { items?: TenantOption[] } | TenantOption[] | null;
  return Array.isArray(payload) ? payload : (payload?.items ?? []);
}

export async function createConsoleUser(payload: CreateConsoleUserPayload): Promise<ConsoleUser> {
  const res = await api.post("/api/console/v1/users", payload);
  return res.data as ConsoleUser;
}

export async function updateConsoleUser(
  id: string,
  payload: UpdateConsoleUserPayload,
): Promise<ConsoleUser> {
  const res = await api.put(`/api/console/v1/users/${id}`, payload);
  return res.data as ConsoleUser;
}

export async function deleteConsoleUser(id: string): Promise<void> {
  await api.delete(`/api/console/v1/users/${id}`);
}

export interface ConsoleUserFormState {
  email: string;
  password: string;
  name: string;
  phone: string;
  role: UserRole;
  tenantId: string;
  isActive: boolean;
  avatarUrl: string;
}

export type ConsoleUserFieldErrors = Partial<
  Record<"email" | "password" | "name" | "tenantId", string>
>;

export const EMPTY_CONSOLE_USER_FORM: ConsoleUserFormState = {
  email: "",
  password: "",
  name: "",
  phone: "",
  role: "staff",
  tenantId: "",
  isActive: true,
  avatarUrl: "",
};

export function initialConsoleUserForm(
  mode: "create" | "edit",
  user: ConsoleUser | null,
): ConsoleUserFormState {
  if (mode === "edit" && user) {
    return {
      email: user.email,
      password: "",
      name: user.name ?? "",
      phone: user.phone ?? "",
      role: isUserRole(user.role) ? user.role : "customer",
      tenantId: user.tenant_id ?? "",
      isActive: user.is_active !== false,
      avatarUrl: user.avatar_url ?? "",
    };
  }
  return EMPTY_CONSOLE_USER_FORM;
}

export function validateConsoleUserForm(
  form: ConsoleUserFormState,
  isEdit: boolean,
): ConsoleUserFieldErrors {
  const errors: ConsoleUserFieldErrors = {};
  if (!isEdit) {
    const email = form.email.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = "Masukkan alamat email yang valid.";
    }
    if (form.password.length < 8) {
      errors.password = "Password minimal 8 karakter.";
    }
  }
  if (!form.name.trim()) errors.name = "Nama wajib diisi.";
  if (roleRequiresTenant(form.role) && !form.tenantId) {
    errors.tenantId = "Tenant wajib dipilih untuk role owner dan staff.";
  }
  return errors;
}

export async function uploadConsoleUserAvatar(file: File): Promise<{ url: string }> {
  const body = new FormData();
  body.append("file", file);
  const res = await api.post("/api/console/v1/users/avatar", body, {
    headers: { "Content-Type": undefined },
  });
  const url = (res.data as { url?: string } | null)?.url;
  if (!url) {
    throw new Error("Server menerima berkas tetapi tidak mengembalikan URL avatar.");
  }
  return { url };
}
