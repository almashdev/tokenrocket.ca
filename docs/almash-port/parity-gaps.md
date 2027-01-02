# Parity gaps against CarmaCars (REQ-068, Dec 5 2026)

Owner words: "Make sure every Almash build is just as nice if not nicer than the CarmaCars build in terms of features and processes and flows and interactive aspects and layout and pages and search-ability" and "There's a lot of gaps, not just that. Fill them".
Columns: what CarmaCars does, what TokenRocket did, the fix, status. Method: CarmaCars `main` route list and each flow read next to this repo's routes, database functions and emails.

| # | CarmaCars | TokenRocket before | Fix | Status |
|---|---|---|---|---|
| 1 | Tasks desk (add, assign, snooze, done list) | To dos only on Today and in alerts | `/staff/tasks`, `task_add`, migration 0046 | done |
| 2 | Unanswered desk (leads and messages, late marked) | Only leads on Today | `/staff/unanswered`, setting `unanswered.message_target_minutes` | done |
| 3 | Messages inbox | Messages only inside each project | `/staff/messages` (Needs a reply first), since 0156 one inbox at `/staff/inbox` | done |
| 4 | Live now | Visitors page only | `/staff/live` with counts that need a person | done |
| 5 | Reports and KPIs | Results stats (public numbers) only | `/staff/reports`, `/admin/kpis`, setting `kpi.reply_rate_target_pct` | done |
| 6 | Money desk | Payments and Accounting, no overview | `/staff/money` (aging, received, refunds, transfers to match) | done |
| 7 | Bug reports with pictures, logs, triage, urgent To do, hub inbox | One text box on Alerts | kit bug-report module, `/api/bug-report`, `/staff/bug-reports`, `/admin/bug-reports`, migration 0047 | done |
| 8 | Referral partners, rewards | none | partners, client links `/r/CODE`, attribution on the lead, reward recorded once and marked sent by hand, `/staff/referrals`, migration 0048 | done; client reward rate is a Setting, 5 percent since 0054 (owner: "5 or 10", Admin can raise it) |
| 9 | Account Rewards page | none | `/account/rewards`: own link, counts, rewards | done |
| 10 | Reviews: ask, review page, desk, publish | none | `/staff/reviews`, `/review/[token]`, "Ask for a review" on a delivered project, emails | done; published reviews show on `/reviews` once there are `reviews.minimum_to_show` of them (0078, `src/app/(site)/reviews/page.tsx`) |
| 11 | Cancellation policy page | Only inside the statement of work | `/cancellation-policy` reading `billing.cancel_refund_pct` | done |
| 12 | How it works | `/how-we-work` exists | none | not applicable: already built |
| 13 | Account profile, notifications | exist | none | not applicable |
| 14 | Quo calls, call scripts, missed-call rows | none by rule | none | not applicable: no phone line (owner decision 2026-11-15) |
| 15 | Hiring desk | hub | none | not applicable: hiring lives in the hub |
| 16 | Reconciliation desk | Payments "transfers to match" and Accounting month close | linked from Money | not applicable: covered |
| 17 | Link expired and two-step pages | Each link page explains itself and offers sign-in; staff two-step is the hub's | none | not applicable |
| 18 | Company documents desk | Statements of work only | build with the shared documents work | done in 0053 (library, versions, archive); documents to sign for up to 10 people in 0118, `/staff/to-sign` |
| 19a | On-site search | none | kit search (556ae1b): header dialog on every public page, `/api/search/index`, `tests/e2e/search.spec.ts` | done |
| 19b | Live chat on the local AI | none | kit chat: migration 0051, `/api/chat`, widget, `/staff/chat` (Admin, Sales), tick job; the model address `LLM_URL` is a server step, without it every chat goes to a person | done |
| 19c | Visitor map and pulse, portal sounds, what's new, gift cards, wallet card, Lighthouse CI template | none or part | What's new (0055), portal sounds (kit AlertSound, mute in the footer), the live visitor map (0098, 0110, `src/app/staff/visitors/page.tsx`), Lighthouse (`tests/lint/lighthouse.mjs`, a switch on the `ci` workflow) and the Apple Wallet project pass (kit wallet, hidden until the Apple certificate is set: almash docs/almash-port/wallet-pass-owner-steps.md). Gift cards: decided not to build (owner call Dec 5: TokenRocket sells B2B services) | done; the wallet pass waits for the Apple certificate (owner) |
| 20 | Store app shell, push | R2a store app planned in BUILD_PLAN | the native app `apps/tokenrocket-native`, every page with its own screen (`parity.json`), push (`src/server/jobs/push.ts`), widgets and Lock Screen (0091) | done; the stores wait for the owner's accounts (`docs/apps/native-publish.md`) |
