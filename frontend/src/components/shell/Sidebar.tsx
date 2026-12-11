import { NavLink } from "react-router-dom";
import type { ShellNavItem } from "./navTypes";

/**
 * Desktop-only vertical nav rail. Hidden below `md`; MobileNav covers small
 * screens instead. Purely presentational — the caller supplies `items` so
 * the same component serves every role.
 *
 * The active marker carries a View Transition name, so on navigation it
 * slides from the old item to the new one (shared-element transition).
 * The empty `data-account-slot` at the foot is where <AccountMenu> docks.
 */
export default function Sidebar({ items, roleLabel }: { items: ShellNavItem[]; roleLabel?: string }) {
  return (
    <aside className="hidden md:flex md:w-60 md:flex-col md:flex-shrink-0 border-r border-outline-variant bg-surface-container-lowest h-screen sticky top-0">
      <div className="h-16 flex items-center gap-2.5 px-5 border-b border-outline-variant">
        <img alt="" aria-hidden="true" className="h-7 w-7" src="/brand/lifelink-logo.svg" />
        <span className="text-[18px] font-bold tracking-tight text-on-surface">LifeLink</span>
      </div>
      {roleLabel && (
        <div className="px-5 pt-5 pb-1.5 text-label-caps font-label-caps uppercase text-on-surface-variant">
          {roleLabel}
        </div>
      )}
      <nav className="flex-1 overflow-y-auto px-3 py-1 space-y-0.5" aria-label="Primary">
        {items.map((item) => {
          const Glyph = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              viewTransition
              className={({ isActive }) =>
                `relative flex items-center gap-3 px-3 py-2 rounded-md text-body-md transition-colors duration-base ${
                  isActive
                    ? "bg-surface-container text-on-surface font-semibold"
                    : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-primary"
                      style={{ viewTransitionName: "nav-indicator" }}
                    />
                  )}
                  <Glyph aria-hidden="true" strokeWidth={1.75} className={`h-[18px] w-[18px] flex-shrink-0 ${isActive ? "text-primary" : ""}`} />
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
      <div data-account-slot className="border-t border-outline-variant p-3" />
    </aside>
  );
}
