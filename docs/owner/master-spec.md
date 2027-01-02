# TokenRocket master spec

What TokenRocket is, what it sells, pricing and fees, roles and portals, workflows, integrations and accounts, the owner's rules, what is done, what is open and known bugs. Written Dec 4, 2026 (sections 8 to 10 updated Dec 23) for the move to the Claude Code project (one project for all businesses, one repo each).

How to use it: this file summarises. The rules with the owner's words, dates and Done when lines are in `docs/owner/requirements.md` (REQ ids below). Build detail: `CLAUDE.md`, `docs/handoff/` (BUILD_PLAN, OPEN_QUESTIONS, SEO_PAGES, GO_LIVE, OWNER_STEPS), the knowledge base and `docs/releases/`. Rules for every Almash business: almashdev/almash `docs/owner/requirements.md` and its master spec. Never write account, card or ID numbers, keys or personal details here.

## 1. What it is

A web3 launch and growth services brand: community building, marketing and growth for crypto projects worldwide. A public site turns visitors into project enquiries, proposals the client accepts, signs and pays in crypto, and a client portal to follow the project. Domain: tokenrocket.ca.

## 2. Offerings

- Six web3 services, each with its own page (launch, community, marketing and growth)
- Proposals with a signed statement of work
- Projects, milestones, invoices and scope changes in the client portal

## 3. Pricing and fees

Every price and fee is a setting an Admin can change, never a constant in code. Values marked OPEN_QUESTIONS are working defaults the owner has not confirmed.

- Price list in USD for international clients and CAD for Canadian clients, HST only for Canadian clients (OPEN_QUESTIONS 4)
- Deposit and invoices paid in crypto to company wallets; refunds sent in crypto (OPEN_QUESTIONS 5)

## 4. Roles and portals

| Role | Does |
|---|---|
| Admin | Everything, wallets |
| Sales | Enquiries, proposals |
| Delivery | Projects and milestones |
| Finance | Invoices, crypto confirmations, refunds |
| Client | Proposals, payments, project portal |

Staff sign in through the Almash hub (single sign-on). Every Admin upgrade also goes to each relevant staff portal. Hiring pages feed the central Almash careers page.

## 5. Workflows

- Enquiry > proposal > statement of work signed > crypto deposit confirmed on chain > project and milestones > invoices > done

## 6. Integrations and accounts

| Service | Use |
|---|---|
| Almash OVH server | App container behind Caddy, Postgres from migrations, storage, scheduler |
| Cloudflare | DNS, proxy, WAF, Turnstile |
| GitHub | Source of truth for code and database; CI |
| Amazon SES | Every email |
| Phone | no phone line (email and in-account updates only) |
| Payments | TokenRocket takes client payments in crypto to its own wallets (stablecoins, ETH, BTC on the networks set in Admin > Wallets), never through a card processor or Stripe (owner Nov 15). |
| Google | Workspace mailbox and aliases, Search Console |
| Server AI | Live chat and auto-replies; Gemini only for image generation |
| App stores | Almash Corp Apple and Google developer accounts |
| Almash hub | Single sign-on, lead inbox, internal API `/internal/v1` |

## 7. The owner's rules (list; words, status and proof are in the REQs)

The status is only in `docs/owner/requirements.md`, so it cannot differ here.

- REQ-001 Port the CarmaCars Nov 28 hotfixes
- REQ-002 One infrastructure like CarmaCars; OpenClaw removed (platform REQ-019, REQ-020)
- REQ-003 Every CarmaCars upgrade and fix is ported here by copying the code
- REQ-004 SEO pages built from the CarmaCars SEO spec as the template
- REQ-005 An app launched on the App Store and Google Play, ranking high
- REQ-006 Live, with every part of the setup working
- REQ-007 Own branding everywhere; the owner's name never public
- REQ-008 Shared staff tools from CarmaCars: central inbox, hottest leads first, PDF signing, tips, call helper
- REQ-009 Growth: Growth operator role, backlinks, ChatGPT profile, social content calendar, holiday promos
- REQ-010 Investor portal and self-healing site
- REQ-011 No phone line for TokenRocket
- REQ-012 Card processor: Stripe and Helcim are out
- REQ-013 The master spec and this file hold everything; nothing lives only in chat
- REQ-014 tokenrocket.ca back on Cloudflare with its nameservers changed
- REQ-015 Crypto payments only
- REQ-016 Guide, academy and investor deck per business
- REQ-017 Mobile text fits; What's new and Report a bug on every build
- REQ-018 Accounting on the sites, no Xero
- REQ-019 AI agents per VA role, supervised
- REQ-020 Shared Almash admin and staff portal
- REQ-021 Read each brand's earlier build before rebuilding
- REQ-022 Map every notification and email, then add the missing ones (platform REQ-030, REQ-035)
- REQ-048 Better home hero, games and animations (platform REQ-069)
- REQ-023 The most SEO pages after Ajar: every coin, every reason, every feature, every place (platform REQ-080)
- REQ-024 No business has more than 5 billion SEO pages (platform REQ-084)
- REQ-025 Every removed page redirects once to its closest live page (platform REQ-101, CarmaCars REQ-858)
- REQ-026 Fresh pages for Google's January 2027 core update (platform REQ-110, CarmaCars REQ-1229)
- REQ-027 Cookie jar guessing game, off until an Admin sets a prize (platform REQ-111, CarmaCars REQ-1250)
- REQ-028 The staff portal is easy to move around in and readable on every page
- REQ-029 Free planning tools that bring enquiries
- REQ-030 Case studies and published reviews from real projects only
- REQ-031 Results reports in the client account
- REQ-032 The phone app is complete and ready to submit
- REQ-033 A guides library with real answers
- REQ-034 Every flow tested by trying to break it, and a security audit of today's code
- REQ-035 The phone app is right on iPhone Duo, iPhone and iPad (platform REQ-120)
- REQ-036 One Almash login for clients (platform REQ-114)
- REQ-037 The site says which company runs it (platform REQ-040)
- REQ-038 A page for each person in Sales (platform REQ-041, REQ-115)
- REQ-039 The phone app looks like the website (platform REQ-117)
- REQ-040 Search gaps from the keyword research (platform REQ-012)
- REQ-041 Guides, academy and deck follow every change
- REQ-042 The small gaps from the December tests are closed
- REQ-043 An agent for every staff role (platform REQ-050)
- REQ-044 The app on the Home Screen and the Lock Screen (platform REQ-120)
- REQ-045 A greeting on every holiday (platform REQ-132)
- REQ-046 The CarmaCars improvements of Dec 25: live map, one top bar, bug pictures (platform REQ-112)
- REQ-047 A day is a Toronto day everywhere
- REQ-049 Finish everything that is left

Rules for every Almash business that were also built here (almashdev/almash `docs/owner/requirements.md`): REQ-012 keywords, REQ-040 company name, REQ-041 and REQ-115 personal pages, REQ-050 agents, REQ-069 hero and games, REQ-078 one kit, REQ-101 redirects, REQ-112 every CarmaCars change that fits, REQ-114 one customer login, REQ-117 app look, REQ-120 iPhone features, REQ-132 greetings, REQ-134 every page offered to search, REQ-135 processes by hand, REQ-136 repeated investigations, REQ-137 searchable lists, REQ-141 to REQ-145 answers and follow-up, REQ-149 pages used like a person, REQ-150 one inbox and the feature ledger, REQ-156 alerts.

Also from the shared working rules (CLAUDE.md): output is final; answer, next steps, validation, edge cases; one combined CI run per release; fixes to a live site ship as hotfixes; push finished work without asking; plain short English, no em dashes; never guess a value.

## 8. What is done (Jan 2, 2027)

Built, tested and on the server. Not open to visitors: the domain step in section 9 comes first.

- Website, client account, investor portal, staff and Admin portals and phone app on one code base. The newest database change is in `src/lib/schema-marker.ts`.
- Proposal, signing, crypto payment, projects, milestones, scope changes, refunds and the books. Every coin on every network is tested for exact, short, over, late, dropped and wrong-coin payments.
- One inbox for chats, emails, forms and project messages. Leads with the hottest first and the reason. Documents to sign. Agents for four roles, off until an Admin switches them on.
- Search pages with sitemaps and share images, lead dashboard, live map, live chat, grouped alerts, self-healing, spend guard on AI calls.
- 76 emails in one design, each with its row in `docs/notifications/registry.md`.
- Security audit against the 20 points: `docs/security/audit-2026-12.md`.

Status of each instruction, with proof: `docs/owner/requirements.md`. What exists and where: `docs/KNOWLEDGE_BASE.md`.

## 9. What is open

1. The nameservers of tokenrocket.ca at the registrar, then the rest of `docs/handoff/OWNER_STEPS.md`.
2. Results stats stay hidden until each has a source note (OPEN_QUESTIONS 7).
3. The app on the App Store and Google Play (owner accounts).
4. CarmaCars features that are only partly here: `docs/almash-port/carmacars-port-log.md`, first section.
5. Open questions and their defaults: `docs/handoff/OPEN_QUESTIONS.md`.

## 10. Known bugs and gaps

1. The first price ever read for a coin has no earlier price to check it against.
2. Social posts are written and approved here and posted by a person: there are no accounts to connect, and the site makes no pictures or videos for them.
3. Security points still open, all low: `docs/security/audit-2026-12.md`.
