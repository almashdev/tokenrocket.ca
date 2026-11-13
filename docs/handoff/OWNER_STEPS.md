# TokenRocket: owner steps

Only what needs the owner. Everything else is done by the deploy. Nothing here needs a laptop left on; each step is a few minutes in a browser.

| # | Step | When | What to click or type |
|---|---|---|---|
| 1 | Domain on Cloudflare | Before the first deploy | If `tokenrocket.ca` is not on the owner's Cloudflare yet: at the registrar, change the nameservers to the two Cloudflare names. Nothing to do if it is already there. |
| 2 | GitHub repository | Before the first deploy | Create (or confirm) the private repository for this site in the company GitHub organisation and approve the deploy key. The local history must be cleaned first: see "Before pushing to GitHub" below. |
| 3 | Search Console | Deploy day | Admin > SEO > Connect Search Console, sign in with the Google account that owns the property for the domain, leave Search Console ticked, click Allow. Needs the Google OAuth client first (step 11). |
| 4 | Resend account | Before the first email | If the brand has no Resend account: sign up and accept the terms. The API key goes into the server env file (`RESEND_API_KEY`). |
| 5 | Mailing address and legal name | Before any marketing email | Admin > Settings > Brand: type the legal entity name and the mailing address. Marketing email stays off until the address is set (the database refuses it). |
| 6 | Sanctions list review | Before launch | Admin > Settings > Compliance: the refused country codes default to CU, IR, KP, SY. Confirm or change the list with counsel. |
| 7 | Results stats proof | When ready | Admin > Results stats: each of the four numbers stays hidden until a source note is typed (where the number comes from and when it was counted). |
| 8 | Break-glass sign-in | Once, after the first deploy | On the server: `node --experimental-strip-types scripts/local-admin.ts on`, store the password and authenticator secret it shows in the password manager, and run the SQL line it prints. |
| 9 | Legal texts | Before launch | Read `/privacy` and `/terms`. They are plain drafts written for this site and should be reviewed by counsel. |
| 10 | Careers feed | Nothing to do | The careers page reads the fixed central feed (`https://almash.ca/api/careers/roles?business=tokenrocket`) by itself and links to almash.ca/careers when it cannot be reached. |
| 11 | Google OAuth client | Before step 3 | In Google Cloud Console (the company project): APIs and Services > Credentials > Create OAuth client (Web application), redirect address `https://tokenrocket.ca/admin/seo/callback`; enable the Search Console API. The id and secret go into the server env (`GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`). |
| 12 | Shared phone number | When the hub is live | Nothing to type here: the hub sends this site the shared number (hub settings). Call and Text buttons use the device's own phone until it arrives. |
| 13 | Search pages: chains and prices | When ready to publish them | Admin > Search pages: switch on only the chains we really deliver on, type the number of projects delivered there (or leave it empty), and enter our starting price and weeks for each service. Until then every chain page stays noindex and out of the sitemap. |
| 14 | Chain data source | With step 13 | Pick the provider of the live chain figures and put its JSON address in Admin > Settings > Seo ("Chain data feed"; shape in `src/integrations/chain-feed/adapter.ts`), or type figures by hand with their source in Admin > Search pages. Figures older than 48 hours turn a chain's pages noindex. |
| 15 | Cloudflare cache rule for search pages | After the first deploy | One Cache Rule for `/services/*/*` and `/cost/*`: eligible for cache, respect origin headers. |
| 16 | Store apps | When R2 client accounts ship | Follow `docs/apps/publish.md` (Almash Corp Apple and Google accounts, Firebase project, upload key, GitHub secrets). |

## Before pushing to GitHub

Done 2026-11-13: the history was rewritten so the personal mailbox that sat in the old contact route is in no commit (the import commit now carries a placeholder). Anyone holding an older clone of the local repository must clone again, not push.

## Done without the owner (for the record)

Server env file from `.env.example`, database and app slot, DNS records, Turnstile widget, SES identity and SNS topic, email aliases for the desks (projects@, privacy@, hello@), hub registration (brand row, scripts tab, internal API keys), the minute tick timer.
