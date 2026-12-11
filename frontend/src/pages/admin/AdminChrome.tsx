import { useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Menu } from "lucide-react";

import MobileNavDrawer from "../../components/MobileNavDrawer";
import NotificationsBell from "../../components/NotificationsBell";
import { Icon } from "../../components/ui/Icon";
import { useAuth } from "../../lib/auth";
import { ROLE_LABEL } from "../../lib/roles";
import { ACCOUNT_NAV, ADMIN_NAV } from "./adminNav";

/**
 * The Admin Portal frame (sidebar, mobile drawer, top bar) as one component.
 * It reproduces the markup the older admin pages inline, so a new admin page
 * looks and behaves identically without copying ~150 lines.
 */
export default function AdminChrome({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  async function handleLogout() {
    setBusy(true);
    await logout();
    navigate("/login", { replace: true });
  }

  const accountFooter = (
    <>
      <div className="flex items-center gap-space-3 p-space-3 rounded-lg bg-surface-container-low">
        <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
          <Icon name="verified_user" className="text-on-primary text-[18px]" />
        </div>
        <div className="flex flex-col min-w-0 flex-1">
          <span className="font-label-md text-label-md text-on-surface font-semibold truncate">
            {user?.full_name ?? "Admin"}
          </span>
          <span className="font-body-sm text-body-sm text-on-surface-variant truncate">{user?.email}</span>
        </div>
      </div>
      <button
        type="button"
        onClick={handleLogout}
        disabled={busy}
        className="w-full flex items-center gap-space-3 px-space-3 py-space-2 rounded-lg text-on-surface-variant hover:bg-surface-container-low hover:text-error transition-all disabled:opacity-60"
      >
        <Icon name="logout" className="text-[18px]" />
        <span className="font-label-md text-label-md">Log out</span>
      </button>
    </>
  );

  return (
    <>
      <aside className="fixed left-0 top-0 h-full w-72 bg-surface-container-lowest z-40 flex-col justify-between shadow-level-1 hidden lg:flex">
        <div className="flex flex-col">
          <div className="h-16 px-space-6 flex items-center gap-space-3">
            <img alt="" aria-hidden="true" className="w-8 h-8" src="/brand/lifelink-logo.svg" />
            <div className="flex flex-col">
              <span className="font-headline-sm text-headline-sm text-on-surface leading-none">LifeLink</span>
              <span className="font-label-sm text-label-sm text-secondary tracking-wider font-semibold uppercase mt-space-1">
                Admin Portal
              </span>
            </div>
          </div>
          <nav aria-label="Admin" className="flex-1 px-space-3 py-space-4 space-y-1">
            <div className="px-space-3 py-space-1">
              <span className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">
                Control Center
              </span>
            </div>
            {ADMIN_NAV.map((n) => (
              <Link
                viewTransition
                key={n.path}
                to={n.path}
                aria-current={location.pathname === n.path ? "page" : undefined}
                className={`flex items-center gap-space-3 px-space-3 py-space-3 rounded-lg transition-all font-label-lg text-label-lg ${
                  location.pathname === n.path
                    ? "bg-primary-container text-on-primary font-bold shadow-level-1"
                    : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                }`}
              >
                <Icon name={n.icon} className="text-[20px]" />
                <span>{n.label}</span>
              </Link>
            ))}
            <div className="pt-space-3 px-space-3 py-space-1">
              <span className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">Account</span>
            </div>
            {ACCOUNT_NAV.map((n) => (
              <Link
                viewTransition
                key={n.path}
                to={n.path}
                className="flex items-center gap-space-3 px-space-3 py-space-3 rounded-lg text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-all font-label-lg text-label-lg"
              >
                <Icon name={n.icon} className="text-[20px]" />
                <span>{n.label}</span>
              </Link>
            ))}
          </nav>
        </div>
        <div className="p-space-4 space-y-space-2">
          {accountFooter}
          <span data-account-slot="own" aria-hidden="true" className="block h-0" />
        </div>
      </aside>

      <MobileNavDrawer
        open={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        activePath={location.pathname}
        title="LifeLink"
        subtitle="Admin Portal"
        sections={[
          { heading: "Control Center", items: ADMIN_NAV },
          { heading: "Account", items: ACCOUNT_NAV },
        ]}
        footer={accountFooter}
      />

      <div className="lg:pl-72">
        <header className="sticky top-0 lg:fixed lg:top-0 lg:left-72 lg:right-0 h-16 bg-surface/90 backdrop-blur-xl shadow-level-1 z-30 flex items-center justify-between px-space-4 lg:px-space-8">
          <div className="flex items-center gap-space-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              data-mobile-nav-trigger
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-full text-on-surface-variant hover:bg-surface-container-low shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex flex-col min-w-0">
              <span className="font-title-lg text-title-lg text-on-surface truncate">{title}</span>
              {subtitle && (
                <span className="font-label-sm text-label-sm text-on-surface-variant hidden sm:block">{subtitle}</span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-space-3">
            <NotificationsBell buttonClassName="relative p-2 rounded-full hover:bg-surface-container-low text-on-surface-variant" />
            <div className="hidden md:flex flex-col items-end pl-space-2">
              <span className="font-label-lg text-label-lg text-on-surface font-semibold truncate max-w-[160px]">
                {user?.full_name}
              </span>
              <span className="font-body-sm text-body-sm text-on-surface-variant">{user ? ROLE_LABEL[user.role] : ""}</span>
            </div>
          </div>
        </header>

        <main className="relative lg:pt-16 bg-background w-full min-h-screen px-space-4 sm:px-space-6 lg:px-space-8 py-space-6">
          <div className="flex flex-col w-full gap-space-6 pb-space-12">{children}</div>
        </main>
      </div>
    </>
  );
}
