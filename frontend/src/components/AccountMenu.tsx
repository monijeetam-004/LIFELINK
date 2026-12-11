import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { LogOut, User as UserIcon, ChevronUp } from "lucide-react";

import { useAuth } from "../lib/auth";
import { ROLE_LABEL } from "../lib/roles";

/**
 * Account control shown on every authenticated page.
 *
 * Redesign (Dec 2026): it used to be a fixed chip in the bottom-left corner,
 * which sat on top of every page's sidebar. Each sidebar now ends with an
 * empty `[data-account-slot]`; when one is visible the menu docks into it
 * (portal) as the sidebar's footer. Pages with no visible sidebar (phones,
 * full-width tools) keep the floating chip.
 */
function useAccountSlot(): { slot: HTMLElement | null; ownedBySidebar: boolean } {
  const { pathname } = useLocation();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  // `data-account-slot="own"`: that sidebar already shows the account and a
  // sign-out button itself, so nothing should be added (no duplicate).
  const [ownedBySidebar, setOwnedBySidebar] = useState(false);
  useLayoutEffect(() => {
    const find = () => {
      const visible = Array.from(document.querySelectorAll<HTMLElement>("[data-account-slot]")).find(
        (el) => el.getClientRects().length > 0,
      );
      setSlot((prev) => (prev === (visible ?? null) ? prev : visible ?? null));
      setOwnedBySidebar(
        visible?.dataset.accountSlot === "own" ||
          // no slot on screen, but a menu button is: the account lives in that
          // drawer (it docks there when opened), so no chip over the content
          (!visible &&
            Array.from(document.querySelectorAll<HTMLElement>("[data-mobile-nav-trigger]")).some(
              (el) => el.getClientRects().length > 0,
            )),
      );
    };
    find();
    // pages render their sidebar after data loads, and breakpoints hide it
    const mo = new MutationObserver(find);
    mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", find);
    return () => {
      mo.disconnect();
      window.removeEventListener("resize", find);
    };
  }, [pathname]);
  return { slot, ownedBySidebar };
}

export default function AccountMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const { slot, ownedBySidebar } = useAccountSlot();

  // Phase J: Escape closes the menu and returns focus to its toggle (it
  // previously had no keyboard dismissal and no expanded state).
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!user) return null;

  async function handleLogout() {
    setBusy(true);
    await logout();
    navigate("/login", { replace: true });
  }

  if (ownedBySidebar) return null;
  const docked = slot !== null;
  const firstName = user.full_name.split(" ")[0];

  const panel = open && (
    <div
      id={panelId}
      className={`${docked ? "absolute bottom-full left-0 right-0 mb-2" : "mb-2 w-60"} rounded-lg border border-outline-variant bg-surface-container-lowest shadow-level-3 p-2 text-on-surface animate-[rise-in_220ms_var(--ease-out)_both]`}
    >
      <div className="px-2 py-1.5">
        <div className="font-label-lg text-label-lg truncate">{user.full_name}</div>
        <div className="text-on-surface-variant text-[12px] truncate">{user.email}</div>
        <div className="mt-1.5 inline-block rounded-sm border border-outline-variant text-on-surface-variant font-mono text-[11px] px-1.5 py-0.5">
          {ROLE_LABEL[user.role]}
        </div>
      </div>
      {!user.is_email_verified && (
        <button
          type="button"
          onClick={() => navigate("/verify-email")}
          className="mt-1 w-full text-left px-2 py-2 rounded text-[12px] text-warning hover:bg-warning/10"
        >
          Email not verified — verify now
        </button>
      )}
      <div className="my-1 h-px bg-outline-variant" />
      <button
        type="button"
        onClick={handleLogout}
        disabled={busy}
        className="w-full flex items-center gap-2 px-2 py-2 rounded text-label-lg font-label-lg text-error hover:bg-error-container/40 disabled:opacity-60"
      >
        <LogOut aria-hidden="true" className="h-4 w-4" />
        {busy ? "Signing out…" : "Sign out"}
      </button>
    </div>
  );

  const toggle = (
    <button
      ref={buttonRef}
      type="button"
      aria-expanded={open}
      aria-controls={open ? panelId : undefined}
      onClick={() => setOpen((o) => !o)}
      className={
        docked
          ? "flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-on-surface hover:bg-surface-container-low"
          : "flex items-center gap-2 rounded-full border border-outline-variant bg-surface-container-lowest shadow-level-2 pl-1.5 pr-3 py-1.5 text-on-surface hover:bg-surface-container-low"
      }
    >
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-surface-container text-on-surface-variant">
        <UserIcon aria-hidden="true" className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-label-lg text-label-lg truncate max-w-[140px]">{firstName}</span>
        {docked && <span className="block text-[11px] text-on-surface-variant truncate">{ROLE_LABEL[user.role]}</span>}
      </span>
      <ChevronUp
        aria-hidden="true"
        className={`h-4 w-4 shrink-0 text-on-surface-variant transition-transform duration-base ease-out ${open ? "" : "rotate-180"}`}
      />
    </button>
  );

  if (docked) {
    return createPortal(
      <div className="relative print:hidden">
        {panel}
        {toggle}
      </div>,
      slot,
    );
  }
  return (
    <div className="fixed bottom-4 left-4 z-50 print:hidden">
      {panel}
      {toggle}
    </div>
  );
}
