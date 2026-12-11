export type Role = "PATIENT" | "FAMILY" | "DONOR" | "HOSPITAL" | "ADMIN";

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  is_email_verified: boolean;
  is_active: boolean;
  /** null until the first-run checklist is finished or skipped. */
  onboarding_completed_at?: string | null;
  /** null = not asked yet, false = declined. Analytics are opt-in. */
  analytics_consent?: boolean | null;
  crash_reports_enabled?: boolean;
  is_beta_tester?: boolean;
}

export interface MessageResponse {
  message: string;
}
