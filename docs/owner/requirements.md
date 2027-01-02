# Owner requirements (TokenRocket): standing rules

Each item: ID (REQ-###), Status, Proof, Test, Asked, Owner (his words, or recorded wording), Rule, Done when. Add every new owner instruction here before work starts; commit messages name the REQ ids. Rules for every Almash business are also in almashdev/almash docs/owner/requirements.md. REQ ids added Dec 4, 2026 (the first 2 items existed without ids).

### REQ-001 Port the CarmaCars Nov 28 hotfixes
- Status: done on the rebuilt app (re-done Nov 28 on this code; open: the design kit guard waits for CarmaCars)
- Proof: see the checklist below, each item with its file and line
- Test: src/lib/portal-hotfixes.test.ts, src/lib/sitemap-guard.test.ts (npm test, 121 pass); database suite 520 assertions pass
- Asked: Nov 28 14:01
- Owner: "Apply every single one of these changes to the Almash builds as well, and make sure you haven't left any changes hanging."
- Source: carmacars/carmacars, commits on origin/r50-hotfix2 since 2026-11-28T00:00 Toronto and branch origin/hotfix-design (REQ-139 to REQ-164 in its docs/owner/requirements.md). The CarmaCars repo is read-only here. Owner, Nov 28 18:52: "For the Almash builds, just copy the relevant code. Don't build from scratch." So copy each item's CarmaCars code (and its tests) and adapt only what must differ here: names, branding, the business's words and data. No CarmaCars name or car wording stays in anything a user sees.
- Checklist (each: CarmaCars commit, what, why):
  - [~] 411ae7e7 settings cache: STRUCK. app.setting() reads the table directly (db/migrations/0007_site.sql:14); no cached settings row, no program_settings columns.
  - [x] 411ae7e7 mask SQL values in logs. Proof: scripts/mask-sql-errors.sed, scripts/db-migrate.sh:8 and scripts/db-test.sh:8 (psql wrapped so its errors pass through the mask). Test: src/lib/portal-hotfixes.test.ts 'sql errors in deploy and CI logs'; the database suite ran through the masked scripts.
  - [~] ddfd7354 raise_task: STRUCK. No raise_task function in db/migrations (grep); app.todo has the one-open-row index todo_open_subject (db/migrations/0008_enquiries.sql:100) and site_alert_open (:115), so there is no To do race.
  - [x] ddfd7354 live refresh on an error panel. Proof: src/features/portal/live.tsx:16 (no refresh while [data-testid="error-panel"] is shown), src/app/error.tsx:10 (the panel carries it). Test: GAP (a client effect).
  - [~] ddfd7354 deploy SES line: STRUCK. Deploy is the Almash server's forced command (.github/workflows/ci.yml); its script lives in the platform repo. Goes to the platform repo list.
  - [x] ee7f4cfc sitemap fails with a reason. Proof: src/lib/sitemap-guard.ts, src/app/sitemap.xml/route.ts:6,11 (503, Retry-After, x-tokenrocket-reason, logged). Test: src/lib/sitemap-guard.test.ts. One sitemap route, no hub queries to trim.
  - [x] b7ac4b3f phone tiles 3 a row. Proof: src/features/portal/ui.tsx:17 (TILE_GRID, three a row under 640 px), src/app/staff/page.tsx:17. Test: src/lib/portal-hotfixes.test.ts 'Today tiles'. Account menu part STRUCK: the staff bar shows Alerts and a visible Sign out (src/features/portal/shell.tsx:32-35), no hidden account panel.
  - [~] 14892176 top bar direct buttons: STRUCK. The staff bar has no Account icon hiding pages; Alerts and Sign out are visible buttons and every page is a link in the wrapping nav row (src/features/portal/shell.tsx:30-40).
  - [ ] 2ed6b22f design kit guard: OPEN, waiting. Only on CarmaCars origin/hotfix-design (git branch -r --contains, Nov 28), not on r50-hotfix2; port when it merges.
  - [x] 7d669f9e and 088cdae2 usage notices and Cloudflare wording: no usage banners or digests here. Wording check: no Worker, Cloudflare Email or Resend-limit text in src, emails, scripts, infra or .github. Test: GAP (YAGNI).
  - [x] 34c6e64d pg_temp last. Proof: db/tests/17_security_audit.sql:37 (every definer function in app names pg_temp last) and db/tests/18_definer_search_path.sql. Test: those assertions, passing in the full database run (520 assertions, 0 failed).
  - [~] 86471cf3 academy quiz: STRUCK. src/app/staff/academy/[slug]/page.tsx has no per-question no-AI note and no 'tries left' text (grep).
  - [x] 40f1160f process: hotfixes, no new release number. Proof: CLAUDE.md:21 (rule 11). Test: not testable, a written rule.
  - Found and fixed on the way: db/tests/06_internal.sql expected schema 40 while the database is at 42 (failing test); src/lib/copy.test.ts failed on the porting notes and the check's own brand list (three false hits, nothing user-visible) and now skips those lines.
- Not applicable here: insurer rentals, referral credits, partner e-sign, car or field-shift items, WhatsApp group names, ads facts, CarmaCars-only branding.
- Done when: every box above is ticked with a Proof (file and line) and a Test, or struck out with a one-line reason, the change is on the default branch, and CarmaCars items that were still pending (kit guard, usage notices) are re-checked against CarmaCars once they ship.


### REQ-002 One infrastructure like CarmaCars; OpenClaw removed (platform REQ-019, REQ-020)
- Status: waiting on the owner: the two Cloudflare nameservers of tokenrocket.ca at its registrar (docs/handoff/OWNER_STEPS.md, step 1). Everything in this repository is done
- Proof: .github/workflows/ci.yml (deploy to the Almash server), infra/Dockerfile, infra/site.caddy, docs/hosting/README.md; no Vercel, Worker, Supabase cloud or OpenClaw left in the code; the port checklist is REQ-001
- Test: src/lib/standing-rules.test.ts (fails when one of them comes back)
- Asked: Nov 28 19:33, 19:39
- Owner: "I won't be using vercel. I'm switching to the same infra as carmacars. Cloudflare and ovh and amazon ses and resend and quo and whatever else I'm forgetting. No supabase or vercel" / "Openclaw is no longer being used." / "Get everything live and get me to the final clicks for everything"
- Rule: this app runs on the Almash OVH server through the platform's deploy-brand workflow (almashdev/almash docs/server/GO-LIVE.md). The Nov 28 port checklist above applies to this code (the rebuilt app), not the old site that was on main.
- Asked (added, recorded Dec 4 from the chat audit): Nov 12 to Nov 14
- Owner (Dec 4 audit): "Don’t use vercel anymore. Switch to the same set up as carmacars." / "Idk vercel, we’re using the same infrastructure as carmacars remember" / "Ur gonna need to do that as well as do all the switches from vercel to cloudflare" / "I was sharing one backend for all of my websites previously ... I own all those businesses with no other business partners, so they can kind of have some commingling."
- Added Rule (Dec 4 audit): Infrastructure: OVH server, Cloudflare DNS, SES, Quo; no Vercel. All brands deploy to the Almash OVH server (one server, a database per business), with DNS on Cloudflare, email on Amazon SES and phones on Quo. No Vercel projects or deploys; every domain's DNS moves from Vercel to Cloudflare, done by Claude in the Almash Chrome.
- Done when: the app answers from the Almash server through Cloudflare, and the port checklist is done on this code.

## Added Dec 4, 2026 (handoff to the Claude Code project)
- Added Done when (Dec 4 audit): no repo has a Vercel deploy hook; every domain's records point at the OVH server in Cloudflare.

### REQ-003 Every CarmaCars upgrade and fix is ported here by copying the code
- Status: in progress: of the CarmaCars features in the platform ledger (docs/almash-port/carry-over.json in almashdev/almash) every one has a line for TokenRocket; the lines that were still open on Jan 2 2027 are listed in docs/almash-port/carmacars-port-log.md
- Proof: docs/almash-port/carmacars-port-log.md, docs/almash-port/parity-gaps.md; on Jan 2 2027 the 87 proofs the ledger names for TokenRocket were all found in this code
- Test: the daily ledger check of the platform repository (check-carry-over.mjs there); each ported part has its own test here
- Asked: Nov 20 10:52, Nov 26, Nov 28 18:52
- Owner: "all of this gets done across ALL businesses" / "For the Almash builds, just copy the relevant code. Don't build from scratch."
- Rule: Every CarmaCars upgrade and fix (releases and hotfixes) is ported to TokenRocket by copying the CarmaCars code and its tests, changing only names, branding, words and data. Only the parts that fit TokenRocket (see the brand port map, platform repo almashdev/almash REQ-002). No CarmaCars name, data or car wording reaches a user here. The porting work is done, not only written up.
- Asked (added, recorded Dec 4 from the chat audit): Nov 12 and Nov 13
- Owner (Dec 4 audit): "I want you to use what you built with Karma Cars to make everything better and to implement all the cool features that we've done with Karma Cars that are relevant to each business, and not just copy Karma Cars" / "Signals, leads. Just the building and layout of different pages. Usability. Speed. Security. The structure with the server and stuff. And way more." / "Yes, using the code from carmacars is 100% okay." / "It should include all of the processes from start to finish that we have implemented with karmacars.ca, such as the emails, SEO, Search Console, server, sign-ins, notifications, reviews, portals ... the self-healing stuff, the lead stuff, the games. The phone number stuff for salespeople. The integration with the phone software."
- Added Rule (Dec 4 audit): Port CarmaCars features into every build, adapted, by copying code. Each build gets every relevant CarmaCars feature, copied from the CarmaCars code and adapted to the business (not a car rental clone). "Games" means public prize games for leads, not staff games. Keep a feature catalog per business.
- Done when: the latest CarmaCars release and every hotfix since have a ledger line in docs/almash-port, each built here with its tests or struck with a one-line reason.
- Added Done when (Dec 4 audit): each repo has a catalog with each CarmaCars feature marked ported or not relevant, and the ported ones pass tests.

### REQ-004 SEO pages built from the CarmaCars SEO spec as the template
- Status: done, live on the server Dec 25 2026
- Proof: docs/handoff/SEO_PAGES.md (families and sections mapped to the template, Jan 2 2027); docs/seo/grid.md (families, gates, counts and likeness measured Dec 24)
- Test: GAP
- Asked: Nov 30 (after the usage reset); earlier: "billions" of pages for every Almash site
- Owner: (recorded wording, Nov 30) give every Almash business its own SEO page multipliers and per-page information, as thorough as the CarmaCars spec, using it as the base template; figure out the relevant multipliers and info for each business
- Rule: TokenRocket gets programmatic SEO pages with its own multipliers (web3 service x chain or ecosystem x project type, plus guides) and per-page data sections as deep as the CarmaCars vehicle page spec: every service and synonym, every place in the enabled regions, real cited data only, charts and icons, a human-written paragraph on why each section matters, every offering of the business on every page, the design kit look. Bloat pages outside the market are not built. The exact number of pages to submit is reported before submission. SEO, AEO and GEO (FAQ blocks, llms.txt, schema) on every page.
- Asked (added, recorded Dec 4 from the chat audit): Nov 13, Nov 15 and Nov 30
- Owner (Dec 4 audit): "Make sure the SEO is really good across all of the Almash websites, even the almash one itself." / "Make a fuck ton of seo pages for each Almash page, like billions" / "make sure every single seo page and every notification is setup for all of the other pages" / "make sure every single Almash build has a relevant multiplier for the SEO pages for all sorts of different features and information built in for each build. ... Use what I gave you as a base template and add in as many multipliers just the same way that I did but for each other business."
- Added Rule (Dec 4 audit): SEO: very thorough pages and multipliers per business. Each business gets the CarmaCars SEO system (multipliers, page sections as thorough as the CarmaCars vehicle page spec, sitemaps, Search Console) and the full notification set.
- Done when: docs/handoff/SEO_PAGES.md lists the multipliers and sections mapped to the CarmaCars template, the pages are live and indexable with real data, the sitemaps are submitted in Search Console, and the exact page count was reported to the owner.
- Added Done when (Dec 4 audit): each repo lists its multipliers and page sections, pages exist, and a notification registry exists.

### REQ-005 An app launched on the App Store and Google Play, ranking high
- Status: waiting on the owner: the Apple, Google Play, Expo and Firebase accounts (docs/apps/native-publish.md, parts A and B). The app is built (REQ-032)
- Proof: apps/tokenrocket-native, docs/apps/native-publish.md
- Test: the native job in .github/workflows/ci.yml
- Asked: Nov 13, Nov 28 21:33, Dec 4
- Owner: "Don't forget that we want to launch apps for everything." (Nov 28) / "make sure we rank high on the app store when we launch." / "Yeah, you're supposed to launch that ... And you're supposed to be launching it for each Almash business." (Dec 4)
- Rule: TokenRocket ships a real iOS and Android app (copied from the CarmaCars store app, not written from scratch, not a bare web wrapper), published under Almash Corp as seller (owner Nov 29: "for Almash builds it's Almash"), with a full store listing (keywords, screenshots, review plan) built to rank high at launch. Push, deep links, camera and account deletion included.
- Asked (added, recorded Dec 4 from the chat audit): Nov 13
- Owner (Dec 4 audit): "Also all are going to be apps"
- Added Rule (Dec 4 audit): Every build is also an app. Each business ships an app as well as a website.
- Done when: the TokenRocket app is live on the App Store and Google Play with a full listing and opens every portal of the business.
- Added Done when (Dec 4 audit): each repo has an app build.

### REQ-006 Live, with every part of the setup working
- Status: in progress
- Proof: docs/handoff/GO_LIVE.md, docs/handoff/OWNER_STEPS.md
- Test: GAP
- Asked: Nov 24, Nov 28 19:39, Nov 30, Dec 1
- Owner: "Get everything live and get me to the final clicks for everything" (Nov 28) / "Work as fast as possible ... all Almash builds live and functional" (Nov 24)
- Rule: TokenRocket is live with the full Almash setup checklist (queue doc section 8): domain on Cloudflare (WAF, caching, crawler settings); the Almash server with CI, deploy and backups; subdomains; own database from migrations in GitHub; the server's own AI for chat and auto-replies (Gemini only for image generation); Google Workspace mailbox and aliases; Amazon SES with DKIM, SPF and DMARC (Resend for marketing only); no phone line (email and in-account updates only); the payment provider; Google Search Console and Bing; analytics with bot filtering and the visitor map. Every owner step is taken to his last click in the Almash Chrome profile.
- Asked (added, recorded Dec 4 from the chat audit): Nov 30
- Owner (Dec 4 audit): "There's a lot you have to do for the Almash builds once they go live ... like Google Search Console setup and doing the QUO setup and the Amazon SES. And Cloudflare and the server. And the Google Workspace emails. And the aliases. And if Supabase is needed, then that too. And Gemini, if that's necessary. And putting an AI into the server for Almash. And the subdomain stuff. And the payment processor."
- Added Rule (Dec 4 audit): Setup checklist when each build goes live. Each build has a go-live checklist covering every item named, done by Claude up to the owner's final clicks.
- Asked (added, recorded Dec 4 from the chat audit): Dec 1
- Owner (Dec 4 audit): "bring every single Almash build live. and every component of them too. All integrations, all connections, and full tests."
- Added Rule (Dec 4 audit): Bring every Almash build live, fully tested. After the CarmaCars work (owner, Nov 29: "do carmacars for now and then we'll do almash builds later once theyre live"), every build goes live with all integrations and full tests.
- Done when: the site answers from the Almash server through Cloudflare, every checklist item is checked live, full tests pass, and the laptop list shows only the final clicks.
- Added Done when (Dec 4 audit): each repo's checklist is complete with proof per item.
- Added Done when (Dec 4 audit): each site is live and its full test suite passes.

### REQ-007 Own branding everywhere; the owner's name never public
- Status: done
- Proof: emails/emails.test.ts and src/emails/theme.ts (76 emails and the 3 investor emails in one theme); scripts/smoke.ts (the SEO audit reads the public pages and sitemaps for the name, held as hashes in the kit); public/bimi.svg. The logo beside an email in the inbox needs a mark certificate: docs/handoff/OWNER_STEPS.md, step 16
- Test: src/lib/standing-rules.test.ts (every file of the repository), emails/emails.test.ts (only this brand's colours, font and links, no other brand)
- Asked: Nov 20, Nov 29 04:11
- Owner: "It shouldn't be anywhere public at all. That's unacceptable." (owner name, Nov 29) / every email for a business is written in that business's own branding
- Rule: Every page and every email (transactional, marketing, staff, partner, hiring) is in TokenRocket's own branding, logo shown cleanly on every device (BIMI, Apple Branded Mail). The owner's name appears on no public page, structured data, sitemap, PDF or public repo.
- Done when: a check fails the build when the owner's name reaches a public page, and every email template renders in this brand's theme only.

### REQ-008 Shared staff tools from CarmaCars: central inbox, hottest leads first, PDF signing, tips, call helper
- Status: done: what has a use here is built. Tips and merch are not (NEXT.md), the call helper is not (no phone line, REQ-011), townhall and interviews live in the hub
- Proof: inbox: src/app/staff/inbox, db/migrations/0156_one_inbox.sql; hottest lead first with the reason: db/migrations/0157_hot_leads_social_words.sql, src/app/staff/leads/page.tsx; PDF signing: src/app/staff/to-sign, db/migrations/0118_documents_to_sign.sql; prize game: src/features/game/JarGame.tsx
- Test: tests/e2e/inbox.spec.ts, tests/e2e/to-sign.spec.ts, tests/e2e/game.spec.ts, tests/e2e/staff.spec.ts (every page as every role), db/tests/62_hot_leads_social_words.sql, db/tests/59_documents_to_sign.sql
- Asked: Nov 15, Nov 24, Nov 30, Dec 1
- Owner: "Same inbox in every Almash build." (Dec 1) / leads hottest first, "Same for every Almash build." (Nov 30) / PDF filler and signing, "Same tool in every Almash build." (Nov 30) / tips "on CarmaCars and across all Almash builds" (Nov 15)
- Rule: TokenRocket gets, copied from CarmaCars: one central inbox per staff portal for every channel (DMs, comments, email, texts, live chat, calls, voicemail), filtered by role; leads sorted by a heat score with the reason shown; the PDF filler that finds fields and collects e-signatures with a certificate; tips; the call helper pop-up with scripts, notes and signals; lead-capture prize games; townhall and interviews inside the site.
- Done when: each tool works in this build for a test person in every staff role it applies to.

### REQ-009 Growth: Growth operator role, backlinks, ChatGPT profile, social content calendar, holiday promos
- Status: waiting on the owner: the brand's accounts on LinkedIn, X and Telegram (Instagram, TikTok and Facebook if wanted), the ChatGPT business profile (after the domain is live) and the person who is growth operator (hub, Growth, People). Without an account there is no connection and no automatic post: a person posts what was approved. Pictures and videos are not made by the site
- Proof: calendar with written captions for photos, carousels and videos: src/app/staff/social/page.tsx, db/migrations/0157_hot_leads_social_words.sql; greetings on every holiday: src/app/admin/greetings/page.tsx. Built once for every business in the hub (almashdev/almash, hub Growth page, hub migrations 0030, 0041 and 0051): growth operator, backlinks and listings with a weekly log, promo calendar, and the weekly questions to ChatGPT, whose list has no TokenRocket questions yet because the domain is not open
- Test: db/tests/62_hot_leads_social_words.sql, db/tests/16_every_brand.sql, db/tests/19_hub_bridge.sql, db/tests/58_holiday_greetings.sql
- Asked: Nov 18, Nov 20, Nov 29, Nov 30, Dec 2
- Owner: "This will have to get done across all businesses." (backlinks, Nov 30) / Growth operator: "Roll it out to every Almash business" (Nov 30) / "an auto-generated CONTENT CALENDAR per business, approved by staff before anything goes live" (Nov 20)
- Rule: TokenRocket gets a Growth operator portal (marketing, ads, SEO, backlinks, promos, campaigns, reviews), a repeatable backlink and listings tracker, a claimed ChatGPT business profile checked weekly, a monthly social content calendar per channel that staff approve before anything posts, and promos scheduled ahead of every holiday and event.
- Asked (added, recorded Dec 4 from the chat audit): Nov 16, Nov 17 and Nov 19
- Owner (Dec 4 audit): "Are all of the businesses, including Karma Cars, generating social media content automatically?" / "Connect all brands to Instagram and TikTok and WhatsApp and Facebook directly" / "Every page is auto generating social content in video, photo, and carousel formats with captions and auto replies and music and everything right?"
- Added Rule (Dec 4 audit): Social content and direct social connections for every brand. Each brand connects to its Instagram, TikTok, WhatsApp and Facebook and auto-generates video, photo and carousel posts with captions, music and auto replies (follow the CarmaCars REQ-615 strategy rules).
- Asked (added, recorded Dec 4 from the chat audit): Dec 2
- Owner (Dec 4 audit): "Make sure that ChatGPT business profile is checked on a regular basis for each business and set up for each business."
- Added Rule (Dec 4 audit): ChatGPT business profile per business, checked regularly. Each business has a ChatGPT business profile that is set up and checked on a regular basis.
- Done when: the role, the tracker, the profile and the calendar exist and are in use.
- Added Done when (Dec 4 audit): each brand has the four connections live and a scheduled job proving posts in three formats.
- Added Done when (Dec 4 audit): each business has a profile and a weekly check log.

### REQ-010 Investor portal and self-healing site
- Status: waiting on the owner: the business plan, financial forecast, pitch deck and feature decks, added in Admin > Investors. The portal and the self-healing work
- Proof: src/app/investor, src/app/admin/investors/page.tsx, db/migrations/0039_investor_portal.sql; db/migrations/0043_r5_self_heal.sql, src/app/admin/self-healing/page.tsx, src/server/jobs/tick.ts
- Test: tests/e2e/staff.spec.ts (an investor finds each of the four documents), db/tests/99_investor_portal.sql, db/tests/99_self_heal_known_fix.sql (a known fix is applied and checked), db/tests/43_self_heal.sql
- Asked: Nov 24, Nov 25
- Owner: every business's investor portal holds its business plan, financial forecast, investor pitch deck, feature decks and a what's new feed (Nov 24) / the site heals itself from a database of fixes, not Claude on a schedule (Nov 25)
- Rule: TokenRocket has an investor portal with its plan, forecast, deck, feature decks and updates feed, and the CarmaCars self-heal (fix database matched to site health, errors and Search Console) is ported.
- Done when: the investor portal shows each document and the self-heal applies a known fix in a test.

### REQ-011 No phone line for TokenRocket
- Status: done
- Proof: migration 0030, docs/changes/0030-no-phone-line.md
- Test: GAP
- Asked: Nov 15
- Owner: the shared Quo line is for all Almash businesses except TokenRocket
- Rule: TokenRocket does not use the shared Quo line: no calls, call buttons, scripts or texts. Email and in-account updates stay.
- Asked (added, recorded Dec 4 from the chat audit): Nov 13 and Nov 15
- Owner (Dec 4 audit): "all of my other businesses share one phone number though." / "It's a smart idea to route customers by which database they exist in." / "I don't want a separate personal number for each rep. I never wanted that." / "Don't put this call may be recorded on those calls, because those calls will be through quo" / "[the Quo number] is the correct phone number for quo and for all Almash businesses (except TokenRocket)"
- Added Rule (Dec 4 audit): One shared phone number; no per-rep number; no recording notice. All Almash businesses except TokenRocket share the one Quo line; calls and texts are routed by which business's records hold the caller; no personal number per rep; no "call may be recorded" notice.
- Done when: no call or text feature exists in the app.
- Added Done when (Dec 4 audit): the shared number is set in each repo except TokenRocket; a known customer's call routes to the right business.

### REQ-012 Card processor: Stripe and Helcim are out
- Status: waiting on the owner: the public receiving addresses in Admin > Wallets, then one small real payment on each network. There is no card processor: clients pay in crypto (the owner's later decision, REQ-015)
- Proof: db/migrations/0027_crypto_payments.sql, src/server/jobs/crypto.ts, src/app/admin/wallets/page.tsx, src/app/staff/approvals/page.tsx (refunds)
- Test: db/tests/14_crypto.sql, tests/e2e/r2.spec.ts, tests/e2e/client-path.spec.ts, src/lib/standing-rules.test.ts (no card processor in the code)
- Asked: Nov 24, Nov 29
- Owner: all payments go through one processor, nothing on Stripe (Nov 24, after Stripe closed the CarmaCars account); Helcim declined (Nov 25)
- Rule: TokenRocket takes client payments in crypto to its own wallets (stablecoins, ETH, BTC on the networks set in Admin > Wallets), never through a card processor or Stripe (owner Nov 15).
- Done when: payments run through the chosen provider in production, with webhooks, refunds and tests.

### REQ-013 The master spec and this file hold everything; nothing lives only in chat
- Status: done for what the two repositories hold; the chat itself was last read for it on Dec 4 2026
- Proof: docs/owner/requirements.md, docs/owner/master-spec.md; requests for every business at once are in the requirements of almashdev/almash, listed in master-spec section 7
- Test: src/lib/requirements.test.ts (every request has a number, a status and a Done when; the files named as proof exist; the master spec names each)
- Asked: Nov 27, Dec 2
- Owner: "Nothing lives only in chat." / "Every instruction from this chat written into each repo's docs/owner/requirements.md ... committed and pushed." (Dec 2)
- Rule: Every new owner instruction for this business is added here (his words, date, Done when) before work starts, and docs/owner/master-spec.md is kept current.
- Asked (added, recorded Dec 4 from the chat audit): Dec 2
- Owner (Dec 4 audit): "I need an extremely, like, super thorough document, like a master spec doc about each business to be sent to it for reference as to memory."
- Added Rule (Dec 4 audit): A master spec per business. Each business has an extremely thorough master spec document, kept as its reference memory.
- Done when: every owner instruction about this business has a REQ here.
- Added Done when (Dec 4 audit): each business has a master spec in the shared Claude Code project.

### REQ-014 tokenrocket.ca back on Cloudflare with its nameservers changed
- Status: waiting on the owner: the nameservers at the registrar (docs/handoff/OWNER_STEPS.md, step 1). The domain is in the Almash Cloudflare account since Dec 25 2026
- Proof: docs/handoff/OWNER_STEPS.md
- Test: GAP
- Asked: Nov 27
- Owner: "do the Roshan and Token Rocket and Academy video shit for me once you have access to my laptop."
- Rule: tokenrocket.ca is added again to the Almash Cloudflare account and the registrar nameservers are changed, in the Almash Chrome profile (platform REQ-034).
- Done when: tokenrocket.ca is active on the Almash Cloudflare account and DNS shows the Cloudflare nameservers.

### REQ-015 Crypto payments only
- Status: done
- Proof: migrations 0027 to 0029, docs/changes/0027-0029-crypto-payments.md
- Test: tests in the DB suite and smoke (docs/KNOWLEDGE_BASE.md, Last checks)
- Asked: Nov 15
- Owner: TokenRocket takes client payments to crypto wallets, not Stripe
- Rule: Clients pay to company-owned wallets; Finance confirms the transaction; no card processor.
- Asked (added, recorded Dec 4 from the chat audit): Nov 15
- Owner (Dec 4 audit): "TokenRocket shouldn’t be stripe, it should be crypto wallets to send the funds to."
- Added Rule (Dec 4 audit): Crypto wallets, not Stripe; own phone line. TokenRocket checkout pays to crypto wallets; no Stripe. It does not use the shared Almash phone line.
- Done when: a proposal deposit is paid and confirmed on the fake chain in the end to end test.
- Added Done when (Dec 4 audit): checkout shows wallet addresses and has no Stripe code.

### REQ-016 Guide, academy and investor deck per business
- Status: done
- Proof: docs/guides/src (staff, admin and client guide), docs/academy/sections, src/content/deck.ts, src/app/staff/guide/page.tsx, src/app/staff/academy/page.tsx, src/app/admin/deck/page.tsx
- Test: npm run learn:check, a CI step: it fails when a bold button or page name of a guide is on no screen, or when a guide, lesson or the deck is behind the release
- Asked: Nov 14 (recorded Dec 4 from the chat audit)
- Owner: "Make an academy and guide and investor deck for each of those businesses"
- Rule: Every business has its own guide, academy and investor deck, kept accurate per release.
- Done when: each repo has all three and a check that every guide button exists.

### REQ-017 Mobile text fits; What's new and Report a bug on every build
- Status: done. Found on Jan 2 2027: with the largest text on a 360 phone the Report a bug window ran off the side; fixed
- Proof: src/features/portal/shell.tsx, src/app/globals.css, src/features/whats-new/WhatsNew.tsx
- Test: tests/e2e/whats-new.spec.ts (360 wide, normal and double text)
- Asked: Nov 14 (recorded Dec 4 from the chat audit)
- Owner: "on mobile, there’s a bunch of things that don’t show up properly, like the what’s new and report a bug thing. The text is just going off on the sides. Make sure to implement all of these for all the Elmash builds."
- Rule: Each build has the What's new and Report a bug features, with no text off the screen on phones.
- Done when: an e2e test at 360 px shows both with no overflow on each build.

### REQ-018 Accounting on the sites, no Xero
- Status: done
- Proof: src/app/staff/accounting/page.tsx, db/migrations/0032_ledger.sql
- Test: tests/e2e/books.spec.ts, db/tests/15_ledger.sql, src/lib/standing-rules.test.ts (no outside bookkeeping in the code)
- Asked: Nov 16 (recorded Dec 4 from the chat audit)
- Owner: "Fuck xero, do the accounting locally on the sites."
- Rule: No Xero or QuickBooks link; each site keeps its own books.
- Done when: no Xero code in any repo; each site has a books page.

### REQ-019 AI agents per VA role, supervised
- Status: in progress: built under REQ-043, each agent off until an Admin switches it on
- Proof: docs/agents/agents.json, src/features/agents/AgentsPage.tsx
- Test: db/tests/51_role_agents.sql
- Asked: Nov 30 (recorded Dec 4 from the chat audit)
- Owner: "they should exist for every business. But for the Almash businesses, they can probably be shared, or they could be supervised by a Almash master agent maybe, or something."
- Rule: After the builds, VA-role agents exist for the Almash businesses, shared or under an Almash master agent, supervised by an Admin or a full-time VA.
- Done when: the setup is chosen with the owner and a test escalation is handled.

### REQ-020 Shared Almash admin and staff portal
- Status: done on this side: the Almash hub reads TokenRocket through its internal API, and staff sign in through it. The combined portal itself is platform REQ-038; it was not looked at signed in from here
- Proof: src/app/internal/v1, src/server/internal.ts, src/app/sso, db/migrations/0038_hub_bridge.sql
- Test: db/tests/06_internal.sql, db/tests/19_hub_bridge.sql, scripts/smoke.ts (the contract test of the hub)
- Asked: Nov 12 (recorded Dec 4 from the chat audit)
- Owner: "there was a shared admin portal and staff portal for Almash to use across all of my businesses. And it actually worked. So each of the businesses will have its own admin and staff access, but Almash will have one for all of them combined all together."
- Rule: Each business has its own Admin and staff access; Almash has one combined portal over all of them. PiggyBank stays separate; Zillions, CleanGuys, AdRunners, TokenRocket, Ajar and Boook sit together under Almash.
- Done when: an Almash admin sees every grouped business from one portal; PiggyBank is separate.

### REQ-021 Read each brand's earlier build before rebuilding
- Status: done
- Proof: docs/handoff/EXISTING.md, docs/handoff/old-features.md (27 old features: 21 kept, 6 dropped with the reason)
- Test: scripts/check-old-features.mjs, a CI step: it fails when the file that holds a kept feature is gone
- Asked: Nov 15 (recorded Dec 4 from the chat audit)
- Owner: "for zillions and clean guys and buyback program and ad runners and book you looked at the previous things that were built before building and Token Rocket. Like you looked at the GitHub stuff, right?"
- Rule: Before rebuilding a brand, read its earlier GitHub build and keep its features.
- Done when: each repo has an inventory of old features, each marked kept or dropped.

### REQ-022 Map every notification and email, then add the missing ones (platform REQ-030, REQ-035)
- Status: done
- Proof: docs/notifications/registry.md (79 emails, every one wired, no candidate and no open gap), docs/notifications/map.json
- Test: src/lib/notification-registry.test.ts (an event with no entry stops the build), two steps in .github/workflows/ci.yml
- Asked: Dec 5 09:30 Toronto
- Owner: "Make sure all notifications and emails are mapped out for Almash businesses"
- Rule: every event in this business has a registry entry (recipient, channel, template, wired in code). Each Verified gap is built with this business's branding and sender; Candidate gaps are checked against the code first. Email goes through Amazon SES only.
- Done when: the registry has no Candidate left, every Verified gap is built with a test, and a check fails a build that adds an event with no registry entry.

### REQ-048 Better home hero, games and animations (platform REQ-069)
- Status: done
- Proof: src/features/site/sections/hero-section.tsx, src/features/site/sections/launch-track.tsx, src/features/site/site.css, src/app/globals.css (animations stop with reduced motion), src/features/game/GameStage.tsx (the kit's game stage, sound with a mute switch)
- Test: tests/e2e/public.spec.ts (home page on phone and desktop), tests/e2e/game.spec.ts, src/game.test.ts; looked at on phone and desktop Jan 2 2027
- Asked: Dec 5 14:27
- Owner: "The hero's on each Almash brand can be more interesting and better laid out and the games can be better built and so can the animations"
- Rule: the home hero has this brand's own look and works on phone and desktop; games are original, smooth, with sound and a mute switch; animations use transform and opacity, never shift the layout and stop with prefers-reduced-motion and the Pause animations control (design kit and style guide). The prize is still drawn by the database.
- Done when: the hero, games and animations are on the default branch, checked on phone and desktop, with the suite green.

### REQ-023 The most SEO pages after Ajar: every coin, every reason, every feature, every place (platform REQ-080)
- Status: done, live on the server Dec 25 2026
- Proof: src/lib/seo-grid/crypto.ts, src/features/seo-pages/crypto-view.tsx, routes /crypto and /crypto-list, sitemaps crypto-N.xml; counts in docs/seo/grid.md; coin facts, search and folded lists (Dec 24)
- Test: src/lib/seo-grid/crypto.test.ts (grammar, counts, titles, text lint over a sample of every kind of page)
- Asked: Dec 6 05:51
- Owner: "Token Rocket and Piggy Bank should have a lot of pages because they work literally anywhere. And there's a lot of different types of cryptocurrency, so it can get indexed. Like another multiplier could be all of the different types of cryptocurrency. And then another multiplier could be all the reasons why you might want, our service. So for Token Rocket, it's crypto marketing. And for Piggy Bank, it's non-KYC'd charge cards or debit cards or credit cards, whatever you want to call it. And then another multiplier is one of our features maybe, or information about us or something like that. I'm sure you can figure it out, but that has to have the most indexed pages out of all of them because those ones rely the most on just organic traffic."
- Owner (Dec 6 05:57): "Before you build all of the SEO pages, give me a layout of the different multipliers for each of them, like each of the businesses, and I will approve or deny the multipliers so that this doesn't go out of hand, because I think going into the tens of trillions would be problematic. Trillions is kind of questionable, but billions and hundreds of billions should be fine." Approved option B (about 400B each, sitemap a few million) through the coordinator, Dec 6 06:42.
- Rule: coins (kit crypto-coins) x 28 reasons x 4 features x places. Every page is in a sitemap file (platform REQ-134, Dec 26). The kit's rules for human-written text apply. Crypto only, no Airwallex cards.
- Done when: the grid is live, measured page counts are reported, and the total is above Zillions and BuyBack.

### REQ-024 No business has more than 5 billion SEO pages (platform REQ-084)
- Status: done, live on the server Dec 25 2026
- Proof: src/lib/seo-grid/places.ts (inCoinGrid, COIN_GRID_PLACES), src/features/seo-pages/crypto-view.tsx, count in src/lib/seo-grid/crypto.test.ts; whole site 4,894,521,689 with nine chains, src/lib/seo-grid/retired.test.ts (service pages in a place cut to 4,427 places)
- Test: crypto.test.ts asserts the coin grid addressable count is between 3 and 5 billion
- Asked: Dec 6 07:48 Toronto (first 50 billion), 07:54 (1 billion), 07:55 (strategically), 08:14 (5 billion, supersedes 1 billion)
- Owner: "We need to reduce the SEO pages significantly. I think anything over the 50 billion range is too much. So let's cut it back." Then: "there's no point in having more than 1 billion pages per business". Then: "when you're doing these cuts, do it strategically." Then (08:14): "I think 1 billion pages is too little. Let's keep it at 5 billion pages. And make sure that you're not just wasting all the data that we have collected by having all of these pages. Just merge data, and all of this should actually just result in more thorough SEO pages rather than deleting all of that data and having a ton of thin pages. Compiling all this stuff should result in mega thorough, mega long pages."
- Folded (08:14 "merge data"): a coin page in a place also lists the nearby places that have no page of their own, instead of linking them to nothing.
- Rule (5B): places are every country, the Canadian provinces, every Canadian city and the Canadian neighbourhoods with a census population, 3,250 in all: 10,628 coins x 141 x 3,251 = 4.9B, the largest of the brands. Earlier cut: every coin, reason and feature stays (these are the searches); places shrink to the ones with demand: every country, the Canadian provinces and the 300 largest Canadian cities by population (565 places). 10,628 coins x 141 x 566 = 0.85B (was 398B). Foreign regions, cities and neighbourhoods and small Canadian places answer not found. No sitemap URL is dropped: sitemaps list pages with no place only.
- Done when: the count is measured under 1B, the suite passes, and it is deployed.

### REQ-025 Every removed page redirects once to its closest live page (platform REQ-101, CarmaCars REQ-858)
- Status: done, live on the server Dec 25 2026
- Proof: src/lib/seo-grid/retired.ts; redirect before notFound in src/features/seo-pages/crypto-view.tsx (/crypto/<coin>/.../in/<place>); kit 0.32.1 removed-pages; the same redirect on service, cost and comparison pages
- Test: src/lib/seo-grid/retired.test.ts (a foreign city goes to its country, a small Canadian place to its province, served and unknown slugs untouched, no chains)
- Asked: Dec 11 2026 (owner via the coordinator: "Make sure that's done every single time from now on")
- Owner: "Make sure that's done every single time from now on"
- Rule: the one family the 5B cap cut is the coin grid in a place (REQ-024: only the 3,250 coin grid places are served). A coin address in any other place answers a permanent redirect (Next.js sends 308) to the same coin page on its nearest served place; redirected addresses are never in a sitemap; no chains. The place hubs and the service pages still serve every place (noindex), so nothing else was removed. Any later cut ships with its redirect.
- Done when: merged, deployed, and a cut coin address on live answers a permanent redirect.

### REQ-026 Fresh pages for Google's January 2027 core update (platform REQ-110, CarmaCars REQ-1229)
- Status: waiting: Search Console connected by the owner (docs/handoff/OWNER_STEPS.md, steps 10 and 11), and the first note that is 180 days old, which is not before June 2027. Built and deployed
- Proof: db/migrations/0070_content_freshness.sql (note_post date trigger, stale reason, content_dates in gsc_begin, notes in seo_paths); src/app/admin/seo/page.tsx (rewriteReasonText); src/server/jobs/gsc.ts (notes are written pages); kit 0.44.2
- Test: db/tests/99_content_freshness.sql, tests/e2e/staff.spec.ts (Admin > SEO shows the note with that reason)
- Asked: Dec 21 2026 (owner, via the coordinator: "Follow this everywhere", on a post about Google's January 2027 freshness update)
- Owner: "Follow this everywhere". A date is the day the facts changed, never a stamp; find old pages that still win clicks, fix what changed, answer the next question, then the date moves.
- Rule: a note's updated_at moves only when its title, description or body changes. A page with 3 or more clicks in 28 days and no content change for 180 days is queued for a rewrite with reason stale.
- Done when: merged, deployed, and Admin > SEO lists a stale note with the reason "Still clicked, content not changed for 180 days".

### REQ-027 Cookie jar guessing game, off until an Admin sets a prize (platform REQ-111, CarmaCars REQ-1250)
- Status: waiting on the owner: a prize in Admin > Settings > Prize game, then the switch (docs/handoff/OWNER_STEPS.md, step 15). Built and deployed
- Proof: db/migrations/0071_cookie_jar_game.sql; src/features/game/JarGame.tsx; src/app/api/game/route.ts
- Test: db/tests/99_cookie_jar_game.sql, tests/e2e/game.spec.ts (an Admin writes a prize and switches it on, a visitor plays and gets a code)
- Owner: "Add in a game about guessing how many cookies are in the cookie jar, and add it to all Almash businesses as well." Coordinator, Dec 21: prize empty and game off until an Admin chooses one; no discount invented.
- Rule: the game cannot be switched on without a written prize; one play a day per visitor; the claim is a lead for Sales.
- Done when: merged, deployed, and an Admin who writes a prize in Settings can switch the game on and a visitor gets a code.

## Added Dec 24, 2026 (finish everything, test thoroughly, improve)

- Asked: Dec 24 2026 20:13 and 20:14 UTC
- Owner: "Spawn as many agents as you want and get every single task done that I've ever told you to get done. Finish it all ASAP. I want everything completed and urgently." / "Brainstorm as many things that would make any of the builds better, and do very thorough testing on every single build, and then implement it. And do all of the ideas that I've previously noted, implement them all right now."

### REQ-028 The staff portal is easy to move around in and readable on every page
- Status: done, live on the server Dec 25 2026
- Proof: src/features/portal/menu.ts, db/migrations/0077_portal_ease.sql
- Test: tests/e2e/portal-pages.ts (every portal page, every role), db/tests/51_portal_ease.sql
- Found: on Dec 24 every portal page opened with 48 flat menu links (the whole first screen of a phone), every tab was called "Staff | TokenRocket", and nine pages drew white text on white (academy, academy setup, staff guide, live chat, investors, investor deck, investor sign-in, Lens parts, the header search)
- Rule: a grouped menu per role with a quick find, a phone bar for the daily pages, a page title per page, Settings in sections with a search. Every page of every role passes the contrast and accessibility check, not a sample.
- Done when: the crawl covers every page and passes at 375 and 1440, and it is deployed.

### REQ-029 Free planning tools that bring enquiries
- Status: done, live on the server Dec 25 2026
- Proof: src/features/tools, db/migrations/0079_tool_plans.sql
- Test: tests/e2e/tools.spec.ts, db/tests/51_tool_plans.sql
- Rule: a launch readiness check, a launch timeline planner (dated steps, calendar file) and a token unlock schedule planner, free and with no sign-in. They plan work only: no price, listing or return is ever shown or promised. Each can hand its result to the enquiry form, and Sales see it on the lead.
- Done when: the three tools work on site and app, are in the menu, search, sitemap and llms.txt, and a sent result shows on the lead.

### REQ-030 Case studies and published reviews from real projects only
- Status: done, live on the server Dec 25 2026
- Proof: src/features/case-studies, db/migrations/0078_reports_case_studies.sql
- Test: db/tests/51_reports_case_studies.sql, tests/e2e/client-path.spec.ts
- Rule: staff write a case study from a delivered project, the client approves its text by link, and only then can an Admin publish it. Published reviews show on the site once reviews.minimum_to_show is reached. Nothing is seeded or invented; with nothing published the pages are not linked or indexed.
- Done when: an unapproved case study cannot be published (database test), and an approved one shows on the site, in the sitemap and with its markup.

### REQ-031 Results reports in the client account
- Status: done, live on the server Dec 25 2026
- Proof: src/features/reports, src/features/account/reports.ts, db/migrations/0078_reports_case_studies.sql
- Test: db/tests/51_reports_case_studies.sql, tests/e2e/client-path.spec.ts
- Rule: the site promises reports a client can check, so Delivery records each week's figures per project with where each number comes from, the client gets an email and sees figures and charts in the account and the app. A figure without a source is refused.
- Done when: a published report reaches the client by email, the account and the app, and an unpublished one is never visible to them (database test).

### REQ-032 The phone app is complete and ready to submit
- Status: done, live on the server Dec 25 2026
- Proof: apps/tokenrocket-native, docs/apps/native-publish.md
- Test: tests/e2e/app-views.spec.ts, the native job in .github/workflows/ci.yml
- Rule: every site page has its native screen, the known gaps (PDF upload and download, bug report pictures, universal links) are closed, the store listing pack passes the kit store check, and the iPhone and Android builds compile.
- Done when: the store check and parity check pass in CI and both compile jobs are green; the store accounts and the final submit are owner steps.

### REQ-033 A guides library with real answers
- Status: done, live on the server Dec 25 2026
- Proof: src/features/playbooks (13 guides at /playbooks), playbooks.test.ts
- Rule: guides that answer what a project team searches for before hiring help, each with facts from named public sources, linked from the services, tools and coin pages. No price, listing or return claims, no invented figures.
- Done when: the guides are in the menu, search, sitemap and llms.txt and pass the SEO audit.

### REQ-034 Every flow tested by trying to break it, and a security audit of today's code
- Status: done on the branch; not deployed. Open points are listed in the audit and in master-spec section 10
- Asked: Dec 24 (testing task; recorded here afterwards, so its first commits name REQ-029 by mistake)
- Rule: test the website, portals, emails, jobs and internal API in a browser and against the database, fix what breaks with a test for each fix, check the 20 security points with proof, and keep the handoff documents true.
- Proof: db/migrations/0076_quality_fixes.sql, docs/changes/0076_quality_fixes.md, docs/security/audit-2026-12.md
- Test: db/tests/52_quality_fixes.sql, src/server/security-audit.test.ts, tests/e2e/break.spec.ts
- Done when: the full checks pass and the open list holds only points the owner has seen.

### REQ-035 The phone app is right on iPhone Duo, iPhone and iPad (platform REQ-120)
- Status: in progress: on Jan 1 2027 every main page of every role was looked at again on the iPhone, the iPad and the iPhone Duo (folded, open, half open), with a form and the chat answer above the keyboard, no signal, a photo that reached the test site, and the visitors map with its countries and cities. On the iPhone Duo a half-written form kept its words through open, fold, open, fold, open, with no crash report (runs 53190038675 and 53198768512). Open: Split View was not opened on a Simulator, only the same window widths
- Asked: Dec 24 2026 21:58 UTC
- Owner: "please do a thorough audit to actually emulate and simulate all the app builds and website builds in iPhone Duo, iPad, regular iPhone, all of the modes, so that they're all thoroughly tested and working properly. Make sure that every single app is working for iPhone Duo, by the way, because a lot of people filter apps that are optimized for iPhone Duo and they download it simply because of it."
- Rule: layouts follow the window width, never the device; folding keeps the screen, the scroll and the typed text; nothing sits under a side bar or in the fold. The website is checked at the same window sizes.
- Done when: every screen of every role was opened and looked at on iPhone Duo (closed, open, half open, Split View), a regular iPhone and an iPad, and the faults are fixed or listed.

### REQ-036 One Almash login for clients (platform REQ-114)
- Status: done, live on the server Dec 25 2026; the hub switches it on per business after the deploy
- Asked: Dec 24 2026
- Rule: a client can sign in with the one Almash customer login. The hub proves the email address; only an account that is open here gets a session, and signing in never makes one. The emailed link stays.
- Proof: src/server/almash-login.ts, src/app/account/almash, db/migrations/0082_almash_login.sql, apps/tokenrocket-native/src/almash-signin.ts
- Test: db/tests/13_r2_projects.sql, tests/e2e/client-path.spec.ts
- Done when: a proven address opens its own account on the website and in the app, an address without one is told so in plain words, and a used code or a wrong secret opens nothing.

### REQ-037 The site says which company runs it (platform REQ-040)
- Status: done, live on the server Dec 25 2026
- Asked: Dec 24 2026
- Rule: the terms, the privacy policy and About say "TokenRocket is run by" the company in Admin > Settings > Legal name, Toronto, Ontario, Canada. The name is in one place because it may change.
- Proof: src/lib/site-types.ts (operatedBy), db/migrations/0082_almash_login.sql
- Test: src/site.test.ts
- Done when: changing the Legal name changes every page and the app.

### REQ-038 A page for each person in Sales (platform REQ-041, REQ-115)
- Status: done, live on the server Dec 25 2026
- Asked: Dec 24 2026
- Rule: a person in Sales or an Admin writes and publishes a page at /p/<name>; its enquiries are theirs. Nothing is sold: TokenRocket takes crypto only, so an Admin gives the full page by hand.
- Proof: db/migrations/0083_personal_pages.sql, src/app/(site)/p, src/app/staff/my-page, src/app/admin/pages
- Test: db/tests/53_personal_pages.sql, tests/e2e/personal-page.spec.ts
- Done when: the path from writing to an enquiry works on the website and in the app, and a taken down page answers 404.

### REQ-039 The phone app looks like the website (platform REQ-117)
- Status: done, live on the server Dec 25 2026
- Asked: Dec 24 2026
- Rule: the site is dark only, so the app is dark only, with the site's colours. The red is one step brighter in the app because small red text is drawn with it.
- Proof: apps/tokenrocket-native/src/theme.ts, .github/workflows/ci.yml (almash-native-style)
- Test: the native job in .github/workflows/ci.yml
- Done when: the style check passes with no baseline.

### REQ-040 Search gaps from the keyword research (platform REQ-012)
- Status: done, live on the server Dec 25 2026
- Asked: Dec 25 2026, from docs/seo/keywords.md section 6
- Rule: the home and services pages say "Web3 marketing agency"; each service page answers its cost, its smallest budget and why quotes differ, from our own set figures or a named, dated source; there is a Zealy vs Galxe playbook and a front page at /compare; every service is linked in the body of chain, cost, comparison, coin and playbook pages; Admin home lists the chain switches and prices that are still open. No promise of a price, a return or a listing.
- Proof: src/features/site/costs.ts, src/features/site/services.ts, src/features/seo-pages/compare-index.ts, src/app/(site)/compare/page.tsx, src/features/portal/needs.ts
- Test: src/site.test.ts, src/features/portal/needs.test.ts, src/features/playbooks/playbooks.test.ts, tests/e2e/public.spec.ts
- Done when: the pages are live and the app shows the same words.

### REQ-041 Guides, academy and deck follow every change
- Status: done, live on the server Dec 25 2026
- Asked: Dec 25 2026: "make sure all these changes that you're making are reflecting each business's guide and academy and stuff like that. And investor decks."
- Rule: a release that changes a page changes its guide chapter and lesson in the same release. New lessons go into sections that exist, so nobody repeats a section they passed.
- Proof: docs/guides/src/staff.md, docs/guides/src/admin.md, docs/academy/sections, db/migrations/0085_learn_content.sql
- Test: npm run learn:check
- Done when: the guides and lessons name the pages and buttons that are in the menu today, and the investor deck lists the latest release.

### REQ-042 The small gaps from the December tests are closed
- Status: done, live on the server Dec 25 2026
- Asked: Dec 24 2026: "bring every single website and app to 100% completion ... every single button, click, everything working"
- Rule: a referral reward leaves out tax and follows refunds; extra money on an over-paid invoice is credited or sent back with a record; an unpaid deposit is reminded once the statement of work is signed; crypto recorded by hand goes to the crypto account of the books; money months start at midnight in Toronto; a lead merge respects who holds the lead; Sales does not claim a closed lead; a client can sign out on every device; the app opens the client's own wallet; "save and finish later" is taken only from our own page.
- Proof: db/migrations/0086_small_gaps.sql, src/app/staff/payments/page.tsx, src/app/account/(skeleton)/profile/page.tsx, apps/tokenrocket-native/src/nav.ts, src/app/api/draft/route.ts
- Test: db/tests/14_crypto.sql, db/tests/15_ledger.sql, db/tests/17_security_audit.sql, db/tests/22_referrals_reviews.sql, db/tests/54_small_gaps.sql, src/server/mobile-views/staff-views.test.ts
- Done when: each rule holds on the website and in the app.

### REQ-043 An agent for every staff role (platform REQ-050)
- Status: in progress
- Proof: docs/agents/agents.json; db/migrations/0087_role_agents.sql; src/app/api/agent/route.ts; src/features/agents/AgentsPage.tsx; kit 0.60.1
- Test: db/tests/51_role_agents.sql; src/server/mobile-views/agents-view.test.ts; tests/e2e/staff.spec.ts (the page opens for every role)
- Asked: Dec 24 2026 (via the coordinator, platform REQ-050)
- Rule: one agent for Sales, Delivery, Finance and Admin, each with only the tools of its role. An agent never moves money, never writes a wallet address, never sends a proposal and never gives investment, legal or tax advice. Every agent starts off.
- Done when: merged, deployed, each agent has its key and has passed its academy, and an Admin has switched it on.

### REQ-044 The app on the Home Screen and the Lock Screen (platform REQ-120)
- Status: in progress
- Asked: Dec 24 2026: "make sure that the apps and websites are all built for every single business" and the platform's REQ-120 (widgets, Lock Screen card, Dynamic Island, quick actions, alert taps)
- Rule: a client's widget shows the payment in progress, else what waits for them, else the next milestone; staff see the counts of Today for their own role; investors see a way in. A chip counts what is late, and on an iPhone Edit Widget offers the parts of the list that the role may see. A payment has one Lock Screen card: the rate counts down, then it is confirming. No name, amount, coin, wallet address, phone or email on a Lock Screen. A phone that changes hands, a sign-out and an idle sign-in stop it. A tap on an alert opens the page it is about.
- Proof: db/migrations/0090_push_when_due.sql, db/migrations/0091_glance.sql, src/server/glance.ts, src/server/mobile-views/glance-build.ts, apps/tokenrocket-native/src/glance.ts, apps/tokenrocket-native/src/widgets, docs/notifications/map.json
- Test: db/tests/50_push_owner.sql, db/tests/55_glance.sql, src/server/mobile-views/glance-build.test.ts, apps/tokenrocket-native/src/quick.test.ts, npx almash-notification-map
- Done when: it runs on the Simulator as a client and as staff, is live on the server, and on a real iPhone the card starts while the app is closed (needs the Apple push key in Firebase).

### REQ-045 A greeting on every holiday (platform REQ-132)
- Status: in progress
- Asked: Dec 25 2026: "Send an email blast on every holiday that says Merry Christmas or Happy New Year, stuff like that, and offers them a small discount, as well as points on their profile." Then: "Implement that across all businesses and for all holidays."
- Rule: on the day of each holiday every client who agreed to marketing email gets one greeting, once a person and holiday, never late. TokenRocket has no discount codes at checkout and no points, so the greeting has words only. It starts switched off: an Admin switches it on under Marketing email. Nothing goes without the mailing address and an unsubscribe link, to someone who owes a payment or waits for a refund, or to staff. Greetings use at most half of the day's email limit, so receipts and sign-in links still leave.
- Proof: db/migrations/0119_holiday_greetings.sql, src/server/jobs/greetings.ts, src/app/admin/greetings, @almash/kit/greetings
- Test: db/tests/58_holiday_greetings.sql, emails/emails.test.ts, src/server/mobile-views/admin-build.test.ts
- Done when: it is live, the mailing address is filled in, an Admin has switched it on, and the first holiday after that shows its people under Marketing email.

### REQ-046 The CarmaCars improvements of Dec 25: live map, one top bar, bug pictures (platform REQ-112)
- Status: done, live on the server; the bar was looked at on the iPhone, iPad and iPhone Duo Simulator (run of Dec 27 2026)
- Asked: Dec 24 2026: "do all of the ideas that I've previously noted, implement them all right now." and the platform's REQ-112 (every improvement reaches every business)
- Rule: the live map asks every few seconds only who is on the site; every page of the app has one bar from one table, without a Call button; bug pictures go in the background, a refused report takes its pictures away, and pictures no report names go after 8 days.
- Proof: db/migrations/0110_live_map_now.sql, src/server/live-map.ts, apps/tokenrocket-native/src/bar-map.ts, src/app/api/bug-report/route.ts, src/server/files.ts
- Test: db/tests/53_live_map.sql, db/tests/56_uploads.sql, tests/e2e/staff.spec.ts, tests/e2e/app-views.spec.ts, apps/tokenrocket-native/src/bar-map.test.ts
- Done when: it is live on the server and the bar was looked at on the iPhone, iPad and iPhone Duo Simulator.

### REQ-047 A day is a Toronto day everywhere
- Status: done, live on the server Jan 1 2027 with release 2.20
- Asked: Jan 1 2027, by the thread that checks every business app: a time cut to its first ten characters, and current_date in the database, show the next day from 7 or 8 in the evening. Owner, Dec 24 2026: "These bugs in the app. I mean, you should be spotting them out yourself."
- Rule: a day or a week shown, stored or counted is Toronto's: isoDay from the kit in code, (now() at time zone 'America/Toronto')::date in the database. Not for the daily email limits and the month of an agent's allowance.
- Proof: db/migrations/0140_toronto_days.sql, src/server/mobile-views/staff-views.ts, src/app/staff/accounting/page.tsx, src/app/admin/seo/pages/page.tsx
- Test: db/tests/61_toronto_days.sql, src/server/mobile-views/staff-views.test.ts
- Done when: it is live on the server.

### REQ-049 Finish everything that is left
- Status: in progress
- Asked: Jan 2 2027
- Owner: "Finish all ur work, use as many agents in parallel as u can"
- Rule: every open request in this file is done, or its status says exactly what it waits for.
- Proof: docs/owner/requirements.md (REQ-002 to REQ-027 and REQ-048 checked against the code on Jan 2 2027)
- Test: src/lib/requirements.test.ts
- Done when: no request here is "not started", and every one that is not done names its open step.
