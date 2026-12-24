# TokenRocket knowledge base

Seed for every new session. Updated at the end of each release.

## Where things stand

- **R1 is built**: everything that needs no live server passes every local check (see `docs/releases/r1.md`). Nothing is deployed: the server, GitHub and DNS are not connected yet.
- **R2 first cut is built** (`docs/releases/r2.md`): programmatic search pages TR1 and TR4 behind the quality gate, Admin > Search pages, the chain data feed job, the store app shell (R2a prep), kit 0.1.3.
- **R2 core is built** (`docs/releases/r2.md`, fourth cut): proposals, the statement of work signed on the proposal page, the deposit in crypto, projects, milestones, invoices, refunds with approval, scope changes, messages, the client account, notices (email and account), digests, data health.
- **Crypto payments replace cards** (owner decision 2026-11-15, `0027`-`0029`, `docs/changes/0027-0029-crypto-payments.md`): Admin > Wallets (public addresses only, Bitcoin zpub per invoice), the payment page `/pay/<link>` (coin, exact tagged amount at a held rate, address, QR), the minute watcher (`crypto_watch`: `src/integrations/crypto-chain`, prices in `src/integrations/rates`), under, over, late and dropped transfers, Finance link or ignore, refunds sent by hand with their hash. No Stripe anywhere; no texts at all (notice texts and the lead text are gone; calls still use the shared line).
- **No phone line** (owner decision 2026-11-15, `0030`, `docs/changes/0030-no-phone-line.md`): TokenRocket does not use the shared Quo line at all. The Calls page, the Call buttons, call scripts, phone notes, missed-call handling and the shared number setting are gone (texts went in `0027`). Email and in-account updates stay. **Hub contract change, this side only** (nothing changed in the hub repo or for any other business): `customers/lookup?phone=` finds nothing here (email and id unchanged), `POST calls/missed` and `POST comms/line` are acknowledged with `ignored: true` and store nothing, and `meta` carries `phone_line: false`. If the hub ever needs a cleaner signal it can read that flag.
- **An agent for every staff role** (REQ-050, `0075`, `docs/changes/0075_role_agents.md`): Sales, Delivery, Finance and Admin, each a staff account with only the tools in `docs/agents/agents.json`; after a change there, write a new migration with the output of `almash-agents-sql`. All are off until an Admin switches them on in Admin > Agents. The runner calls `POST /api/agent`.
- Next: the rest of R2 (view-as, bulk assignment, sales dashboard, auto leads, in-window access, guided prompts), then R2a proper (native bridge, push, camera, App lock, in-app deletion), R3 (prize games first: owner rule), R4.
- Hosting: the Almash server, Next standalone in a container behind Caddy (`docs/hosting/README.md`). Owner rule: no Vercel, no Cloudflare Workers.

## What existed before (the imported site)

| Piece | What happened to it |
|---|---|
| `/` one-page site with `#hero`, `#services`, `#process`, `#results`, `#about`, `#contact` | Kept. Now `src/app/(site)/page.tsx`, rendered on the server; the rocket and star field are a client island (`src/features/site/home-scene.tsx`); GSAP loads after first paint and stays off with reduced motion. |
| `POST /api/contact` (direct Resend send, personal mailbox in code, visitor text in the subject, no validation or rate limit) | Removed. Replaced by `POST /api/capture`: lead and enquiry in the database, validation and rate limit in SQL, Turnstile, honeypot, confirmation email through the outbox. Recipients are a setting (`email.staff_notify`). |
| Six services (cards) | Kept; now rows of `app.service`, each with a page at `/services/<slug>`; the home cards link to them. |
| Results stats (four numbers) | Kept as `app.site_stat` rows. Hidden until an Admin types a source note (OPEN_QUESTIONS 7). The section then shows what we report instead. |
| Telegram link | Kept; the handle is the setting `brand.telegram_handle`. |
| Vercel analytics and speed insights, unused starter components and hooks, placeholder images | Removed. |
| Google-hosted fonts | Now self-hosted files in `src/fonts` (same two families). |
| Env var `RESEND_API_KEY` | Still used, now only by the email pipeline. Old tables: none (the old site had no database), so migrations start at `0001_platform.sql`. |

## Routes

Public: `/`, `/services`, `/services/<slug>` (six), `/services/<slug>/<chain>` and `/cost/<slug>/<chain>` (programmatic, 404 unless the chain is switched on), `/app` (store app start), `/contact`, `/careers`, `/privacy`, `/terms`, `/my-request/<token>` (noindex), `/unsubscribe` (noindex), `/robots.txt`, `/sitemap.xml`, `/indexnow.txt`, `/og`, `/llms.txt`, `/llms-full.txt`, 404 page.

Staff (hub sign-in, two-step required): `/sign-in`, `/sso/start`, `/sso/callback`, `/sso/logout`, `/sign-in/local` (break-glass), `/staff` (Today), `/staff/leads`, `/staff/leads/<id>`, `/staff/enquiries`, `/staff/visitors`, `/staff/calls`, `/staff/alerts` (with My quiet hours), `/staff/activity`; Admin only: `/admin/settings`, `/admin/seo` (+ `/admin/seo/connect`, `/admin/seo/callback`), `/admin/seo/pages` (Search pages), `/admin/redirects`, `/admin/alerts`, `/admin/stats`, `/admin/emails`, `/admin/team`, `/admin/audit`, `/admin/health`. Roles: admin, sales, delivery, finance (hub `service` maps to `delivery`). Leads and Visitors show for Admin and Sales; the rest for every role.

Client (R2, own sign-in by email link): `/proposal/<token>` (accept, sign, pay the deposit), `/pay/<token>`, `/account`, `/account/sign-in`, `/account/verify`, `/account/projects/<id>` (+ `/calendar`), `/account/invoices/<id>` (PDF), `/account/documents/<id>`, `/account/updates`, `/account/profile`; public `/how-we-work`. Staff (R2): `/staff/projects`, `/staff/projects/<id>`, `/staff/proposals/<enquiry id>`, `/staff/payments` (+ `/export`), `/staff/approvals`, `/staff/invoices/<id>`, `/staff/documents/<id>`; Admin `/admin/prices`, `/admin/sow`, `/admin/clients`.

API: `/api/capture`, `/api/draft`, `/api/t` (beacon), `/api/client-error`, `/api/health`, `/healthz`, `/api/tick` (bearer secret), `/api/unsubscribe`, `/api/webhooks/ses`, `/api/live`, `/api/local-sign-in`, `/api/app-links/{apple,android}` (served as `/.well-known/apple-app-site-association` and `/.well-known/assetlinks.json`, 404 until the store ids are set).

Hub contract: `/internal/v1/*`: health, meta, changes, todos, alerts, activity, leads, orders (kind `enquiry`), staff, money/summary, money/days (zero until R2), customers/changes, customers/lookup (by `email` or `id`; a `phone` finds nothing here, 0030), customers/<id>, staff/sync, staff/revoke, actions, `POST /calls/missed` and `POST /comms/line` (local additions, see "For the platform repo").

## Forms

One enquiry form (`src/features/site/enquiry-form.tsx`) on the home page, `/contact` and every service page. Fields: name, email, project name, stage, budget range (required); chain, launch date, timeline, services, Telegram handle, how did you hear about us, message, marketing consent (optional).

## Database

Migrations `0001` to `0026` (schema marker `0026`; R2 core in `0022` to `0026`, see `docs/changes/0022-0026-r2-core.md`):

| File | Holds |
|---|---|
| `0001_platform` to `0006_search_console` | The kit templates: staff, sessions, audit log, outbox, rate limits, live topics, the door, leads and signals, alerts and to-dos, the shared phone line, Search Console tables. |
| `0007_site` | Settings, services, results stats, legal texts, redirects, `app.site_public()`. |
| `0008_enquiries` | Lead fields, enquiries, capture, intent rules, visitor sessions and the beacon, to-do and site alert shapes, client errors, bug reports. |
| `0009_email` | Email jobs to outbox, results, suppression, unsubscribe, the stale outbox alert. |
| `0010_staff_portal` | Sign-in records, break-glass, every staff read and write, the door's allow-list (`app.door_route`), call scripts. |
| `0011_internal_api` | Hub read models and actions, phone lookup, missed calls, the minute tick, IndexNow queue, the pinned grants. |
| `0012_alert_emails` | Site alert emails (raised, recovered), job failure alerts from the tick, public IndexNow key. |
| `0013_upgrade_grants` | Kit 0.1.1 grants upgrade, then this repo's stricter rule again (no table grant for the server role). |
| `0015_email_routing` | Kit 0.1.2 email routing by category; `email.transactional_fallback` setting. |
| `0016_seo_pages` | Programmatic pages: chains (all off), chain figures with source and date, our prices (never seeded), synonyms, page state, the quality gate, the page read, sitemap list, chain feed save, Admin > Search pages. |
| `0014_r1_finish` | Redirect admin, alert rules and quiet hours, enquiry drafts, phone notes, shared number from the hub, visitor map, Search Console sync and SEO admin read. |

Rules that matter: the server role may call only the functions pinned in `db/tests/02_security.sql`; staff functions are reachable only through `app.door`; every table has row-level security and no browser grants; the app never runs free SQL (`rpc()` calls one function by name). A new door name is a new migration that patches `app.door_route` with `patch_fn` (see `0014`).

Tests: `db/tests/01_rls.sql` to `13_r2_projects.sql` (336 assertions).

## Email

Catalogue `emails/catalogue.json`, templates `src/emails/templates.ts`, one theme `src/emails/theme.ts`. Sent in R1: `enquiry_received`, `enquiry_continue` (visitor), `staff_enquiry_new`, `staff_enquiry_waiting`, `staff_site_alert`, `staff_site_recovered` (staff). A failed tick job raises a site alert, so it is emailed as `staff_site_alert`. Staff emails carry no contact details; they link to the portal. R2 adds 29 codes (`src/emails/r2-templates.ts`): every client step of a proposal and project, and the staff side of each, plus `staff_digest`. Notices: `app.notify` writes the notice and its email jobs; urgent ones (`payment_failed`, `balance_overdue` from the 2nd reminder) are texted by the tick through the hub, signed by the project lead, capped per number, skipped after STOP.

## Settings

Admin > Settings. Groups: brand, contact, email, leads, form, compliance, seo. Notable defaults: unassigned alert after 10 minutes, a claim holds 60 minutes without a first reply, first reply target 60 minutes, refused countries CU, IR, KP, SY, search scope core.

## Integrations and env var names

Hub (SSO, internal API): `HUB_INTERNAL_URL`, `HUB_PUBLIC_URL`, `HUB_ISSUER`, `SSO_AUDIENCE`, `SESSION_SECRET`, `INTERNAL_KEY_ID`, `INTERNAL_KEY_SECRET`, `INTERNAL_KEY_ID_NEXT`, `INTERNAL_KEY_SECRET_NEXT`, `HUB_KEY_ID`, `HUB_KEY_SECRET`. Database: `DATABASE_URL`. Tick and limits: `TICK_SECRET`, `RATE_SALT`, `UNSUBSCRIBE_SECRET`. Turnstile: `TURNSTILE_SECRET`, `TURNSTILE_SITE_KEY`. Email: `EMAIL_MODE`, `AWS_SES_ACCESS_KEY_ID`, `AWS_SES_SECRET_ACCESS_KEY`, `AWS_SES_REGION`, `AWS_SES_CONFIGURATION_SET`, `SES_SNS_TOPIC_ARN`, `RESEND_API_KEY`. Search Console: `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`. Careers: `CAREERS_FEED_URL` (host override). Fixtures: `DATA_MODE=fake` (local and CI only; Search Console and the chain feed). Crypto watcher and prices (all optional, public defaults): `CRYPTO_BITCOIN_API`, `CRYPTO_ETHEREUM_API`, `CRYPTO_BASE_API`, `CRYPTO_EVM_API_KEY`, `CRYPTO_TRON_API`, `CRYPTO_TRON_API_KEY`, `CRYPTO_SOLANA_RPC`, `CRYPTO_RATES_API`, `CRYPTO_RATES_KEY`. Documents: `STORAGE_ENDPOINT`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY`, `STORAGE_REGION`, `LOCAL_FILES_DIR` (outside production). Store app: `APP_APPLE_TEAM_ID`, `APP_ANDROID_CERT_SHA256`, later `FCM_SERVICE_ACCOUNT`. App: `APP_ENV`, `APP_URL`, `APP_VERSION`.

Scheduled jobs: one, the minute tick (`src/server/jobs/tick.ts`): database jobs, site alert emails, email render, email send, IndexNow every five minutes, Search Console (asks every ten minutes whether the day's sync is due), the chain data feed (hourly; the address is the setting `seo.chain_feed_url`, fixtures with `DATA_MODE=fake`). The database tick recomputes the search pages every 15 minutes. `POST /api/tick?job=<name>` with the secret runs one job now. Each job's outcome is reported: a failure raises one site alert, the next success clears it.

## R1 rows

| Area | State |
|---|---|
| One Next.js app, standalone container files, CI workflow, migration guard, schema marker, health | New, built. Deploy and post-deploy check wait for the server and GitHub. |
| Foundation schema, the door, audit log, RLS on every table, pinned function grants, rate limits, nonce CSP and headers, cross-site write guard, bot shield, Turnstile hook, client error capture | New, built and tested. |
| Hub SSO, role map, session checks, break-glass, internal API v1 | New, built; verified against the kit's fake hub and the conformance test. |
| Public pages, site facts, services list and pages, enquiry form, My request, "How did you hear about us?", cookie notice, legal texts in the database, consents, one-click unsubscribe | Exists, upgraded (home) and new (the rest). |
| First-party beacon, visitor sessions and history, visitor intent score and hot alert, lead capture, one lead list, claims with timers, open pool, unassigned alerts, lead intent rules, first reply target, masking for Sales, lead hold on a call | New, built and tested. |
| To do, unanswered, activity log, alerts page, bug reports, site health, live refresh | New, built. |
| Outbox, catalogue, branded templates, SES then fallback, daily caps, bounces and complaints, dedupe, quiet hours for marketing | New, built; real sending waits for the keys. |
| Phone: customer lookup by phone, missed-call lead and call-back to-do, call helper scripts tab | Built, then removed in `0030` (no phone line). |
| SEO foundation, per-service search copy, sitemap, robots, OG image, llms.txt, IndexNow queue, SEO audit | New, built; the audit passes. |
| Careers page from the central feed | New, built on the fixed contract (`src/features/careers/feed.ts`). |
| Search Console, alert rules and quiet hours, Save and finish later, redirects admin, live map | New, built (second cut). |

## Waiting for the server, GitHub or a browser (R1)

1. The Lighthouse budget and the home page screenshot pair (the end to end specs in `tests/e2e` run and pass locally).
2. gitleaks, the deploy and its live verification.
3. Real keys: SES, Resend, the Google OAuth client for Search Console (owner step 11), the IndexNow key.
4. Not built on purpose: web push (R3), sample case studies (need the owner's real content).

Queued from the owner rules for later releases: lead-capture prize games (R3, copy CarmaCars' `f/games`, `api/games` and mig `0069` onward), the rest of the iOS and Android apps (R2a). The programmatic pages are built (R2 first cut) and wait for real data: a chain switched on, a feed address or typed figures, and our prices.

## For the platform repo (SHARED_TODO candidates)

- The kit's package exports do not expose `db/postgres.ts`; this repo carries its own driver adapter in `src/lib/db/repo.ts` (`track/emit` is exported since kit 0.1.3 and used from the kit).
- Kit `jsonld.service()` points its provider at `#business`, which an online business without LocalBusiness markup does not have; this repo builds its own Service node.
- The hub may still post a missed call or push the line's number (it does so for every business): this repo acknowledges both with `ignored: true` and keeps nothing (0030).
- The kit's `upgrade-grants.sql.tmpl` grants tables to the server role; this repo takes those back (`0013`) because its server calls functions only.

## Open owner steps

`docs/handoff/OWNER_STEPS.md`.

## Store app (R2a prep)

`apps/tokenrocket` (Capacitor, `ca.tokenrocket.app`, opens `https://tokenrocket.ca/app`), `.github/workflows/apps.yml` (manual), `apps/tokenrocket/scripts/check-app.mjs` (in CI and `scripts/check-all.sh`), `src/lib/native/shell.ts`, owner steps `docs/apps/publish.md`, listing `docs/apps/store-listing.md`. Icons are drawn from `public/icon.svg` by `scripts/gen-assets.mjs`.

## Last checks (2026-11-15, crypto payments)

Text check, learn check, lint, types, migration guard, unit 99, store app, DB suite 399, generated types, build, smoke 202 (with the crypto payment page, quote, confirmed transfer, Admin wallets, no card webhook), end to end 67 at 375 and 1440 (proposal to a deposit paid in crypto on the fake chain), npm audit: all passed. Local note: Playwright 1.56 expects browser build 1194; this machine has 1243, so e2e ran with a scratch config pointing at that binary (no download).

## Earlier checks (2026-11-15, R2 core)

Text check, learn check, lint, types, migration guard, unit 81, store app, DB suite 336, generated types, build, smoke 196 (with the proposal page, client portal door, webhook signature and replay, invoice PDF, CSV), end to end 67 at 375 and 1440 (with the proposal to paid deposit flow and the client account), npm audit: all passed.

Earlier (2026-11-13, R2 first cut): text check, lint (zero warnings), typecheck, migration guard, unit tests, store app check, database suite (260 assertions), generated types, `next build`, smoke (pages, enquiry flow, emails, staff sign-in, Search Console fixtures, search pages, `/app`, contract, SEO audit over 14 sitemap pages), end to end at 375 and 1440 with axe and the crawl as every role, `npm audit --omit=dev`: all passed.

## SEO grid (2026-12-05, REQ-071)

Programmatic pages take a stage, a use case and a place, plus comparisons and place hubs; sitemaps are an index by family. Design, rules and counts: docs/seo/grid.md. Open: jurisdiction facts (coming soon on every place page), IndexNow for variants (base pages only), owner step: submit /sitemap.xml again in Search Console after deploy.
