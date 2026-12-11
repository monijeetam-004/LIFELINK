import { useEffect, useState } from "react";
import { clearAccountDeletedNotice, peekAccountDeletedNotice } from "../lib/accountNotice";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Building2, Droplet, HeartPulse, Loader2, Search, Users } from "lucide-react";

import AuthAside from "../components/auth/AuthAside";
import { EyeMorphIcon } from "../components/ui/motion";
import { useAuth } from "../lib/auth";
import { homeForRole } from "../lib/roles";
import { toApiError } from "../lib/api";
import { useRetrigger } from "../lib/motion";
import type { Role } from "../lib/types";

type Mode = "login" | "register";

interface RoleOption {
  id: Role;
  label: string;
  desc: string;
  icon: typeof HeartPulse;
}

// Roles a user may self-register as. ADMIN accounts are provisioned by the team.
const ROLES: RoleOption[] = [
  { id: "PATIENT", label: "Patient", desc: "Request blood and follow the match", icon: HeartPulse },
  { id: "FAMILY", label: "Family", desc: "Act for a patient you are linked to", icon: Users },
  { id: "DONOR", label: "Donor", desc: "Set availability, answer requests", icon: Droplet },
  { id: "HOSPITAL", label: "Hospital staff", desc: "Inventory, requests and transfers", icon: Building2 },
];

const field =
  "w-full rounded-md border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-body-lg text-on-surface placeholder:text-on-surface-variant/70 transition-[border-color,box-shadow] duration-base ease-out hover:border-outline focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/15";

/**
 * LifeLink authentication gateway — the app's real entry point.
 * Left: what LifeLink is, in verifiable statements, plus a live red-cell
 * compatibility chart. Right: sign in / create account. Submitting calls the
 * backend auth API; the session is held in an httpOnly cookie.
 *
 * Redesign (Dec 2026): the rotating "12 min / 50k+ donors / 98.4% / 24/7"
 * panel was removed -- none of those numbers came from data.
 */
export default function AuthPage() {
  const navigate = useNavigate();
  const { user, loading, login, register } = useAuth();
  const { pathname } = useLocation();
  // /register links (from verify-email, the help centre, shared links) open the sign-up form directly
  const [mode, setMode] = useState<Mode>(pathname === "/register" ? "register" : "login");
  const [role, setRole] = useState<Role>("PATIENT");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formRef, shake] = useRetrigger<HTMLFormElement>("shake");
  // Set by Settings → Delete account just before the session is dropped
  // (lib/accountNotice.ts); read once, then forgotten.
  const [accountDeleted] = useState(peekAccountDeletedNotice);
  useEffect(() => clearAccountDeletedNotice(), []);

  // Already signed in -- go straight to the dashboard.
  useEffect(() => {
    if (!loading && user && user.is_email_verified) {
      navigate(homeForRole(user.role), { replace: true });
    }
  }, [loading, user, navigate]);

  function switchMode(next: Mode) {
    setMode(next);
    setError("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (mode === "register") {
        await register({ full_name: name, email, password, role });
        navigate("/verify-email", { replace: true });
        return;
      }
      const signedIn = await login(email, password);
      if (!signedIn.is_email_verified) {
        navigate("/verify-email", { replace: true });
        return;
      }
      navigate(homeForRole(signedIn.role), { replace: true });
    } catch (err) {
      setError(toApiError(err).detail);
      setSubmitting(false);
      shake();
    }
  }

  const registering = mode === "register";

  return (
    <div className="min-h-screen w-full flex bg-background">
      <AuthAside />

      <main className="flex-1 flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[420px] animate-[rise-in_420ms_var(--ease-out)_both]">
          <Link viewTransition to="/" className="flex items-center gap-2.5 mb-10 lg:hidden">
            <img alt="" aria-hidden="true" className="h-8 w-8" src="/brand/lifelink-logo.svg" />
            <span className="text-[20px] font-bold tracking-tight text-on-surface">LifeLink</span>
          </Link>

          <h2 className="text-[28px] leading-tight font-bold tracking-tight text-on-surface">
            {registering ? "Create your account" : "Sign in to LifeLink"}
          </h2>
          <p className="mt-2 text-body-md text-on-surface-variant">
            {registering
              ? "Choose how you take part. You can be linked to a hospital or patient later."
              : "Use the email you registered with."}
          </p>

          {/* Mode switch: the indicator slides between the two options. */}
          <div className="relative mt-7 grid grid-cols-2 rounded-md border border-outline-variant bg-surface-container-low p-1" role="tablist" aria-label="Account">
            <span
              aria-hidden="true"
              className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-[5px] bg-surface-container-lowest shadow-level-1 transition-transform duration-slow ease-out"
              style={{ transform: registering ? "translateX(100%)" : "none" }}
            />
            {(["login", "register"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => switchMode(m)}
                className={`relative z-10 py-2 text-label-lg font-label-lg transition-colors duration-base ${
                  mode === m ? "text-on-surface" : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {m === "login" ? "Sign in" : "Create account"}
              </button>
            ))}
          </div>

          {accountDeleted && (
            <p
              role="status"
              className="mt-6 rounded-md border border-success/30 bg-success/10 px-3 py-2 text-body-sm text-on-surface"
            >
              <strong className="font-semibold">Your account was deleted.</strong> Your personal details were erased and
              you've been signed out everywhere. You're welcome back any time.
            </p>
          )}

          <form ref={formRef} onSubmit={handleSubmit} className="mt-7 flex flex-col gap-5" noValidate={false}>
            {/* Role picker + name: register only (height animates open). */}
            <div className="disclosure-panel" data-open={registering} aria-hidden={!registering}>
              <div inert={!registering}>
                <fieldset>
                  <legend className="text-label-md font-label-md text-on-surface">I am a</legend>
                  <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                    {ROLES.map((r) => {
                      const Glyph = r.icon;
                      const active = role === r.id;
                      return (
                        <button
                          type="button"
                          key={r.id}
                          onClick={() => setRole(r.id)}
                          aria-pressed={active}
                          className={`group text-left rounded-md border p-3 transition-[border-color,background-color,box-shadow] duration-base ease-out ${
                            active
                              ? "border-primary bg-primary/[0.04] shadow-[inset_0_0_0_1px_theme(colors.primary)]"
                              : "border-outline-variant bg-surface-container-lowest hover:border-outline"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <Glyph aria-hidden="true" strokeWidth={1.75} className={`h-4 w-4 transition-colors ${active ? "text-primary" : "text-on-surface-variant"}`} />
                            <span className="text-label-lg font-label-lg text-on-surface">{r.label}</span>
                          </span>
                          <span className="mt-1 block text-[12px] leading-snug text-on-surface-variant">{r.desc}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
                <div className="mt-5">
                  <label htmlFor="auth-name" className="mb-1.5 block text-label-md font-label-md text-on-surface">
                    Full name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required={registering}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    autoComplete="name"
                    className={field}
                  />
                </div>
              </div>
            </div>

            <div className={registering ? "" : "-mt-5"}>
              <label htmlFor="auth-email" className="mb-1.5 block text-label-md font-label-md text-on-surface">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                autoComplete="email"
                inputMode="email"
                className={field}
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="mb-1.5 block text-label-md font-label-md text-on-surface">
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={registering ? 8 : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  autoComplete={registering ? "new-password" : "current-password"}
                  aria-describedby={registering ? "auth-password-hint" : undefined}
                  className={`${field} pr-11`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 grid h-8 w-8 place-items-center rounded text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                >
                  <EyeMorphIcon hidden={!showPassword} />
                </button>
              </div>
              {!registering && (
                <div className="mt-2 flex justify-end">
                  <Link viewTransition to="/forgot-password" className="text-body-sm text-secondary underline-offset-4 hover:underline">
                    Forgot password?
                  </Link>
                </div>
              )}
              {registering && (
                <p id="auth-password-hint" className="mt-1.5 text-body-sm text-on-surface-variant">
                  At least 8 characters. A short phrase is easier to remember than symbols.
                </p>
              )}
            </div>

            {error && (
              <p className="-mt-1 flex gap-2 rounded-md border border-error/25 bg-error-container/50 px-3 py-2 text-body-sm text-on-error-container" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="group mt-1 flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-3 text-label-lg font-label-lg text-on-primary shadow-level-1 hover:bg-primary-container disabled:opacity-70"
            >
              {submitting ? (
                <>
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                  {registering ? "Creating account…" : "Signing in…"}
                </>
              ) : (
                <>
                  {registering ? "Create account" : "Sign in"}
                  <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform duration-base ease-out group-hover:translate-x-0.5" />
                </>
              )}
            </button>

            {registering && (
              <p className="text-center text-body-sm text-on-surface-variant">
                By creating an account you accept the{" "}
                <Link viewTransition to="/terms" className="text-on-surface underline underline-offset-4">Terms</Link> and the{" "}
                <Link viewTransition to="/privacy" className="text-on-surface underline underline-offset-4">Privacy notice</Link>.
              </p>
            )}
          </form>

          <div className="my-7 flex items-center gap-3" aria-hidden="true">
            <div className="h-px flex-1 bg-outline-variant" />
            <span className="text-[11px] uppercase tracking-[0.08em] text-on-surface-variant">or</span>
            <div className="h-px flex-1 bg-outline-variant" />
          </div>

          <button
            type="button"
            onClick={() => navigate("/recommendation")}
            className="lift flex w-full items-center justify-center gap-2 rounded-md border border-outline-variant bg-surface-container-lowest px-4 py-2.5 text-label-lg font-label-lg text-on-surface hover:border-outline"
          >
            <Search aria-hidden="true" className="h-4 w-4 text-primary" strokeWidth={1.75} />
            Explore an emergency search first
          </button>

          <nav aria-label="Legal" className="mt-10 flex justify-center gap-5 text-body-sm text-on-surface-variant lg:hidden">
            <Link viewTransition to="/terms" className="hover:text-on-surface">Terms</Link>
            <Link viewTransition to="/privacy" className="hover:text-on-surface">Privacy</Link>
            <Link viewTransition to="/help" className="hover:text-on-surface">Help</Link>
          </nav>
        </div>
      </main>
    </div>
  );
}
