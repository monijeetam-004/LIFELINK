import { type ReactNode } from "react";
import { MenuMorphIcon } from "../ui/motion";
import NotificationsBell from "../NotificationsBell";

/**
 * Slim top bar: mobile menu trigger, page title, actions slot and the
 * notifications bell. Sign-out/account controls stay in the global
 * <AccountMenu/> (rendered once by RequireAuth) to avoid two logout
 * controls on screen.
 */
export default function Topbar({
  title,
  onMenuClick,
  actions,
  menuOpen = false,
}: {
  title: string;
  onMenuClick?: () => void;
  actions?: ReactNode;
  menuOpen?: boolean;
}) {
  return (
    <header className="sticky top-0 z-30 h-16 bg-background/95 border-b border-outline-variant flex items-center justify-between px-margin-mobile md:px-margin-desktop gap-4">
      <div className="flex items-center gap-3 min-w-0">
        {onMenuClick && (
          <button
            type="button"
            onClick={onMenuClick}
            data-mobile-nav-trigger
            className="md:hidden grid h-10 w-10 -ml-2 place-items-center rounded text-on-surface-variant hover:bg-surface-container-low"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
          >
            <MenuMorphIcon open={menuOpen} />
          </button>
        )}
        <h1 className="text-[20px] font-bold tracking-tight text-on-surface truncate" style={{ viewTransitionName: "page-title" }}>{title}</h1>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        {actions}
        <NotificationsBell buttonClassName="relative p-2 text-on-surface-variant hover:bg-surface-container rounded transition-colors" />
      </div>
    </header>
  );
}
