import { useEffect, useRef } from "react";
import { NavLink } from "react-router-dom";
import { X } from "lucide-react";
import type { ShellNavItem } from "./navTypes";

/** Full-screen slide-over nav for small screens, opened from Topbar's menu button. */
export default function MobileNav({
  open,
  onClose,
  items,
}: {
  open: boolean;
  onClose: () => void;
  items: ShellNavItem[];
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  // Phase 22: matches components/MobileNavDrawer.tsx's own Escape-to-close
  // and focus-on-open -- added there first for the Stitch-ported dashboard
  // pages, carried back here since both dialogs share the same requirement
  // (section 11) and neither had it before.
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Stays mounted so it can slide in and out; `inert` keeps it out of the
  // tab order and accessibility tree while closed.
  return (
    <div
      className={`fixed inset-0 z-50 md:hidden ${open ? "" : "pointer-events-none"}`}
      role="dialog"
      aria-modal="true"
      aria-label="Navigation"
      aria-hidden={!open}
      inert={!open}
    >
      <div
        className={`absolute inset-0 bg-inverse-surface/40 transition-opacity duration-base ease-out ${open ? "opacity-100" : "opacity-0"}`}
        onMouseDown={onClose}
      />
      <div
        className={`absolute top-0 left-0 h-full w-[80%] max-w-xs bg-surface-container-lowest shadow-level-3 flex flex-col transition-transform duration-slow ease-out ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-16 flex items-center justify-between px-5 border-b border-outline-variant">
          <span className="flex items-center gap-2">
            <img alt="" aria-hidden="true" className="h-6 w-6" src="/brand/lifelink-logo.svg" />
            <span className="text-[17px] font-bold tracking-tight text-on-surface">LifeLink</span>
          </span>
          <button
            ref={closeRef}
            onClick={onClose}
            aria-label="Close navigation menu"
            className="p-1.5 rounded text-on-surface-variant hover:bg-surface-container-low"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5" aria-label="Primary">
          {items.map((item, i) => {
            const Glyph = item.icon;
            return (
              <NavLink viewTransition
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onClose}
                style={{ transitionDelay: open ? `${80 + i * 25}ms` : "0ms" }}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-3 rounded-md text-body-md transition-[opacity,transform,background-color] duration-slow ease-out ${
                    open ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-2"
                  } ${
                    isActive
                      ? "bg-surface-container text-on-surface font-semibold"
                      : "text-on-surface-variant hover:bg-surface-container-low"
                  }`
                }
              >
                <Glyph aria-hidden="true" strokeWidth={1.75} className="h-5 w-5 flex-shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
        <div data-account-slot className="border-t border-outline-variant p-3" />
      </div>
    </div>
  );
}
