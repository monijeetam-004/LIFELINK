# LifeLink: security audit, redesign and performance pass (December 2026)

Branch: `redesign/professional-audit` (from `main` @ e228db8).
Everything below was run in this pass; the numbers come from real command
output, not estimates. Where something could not be done, the reason is stated.

---

## 1. Summary

| Area | Result |
| --- | --- |
| Vulnerabilities fixed | 7 (2 medium, 5 low); details in section 2 |
| Dependency advisories | npm: 13 → **0** (1 critical, 2 high, 10 moderate). pip-audit: 0 before and after |
| Static analysis | bandit: 4 → **0** findings. ruff: clean |
| Secrets | No live secret in the tree or the bundle; history holds only expired test tokens (see 2.3) |
| First-load download | JS 248 KB → **183 KB** gzip; the 4.0 MB icon font is gone; build output 5.7 MB → **1.8 MB** |
| Unused dependencies removed | 6 runtime packages: `clsx`, `react-hook-form`, `reactflow`, `recharts`, `framer-motion`, `material-symbols`; two font packages swapped one for one |
| Fabricated content removed | 4 invented stats, a HIPAA compliance claim, a fake "System Status" light, a fake progress bar, a fake company and copyright line, an "ICU beds" feature that doesn't exist, a dead `.example` support address |
| New pages | `/privacy` and `/terms`, public, linked from sign-in, registration, footers and the help centre |
| Tests | Backend 1,489 passed / 10 skipped / 0 failed. Frontend 195/195. e2e 106 of 114 pass; 1 needs ClamAV, 7 need separate deployments. axe: 41 routes, 0 violations. Links: 59 checked, 0 dead |

---

## 2. Security audit

### 2.1 What was checked, and how

| # | Check | Method | Result |
| --- | --- | --- | --- |
| 1 | Secrets in tracked files | gitleaks 8.21.2 `dir` scan | Clean |
| 2 | Secrets in git history | gitleaks `git` scan of all commits | 190 hits, **all false positives or expired** (2.3) |
| 3 | Secrets in the production bundle | grep of `dist/` for key/token/secret patterns | Clean |
| 4 | `.env` handling | `.gitignore` review | `.env`, `.env.*` ignored; only `*.env.example` tracked |
| 5 | Admin routes | Route inventory: every route's dependencies walked from `app.routes` | All `/admin/*` require `require_roles(ADMIN)` |
| 6 | Authentication on every route | Same inventory | 168 operations; 14 work without a session, all intentionally: 3 health probes, 7 sign-in/registration/password routes, public certificate verification, `/auth/session` (answers "not signed in"), certificate PDF download (needs an expiring HMAC token instead), and `/events/stream` (authenticates the session inside the handler) |
| 7 | Authorisation / RBAC | `require_roles`, object-level checks in family, requests, certificates | Present; denials are audited |
| 8 | Sessions | `deps.py`, `session_service.py` | Server-side, httpOnly cookie, idle + absolute TTL, password change invalidates. **Gap: 14-day idle for staff** (fixed, 2.2) |
| 9 | Password hashing | `core/security.py` | Argon2id |
| 10 | Input validation / XSS | Pydantic schemas; no `dangerouslySetInnerHTML` with user data | OK; **certificate code unbounded** (fixed) |
| 11 | SQL injection | grep for string-built SQL / `text()` with interpolation | None; SQLAlchemy parameters throughout |
| 12 | Rate limiting | `ratelimit.py` + every public POST | Present on auth flows; **public certificate check had none** (fixed) |
| 13 | CORS | `main.py`, config validators | Explicit origin list; wildcard refused in production |
| 14 | Security headers | `security_headers.py`, `nginx.conf`, build-time CSP meta | nosniff, frame DENY, Referrer-Policy, Permissions-Policy, HSTS (prod), CSP `script-src 'self'` |
| 15 | CSRF | `verify_origin` on state-changing routes | Present |
| 16 | Error handling | `error_handlers.py` | Generic 503s; no stack traces to clients |
| 17 | Debug / docs in production | `main.py` | **Swagger, ReDoc and OpenAPI schema were public in production** (fixed) |
| 18 | Production config | `config.py` validators | Fail closed on default/short secret, insecure cookie, wildcard CORS, no virus scanner, demo mode |
| 19 | Python deps | `pip-audit -r requirements.lock` | 0 advisories |
| 20 | JS deps | `npm audit` + `scripts/audit-gate.mjs` | **13 advisories** (fixed → 0) |
| 21 | Static analysis | `bandit -r app` | 4 findings (fixed or documented → 0) |
| 22 | Unused packages | import scan of `src/` per dependency | **4 never imported** + 2 made redundant (removed) |
| 23 | Exposed files | `public/` review | **Internal design documents published at `/reference/*.md`** (moved to `docs/`) |
| 24 | File uploads | `storage`, ClamAV scanner, size/type checks | Present (scanner required in production) |

### 2.2 Vulnerabilities found and fixed

| Severity | Issue | Fix | Proof |
| --- | --- | --- | --- |
| Medium | API docs (`/docs`, `/redoc`, `/openapi.json`) served in production, publishing every route and parameter | Disabled when `settings.is_production` (`backend/app/main.py`) | `test_docs_and_schema_are_not_served_in_production` |
| Medium | Hospital and admin sessions stayed alive for **14 days idle / 90 days total**, on accounts that read patient data from shared ward PCs | Role-aware limits: **12 h idle, 7 days absolute** for HOSPITAL and ADMIN; `last_seen` tracked per session (`deps.py`, `session_service.py`, `config.py`) | 4 tests in `test_security_audit_2026_12.py` |
| Low | Public `GET /certificates/verify/{code}` had no rate limit (bulk scraping of donor names from leaked links) | 60 per 10 min per IP (`rl_certificate_verify_ip`) | `test_certificate_verify_is_rate_limited_per_ip` |
| Low | Same endpoint accepted any length/characters | Path validation: 8–64 chars, URL-safe alphabet; frontend treats 422 as "not found" | `test_certificate_verify_rejects_malformed_codes` (4 cases) |
| Low | `assert` used as configuration guards in `sms/msg91.py` and `core/graph.py` (removed by `python -O`) | Explicit checks raising the module's own error types | `test_configuration_guards_do_not_use_assert` |
| Low | 13 npm advisories incl. critical `cross-spawn`, high `react-router` | Upgraded `react-router-dom` 7.18.7, `vitest` 5.1.2, `@vitest/coverage-v8` 5.1.2, `@typescript-eslint/*` 8.74.0; transitive `cross-spawn` 7.1.2, `postcss-selector-parser` 6.1.6. Stale allowlist entry removed | `npm audit`: 0; `npm run audit:gate`: pass |
| Low | Internal design notes publicly served from `public/reference/` | Moved to `docs/design-reference/` | Not in `dist/` |

Also: two bandit notes documented in place, not bugs: `random.Random(seed)` in
the cold-chain **simulator** (B311, refused in production) and the worker's
heartbeat file in `/tmp` (B108, container-local, no data).

### 2.3 Git history

The history scan reports 190 hits:

* **186** are hashes in `.secrets.baseline` (detect-secrets stores hashes of
  findings it has reviewed). Allowlisted in the new `.gitleaks.toml`.
* **4** are certificate download tokens in QA logs under `docs/QA/evidence/`.
  They expired long ago and were signed with the CI-only `SECRET_KEY`, so they
  cannot be used. Redacted in the working tree.

History was **not rewritten**. Rewriting means force-pushing `main` and
invalidating every clone and open PR, which is not justified for expired test
tokens. If you want it anyway: `git filter-repo --replace-text` on those four
files, then force-push.

---

## 3. UI and design

### Direction: "blood-bank ledger"

Warm paper surfaces, ink text, one oxblood accent reserved for action and
urgency, a deep teal for information, hairline borders instead of stacked
shadows, restrained radii (3–18 px instead of up to 24 px), and two typefaces:
**Public Sans** (an institutional, highly legible sans) for everything, and
**IBM Plex Mono** for data: blood groups, codes, unit counts, timestamps. Blood
groups render as specimen-style tags.

Applied through the token layer (`tailwind.config.ts`), so **every one of the
~50 screens** re-skins without per-page edits. All text colour pairs were
re-measured: lowest ratio 4.63:1 (error on its own 15 % tint); `outline` was
darkened to 5.0:1 so it is safe for text.

### Screens rebuilt

* **Sign-in / registration**: new layout. The left panel states three facts
  the code enforces (email verification, rounded opt-in donor locations, the
  hash-chained audit log) and an interactive red-cell compatibility chart,
  replacing the WebGL shader and the rotating fake statistics. Visible labels,
  a sliding mode switch, a morphing show/hide-password eye, an error shake,
  and `/register` now opens the registration form.
* **Account menu**: no longer floats over every sidebar. It docks into the
  sidebar's footer (`[data-account-slot]`), lives inside the drawer on phones,
  and is suppressed where a sidebar already has its own account block.
* **Logo**: the sidebar and auth screens pointed at a PNG that does not exist;
  all use `/brand/lifelink-logo.svg`; admin pages' stand-in icon replaced.
* **Hospital dashboard**: eight identical "Critical stock" rows grouped into one
  line of blood-group tags; inventory cards redesigned and swipeable on phones.
* **Patient dashboard**: quick cards that looked clickable but were plain
  `div`s are now real links/buttons; copy rewritten to what the app does.
* **Icons**: one system. The Material Symbols font (4 MB) is replaced by a
  name-compatible `<Icon>` that renders lucide SVGs; 289 call sites converted
  by codemod; a unit test fails if any icon name in the source lacks a mapping.
* **Toasts**: rebuilt as a stacked deck (hover to fan out, countdown pauses).

### Fabricated or misleading content removed

| Where | What | Now |
| --- | --- | --- |
| Sign-in | "12 min", "50k+ verified donors", "98.4 %", "24/7" | Removed; verifiable facts + compatibility chart |
| Sign-in | "Real-time Emergency Network Active" (static) | Removed |
| Hospital footer | "HIPAA Compliant Session" | The real policy: staff sessions end after 12 h idle |
| Patient sidebar | Green "System Status" dot, wired to nothing | Removed |
| Patient card | Progress bar fixed at 75 % | Link to request history |
| Patient footer | "© 2024 LifeLink Healthcare" | "LifeLink · blood request coordination" |
| Patient copy | "nationwide registry", "ICU beds", "No delays", "URGENT ACTION REQUIRED" | Accurate descriptions |
| Help centre | `support@lifelink.example` (undeliverable) | `VITE_SUPPORT_EMAIL`, or an honest "contact your administrator" |

### Terms and Privacy

`/privacy` and `/terms` are new public pages with a reading-progress bar, a
contents list that tracks the section in view, and section reveal. Every
statement was checked against the code (models, settings, routes): what each
role stores, who sees what (rounded donor pins, family-link consent,
certificate verification fields), processors (SMTP, MSG91, S3 storage,
OpenStreetMap tiles, optional geocoder), session limits, retention (72 h for
live events, 90-day donor location staleness) and rights.

---

## 4. Motion (18 techniques)

No animation library. CSS does the drawing (`index.css`, "motion layer"), two
small modules do the wiring (`lib/motion.ts`, `components/ui/motion.tsx`).

| # | Technique | Where |
| --- | --- | --- |
| 1 | Skeleton loaders | Route loading, notifications, hospital inventory, map |
| 2 | Shared-element transitions | Sidebar active marker slides between items; page title (View Transitions) |
| 3 | Scroll reveal | Dashboard sections, legal sections, inventory cards (staggered) |
| 4 | Morphing icons | Menu ↔ close; password eye opens/closes |
| 5 | Animated accordions | `Disclosure` component, registration panel, native `<details>` |
| 6 | Stacked toasts | `lib/toast.tsx` |
| 7 | Hover lift | Cards, quick actions, inventory, secondary buttons |
| 8 | Typing indicators | "Scanning compatible donors…", live donor pins |
| 9 | Scroll snap | Inventory row on phones |
| 10 | Directional slides | Page transitions go forward deeper, back shallower |
| 11 | Layout animations | FLIP on the notifications list; toast stack reflow |
| 12 | Error shake | Failed sign-in / registration |
| 13 | Drawn checkmarks | Success toasts |
| 14 | Streaming text | Pathway decision explanations |
| 15 | 3D tilt | The donation certificate (a physical object) |
| 16 | Scroll progress | Privacy and Terms (CSS scroll timeline, JS fallback) |
| 17 | Ease-out curves | One easing family and three duration tokens app-wide |
| 18 | Reduced motion | Global media query + every JS effect checks it |

Navigation transitions needed a **data router**: `main.tsx` now wraps the
unchanged app in `createBrowserRouter` with one catch-all route; App's own
`<Routes>`, guards and lazy chunks are untouched. Browsers without View
Transitions simply navigate instantly.

---

## 5. Performance

Measured with `vite build` (gzip sizes via `gzip -c | wc -c`):

| | Before | After |
| --- | --- | --- |
| Main JS chunk | 863 KB (248 KB gz) | 322 KB (78 KB gz) |
| JS on first load | 863 KB (248 KB gz) | 655 KB (183 KB gz) incl. vendor chunks |
| Icon font | 4,003 KB woff2 on every first visit | 0 (SVG icons, tree-shaken) |
| All fonts | ~4.28 MB | 98 KB (only the needed subsets download) |
| `dist/` total | 5.7 MB | 1.8 MB |

How: removed the icon font and four unused libraries; removed framer-motion
(toasts, auth); Leaflet now loads only where a map is shown (`LazyDonorMap`,
same-size skeleton so nothing shifts); React/router, TanStack Query and the
map have long-cacheable vendor chunks. The five role dashboards stay eagerly
loaded on purpose (documented e2e race in `App.tsx`).

Layout shift: skeletons match the final boxes; fonts are self-hosted.
Dead links: crawl results in section 7.

---

## 6. Dependencies

Removed: `clsx`, `react-hook-form`, `reactflow`, `recharts` (never imported),
`framer-motion`, `material-symbols`, `@fontsource-variable/inter`,
`@fontsource-variable/plus-jakarta-sans`.
Added: `@fontsource-variable/public-sans`, `@fontsource/ibm-plex-mono` (fonts
only). Upgraded: listed in 2.2. Backend: none added.

---

## 7. Tests performed

All run in this session against this branch.

| Check | Command | Result |
| --- | --- | --- |
| Backend tests | `pytest` (PostgreSQL 16 + Redis) | **1,489 passed, 10 skipped, 0 failed** (1,499 collected; 17 of them new) |
| Backend lint | `ruff check app` | Clean |
| Backend security lint | `bandit -r app` | 0 findings (was 4) |
| Python advisories | `pip-audit` | 0 |
| Secrets | `gitleaks dir .` with `.gitleaks.toml` | No leaks |
| Frontend types | `tsc --noEmit` | 0 errors |
| Frontend lint | `eslint .` | 0 problems |
| Frontend unit tests | `vitest run` | **195 passed** (25 files; was 184 in 23) |
| npm advisories | `npm audit` / `npm run audit:gate` | 0 / pass |
| Production build | `vite build` | OK (sizes in section 5) |
| End-to-end | `playwright test` (114 tests, CI's env, fresh seeded DB) | **106 passed.** 1 needs ClamAV to reject the EICAR sample (not available here; CI runs it). 7 skipped by design (need separate container/demo deployments, as in CI) |
| Accessibility | axe-core WCAG 2.1 AA on 41 routes, all five roles + public pages | **0 violations** |
| Dead links | Crawl of every internal link reachable from 28 start pages, all roles | 59 checked, **0 dead** |
| Layout | Screenshots at 1440 px and 390 px, all roles | No horizontal overflow, no console errors (map tiles excepted: the sandbox can't reach OpenStreetMap) |

Regressions the e2e and axe runs caught **in this redesign**, and fixed before
the final run:

* Tab from Email went to "Forgot password?" instead of Password (link moved below the field).
* Scroll reveal and the auth entrance faded opacity, so an axe scan could catch text mid-fade at 4.26:1. All entrances now move but never fade.
* Read notifications and locked milestones were dimmed with `opacity-60/80/90`; with the new palette that fell under 4.5:1. They now use a tint/dashed border instead.
* New matrix axis labels at 3.86:1 (raised), and the Leaflet attribution underline was overridden by the lazily-loaded map CSS (selector made more specific).

Two e2e tests failed once when the whole suite was re-run on an already-used
database (notification and inventory counts carried over); both spec files
pass 11/11 on a freshly seeded database, as CI uses.

---

## 8. Remaining issues and what is needed

| Item | Why it is not done | What is needed |
| --- | --- | --- |
| Push to GitHub | This session's Git proxy refused the repository (`403: not in this session's authorized repository set`) | Push the provided bundle (instructions in the delivery message) |
| Operator identity in Terms/Privacy | Only the organisation running LifeLink can say who it is | Set `VITE_OPERATOR_NAME` and `VITE_SUPPORT_EMAIL`; have both pages reviewed by counsel |
| Self-service data export / account deletion | No backend endpoint exists; adding one needs a retention decision (certificates must stay verifiable) | A product decision on what is erased vs anonymised |
| Rewriting git history | Expired test tokens only; force-push cost outweighs it | Optional, see 2.3 |
| ~40 hand-built page layouts | Unifying them onto one shell would rewrite working pages; the brief said not to | Gradual migration to `AppShell` |
| mypy | 113 type errors, pre-existing on `main`, not run in CI | A typing pass |
| ClamAV in e2e here | Not available in this sandbox | Runs in CI (service container) |
| Dark mode | Not in scope; tokens are ready for it | A second token set |
