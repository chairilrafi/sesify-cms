import { api } from "@/lib/api";

export type Plan = "trial" | "basic" | "pro" | "business" | "enterprise";

export const PLANS: Plan[] = ["trial", "basic", "pro", "business", "enterprise"];

/** Plan yang bisa dipasang ke template (trial selalu boleh, tidak disimpan di `plans`). */
export const TEMPLATE_PLANS: Plan[] = ["basic", "pro", "business", "enterprise"];

export const PLAN_LABEL: Record<Plan, string> = {
  trial: "Trial",
  basic: "Basic",
  pro: "Pro",
  business: "Business",
  enterprise: "Enterprise",
};

export function planLabel(plan: string): string {
  return PLAN_LABEL[plan as Plan] ?? plan;
}

export interface TemplateConsole {
  id: string;
  title: string;
  description: string;
  thumbnail_url: string;
  thumbnail_is_default: boolean;
  plans: Plan[];
  sort_order: number;
  is_active: boolean;
}

export async function listTemplates(): Promise<TemplateConsole[]> {
  const res = await api.get("/api/console/v1/templates");
  const data = res.data as { items?: TemplateConsole[] } | TemplateConsole[] | null;
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export interface TemplateUpdate {
  title?: string;
  description?: string;
  plans?: Plan[];
  sort_order?: number;
  is_active?: boolean;
}

export async function updateTemplate(
  id: string,
  payload: TemplateUpdate,
): Promise<TemplateConsole> {
  const res = await api.put(`/api/console/v1/templates/${id}`, payload);
  return res.data as TemplateConsole;
}

export async function uploadTemplateThumbnail(id: string, file: File): Promise<TemplateConsole> {
  const body = new FormData();
  body.append("file", file);
  const res = await api.post(`/api/console/v1/templates/${id}/thumbnail`, body, {
    headers: { "Content-Type": undefined },
  });
  return res.data as TemplateConsole;
}
