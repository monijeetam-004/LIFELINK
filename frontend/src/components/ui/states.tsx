import type { ReactNode } from "react";
import { AlertTriangle, Inbox, RotateCw, WifiOff } from "lucide-react";

import { toApiError } from "../../lib/api";

/* Shared loading / empty / error blocks (launch checklist items 7-10), so
 * every page says the same thing the same way:
 *   loading -> what is loading, announced politely to screen readers
 *   empty   -> why it's empty and what to do next
 *   error   -> what went wrong in plain words, plus a retry
 */

export function LoadingState({ label = "Loading…", rows = 3 }: { label?: string; rows?: number }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="flex flex-col gap-2 py-2">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          aria-hidden="true"
          className="h-4 rounded bg-surface-container animate-pulse motion-reduce:animate-none"
          style={{ width: `${92 - i * 14}%` }}
        />
      ))}
      <p aria-hidden="true" className="text-body-sm text-on-surface-variant">{label}</p>
    </div>
  );
}

export function EmptyState({
  title,
  hint,
  action,
  icon,
}: {
  title: string;
  hint?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-outline-variant px-4 py-5">
      <span aria-hidden="true" className="text-on-surface-variant">
        {icon ?? <Inbox className="h-5 w-5" />}
      </span>
      <p className="font-label-lg text-label-lg text-on-surface">{title}</p>
      {hint && <p className="text-body-sm text-on-surface-variant max-w-prose">{hint}</p>}
      {action}
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
  title = "This didn't load",
}: {
  error: unknown;
  onRetry?: () => void;
  title?: string;
}) {
  const e = toApiError(error);
  const offline = e.code === "NETWORK";
  return (
    <div role="alert" className="flex flex-col items-start gap-2 rounded-lg border border-error/40 bg-error-container/20 px-4 py-4">
      <p className="flex items-center gap-2 font-label-lg text-label-lg text-on-surface">
        {offline ? (
          <WifiOff aria-hidden="true" className="h-4 w-4 text-error" />
        ) : (
          <AlertTriangle aria-hidden="true" className="h-4 w-4 text-error" />
        )}
        {offline ? "You're offline" : title}
      </p>
      <p className="text-body-sm text-on-surface-variant">{e.detail}</p>
      {e.requestId && !offline && (
        <p className="font-mono text-[11px] text-on-surface-variant">Reference: {e.requestId.slice(0, 8)}</p>
      )}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-md border border-outline-variant px-3 py-1.5 text-label-md font-label-md text-on-surface hover:bg-surface-container-low"
        >
          <RotateCw aria-hidden="true" className="h-3.5 w-3.5" />
          Try again
        </button>
      )}
    </div>
  );
}
