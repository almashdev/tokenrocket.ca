# TokenRocket knowledge base

Seed for every new session. Updated at the end of each release.

## Where things stand

- **R1 is in progress**: the core is built and passes every local check (see `docs/releases/r1.md`). The items under "Left in R1" must ship before R1 is called done. Nothing is deployed: the server, GitHub and DNS are not connected yet.
- Next after R1: R2 (proposals, statements of work, e-sign, Stripe, invoices, client portal, and the first programmatic SEO families TR1 and TR4 per `docs/handoff/SEO_PAGES.md`), then R2a (apps), R3, R4.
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

Public: `/`, `/services`, `/services/<slug>` (six), `/contact`, `/careers`, `/privacy`, `/terms`, `/my-request/<token>` (noindex), `/unsubscribe` (noindex), `/robots.txt`, `/sitemap.xml`, `/indexnow.txt`, `/og`, `/llms.txt`, `/llms-full.txt`, 404 page.

Staff (hub sign-in, two-step required): `/sign-in`, `/sso/start`, `/sso/callback`, `/sso/logout`, `/sign-in/local` (break-glass), `/staff` (Today), `/staff/leads`, `/staff/leads/<id>`, `/staff/enquiries`, `/staff/visitors`, `/staff/calls`, `/staff/alerts`, `/staff/activity`; Admin only: `/admin/settings`, `/admin/stats`, `/admin/emails`, `/admin/team`, `/admin/audit`, `/admin/health`. Roles: admin, sales, delivery, finance (hub `service` maps to `delivery`). Leads and Visitors show for Admin and Sales; the rest for every role.

API: `/api/capture`, `/api/t` (beacon), `/api/client-error`, `/api/health`, `/healthz`, `/api/tick` (bearer secret), `/api/unsubscribe`, `/api/webhooks/ses`, `/api/live`, `/api/local-sign-in`.

Hub contract: `/internal/v1/*`: health, meta, changes, todos, alerts, activity, leads, orders (kind `enquiry`), staff, money/summary, money/days (zero until R2), customers/changes, customers/lookup (by `phone`, `email` or `id`), customers/<id>, staff/sync, staff/revoke, actions, and `POST /calls/missed` (local addition, see "For the platform repo").

## Forms

One enquiry form (`src/features/site/enquiry-form.tsx`) on the home page, `/contact` and every service page. Fields: name, email, project name, stage, budget range (required); chain, launch date, timeline, services, Telegram handle, how did you hear about us, message, marketing consent (optional).

## Database

Migrations `0001` to `0012` (schema marker `0012`):

| File | Holds |
|---|---|
| `0001_platform` to `0006_search_console` | The kit templates: staff, sessions, audit log, outbox, rate limits, live topics, the door, leads and signals, alerts and to-dos, the shared phone line, Search Console tables. |
| `0007_site` | Settings, services, results stats, legal texts, redirects, `app.site_public()`. |
| `0008_enquiries` | Lead fields, enquiries, capture, intent rules, visitor sessions and the beacon, to-do and site alert shapes, client errors, bug reports. |
| `0009_email` | Email jobs to outbox, results, suppression, unsubscribe, the stale outbox alert. |
| `0010_staff_portal` | Sign-in records, break-glass, every staff read and write, the door's allow-list (`app.door_route`), call scripts. |
| `0011_internal_api` | Hub read models and actions, phone lookup, missed calls, the minute tick, IndexNow queue, the pinned grants. |
| `0012_alert_emails` | Site alert emails (raised, recovered), job failure alerts from the tick, public IndexNow key. |

Rules that matter: the server role may call only the functions pinned in `db/tests/02_security.sql`; staff functions are reachable only through `app.door`; every table has row-level security and no browser grants; the app never runs free SQL (`rpc()` calls one function by name). A new door name is a new migration that replaces `app.door_route`.

Tests: `db/tests/01_rls.sql` to `07_alert_emails.sql` (127 assertions).

## Email

Catalogue `emails/catalogue.json`, templates `src/emails/templates.ts`, one theme `src/emails/theme.ts`. Sent in R1: `enquiry_received` (visitor), `staff_enquiry_new`, `staff_enquiry_waiting`, `staff_site_alert`, `staff_site_recovered` (staff). A failed tick job raises a site alert, so it is emailed as `staff_site_alert`. Staff emails carry no contact details; they link to the portal.

## Settings

Admin > Settings. Groups: brand, contact, email, leads, form, compliance, seo, careers. Notable defaults: unassigned alert after 10 minutes, a claim holds 60 minutes without a first reply, first reply target 60 minutes, refused countries CU, IR, KP, SY, search scope core.

## Integrations and env var names

Hub (SSO, internal API): `HUB_INTERNAL_URL`, `HUB_PUBLIC_URL`, `HUB_ISSUER`, `SSO_AUDIENCE`, `SESSION_SECRET`, `INTERNAL_KEY_ID`, `INTERNAL_KEY_SECRET`, `INTERNAL_KEY_ID_NEXT`, `INTERNAL_KEY_SECRET_NEXT`, `HUB_KEY_ID`, `HUB_KEY_SECRET`. Database: `DATABASE_URL`. Tick and limits: `TICK_SECRET`, `RATE_SALT`, `UNSUBSCRIBE_SECRET`. Turnstile: `TURNSTILE_SECRET`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`. Email: `EMAIL_MODE`, `AWS_SES_ACCESS_KEY_ID`, `AWS_SES_SECRET_ACCESS_KEY`, `AWS_SES_REGION`, `AWS_SES_CONFIGURATION_SET`, `SES_SNS_TOPIC_ARN`, `RESEND_API_KEY`. App: `APP_ENV`, `APP_URL`, `APP_VERSION`.

Scheduled jobs: one, the minute tick (`src/server/jobs/tick.ts`): database jobs, site alert emails, email render, email send, IndexNow every five minutes. Each job's outcome is reported: a failure raises one site alert, the next success clears it.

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
| Phone: customer lookup by phone, missed-call lead and call-back to-do, call helper scripts tab | New, built. |
| SEO foundation, per-service search copy, sitemap, robots, OG image, llms.txt, IndexNow queue, SEO audit | New, built; the audit passes. |
| Careers page from the central feed | New, built; the feed address is a setting. |

## Left in R1

1. End to end tests at 375 and 1440 with axe, the Lighthouse budget and the crawl as every role (no browser on the build machine). The home page look was not screenshot-compared for the same reason.
2. Search Console: the connect flow, the daily sync job and the SEO admin page (tables are migrated). IndexNow is ready (`/indexnow.txt`, queue, tick job) and starts when the key is typed into Admin > Settings > Seo.
3. The per-person alert rules and quiet hours screen; push.
4. `enquiry_continue` email (needs saved drafts of a half-filled form).
5. Call and Text buttons with `from=` the shared number, texts through the hub, phone notes box (tables exist), number tagging.
6. A screen to add redirects (the `app.redirect` table is applied to unknown addresses; rows are added by migration for now).
7. Sample case studies ("Sample items") and the live map.
8. gitleaks, and the deploy with its live verification, once GitHub and the server are connected.

Queued from the owner rules for later releases: programmatic SEO launch set with the quality gate (R2 here: it needs the live chain data feed and real prices), lead-capture prize games (R3), iOS and Android apps (R2a).

## For the platform repo (SHARED_TODO candidates)

- The kit's package exports do not expose `track/emit.ts` or `db/postgres.ts`; this repo carries `src/lib/track-local/emit.ts` and its own driver adapter in `src/lib/db/repo.ts`.
- The kit's `callSql` passes objects as JSON text with a `::jsonb` cast; with the `postgres` driver and unprepared statements that value is encoded twice. This repo uses `$n::text::jsonb` (`src/lib/db/call.ts`).
- Kit `jsonld.service()` points its provider at `#business`, which an online business without LocalBusiness markup does not have; this repo builds its own Service node.
- The hub contract has no route for a missed call; this repo answers `POST /internal/v1/calls/missed {phone, call_id}`.
- The central careers role feed has no written shape yet; this repo reads `{roles: [{id, title, business, location, type, summary, open}]}` and tolerates others.
- Kit outbox never sends marketing through Resend; the owner rule (marketing on Resend) is met here by running marketing rows with Resend as the only sender.

## Open owner steps

`docs/handoff/OWNER_STEPS.md`.
