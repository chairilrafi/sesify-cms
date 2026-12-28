import { api } from "@/lib/api";

export interface InstructorRecord {
  id: string;
  tenant_id: string;
  site_id?: string | null;
  name: string;
  specialty: string;
  bio: string;
  photo_url: string;
  phone: string;
  email: string;
  certifications: string[];
  socials: Record<string, string>;
  availability: Record<string, unknown>;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface InstructorPayload {
  site_id?: string | null;
  name: string;
  specialty: string;
  bio: string;
  photo_url: string;
  phone: string;
  email: string;
  certifications: string[];
  socials: Record<string, string>;
  availability?: Record<string, unknown>;
  is_active: boolean;
}

export async function listInstructors(): Promise<InstructorRecord[]> {
  const res = await api.get("/api/tenant/v1/instructors");
  const data = res.data as { items?: InstructorRecord[] } | InstructorRecord[] | null;
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createInstructor(payload: InstructorPayload): Promise<InstructorRecord> {
  const res = await api.post("/api/tenant/v1/instructors", payload);
  return res.data as InstructorRecord;
}

export async function updateInstructor(
  id: string,
  payload: InstructorPayload,
): Promise<InstructorRecord> {
  const res = await api.put(`/api/tenant/v1/instructors/${id}`, payload);
  return res.data as InstructorRecord;
}

export async function deactivateInstructor(id: string): Promise<void> {
  await api.delete(`/api/tenant/v1/instructors/${id}`);
}

export async function setSlotSubstitute(
  slotId: string,
  substituteInstructorId: string,
  reason: string,
): Promise<void> {
  await api.post(`/api/tenant/v1/instructors/slots/${slotId}/substitute`, {
    substitute_instructor_id: substituteInstructorId,
    reason,
  });
}
