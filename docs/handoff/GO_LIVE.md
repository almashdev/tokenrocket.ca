# TokenRocket go-live

What it takes to put tokenrocket.ca live, in order. Checked 2026-11-20 against branch `almash-rebuild` (schema 0035). Nothing has been deployed, no money spent. The full owner list is `docs/handoff/OWNER_STEPS.md` (rows 23 to 28 are new from the R48 port).

State today: the R48 port is in code (books, notification preferences, social calendar, lead origins and duplicate merge, data-check banner, mobile API and Expo app, hub card, skeletons and motion, BIMI logo, runtime Turnstile key).

## Check status

| Check | Where | Status |
|---|---|---|
| Database suite (all files) | local scratch Postgres | Passes locally except as noted in NEXT.md; full suite also runs in CI |
| Types, ESLint on changed files, touched unit tests (copy, ledger package, BIMI) | local | Pass |
| Learn accuracy gate (`learn:check`) | local and CI | Passes |
| Production build, smoke, SEO audit, end to end | CI (draft PR almash-rebuild to main) | Waits for CI; never run on the small machine |
| Native app type-check and tests | CI `native` job; deploy waits for it | Waits for CI |
| Security audit, 20-point checklist | Opus session | Pending |

## Owner clicks, in order

Rows 1 to 22 of `OWNER_STEPS.md` are unchanged. New from the port:

| # | What | Unblocks |
|---|---|---|
| 23 | Books: set the setting `ledger.usd_cad` (USD to CAD rate) or let finance set it each month; until set, USD payments wait as a to-do. Ask the accountant about GST/HST on crypto receipts and who closes each month | Correct books |
| 24 | Hub card: nothing to click; TokenRocket answers the hub's signed `GET /summary` once the hub contract keys exist | The TokenRocket card on the hub |
| 25 | Turnstile: put `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET` in the server env (the site key is read at run time, never at build). Without the secret, public forms are refused in production | Every public form |
| 26 to 28 | Store apps and phone alerts, BIMI, social calendar | See `OWNER_STEPS.md` |

TokenRocket does not use the shared (647) 575-3377 line. Failed email raises a to-do; stale email jobs are dropped after 6 hours.

## Public form check

Every public form (contact, quote, lead, sign-in help) sends the Turnstile token; the server verifies it and fails closed in production. The client address is read only from `CF-Connecting-IP`.

## R48 item states

| Item | State |
|---|---|
| Skeletons, motion tokens, logo line-draw | Done |
| Tips | Not applicable (no in-person staff service) |
| Comms fallbacks | Done |
| Notification preferences (clients, staff) | Done |
| Hiring and onboarding | In the hub |
| Terms pop-up, data-check pop-ups | Existing terms gate; country check banner added |
| Fee evidence and dispute kit | Crypto payments carry the transaction hash; no card disputes |
| Rewards | Not applicable |
| Social calendar | Done (monthly draft, staff approve, a person posts) |
| SEO | Existing kit plus lead origins and duplicate merge |
| Branded mail | SPF, DKIM, DMARC with the server; BIMI logo in repo, certificate is row 27 |
| Guides accuracy gate | Done |
| Native app | Done in code (`apps/tokenrocket-native`) |
| Ledger | Done (migration 0032, Toronto dates, Accounting page) |
| Security audit | Pending (Opus) |

## Round 4 (2026-11-25)

No new owner step for this build. The weekly staff meeting invites reach this build's staff from the hub once the hub sends email; in-site calls need the shared LiveKit (almash `docs/handoff/GO_LIVE.md`, round 4).
