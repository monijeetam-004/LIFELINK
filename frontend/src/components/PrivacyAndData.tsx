import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Download, Loader2, ShieldCheck, Trash2 } from "lucide-react";

import { setAccountDeletedNotice } from "../lib/accountNotice";
import { toApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { deleteAccount, downloadMyData, getDeletionStatus, track, updatePrivacy } from "../lib/product";
import { useToast } from "../lib/toast";
import Modal, { fieldClass, ghostButtonClass, labelClass } from "./Modal";
import { ErrorState, LoadingState } from "./ui/states";

/**
 * Settings → Privacy & data (launch checklist items 5 and 16).
 *   - analytics consent and crash-report switches, saved on the server
 *   - download everything LifeLink holds about you (JSON)
 *   - delete your account, with the reasons it can't be deleted yet, if any
 */

function Switch({
  id,
  checked,
  onChange,
  disabled,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      disabled={disabled}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60 ${
        checked ? "bg-success" : "bg-surface-container-high"
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : ""}`}
      />
    </button>
  );
}

function DeleteAccountDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { forgetUser } = useAuth();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = password.length > 0 && confirmation.trim().toUpperCase() === "DELETE";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(password, confirmation);
      // The sign-in page shows the confirmation (a toast wouldn't survive the
      // sign-out remount); RequireAuth sends a signed-out visitor there.
      setAccountDeletedNotice();
      forgetUser();
    } catch (err) {
      setError(toApiError(err).detail);
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={busy ? () => {} : onClose} title="Delete your account?" width="max-w-md">
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2 text-body-sm text-on-surface-variant">
          <p>This can't be undone. When you delete your account:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Your name, email, phone, address, medical notes, location and identity documents are erased.</li>
            <li>Your notifications, settings and family links are removed, and you're signed out everywhere.</li>
            <li>
              Records hospitals must keep (blood requests, donations, the audit log) stay, but show
              "Deleted user" instead of you.
            </li>
          </ul>
          <p>Want a copy first? Use "Download my data" before you continue.</p>
        </div>
        <div>
          <label htmlFor="delete-password" className={labelClass}>Your password</label>
          <input
            id="delete-password"
            type="password"
            autoComplete="current-password"
            className={fieldClass}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="delete-confirm" className={labelClass}>Type DELETE to confirm</label>
          <input
            id="delete-confirm"
            className={fieldClass}
            autoComplete="off"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
          />
        </div>
        {error && <p role="alert" className="text-error text-body-sm">{error}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" className={ghostButtonClass} onClick={onClose} disabled={busy}>
            Keep my account
          </button>
          <button
            type="submit"
            disabled={!ready || busy}
            className="flex items-center gap-2 rounded-lg bg-error px-5 py-2.5 font-label-md text-label-md text-on-error transition-all hover:bg-on-error-container disabled:opacity-50"
          >
            {busy && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}
            Delete my account
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function PrivacyAndData() {
  const { user, updateUser } = useAuth();
  const { toast } = useToast();
  const [saving, setSaving] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const deletion = useQuery({ queryKey: ["account", "deletion"], queryFn: getDeletionStatus });

  if (!user) return null;

  async function save(field: "analytics_consent" | "crash_reports_enabled", value: boolean) {
    setSaving(field);
    try {
      updateUser(await updatePrivacy({ [field]: value }));
      toast({ variant: "success", title: "Privacy choice saved" });
    } catch (e) {
      toast({ variant: "error", title: "Couldn't save that", description: toApiError(e).detail });
    } finally {
      setSaving(null);
    }
  }

  async function exportData() {
    setExporting(true);
    try {
      await downloadMyData();
      track("data_export_downloaded");
    } catch (e) {
      toast({ variant: "error", title: "Download failed", description: toApiError(e).detail });
    } finally {
      setExporting(false);
    }
  }

  return (
    <section
      id="privacy"
      aria-labelledby="privacy-title"
      className="bg-surface rounded-xl shadow-soft border border-border-subtle p-6 space-y-5 scroll-mt-24"
    >
      <h2 id="privacy-title" className="font-label-md text-on-surface-variant uppercase tracking-widest text-xs flex items-center gap-2">
        <ShieldCheck aria-hidden="true" className="h-4 w-4" />
        Privacy & data
      </h2>

      <div className="flex items-start justify-between gap-4">
        <div>
          <label htmlFor="privacy-analytics" className="font-label-md text-label-md text-on-surface">
            Share anonymous usage
          </label>
          <p className="text-xs text-on-surface-variant max-w-prose">
            Which pages are opened and which steps are finished, with no name, contact details,
            health information or anything you type. Stored by LifeLink only, never sent to an
            advertising or analytics company. Off unless you turn it on.
          </p>
        </div>
        <Switch
          id="privacy-analytics"
          checked={user.analytics_consent === true}
          onChange={(v) => void save("analytics_consent", v)}
          disabled={saving !== null}
        />
      </div>

      <div className="flex items-start justify-between gap-4">
        <div>
          <label htmlFor="privacy-crash" className="font-label-md text-label-md text-on-surface">
            Send crash reports
          </label>
          <p className="text-xs text-on-surface-variant max-w-prose">
            When a page breaks, the error message is sent so we can fix it. Emails, phone numbers
            and IDs are removed before it's stored, and it isn't linked to your account.
          </p>
        </div>
        <Switch
          id="privacy-crash"
          checked={user.crash_reports_enabled !== false}
          onChange={(v) => void save("crash_reports_enabled", v)}
          disabled={saving !== null}
        />
      </div>

      <div className="flex flex-col gap-2 border-t border-border-subtle pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-label-md text-label-md text-on-surface">Download my data</p>
          <p className="text-xs text-on-surface-variant">
            A JSON file with your profile, requests, donations, notifications and settings.
          </p>
        </div>
        <button type="button" onClick={() => void exportData()} disabled={exporting} className={`${ghostButtonClass} inline-flex shrink-0 items-center gap-2 self-start whitespace-nowrap`}>
          {exporting ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Download aria-hidden="true" className="h-4 w-4" />}
          {exporting ? "Preparing…" : "Download my data"}
        </button>
      </div>

      <div className="border-t border-border-subtle pt-4 space-y-2">
        <p className="font-label-md text-label-md text-error">Delete account</p>
        {deletion.isLoading && <LoadingState label="Checking whether the account can be deleted…" rows={1} />}
        {deletion.isError && <ErrorState error={deletion.error} onRetry={() => void deletion.refetch()} />}
        {deletion.data && !deletion.data.can_delete && (
          <div className="text-body-sm text-on-surface-variant space-y-1" data-testid="deletion-blockers">
            <p>You can't delete your account yet:</p>
            <ul className="list-disc pl-5">
              {deletion.data.blockers.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
            <p>
              Questions? <Link to="/help" className="underline">Contact support</Link>.
            </p>
          </div>
        )}
        {deletion.data?.can_delete && (
          <>
            <p className="text-xs text-on-surface-variant max-w-prose">
              Erases your personal details and signs you out everywhere. Records hospitals are
              required to keep stay, without your name.
            </p>
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-error/40 px-4 py-2 text-label-md font-label-md text-error hover:bg-error-container/30"
            >
              <Trash2 aria-hidden="true" className="h-4 w-4" />
              Delete my account…
            </button>
          </>
        )}
      </div>
      {deleteOpen && <DeleteAccountDialog open onClose={() => setDeleteOpen(false)} />}
    </section>
  );
}
