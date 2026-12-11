# LifeLink launch checklist (December 2026)

A pass over the 20 things every app needs before launch, against the
`redesign/professional-audit` branch. For each item: what LifeLink already
had, what this pass added, and where to find it.

| # | Item | Status before | What changed |
|---|------|---------------|--------------|
| 1 | Onboarding | None | Role-specific "Let's get you set up" checklist on each home dashboard (`GettingStarted.tsx`). Saved on the server (`users.onboarding_completed_at`, `POST /account/onboarding`), so it never returns on another device. Skippable; never blocks an emergency. Existing accounts are marked onboarded by the migration. |
| 2 | Sign up and log in | Done (Argon2id, rate limits, breach-list check) | No change. |
| 3 | Email verification | Done (mandatory, resend endpoint) | No change. |
| 4 | Password reset | Done (OTP, sessions revoked) | No change. |
| 5 | Account deletion | Missing ("contact support") | Self-service in Settings → Privacy & data. `GET /account/deletion` lists blockers in plain words; `POST /account/delete` needs the password and the word DELETE. Erases name, email, phone, address, medical notes, location, identity documents and certificate PDFs, notifications, preferences, tokens and feedback text; revokes every session; frees the email. Clinical records and the hash-chained audit log stay, showing "Deleted user". Blocked while the user has an open request/emergency or an accepted donor commitment; facility and admin accounts are closed by an admin. Admins can't reactivate an erased account. |
| 6 | User permissions | Done (5-role RBAC, server-enforced) | New admin endpoints use the same `require_roles(ADMIN)` guard; tests check 403s. |
| 7 | Empty states | Mostly done | Shared `EmptyState`; added to Donor Recommendation (nothing chosen yet), Unit Lifecycle (filters vs no stock), Emergency picker, Product health. |
| 8 | Loading states | Mostly done | Shared `LoadingState` (announced to screen readers, honours reduced motion); added where pages showed nothing while loading (Mathematical Model, Donor Recommendation, Unit Lifecycle, Scenario form). |
| 9 | Error states | Mostly done | Shared `ErrorState` with plain message, request reference and **Try again**; network failures read as "You're offline". |
| 10 | Network states | Offline banner only | Banner now also confirms "Back online". Queries retry only what can succeed on a retry (network, timeout, 5xx, 429), never a 4xx, and refetch on reconnect. |
| 11 | Data persistence | None for forms | `useSessionDraft` keeps the guided blood-request form and the feedback message across reloads (sessionStorage, cleared on submit and sign-out because drafts can hold health details). The request's idempotency key travels with the draft, so a re-send after reload can't duplicate. |
| 12 | Payment flow | n/a | Deliberately not built. Blood donation in India is voluntary and unpaid (paying donors has been banned since 1998), and LifeLink never takes money. Explained in Help ("Is LifeLink free?") and the Terms. |
| 13 | Notifications | Done (in-app, email, SMS, SSE, preferences, quiet hours) | New notification types: feedback status changes, beta invitations. |
| 14 | Analytics | None | Self-hosted and **opt-in**. Asked once, during onboarding or as a small card, "No thanks" as easy as "Yes"; switchable in Settings. Events are an allow-listed name, the route pattern (IDs → `:id`) and the role, with no user id, IP or free text, and are purged after 180 days. Consent is enforced on the server too. Admin → Product health shows counts, top pages and onboarding completion. |
| 15 | Crash reporting | Console only | `ErrorBoundary`, `window.onerror` and `unhandledrejection` send reports to `POST /telemetry/errors`. Server scrubs emails, phone-like numbers, UUIDs, tokens and query strings, groups by fingerprint, counts occurrences, and reopens a fixed crash if it returns. Not linked to accounts; users can switch it off. Rate-limited per IP. |
| 16 | Privacy setup | Location toggle, policy pages | Settings → Privacy & data (analytics, crash reports, download my data as JSON, delete account). Privacy notice and Terms updated to describe all of it. Data export: `GET /account/export` (no secrets, `Cache-Control: no-store`, rate-limited). |
| 17 | Accessibility | axe-clean pages | New UI uses real labels, `role="switch"`, progressbar semantics, focus-trapped dialogs and live regions. An axe-core (WCAG 2.1 A/AA) scan of every new screen at 1440 px and 390 px also caught two older issues, now fixed: the donor "Set your blood group" select had no name, and the admin user table's scroll area wasn't keyboard-reachable. |
| 18 | Responsiveness | Done | New cards and the Feedback tab checked at 390 px and 1440 px with no horizontal overflow. The Feedback tab sits mid-right so it never covers a bottom navigation bar. Fixed an older overlap: on phones the floating account chip covered the donor bottom bar's "Impact" tab (the bar already has an Account tab, so the chip now stays away). Setup cards sit below the emergency actions on the patient and family dashboards. |
| 19 | User flows | 100+ Playwright tests | `e2e/launch_checklist.spec.ts`: onboarding → consent; feedback → admin triage → notification; export → delete → sign-in refused; crash → scrubbed admin report; offline → back online; payment FAQ. |
| 20 | Beta testers | None | **Feedback** tab on every signed-in page (bug / idea / confusing / other, optional page path, draft kept). Admin → Product health → Feedback inbox with status, internal note and beta-only filter; changing status notifies the sender. Admins invite beta testers from Users & Roles (`PUT /admin/users/{id}/beta`), which sends an invitation notification and labels their feedback. |

## New backend pieces

* Migration `d1e2c3b4a5f6_launch_checklist`: six `users` columns,
  `product_feedback`, `product_events`, `client_error_reports`.
* `app/services/account_service.py`: export, deletion blockers, erasure.
* `app/services/telemetry_service.py`: scrubbing, fingerprinting, summary.
* `app/api/routes/account.py`, `app/api/routes/product.py`.
* Rate limits: `rl_account_export`, `rl_account_delete`, `rl_feedback_account`,
  `rl_telemetry_account`, `rl_client_error_ip`.
* CORS exposes `Content-Disposition` so the export keeps its file name.
* Tests: `tests/test_launch_checklist_2026_12.py` (18 tests).

## New frontend pieces

* `components/GettingStarted.tsx`, `components/FeedbackLauncher.tsx`,
  `components/PrivacyAndData.tsx`, `components/ui/states.tsx`.
* `lib/product.ts` (API, `track`, `reportError`, global handlers),
  `lib/drafts.ts`, `lib/accountNotice.ts`.
* `pages/admin/ProductHealth.tsx`, `pages/admin/AdminChrome.tsx`.
* Tests: `components/LaunchChecklist.test.tsx` (10), `e2e/launch_checklist.spec.ts` (6).

## Not done, on purpose

* No third-party analytics or error tracker (Sentry, PostHog, GA): health
  data and a privacy-first promise make self-hosting the right default.
* No payment code (see item 12).
* Server-side exceptions are still logged (structured, request-ID
  correlated) rather than written to the crash table.
