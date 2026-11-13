# TokenRocket: owner steps for R1

Only what needs the owner. Everything else is done by the deploy. Nothing here needs a laptop left on; each step is a few minutes in a browser.

| # | Step | When | What to click or type |
|---|---|---|---|
| 1 | Domain on Cloudflare | Before the first deploy | If `tokenrocket.ca` is not on the owner's Cloudflare yet: at the registrar, change the nameservers to the two Cloudflare names. Nothing to do if it is already there. |
| 2 | GitHub repository | Before the first deploy | Create (or confirm) the private repository for this site in the company GitHub organisation and approve the deploy key. The local history must be cleaned first: see "Before pushing to GitHub" below. |
| 3 | Search Console | Deploy day | Sign in to Google once; click Allow on Admin > Site health > Search Console when the connect button ships (see "Left in R1"). |
| 4 | Resend account | Before the first email | If the brand has no Resend account: sign up and accept the terms. The API key goes into the server env file (`RESEND_API_KEY`). |
| 5 | Mailing address and legal name | Before any marketing email | Admin > Settings > Brand: type the legal entity name and the mailing address. Marketing email stays off until the address is set (the database refuses it). |
| 6 | Sanctions list review | Before launch | Admin > Settings > Compliance: the refused country codes default to CU, IR, KP, SY. Confirm or change the list with counsel. |
| 7 | Results stats proof | When ready | Admin > Results stats: each of the four numbers stays hidden until a source note is typed (where the number comes from and when it was counted). |
| 8 | Break-glass sign-in | Once, after the first deploy | On the server: `node --experimental-strip-types scripts/local-admin.ts on`, store the password and authenticator secret it shows in the password manager, and run the SQL line it prints. |
| 9 | Legal texts | Before launch | Read `/privacy` and `/terms`. They are plain drafts written for this site and should be reviewed by counsel. |
| 10 | Careers feed | When the central careers page is live | Confirm the role feed address in Admin > Settings > Careers (default `https://almash.ca/api/careers/roles?business=tokenrocket`). |

## Before pushing to GitHub

The first commit of this repository (the import of the old site) contains the old contact route with a personal mailbox written in the code. The route is gone from the code, but the address is still in the history. Before the repository is pushed anywhere, rewrite that first commit (or start the remote from a squashed commit) so the address never reaches GitHub.

## Done without the owner (for the record)

Server env file from `.env.example`, database and app slot, DNS records, Turnstile widget, SES identity and SNS topic, email aliases for the desks (projects@, privacy@, hello@), hub registration (brand row, scripts tab, internal API keys), the minute tick timer.
