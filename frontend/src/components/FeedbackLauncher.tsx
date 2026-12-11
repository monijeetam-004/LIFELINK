import { useEffect, useState, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
import { Loader2, MessageSquarePlus } from "lucide-react";

import { useAuth } from "../lib/auth";
import { toApiError } from "../lib/api";
import { useSessionDraft } from "../lib/drafts";
import { FEEDBACK_CATEGORY_LABEL, sendFeedback, track, type FeedbackCategory } from "../lib/product";
import { useToast } from "../lib/toast";
import Modal, { fieldClass, ghostButtonClass, labelClass, primaryButtonClass } from "./Modal";

/**
 * "Feedback" tab on every signed-in page (launch checklist item 20: beta
 * testers). It opens a short form; the message goes to the admin feedback
 * inbox (Admin → Product health) with the page it was sent from, never the
 * page's query string. What's typed is kept as a draft in this tab until
 * it's sent, so closing the dialog by accident loses nothing.
 */

const CATEGORIES = Object.keys(FEEDBACK_CATEGORY_LABEL) as FeedbackCategory[];

export function FeedbackDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const { toast } = useToast();
  const [draft, setDraft, discard, restored] = useSessionDraft("feedback", {
    category: "BUG" as FeedbackCategory,
    message: "",
    includePage: true,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) track("feedback_opened");
  }, [open]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (draft.message.trim().length < 3) {
      setError("Please write at least a few words.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await sendFeedback({
        category: draft.category,
        message: draft.message.trim(),
        path: draft.includePage ? pathname : undefined,
      });
      track("feedback_sent");
      discard();
      onClose();
      toast({
        variant: "success",
        title: "Thanks, we got it",
        description: "You'll get a notification when someone looks at it.",
      });
    } catch (err) {
      setError(toApiError(err).detail);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Send feedback">
      <form onSubmit={submit} className="space-y-4">
        {user?.is_beta_tester && (
          <p className="rounded-md bg-secondary-fixed/50 px-3 py-2 text-body-sm text-on-surface">
            You're in the LifeLink beta. Thank you for testing. Rough edges you report here are read first.
          </p>
        )}
        {restored && draft.message && (
          <p className="text-body-sm text-on-surface-variant">We kept what you typed earlier.</p>
        )}
        <fieldset>
          <legend className={labelClass}>What's this about?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {CATEGORIES.map((c) => (
              <label
                key={c}
                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-body-sm ${
                  draft.category === c ? "border-primary bg-primary/5" : "border-outline-variant"
                }`}
              >
                <input
                  type="radio"
                  name="feedback-category"
                  value={c}
                  checked={draft.category === c}
                  onChange={() => setDraft((d) => ({ ...d, category: c }))}
                  className="accent-primary"
                />
                {FEEDBACK_CATEGORY_LABEL[c]}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="feedback-message" className={labelClass}>
            Tell us more
          </label>
          <textarea
            id="feedback-message"
            className={`${fieldClass} min-h-[120px]`}
            maxLength={2000}
            value={draft.message}
            onChange={(e) => setDraft((d) => ({ ...d, message: e.target.value }))}
            placeholder="What were you trying to do, and what happened?"
            aria-describedby="feedback-privacy"
          />
          <p id="feedback-privacy" className="mt-1 text-[12px] text-on-surface-variant">
            Please don't include patient names or medical details. {draft.message.length}/2000
          </p>
        </div>
        <label className="flex items-center gap-2 text-body-sm text-on-surface">
          <input
            type="checkbox"
            checked={draft.includePage}
            onChange={(e) => setDraft((d) => ({ ...d, includePage: e.target.checked }))}
            className="accent-primary"
          />
          Include the page I'm on: <span className="font-mono text-[12px]">{pathname}</span>
        </label>
        {error && (
          <p role="alert" className="text-error text-body-sm">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <button type="button" className={ghostButtonClass} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className={primaryButtonClass} disabled={busy}>
            {busy && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}
            Send feedback
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function FeedbackLauncher() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  if (!user) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        data-testid="feedback-launcher"
        className="fixed right-0 top-1/2 z-40 -translate-y-1/2 translate-x-[calc(100%-2.25rem)] hover:translate-x-0 focus-visible:translate-x-0 flex items-center gap-2 rounded-l-lg border border-r-0 border-outline-variant bg-surface-container-lowest pl-2.5 pr-3 py-2 text-label-md font-label-md text-on-surface shadow-level-2 transition-transform duration-base ease-out print:hidden"
      >
        <MessageSquarePlus aria-hidden="true" className="h-4 w-4 shrink-0 text-secondary" />
        <span>Feedback{user.is_beta_tester ? " · Beta" : ""}</span>
      </button>
      {open && <FeedbackDialog open onClose={() => setOpen(false)} />}
    </>
  );
}
