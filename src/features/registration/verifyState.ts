export type VerifyErrorState = "invalid" | "used" | "failure" | "already" | "fallback" | "access";

export function classifyVerifyError(error: {
  status?: number;
  code?: string;
  message?: string;
}): VerifyErrorState {
  const { status, code, message } = error;
  if (status === 403) return "access";
  if (code === "REGISTRATION_PROMO_UNAVAILABLE") return "fallback";
  if (
    code === "EMAIL_VERIFICATION_USED" ||
    /already (been )?used|sudah dipakai/i.test(message ?? "")
  )
    return "used";
  if (status === 409) return "already";
  if (status === 400 || status === 404 || status === 410) return "invalid";
  return "failure";
}
