import { type ReactNode } from "react";
import { Link } from "react-router-dom";

import AuthAside from "./auth/AuthAside";

/**
 * Shared split-screen chrome for the secondary auth pages (verify email,
 * forgot / reset password). Same brand panel as AuthPage, without the
 * compatibility chart, so the task in front of the user stays the focus.
 */
export default function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen w-full flex bg-background">
      <AuthAside variant="compact" />
      <main className="flex-1 flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[420px] animate-[rise-in_420ms_var(--ease-out)_both]">
          <Link viewTransition to="/" className="flex items-center gap-2.5 mb-10 lg:hidden">
            <img alt="" aria-hidden="true" className="h-8 w-8" src="/brand/lifelink-logo.svg" />
            <span className="text-[20px] font-bold tracking-tight text-on-surface">LifeLink</span>
          </Link>
          <h2 className="text-[28px] leading-tight font-bold tracking-tight text-on-surface">{title}</h2>
          {subtitle && <p className="mt-2 text-body-md text-on-surface-variant">{subtitle}</p>}
          <div className="mt-7">{children}</div>
        </div>
      </main>
    </div>
  );
}

export const inputClass =
  "w-full rounded-md border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-body-lg text-on-surface placeholder:text-on-surface-variant/70 transition-[border-color,box-shadow] duration-base ease-out hover:border-outline focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/15";

export const primaryBtnClass =
  "mt-2 w-full flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-3 text-label-lg font-label-lg text-on-primary shadow-level-1 hover:bg-primary-container disabled:opacity-70";
