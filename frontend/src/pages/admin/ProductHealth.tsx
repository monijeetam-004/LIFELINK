import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";

import { EmptyState, ErrorState, LoadingState } from "../../components/ui/states";
import { toApiError } from "../../lib/api";
import {
  FEEDBACK_CATEGORY_LABEL,
  FEEDBACK_STATUS_LABEL,
  getProductAnalytics,
  listClientErrors,
  listFeedback,
  resolveClientError,
  updateFeedback,
  type Feedback,
  type FeedbackStatus,
} from "../../lib/product";
import { ROLE_LABEL } from "../../lib/roles";
import type { Role } from "../../lib/types";
import AdminChrome from "./AdminChrome";

/**
 * Admin → Product health (launch checklist items 14, 15 and 20): the beta
 * feedback inbox, grouped crash reports and opt-in usage numbers, all from
 * LifeLink's own database.
 */

const STATUSES = Object.keys(FEEDBACK_STATUS_LABEL) as FeedbackStatus[];

function fmt(iso: string) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-border-subtle bg-surface p-4">
      <p className="font-label-md text-label-md text-on-surface-variant">{label}</p>
      <p className="font-headline-md text-headline-md text-on-surface mt-1 tabular-nums">{value}</p>
      {hint && <p className="text-[12px] text-on-surface-variant mt-1">{hint}</p>}
    </div>
  );
}

function FeedbackCard({ item }: { item: Feedback }) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<FeedbackStatus>(item.status);
  const [note, setNote] = useState(item.admin_note ?? "");
  const save = useMutation({
    mutationFn: () => updateFeedback(item.id, { status, admin_note: note.trim() || null }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "feedback"] }),
  });
  const dirty = status !== item.status || (note.trim() || null) !== (item.admin_note ?? null);
  return (
    <li className="rounded-lg border border-border-subtle bg-surface p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-[12px] text-on-surface-variant">
        <span className="rounded-sm border border-outline-variant px-1.5 py-0.5 font-semibold text-on-surface">
          {FEEDBACK_CATEGORY_LABEL[item.category]}
        </span>
        <span>{ROLE_LABEL[item.role as Role] ?? item.role}</span>
        {item.is_beta && <span className="rounded-sm bg-secondary-fixed px-1.5 py-0.5 text-on-surface">Beta tester</span>}
        {item.path && <span className="font-mono">{item.path}</span>}
        <span>· {fmt(item.created_at)}</span>
      </div>
      <p className="text-body-md text-on-surface whitespace-pre-wrap break-words">{item.message}</p>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="flex flex-col gap-1 text-body-sm">
          Status
          <select
            className="rounded-lg border border-border-subtle bg-surface-container-lowest px-3 py-2"
            value={status}
            onChange={(e) => setStatus(e.target.value as FeedbackStatus)}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {FEEDBACK_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-1 flex-col gap-1 text-body-sm">
          Internal note
          <input
            className="rounded-lg border border-border-subtle bg-surface-container-lowest px-3 py-2"
            value={note}
            maxLength={1000}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional, only admins see this"
          />
        </label>
        <button
          type="button"
          disabled={!dirty || save.isPending}
          onClick={() => save.mutate()}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-label-md font-label-md text-on-primary disabled:opacity-50"
        >
          {save.isPending && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}
          Save
        </button>
      </div>
      {save.isError && (
        <p role="alert" className="text-error text-body-sm">
          {toApiError(save.error).detail}
        </p>
      )}
      {status !== item.status && status !== "NEW" && (
        <p className="text-[12px] text-on-surface-variant">Saving will notify the person who sent this.</p>
      )}
    </li>
  );
}

function FeedbackInbox() {
  const [filter, setFilter] = useState<FeedbackStatus | "ALL">("NEW");
  const [betaOnly, setBetaOnly] = useState(false);
  const q = useQuery({
    queryKey: ["admin", "feedback", filter, betaOnly],
    queryFn: () => listFeedback({ ...(filter !== "ALL" ? { status: filter } : {}), beta_only: betaOnly }),
  });
  return (
    <section aria-labelledby="fb-title" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="fb-title" className="font-title-lg text-title-lg text-on-surface">
          Feedback inbox
        </h2>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter feedback">
          {(["ALL", ...STATUSES] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={filter === s}
              onClick={() => setFilter(s)}
              className={`rounded-full border px-3 py-1 text-label-md font-label-md ${
                filter === s ? "border-primary bg-primary text-on-primary" : "border-outline-variant text-on-surface"
              }`}
            >
              {s === "ALL" ? "All" : FEEDBACK_STATUS_LABEL[s]}
              {q.data && s !== "ALL" ? ` (${q.data.counts[s] ?? 0})` : ""}
            </button>
          ))}
          <label className="ml-1 flex items-center gap-1.5 text-body-sm">
            <input type="checkbox" className="accent-primary" checked={betaOnly} onChange={(e) => setBetaOnly(e.target.checked)} />
            Beta testers only
          </label>
        </div>
      </div>
      {q.isLoading && <LoadingState label="Loading feedback…" />}
      {q.isError && <ErrorState error={q.error} onRetry={() => void q.refetch()} title="Feedback didn't load" />}
      {q.data && q.data.items.length === 0 && (
        <EmptyState
          title={filter === "NEW" ? "Inbox zero" : "Nothing here"}
          hint="Feedback sent from the Feedback tab on any page shows up here, with the page it came from."
        />
      )}
      {q.data && q.data.items.length > 0 && (
        <ul className="space-y-3">
          {q.data.items.map((i) => (
            <FeedbackCard key={`${i.id}-${i.updated_at}`} item={i} />
          ))}
        </ul>
      )}
    </section>
  );
}

function CrashReports() {
  const qc = useQueryClient();
  const [showResolved, setShowResolved] = useState(false);
  const q = useQuery({
    queryKey: ["admin", "client-errors", showResolved],
    queryFn: () => listClientErrors(showResolved),
  });
  const resolve = useMutation({
    mutationFn: resolveClientError,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "client-errors"] }),
  });
  return (
    <section aria-labelledby="crash-title" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="crash-title" className="font-title-lg text-title-lg text-on-surface">
          Crash reports
        </h2>
        <label className="flex items-center gap-1.5 text-body-sm">
          <input type="checkbox" className="accent-primary" checked={showResolved} onChange={(e) => setShowResolved(e.target.checked)} />
          Show fixed
        </label>
      </div>
      <p className="text-body-sm text-on-surface-variant max-w-3xl">
        Grouped by error and code location. Emails, phone numbers, IDs and tokens are removed before a report is
        stored, and reports aren't linked to accounts. A fixed crash that happens again reopens here.
      </p>
      {q.isLoading && <LoadingState label="Loading crash reports…" />}
      {q.isError && <ErrorState error={q.error} onRetry={() => void q.refetch()} title="Crash reports didn't load" />}
      {q.data && q.data.length === 0 && (
        <EmptyState title="No open crashes" hint="When a page breaks for someone, the scrubbed error appears here." />
      )}
      {resolve.isError && (
        <p role="alert" className="text-error text-body-sm">
          {toApiError(resolve.error).detail}
        </p>
      )}
      {q.data && q.data.length > 0 && (
        <ul className="space-y-3">
          {q.data.map((r) => (
            <li key={r.id} className="rounded-lg border border-border-subtle bg-surface p-4 space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-mono text-[13px] text-on-surface break-all">{r.message}</p>
                <span className="shrink-0 rounded-full bg-error-container px-2 py-0.5 text-[12px] font-semibold text-on-error-container tabular-nums">
                  {r.occurrences}×
                </span>
              </div>
              <p className="text-[12px] text-on-surface-variant">
                {r.kind} · {r.path ?? "unknown page"} · {r.browser ?? "unknown browser"} · release {r.release ?? "?"} · last{" "}
                {fmt(r.last_seen_at)} · first {fmt(r.first_seen_at)}
                {r.resolved_at ? ` · fixed ${fmt(r.resolved_at)}` : ""}
              </p>
              {r.stack && (
                <details>
                  <summary className="cursor-pointer text-body-sm text-secondary">Stack trace</summary>
                  <pre className="mt-2 max-h-64 overflow-auto rounded bg-surface-container-low p-3 text-[11px] leading-relaxed whitespace-pre-wrap break-all">
                    {r.stack}
                  </pre>
                </details>
              )}
              {!r.resolved_at && (
                <button
                  type="button"
                  disabled={resolve.isPending}
                  onClick={() => resolve.mutate(r.id)}
                  className="rounded-md border border-outline-variant px-3 py-1.5 text-label-md font-label-md text-on-surface hover:bg-surface-container-low disabled:opacity-60"
                >
                  Mark as fixed
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Usage() {
  const [days, setDays] = useState(30);
  const q = useQuery({ queryKey: ["admin", "product-analytics", days], queryFn: () => getProductAnalytics(days) });
  const d = q.data;
  return (
    <section aria-labelledby="usage-title" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="usage-title" className="font-title-lg text-title-lg text-on-surface">
          Usage (opt-in only)
        </h2>
        <label className="flex items-center gap-2 text-body-sm">
          Period
          <select
            className="rounded-lg border border-border-subtle bg-surface-container-lowest px-3 py-1.5"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        </label>
      </div>
      {q.isLoading && <LoadingState label="Loading usage…" />}
      {q.isError && <ErrorState error={q.error} onRetry={() => void q.refetch()} title="Usage didn't load" />}
      {d && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile label="Events recorded" value={d.total_events.toLocaleString()} />
            <Tile label="People sharing usage" value={d.consented_users.toLocaleString()} hint="Only they are counted" />
            <Tile label="Beta testers" value={d.beta_testers.toLocaleString()} />
            <Tile
              label="Onboarding finished"
              value={d.onboarding_completion_rate === null ? "—" : `${Math.round(d.onboarding_completion_rate * 100)}%`}
              hint="of people who started it"
            />
          </div>
          {d.total_events === 0 ? (
            <EmptyState
              title="No usage recorded in this period"
              hint="Usage is only recorded for people who opted in during setup or in Settings → Privacy & data."
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              <div tabIndex={0} role="region" aria-label="Events (scrollable)" className="overflow-x-auto rounded-xl border border-border-subtle">
                <table className="min-w-full text-body-sm">
                  <caption className="sr-only">Events by name</caption>
                  <thead className="bg-surface-container-low text-left">
                    <tr>
                      <th scope="col" className="px-3 py-2">Event</th>
                      <th scope="col" className="px-3 py-2 text-right">Count</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.events.map((e) => (
                      <tr key={e.name} className="border-t border-border-subtle">
                        <td className="px-3 py-2 font-mono">{e.name}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{e.count.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div tabIndex={0} role="region" aria-label="Top pages (scrollable)" className="overflow-x-auto rounded-xl border border-border-subtle">
                <table className="min-w-full text-body-sm">
                  <caption className="sr-only">Most viewed pages</caption>
                  <thead className="bg-surface-container-low text-left">
                    <tr>
                      <th scope="col" className="px-3 py-2">Page</th>
                      <th scope="col" className="px-3 py-2 text-right">Views</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.top_pages.map((p) => (
                      <tr key={p.path} className="border-t border-border-subtle">
                        <td className="px-3 py-2 font-mono">{p.path}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{p.count.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default function ProductHealth() {
  return (
    <AdminChrome title="Product health" subtitle="Feedback, crash reports and opt-in usage">
      <div>
        <h1 className="font-headline-lg text-headline-lg text-on-surface">Product health</h1>
        <p className="font-body-md text-body-md text-on-surface-variant max-w-3xl">
          What people tell us, where the app breaks, and how it's used by people who agreed to share. Everything here is
          stored by LifeLink; no third-party tracker is involved.
        </p>
      </div>
      <FeedbackInbox />
      <CrashReports />
      <Usage />
    </AdminChrome>
  );
}
