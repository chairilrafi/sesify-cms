export type TrialPlanCode = "basic" | "pro" | "business";

export const BANK_OPTIONS = [
  { value: "BCA", label: "BCA" },
  { value: "Mandiri", label: "Mandiri" },
  { value: "BNI", label: "BNI" },
  { value: "BRI", label: "BRI" },
  { value: "Permata", label: "Permata" },
  { value: "BSI", label: "BSI" },
  { value: "CIMB Niaga", label: "CIMB Niaga" },
  { value: "Lainnya", label: "Bank lainnya" },
];

export const TRIAL_PLAN_OPTIONS: { value: TrialPlanCode; label: string }[] = [
  { value: "basic", label: "Basic" },
  { value: "pro", label: "Pro" },
  { value: "business", label: "Business" },
];
