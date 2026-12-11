import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronRight, Loader2, X } from "lucide-react";

import { useAuth } from "../lib/auth";
import { toApiError } from "../lib/api";
import { finishOnboarding, track, updatePrivacy } from "../lib/product";
import type { Role } from "../lib/types";

/**
 * First-run onboarding (launch checklist item 1) and the analytics consent
 * question (item 16), shown at the top of each role's home dashboard.
 *
 * * A new account sees a short, role-specific checklist. Each step links to
 *   the page where it's done; following a link ticks it. The last step is
 *   the analytics question, asked once, in plain words, with "No" as easy as
 *   "Yes". Finishing or skipping is saved on the server, so the card never
 *   returns on another device.
 * * An existing account that has never answered the analytics question
 *   sees only that question, as a small card.
 * * Nothing here blocks the page: an emergency user can ignore it entirely.
 */

interface Step {
  id: string;
  title: string;
  hint: string;
  to: string;
}

const STEPS: Record<Role, Step[]> = {
  PATIENT: [
    { id: "profile", title: "Add your blood type and an emergency contact", hint: "Hospitals need these to match blood quickly.", to: "/profile" },
    { id: "alerts", title: "Choose how we reach you", hint: "Email, emergency alerts and quiet hours.", to: "/settings" },
    { id: "sos", title: "See how Emergency SOS works", hint: "Two minutes now saves time later.", to: "/help#sos" },
  ],
  FAMILY: [
    { id: "link", title: "Link the patient you care for", hint: "They approve the link before you see anything.", to: "/family/patients" },
    { id: "alerts", title: "Choose how we reach you", hint: "Get told the moment a request changes.", to: "/settings" },
    { id: "sos", title: "See how Emergency SOS works", hint: "You can raise one on their behalf.", to: "/help#sos" },
  ],
  DONOR: [
    { id: "profile", title: "Add your blood type and city", hint: "Only compatible, nearby requests reach you.", to: "/profile" },
    { id: "eligibility", title: "Check when you can donate next", hint: "Based on your last donation date.", to: "/donor/eligibility" },
    { id: "alerts", title: "Set your alert radius and quiet hours", hint: "So alerts fit your life.", to: "/settings" },
    { id: "identity", title: "Verify your identity", hint: "Verified donors are contacted first.", to: "/donor/identity-verification" },
  ],
  HOSPITAL: [
    { id: "verify", title: "Verify your facility", hint: "Unverified facilities can't receive transfers.", to: "/hospital/verification" },
    { id: "inventory", title: "Record your current blood stock", hint: "Planning uses real units, never estimates.", to: "/hospital/inventory" },
    { id: "alerts", title: "Choose who gets alerts", hint: "Emergency alerts and digest frequency.", to: "/settings" },
  ],
  ADMIN: [
    { id: "verifications", title: "Review the verification queue", hint: "Facilities and donors waiting for approval.", to: "/admin/verifications" },
    { id: "audit", title: "Check the audit chain", hint: "Confirm the log hasn't been tampered with.", to: "/admin/audit-feed" },
    { id: "health", title: "Open Product health", hint: "Feedback, crash reports and opt-in usage.", to: "/admin/product-health" },
  ],
};

function storageKey(userId: string) {
  return `lifelink:onboarding:${userId}`;
}

function loadDone(userId: string): string[] {
  try {
    return JSON.parse(window.localStorage.getItem(storageKey(userId)) ?? "[]") as string[];
  } catch {
    return [];
  }
}

function saveDone(userId: string, ids: string[]) {
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(ids));
  } catch {
    /* progress just isn't remembered across reloads */
  }
}

function ConsentButtons({ compact = false }: { compact?: boolean }) {
  const { updateUser } = useAuth();
  const [busy, setBusy] = useState<"yes" | "no" | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function answer(yes: boolean) {
    setBusy(yes ? "yes" : "no");
    setError(null);
    try {
      updateUser(await updatePrivacy({ analytics_consent: yes }));
    } catch (e) {
      setError(toApiError(e).detail);
      setBusy(null);
    }
  }
  const base =
    "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-label-md font-label-md disabled:opacity-60";
  return (
    <div className={`flex flex-wrap items-center gap-2 ${compact ? "" : "mt-2"}`}>
      <button
        type="button"
        disabled={busy !== null}
        onClick={() => void answer(true)}
        className={`${base} bg-secondary text-on-secondary hover:bg-secondary-container`}
      >
        {busy === "yes" && <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />}
        Yes, share usage
      </button>
      <button
        type="button"
        disabled={busy !== null}
        onClick={() => void answer(false)}
        className={`${base} border border-outline-variant text-on-surface hover:bg-surface-container-low`}
      >
        {busy === "no" && <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />}
        No thanks
      </button>
      {error && (
        <span role="alert" className="text-error text-body-sm">
          {error}
        </span>
      )}
    </div>
  );
}

const CONSENT_TEXT =
  "Share anonymous usage (which pages are opened, which steps are finished) so we can see what's hard to use. It never includes your name, contact details, health information or what you type. You can change this any time in Settings.";

export default function GettingStarted() {
  const { user, updateUser } = useAuth();
  const steps = useMemo(() => (user ? STEPS[user.role] : []), [user]);
  const [done, setDone] = useState<string[]>(() => (user ? loadDone(user.id) : []));
  const [finishing, setFinishing] = useState<"completed" | "skipped" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const needsOnboarding = !!user && !user.onboarding_completed_at;
  const consentUnanswered = !!user && (user.analytics_consent === null || user.analytics_consent === undefined);

  useEffect(() => {
    if (needsOnboarding) track("onboarding_started");
  }, [needsOnboarding]);

  if (!user) return null;

  if (!needsOnboarding) {
    if (!consentUnanswered) return null;
    return (
      <section
        aria-labelledby="consent-title"
        className="rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-3 flex flex-col gap-1"
      >
        <h2 id="consent-title" className="font-label-lg text-label-lg text-on-surface">
          Help improve LifeLink?
        </h2>
        <p className="text-body-sm text-on-surface-variant max-w-3xl">{CONSENT_TEXT}</p>
        <ConsentButtons compact />
      </section>
    );
  }

  function mark(id: string) {
    if (!user || done.includes(id)) return;
    const next = [...done, id];
    setDone(next);
    saveDone(user.id, next);
    track("onboarding_step_done");
  }

  async function finish(outcome: "completed" | "skipped") {
    setFinishing(outcome);
    setError(null);
    try {
      const fresh = await finishOnboarding(outcome);
      track(outcome === "completed" ? "onboarding_completed" : "onboarding_skipped");
      updateUser(fresh);
    } catch (e) {
      setError(toApiError(e).detail);
      setFinishing(null);
    }
  }

  const doneCount = steps.filter((s) => done.includes(s.id)).length + (consentUnanswered ? 0 : 1);
  const total = steps.length + 1;
  const allDone = doneCount === total;
  const firstName = user.full_name.split(" ")[0];

  return (
    <section
      aria-labelledby="getting-started-title"
      data-testid="getting-started"
      className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 md:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="getting-started-title" className="font-title-lg text-title-lg text-on-surface">
            Welcome, {firstName}. Let's get you set up.
          </h2>
          <p className="text-body-sm text-on-surface-variant mt-1">
            {doneCount} of {total} done. Each step takes about a minute.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void finish("skipped")}
          disabled={finishing !== null}
          className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-label-md font-label-md text-on-surface-variant hover:bg-surface-container-low disabled:opacity-60"
        >
          <X aria-hidden="true" className="h-4 w-4" />
          Skip for now
        </button>
      </div>

      <div
        className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-container"
        role="progressbar"
        aria-label="Setup progress"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={doneCount}
      >
        <div
          className="h-full rounded-full bg-secondary transition-[width] duration-base ease-out"
          style={{ width: `${(doneCount / total) * 100}%` }}
        />
      </div>

      <ol className="mt-4 grid gap-2 md:grid-cols-2">
        {steps.map((s) => {
          const isDone = done.includes(s.id);
          return (
            <li key={s.id}>
              <Link
                to={s.to}
                onClick={() => mark(s.id)}
                className="group flex items-start gap-3 rounded-lg border border-outline-variant px-3 py-2.5 hover:bg-surface-container-low"
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border ${
                    isDone ? "border-secondary bg-secondary text-on-secondary" : "border-outline"
                  }`}
                >
                  {isDone && <Check className="h-3.5 w-3.5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block font-label-lg text-label-lg ${isDone ? "text-on-surface-variant line-through" : "text-on-surface"}`}>
                    {s.title}
                    <span className="sr-only">{isDone ? " (done)" : ""}</span>
                  </span>
                  <span className="block text-body-sm text-on-surface-variant">{s.hint}</span>
                </span>
                <ChevronRight aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-on-surface-variant group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </li>
          );
        })}
        <li className="md:col-span-2 rounded-lg border border-outline-variant px-3 py-2.5">
          <p className="font-label-lg text-label-lg text-on-surface">
            Help improve LifeLink {consentUnanswered ? "(optional)" : ""}
          </p>
          {consentUnanswered ? (
            <>
              <p className="text-body-sm text-on-surface-variant">{CONSENT_TEXT}</p>
              <ConsentButtons />
            </>
          ) : (
            <p className="text-body-sm text-on-surface-variant">
              {user.analytics_consent ? "Thanks, you're sharing anonymous usage." : "Got it, nothing is shared."} You can change
              this in <Link to="/settings#privacy" className="underline">Settings</Link>.
            </p>
          )}
        </li>
      </ol>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void finish("completed")}
          disabled={finishing !== null}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-label-md font-label-md text-on-primary hover:bg-primary-container disabled:opacity-60"
        >
          {finishing === "completed" && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}
          {allDone ? "Finish setup" : "I'm done for now"}
        </button>
        {error && (
          <span role="alert" className="text-error text-body-sm">
            {error}
          </span>
        )}
      </div>
    </section>
  );
}
