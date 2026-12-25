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

## 7. The owner's rules (summary; full wording in the REQs)

- REQ-001 Port the CarmaCars Nov 28 hotfixes (done on the rebuilt app; design kit guard open)
- REQ-002 One infrastructure like CarmaCars; OpenClaw removed (in progress)
- REQ-003 Every CarmaCars upgrade and fix is ported here by copying the code (in progress)
- REQ-004 SEO pages built from the CarmaCars SEO spec as the template (not started)
- REQ-005 An app launched on the App Store and Google Play, ranking high (not started)
- REQ-006 Live, with every part of the setup working (in progress)
- REQ-007 Own branding everywhere; the owner's name never public (in progress)
- REQ-008 Shared staff tools from CarmaCars: central inbox, hottest leads first, PDF signing, tips, call helper (not started)
- REQ-009 Growth: Growth operator role, backlinks, ChatGPT profile, social content calendar, holiday promos (not started)
- REQ-010 Investor portal and self-healing site (not started)
- REQ-011 No phone line for TokenRocket (done)
- REQ-012 Card processor: Stripe and Helcim are out (not started)
- REQ-013 The master spec and this file hold everything; nothing lives only in chat (in progress)
- REQ-014 tokenrocket.ca back on Cloudflare with its nameservers changed (not started)
- REQ-015 Crypto payments only (done)

Also from the shared working rules (CLAUDE.md): output is final; answer, next steps, validation, edge cases; one combined CI run per release; fixes to a live site ship as hotfixes; push finished work without asking; plain short English, no em dashes; never guess a value.

## 8. What is done (Dec 24, 2026)

Built and tested. Not live: the domain step in section 9 comes first.

- Website, client account, investor portal, staff and Admin portals and phone app on one code base; database migrations up to 0076.
- Proposal, signing, crypto payment, projects, milestones, scope changes, refunds and the books. Every coin on every network is tested for exact, short, over, late, dropped and wrong-coin payments.
- Search pages with sitemaps and share images; lead dashboard, live chat, grouped alerts, self-healing, spend guard on AI calls.
- 55 emails in one design.
- Security audit against the 20 points: `docs/security/audit-2026-12.md`.

Status of each instruction, with proof: `docs/owner/requirements.md`. What exists and where: `docs/KNOWLEDGE_BASE.md`.

## 9. What is open

1. tokenrocket.ca into the Almash Cloudflare account and its nameservers at the registrar, then the rest of `docs/handoff/OWNER_STEPS.md`.
2. Results stats stay hidden until each has a source note (OPEN_QUESTIONS 7).
3. The app on the App Store and Google Play (owner accounts).
4. Open questions and their defaults: `docs/handoff/OPEN_QUESTIONS.md`.

## 10. Known bugs and gaps

1. Extra money (an overpayment or a transfer nobody can match) has no refund path in the system. Finance gets a to-do and settles it by hand.
2. The referral reward counts tax and does not shrink after a refund.
3. An unpaid deposit gets no reminder email.
4. Merging two leads ignores who owns them, and a won or lost lead can still be claimed.
5. The first price ever read for a coin has no earlier price to check it against.
6. Security points still open, all low: `docs/security/audit-2026-12.md`.
