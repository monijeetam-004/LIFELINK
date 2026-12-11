import { api, API_BASE_URL } from "./api";
import type { User } from "./types";

/* Launch checklist (Dec 2026): onboarding, privacy, data export, account
 * deletion, beta feedback, opt-in analytics and crash reports. Everything is
 * stored by LifeLink's own API -- no third-party tracker is loaded. */

export const APP_RELEASE: string = import.meta.env.VITE_APP_RELEASE ?? "dev";

// ---------------------------------------------------------------- account --

export const finishOnboarding = (outcome: "completed" | "skipped") =>
  api.post<User>("/account/onboarding", { outcome }).then((r) => r.data);

export const updatePrivacy = (body: { analytics_consent?: boolean; crash_reports_enabled?: boolean }) =>
  api.put<User>("/account/privacy", body).then((r) => r.data);

export interface DeletionStatus {
  can_delete: boolean;
  blockers: string[];
}

export const getDeletionStatus = () => api.get<DeletionStatus>("/account/deletion").then((r) => r.data);

export const deleteAccount = (password: string, confirmation: string) =>
  api.post("/account/delete", { password, confirmation });

/** Downloads the JSON export through the browser (keeps the session cookie). */
export async function downloadMyData(): Promise<void> {
  const res = await api.get<Blob>("/account/export", { responseType: "blob" });
  const disposition = String(res.headers["content-disposition"] ?? "");
  const match = /filename="([^"]+)"/.exec(disposition);
  const name = match?.[1] ?? `lifelink-my-data-${new Date().toISOString().slice(0, 10)}.json`;
  const url = URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// --------------------------------------------------------------- feedback --

export type FeedbackCategory = "BUG" | "IDEA" | "CONFUSING" | "OTHER";
export type FeedbackStatus = "NEW" | "TRIAGED" | "DONE" | "WONT_FIX";

export const FEEDBACK_CATEGORY_LABEL: Record<FeedbackCategory, string> = {
  BUG: "Something is broken",
  IDEA: "An idea or request",
  CONFUSING: "Something is confusing",
  OTHER: "Something else",
};

export const FEEDBACK_STATUS_LABEL: Record<FeedbackStatus, string> = {
  NEW: "New",
  TRIAGED: "Triaged",
  DONE: "Done",
  WONT_FIX: "Won't fix",
};

export interface Feedback {
  id: string;
  role: string;
  category: FeedbackCategory;
  message: string;
  path: string | null;
  is_beta: boolean;
  status: FeedbackStatus;
  admin_note: string | null;
  created_at: string;
  updated_at: string;
}

export const sendFeedback = (body: { category: FeedbackCategory; message: string; path?: string }) =>
  api.post<Feedback>("/feedback", body).then((r) => r.data);

export const listFeedback = (params: { status?: FeedbackStatus; beta_only?: boolean } = {}) =>
  api
    .get<{ items: Feedback[]; counts: Record<FeedbackStatus, number> }>("/admin/feedback", { params })
    .then((r) => r.data);

export const updateFeedback = (id: string, body: { status: FeedbackStatus; admin_note?: string | null }) =>
  api.patch<Feedback>(`/admin/feedback/${id}`, body).then((r) => r.data);

export const setBetaTester = (userId: string, isBeta: boolean) =>
  api
    .put<{ id: string; is_beta_tester: boolean }>(`/admin/users/${userId}/beta`, { is_beta_tester: isBeta })
    .then((r) => r.data);

// ------------------------------------------------------- crash reporting --

export interface ClientErrorReport {
  id: string;
  kind: string;
  message: string;
  stack: string | null;
  path: string | null;
  release: string | null;
  browser: string | null;
  occurrences: number;
  first_seen_at: string;
  last_seen_at: string;
  resolved_at: string | null;
}

export const listClientErrors = (includeResolved = false) =>
  api
    .get<ClientErrorReport[]>("/admin/client-errors", { params: { include_resolved: includeResolved } })
    .then((r) => r.data);

export const resolveClientError = (id: string) =>
  api.post<ClientErrorReport>(`/admin/client-errors/${id}/resolve`).then((r) => r.data);

export interface ProductAnalytics {
  days: number;
  total_events: number;
  events: { name: string; count: number }[];
  top_pages: { path: string; count: number }[];
  by_role: { role: string; count: number }[];
  onboarding_completion_rate: number | null;
  consented_users: number;
  beta_testers: number;
}

export const getProductAnalytics = (days = 30) =>
  api.get<ProductAnalytics>("/admin/product-analytics", { params: { days } }).then((r) => r.data);

/* ----------------------------------------------------------------------------
 * Client side of crash reporting and analytics.
 *
 * `configureTelemetry` is called by the auth layer whenever the signed-in
 * user changes, so the browser always follows the user's current choice.
 * Signed-out visitors: crash reports on (they contain no personal data and
 * the server scrubs them again), analytics off.
 * ------------------------------------------------------------------------- */

let crashReportsEnabled = true;
let analyticsEnabled = false;
let queue: { name: string; path: string }[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
const reportedThisSession = new Map<string, number>();
const MAX_REPORTS_PER_ERROR = 3;

export function configureTelemetry(user: User | null): void {
  crashReportsEnabled = user ? user.crash_reports_enabled !== false : true;
  const next = !!user && user.analytics_consent === true;
  if (!next) queue = [];
  analyticsEnabled = next;
}

export function isAnalyticsEnabled(): boolean {
  return analyticsEnabled;
}

export type ErrorKind = "render" | "uncaught" | "unhandledrejection" | "chunk_load";

export function reportError(kind: ErrorKind, error: unknown): void {
  if (!crashReportsEnabled || import.meta.env.MODE === "test") return;
  const err = error instanceof Error ? error : new Error(typeof error === "string" ? error : "Non-error thrown");
  const key = `${kind}:${err.message}`;
  const seen = reportedThisSession.get(key) ?? 0;
  if (seen >= MAX_REPORTS_PER_ERROR) return;
  reportedThisSession.set(key, seen + 1);
  const body = JSON.stringify({
    kind,
    message: err.message.slice(0, 2000),
    stack: err.stack?.slice(0, 8000) ?? null,
    path: window.location.pathname,
    release: APP_RELEASE,
  });
  // fetch + keepalive so a report still goes out if the page is unloading.
  void fetch(`${API_BASE_URL}/telemetry/errors`, {
    method: "POST",
    credentials: "include",
    keepalive: true,
    headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
    body,
  }).catch(() => undefined);
}

let handlersInstalled = false;

/** Global safety net for errors React's ErrorBoundary never sees. */
export function installGlobalErrorHandlers(): void {
  if (handlersInstalled || typeof window === "undefined") return;
  handlersInstalled = true;
  window.addEventListener("error", (e) => {
    // Resource load errors (a failed <img>) have no `error` object; skip them.
    if (!e.error) return;
    reportError("uncaught", e.error);
  });
  window.addEventListener("unhandledrejection", (e) => {
    const reason = e.reason;
    // Failed API calls are already shown to the user and logged by the API.
    if (reason && typeof reason === "object" && ("isAxiosError" in reason || "detail" in reason)) return;
    const message = reason instanceof Error ? reason.message : String(reason);
    const kind: ErrorKind = /dynamically imported module|Loading chunk/i.test(message)
      ? "chunk_load"
      : "unhandledrejection";
    reportError(kind, reason);
  });
}

function scheduleFlush(): void {
  if (flushTimer) return;
  flushTimer = setTimeout(flushEvents, 5000);
}

export function flushEvents(): void {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (!analyticsEnabled || queue.length === 0) return;
  const events = queue.splice(0, 50);
  void api.post("/telemetry/events", { events }).catch(() => undefined);
  if (queue.length) scheduleFlush();
}

/** Records an allow-listed product event, only for users who opted in. */
export function track(name: string, path: string = window.location.pathname): void {
  if (!analyticsEnabled || import.meta.env.MODE === "test") return;
  queue.push({ name, path });
  if (queue.length >= 20) flushEvents();
  else scheduleFlush();
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushEvents();
  });
}
