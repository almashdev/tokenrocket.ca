# CarmaCars port log

Each time CarmaCars ships, the fixes that belong to the shared platform are ported here and this log says through which CarmaCars commit. Read it first the next time: port only what CarmaCars changed after the commit below.

**Ported through CarmaCars origin/r50-hotfix2 `d0b957ff` (2026-12-04, rounds 5 and 6, see below).** Earlier: **Ported through CarmaCars `carmacars/carmacars` origin/r50-int `f363f2ab` and origin/r51-booking `a3aa34c9` (2026-11-24): release 50 (hotfix 3650, 3700 to 3820) and release 51 booking (3900). Not yet: origin/r51-guide (`eb44daf1`, Guide me, 3950).** Before this: `ac859ff3` (hotfix 3420, 3430, release 49), then release 48 (`docs/changes/*r48*`, `docs/almash-port/progress.md`).

## 2027-01-02: the one list is the platform ledger

Since Dec 31 2026 every CarmaCars requirement, email and timed job is sorted in one ledger for all businesses: `docs/almash-port/carry-over.json` in almashdev/almash (platform REQ-150), with the file that proves it for each business, or the reason it does not fit. Its daily check says when CarmaCars has something new. Ports are recorded there, and here only what is still open. The work of Dec 5 to Dec 26 is in the platform's `docs/almash-port/carmacars-port-dec22.md`.

Read for TokenRocket on Jan 2 2027, against this code with migration 0156: 87 features have a proof, and every named file and word was found. 61 do not fit, each with its reason. Of the 24 lines marked open, 0155 (one inbox) closed five: one inbox, a failed job stays visible, mail set aside is on a page, a slow page is told, one history for each person. The ledger still has to say so. These 19 are open:

| Ledger line | What is missing here |
|---|---|
| marketing-sends | Only holiday greetings can be sent. No newsletter or campaign to consenting people, and no screen with send counts. |
| promo-calendar | Prize code ending and next project mails exist. A sale or an event still has no screen where a person writes one email to everybody who agreed to get them. |
| staff-email-from-record | Staff write from a lead and a reply comes back to it. The project and the client page still have no email box. |
| lead-routing-waves | Claim, hold and claim expiry exist. No timed waves or round-robin that offers a lead to one person after another. |
| record-manual-payments | Staff can record a payment and link a stray transfer, but cannot void, split or move a payment recorded on the wrong invoice. |
| invoices-to-anyone | Invoices exist only on a project. Finance cannot invoice another person or company with a pay link. |
| expenses-receipts | Expenses are manual ledger entries: no receipt file, who paid, reimbursement, recurring cost or monthly reminder. |
| finance-overview-reports | Books, ageing and a monthly statement exist, but not money made and cost per project. |
| discount-codes | The game gives a code with a stated validity, but nothing can apply or check it on a proposal, the winner gets no email with it and no credits are listed. |
| quote-builder-flow | Writing, editing, versions and reopening exist. No preview of what the client will see before sending and no checklist of what is still missing. |
| overdue-steps-warn | Reopen, void with a reason and silent edits exist. Staff cannot backdate or undo a project or milestone step, or override a blocked one with a logged reason. |
| customer-agreement-esign | Online signing with audit trail and signed copy works. No Admin way to mark the statement of work signed another way with a reason. |
| private-files-retention | Only signed copies and staff documents are held. A client cannot upload files to a project, and project files have no timed deletion. |
| account-merge | One person with two client accounts (two emails) cannot be merged or told; only duplicate leads merge. |
| sales-portal-tools | Sales writes and sends proposals but has no way to collect on them: no pay link or remind button for Sales. |
| staff-digests | One morning digest per role. No evening or weekly digest. |
| role-portals | Each person has one role, so a mix of roles cannot be combined; no view-as. |
| staff-calendar-invites | Clients can download project dates. Staff get no invite or cancellation by email for events. |
| view-as-read-only | An Admin cannot open a customer account and see what that person sees. Add "View as" that shows every page and refuses every change (pattern: piggybank _view_as_start). |

## 2026-12-04 port, rounds 5 and 6 (kit 0.2.0, self-healing, CarmaCars r50-hotfix2 to Dec 4)

**Round 5 copied the CleanGuys port of CarmaCars release 50 (`f4df37d3`, 4701, 4800, 4801, 5051, 5052, 5063); round 6 read CarmaCars origin/r50-hotfix2 to `d0b957ff` (Nov 28 evening to Dec 4), 2026-12-04.** The kit is re-vendored whole from the almash repo main (kit 0.2.0, `packages/kit/VENDORED_FROM`), replacing 0.1.7 and its local patches. `docs-master-spec` is merged (REQ-001 to REQ-021).

| Item | Here |
|---|---|
| Kit 0.2.0 re-vendored (REQ-003) | done: one copy of the almash repo main, no local patch left |
| Site errors, one crash To do per error (4701, 5052) | done: migration `0043_r5_self_heal.sql`, `src/instrumentation.ts`, `/api/client-error` logs real crashes |
| Self-healing: engine on the tick, Admin > Self-healing, heal agent (4800, 4801; REQ-010) | done: same migration, kit `tickWithHeal` in `src/server/jobs/tick.ts`, `/admin/self-healing`; crypto jobs count as money (never fixed automatically) |
| The Admin's quiet inbox, daily summary, Emails to you (5051, 5063) | done: same migration (the gate reads the outbox `code`), `admin_digest` email in the TokenRocket theme, Admin > Settings |
| REQ-180 no email, text or push to test accounts | not needed: `notification_outbox_guard` is here since kit 0.1.2 |
| REQ-181, REQ-182 owner names never public (build check) | done: kit 0.2.1 vendored (SEO audit fails a page or sitemap naming an owner), emails/emails.test.ts checks every template |
| REQ-178 one-tap new terms at sign-in | done: the one-tap screen exists since R2 (`billing.terms_version`); Admin > Clients now shows the version and date accepted (migration `0044_r6_terms_shown.sql`). Investors: kit `investor/` (kit lead). Staff: the hub |
| REQ-166 one Not opened, one Passed to you per request | n/a: no unopened-alert escalation here; the waiting-lead email is one per lead and person (dedupe key) |
| REQ-148, REQ-167 sitemaps from stored rows, live pages only, failing file named | done before: `app.seo_sitemap` reads `app.seo_page_state` where indexable; no landing pages; `src/lib/sitemap-guard.ts` names the file and reason |
| REQ-151, REQ-152 design kit guard, one place per job in menus | kit lead (kit check first) |
| REQ-541 deploy fails when Admin alerts cannot send; resignation emails the Admin | kit lead (kit and deploy step) |
| REQ-542 Visitors and live map read failures kept in site errors | done by round 5: `/staff/visitors` does not catch its reads, so a failure reaches `onRequestError` and the site errors |
| REQ-165 refused Google sign-ins in site errors | n/a: no Google sign-in (clients by emailed link, staff by the hub) |
| REQ-667, REQ-612, REQ-680 crawlers never get the Busy 503; off-market pages 410 | n/a: no Busy 503 gate (only the sitemap's own 503 on a failed read) and no off-market pages |
| REQ-186, REQ-118, REQ-671 drawn e-signatures, signed PDFs, signing always finishes | n/a: the statement of work is signed by typed name at acceptance, not an ID-checked agreement; signed copies are certified already (`signed_copies` job) |
| REQ-154 narrated academy videos; REQ-707 late Quo delivery | kit lead; REQ-707 also n/a (no phone line) |
| Checks | DB suite 545 assertions, 0 failed; unit tests 122 pass; types, lint, text check and migration guard pass (Postgres 16, local) |

## 2026-11-25 port, round 4 (academy visuals and jokes, calendar invites, calls, townhall slides)

**Round 4 ported CarmaCars origin/r50-int `adb3c5c2` (4000 to 4002, 4201, 4510 to 4513, 4600, 4620, 5000, 5010, 5011) and the owner's joke rule of 2026-11-24, 2026-11-25.** The kit (vendored from the almash repo, kit 0.1.8, `packages/kit/VENDORED_FROM`) now has the academy visuals (`learn/visuals.tsx`, `learn/icons.ts`, the See it check, pictures of 150 KB or less) and the joke rule in `learn/content.ts` (optional, written for its own question, never shared, under 90 characters).

| Item | Here |
|---|---|
| Academy: a See it visual in every section (4201) | done: every section (6) ends with a See it lesson: a simple SVG flow, Do and Do not pairs and an icon list, each with alt text, in this brand's colours through the portal tokens; content migration `0042_learn_content.sql`. No annotated screen yet: those need webp captures of the running build (150 KB or less, checked by `learn check`), added when the build runs. |
| Academy jokes per question (owner rule 2026-11-24) | done: the shared pool is gone; 7 of 30 questions have a wrong, light answer written for that question (about one in three, none on safety, legal, money, ID or damage). |
| Calendar invites by email (5000) | n/a here: the weekly staff meeting runs in the hub for all Almash staff and the hub emails each of this build's staff the invite (.ics, updates, cancels); interview invites come from hub Hiring. |
| In-site calls (5010, 5011) | n/a here: the meeting and interview calls run in the hub, behind the kit's provider seam, off until the shared Almash LiveKit is configured (almash `infra/livekit/`). |
| Townhall deck slides (4600, 4620) | n/a here: this build had no townhall; the hub's weekly meeting deck covers every business (visitors from this build's `visitors*` counts, alerts, disputes, bug fixes). |
| Owner/supplier step pipeline (4510 to 4513) | n/a: no owners or listers. |
| Monthly check-in visits (4000 to 4002) | n/a: no long rentals. |
| Admin connector read tools | n/a: no connector in this build. |
| Checks | `learn check` passed; vendored learn unit tests 9 passed. |

## 2026-11-24 port, round 3 (Guide me)

| Item | Here |
|---|---|
| Guide me (engine, button, preference, runs, step files) | done: `0040_guide_me.sql` (kit `sql/guide-me.sql.tmpl`, no table grant to the server role, the three functions on the pinned list), `/api/guide-me` (staff, or `?as=client`), the coach in the staff header for every role and on the client portal home, four step files with their `data-guide` anchors, checked by `src/features/guide-me/flows.test.ts`; `docs/guide-me-coverage.md`. |
| DB suite | fresh database: 520 assertions, 0 failed. Fixed on the way: `06_internal.sql` still pinned the marker at 38 after 0039, and `scripts/db-test.sh` now grants the test helpers to the browser and server roles (the investor portal's test switches roles and stopped with `permission denied for schema test`). |

## 2026-11-25 port, round 3 (investor portal, academy, sweeps)

**Round 3 ported CarmaCars origin/r50-investor-docs `609d10db` (4300, 4301), origin/main `424b8e28` (300 ms), `243ac107` (disabled hints) and `a810549a` (4200: academy jokes), 2026-11-25.** The kit (vendored, `packages/kit/VENDORED_FROM`) now has `investor/` with `sql/investor-portal.sql.tmpl` and its SQL test, the academy joke check in `learn/content.ts`, and `disabledHint` on the `ui/Act.tsx` button.

| Item | Here |
|---|---|
| Investor portal: Documents library and What's new for investors (4300, 4301) | done: migration `0039_investor_portal.sql` (kit `sql/investor-portal.sql.tmpl`), `/investor` (sign-in by a one-time emailed link, dashboard, **Documents**, **Updates**), Admin > **Investors** (documents and people), emails in TokenRocket branding (sign-in link, invitation, New document / New version once per version to every active investor), portal notices, PDFs (under 20 MB, read from their bytes) through 5-minute signed links, decks as https links, versions kept, hide and show. What's new for investors from `src/content/deck-updates.json` with the deny list (no sister business, vendor, cost or build talk). The ready documents (`investor-docs/TokenRocket/`) are not committed (the repo is public and there is no safe local seed path): an Admin uploads them in the Documents section after deploy. |
| Monthly check-in visits for long rentals (4000 to 4002) | n/a: only Ajar (EJAR) and Boook have long rentals. |
| Academy: one joke option per question (4200) | done: every quiz question has one funny wrong option (`joke`, its index; `learn check` refuses a question without one), content migration `0041_learn_content.sql`. |
| Academy: a visual (See it lesson) in every section (4201) | pending: needs screenshots of the live screens (a running build); the scenes already take an image. |
| Admin connector read tools (3870, 3871) | n/a: no Admin connector in this build. |
| Every disabled button has a hint (site-wide) | done: every disabled button in `src` says why (one moment while it works, or what to do first); the kit `Act` button takes `disabledHint`. Left to the helper doing them: the card pages, Report a bug and Guide me. The prize games keep their own state. |
| Every animation at or under 300 ms (site-wide) | done: every UI transition and animation at or under 300 ms, line draws included; ambient loops (spinners, skeleton shimmer, marquees) and the prize games keep their own timing. |
| EJAR photo pipeline (renders, gate, retries) | unchanged (see round 2). |

## 2026-11-24 port, round 2 (the rest of release 50)

**Round 2 ported through CarmaCars origin/main `376600b3` (`424b8e28`: the production card provider is Helcim) and origin/r50-investor-docs `609d10db` (read, not ported yet), 2026-11-24.**

The kit (vendored, `packages/kit/VENDORED_FROM`) now has: Helcim as the only card processor (`cardProvider` never returns Stripe; production unset means helcim, off until its keys exist; no Stripe origin in the CSP or the payment permission), `queueManualPayouts` with `sql/manual-payout.sql.tmpl` (a payout due becomes an Admin To do; marking it done records it sent by hand), `bug-report/` with `sql/bug-report.sql.tmpl` (button, form, page capture, redacted logs, server checks, the Admin inbox, the hub inbox kind `bug_report`, the copy above every pop-up and the left-edge tab under 48rem), `guide-me/` with `sql/guide-me.sql.tmpl` (engine, coach, link, step file check, preference and run tracking for staff and every portal's people), and `photos/` with `sql/photo-render.sql.tmpl` (render chain, gate, three tries, timeouts counted, spend cap, flags; the real photo stays until a render passes).

| Item | Here |
|---|---|
| Helcim everywhere, nothing on Stripe | n/a: no card payments; the kit is re-vendored. |
| Connect payouts become manual e-Transfer Admin To dos | n/a |
| Report a bug (base feature, above pop-ups, left-edge tab) | n/a this round. |
| Guide me (engine, button, preference, runs, step files) | pending. |
| Photo processing pipeline (renders, gate, retries, flags) | n/a |
| EJAR lister agreement | n/a |
| Monthly check-in visits (r50 4000) | pending: next pass, adapted where this build has the feature. |
| Academy: one joke answer per question, a visual in every section (4201) | pending: next pass, adapted where this build has the feature. |
| Admin connector read tools (comms, recordings, ID checks, invoices with HST, signed photo links, payer matching) | pending: next pass, adapted where this build has the feature. |
| Investor portal: Documents library and What's new for investors (r50-investor-docs 4300, 4301) | pending: the branch was pushed during this round; it needs its own pass (an investor portal where none exists). |
| Gallery counts renders toward the phone gate | pending: next pass, adapted where this build has the feature. |
| Every disabled button has a hint; animations at or under 300 ms (site-wide sweep) | pending: the site-wide sweep (every page) is the next pass; the screens changed here have their hints. |

## 2026-11-24 port (release 50, release 51 booking)

The kit (platform repo `almash-rebuild`, vendored here, patch note in `packages/kit/VENDORED_FROM`) carries the shared parts: `payments/provider.ts` (`cardProvider`, `cardSetupFromEnv`, `offPayments`, `CardsOffError`), `payments/helcim*.ts` (the Helcim adapter, API client, fake, confirm and webhook handlers, HelcimPay.js browser helper; unit tests in `helcim.test.ts`), `payments/etransfer.ts` (the e-Transfer steps), `sql/helcim.sql.tmpl` (the Helcim store, SQL test `08_helcim.sql`), Helcim in `security/csp.ts`, `runPayouts` leaving payouts queued when the processor has no Connect, `ui/BugOverPopup.tsx` with `ui/bug-overlay.ts`, and the approval kinds `reimbursement` (money, decided in the portal) and `booking_request` in `internal/bridge.ts`. The hub's Admin inbox and its morning and end-of-day digests take any approval kind a business sends (`hub.approval.kind`, digests group by kind), and the inbox labels the two new ones.

| Item | Here |
|---|---|
| Card processor seam (Helcim, Stripe, off, fake; e-Transfer when off) | n/a: payments are crypto; there is no card form. |
| Field and staff expenses: whose money paid | n/a: no expense uploads. |
| Photos: one studio look, processed renders on hero and home, no heavy decoding in a request | n/a: no product, listing or vehicle photos. |
| Sign before transfer, owner documents prefilled | n/a: no owners or listers. |
| Book instantly or Request to book | n/a: no bookings. |
| Report a bug clickable above every pop-up | done: the staff shell mounts the kit `BugOverPopup`, which opens Report a problem on Alerts above any pop-up. |
| Guide me (r51-guide) | skipped: r51-guide was not ported in this pass. It needs its own release: the coach engine and component go into the kit first, then each business writes step files for its own key workflows and puts the step anchors on its live screens. |

## 2026-11-24 port (hotfix 3420, 3430, R49)

- CSP and Stripe domains: Stripe.js frames on `*.js.stripe.com`, Link on `link.com`, and the Permissions-Policy payment grant, in the vendored kit `security/csp.ts` (kept in step; no Stripe page on this site). A kit patch note is in `packages/kit/VENDORED_FROM`; the same change goes upstream in the platform repo.
- Squish and wrap: Staff Today, Site health and SEO tiles stack under 360px (`src/app/staff/page.tsx`, `src/app/admin/health/page.tsx`, `src/app/admin/seo/page.tsx`, `src/app/admin/seo/pages/page.tsx`).
- Portal gates before streaming (a `loading.tsx` must not turn a redirect or a 404 into a 200): checked, already in place from the November HTTP status rule (portal layouts gate sign-in above the boundary; no `loading.tsx` above a public page that can 404 or redirect). The investor gate (R49) has no counterpart here.
- Security definer `search_path` ending in `pg_temp`: migration `db/migrations/0037_definer_search_path.sql` and its DB test (`docs/changes/0037_definer_search_path.md`).
- Types: `src/lib/db/types.ts` regenerated from the migrated schema after the new migration (the schema marker is in it); regenerate it with every migration.
- Date fields are native inputs, so the portalled-date-picker and typed-day fixes do not apply.
- Skipped, CarmaCars-only: offers and their hold and pay rules, deposits on cars, fleet and tolls, field jobs, gift cards (3600), the renter e-Transfer wording, RBC specifics, the Cloudflare Worker upload path (BR-3), the connector tools (`stripe_find_payments`, `etransfer_check`) and the CarmaCars notification map (`scripts/notification-map.json`).
- Not ported yet, needs its own release (per-business design: the roles that report and decide, the payable it settles, the screens, emails and notices, the guides): the **Renter sent an e-Transfer / Check e-Transfer** report flow (3610) and the **Finance dashboard with bank import and matching** (3480). The kit's `app.manual_payment_record` (finance and admin limits) and `payment_unlinked_resolve` (linking a processor payment that no reference knows) already exist in every build that has the kit payments template.
