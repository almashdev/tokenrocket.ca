# TokenRocket: owner steps

Only the clicks that are left for the owner, in order (checked against the code on Jan 2, 2027). Everything else is done by the deploy or by Claude. Secrets are pasted by the owner into the server's env file, never into chat or a commit.

## To open the site

| # | Step | What to click or type |
|---|---|---|
| 1 | Domain | `tokenrocket.ca` is already in the Almash Cloudflare account (checked Dec 25). At the registrar of `tokenrocket.ca`, set the nameservers to `karsyn.ns.cloudflare.com` and `oswald.ns.cloudflare.com` and save. It takes from minutes to a day. If Cloudflare still says the setup is not finished, open the site there and press Continue to the end. |
| 2 | Company name and address | Admin > Settings > Brand: check the legal name (Almash Corp) and type the mailing address, which is empty. They stand under every email and invoice. Marketing email, also the holiday greetings, stays off without the address. |
| 3 | Receiving wallets | Admin > Wallets: for each network clients may pay on, paste the PUBLIC receiving address and press Save (for Bitcoin, the account zpub). Never a private key or recovery phrase: the site refuses them. A network with no wallet is not offered. |
| 4 | Legal review | Have counsel read `/terms`, `/privacy` and Admin > Statement of work, and the refused countries in Admin > Settings > Compliance (CU, IR, KP, SY). |
| 5 | Break-glass sign-in | Once, after the first deploy, on the server, with the site's `SESSION_SECRET` in the environment: `node --experimental-strip-types scripts/local-admin.ts on`. Run it again if `SESSION_SECRET` ever changes. Keep the password and the authenticator secret in the password manager. |

## To sell and keep the books

| # | Step | What to click or type |
|---|---|---|
| 6 | Prices | Admin > Prices: each package in USD and CAD. Until then every proposal line is typed by hand. |
| 7 | USD to CAD rate | Admin > Settings: `ledger.usd_cad` (CAD for 1 USD). A USD payment waits for it and Finance gets a to-do. |
| 8 | Accountant | Ask: HST on a crypto payment, how crypto is valued on receipt, and the GST/HST filing period. |
| 9 | Working rules | Confirm or change in Admin > Settings: deposit 50 percent, proposals open 7 days, invoices due in 14 days, HST 13 percent for Canadian clients, Finance refunds up to 1,000.00, a coin amount held 30 minutes. |

## To be found

| # | Step | What to click or type |
|---|---|---|
| 10 | Google sign-in for Search Console | Google Cloud Console, the company project: create an OAuth client (Web application) with the redirect address `https://tokenrocket.ca/admin/seo/callback` and enable the Search Console API. Put the id and secret in the server env (`GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`). |
| 11 | Search Console | Admin > SEO > Connect Search Console, sign in with the Google account that owns the property, leave Search Console ticked, Allow. |
| 12 | Results numbers | Admin > Results stats: each number stays hidden until you type where it comes from. |
| 13 | Prices and chains on search pages | Admin > Search pages: switch on only the chains we deliver on. |

| 13a | ChatGPT business profile | After the site is open: chatgpt.com, Business Hub, search TokenRocket, Claim (or Add), choose Website domain and paste the TXT value in the project thread. |
| 13b | Social accounts | Make the LinkedIn page, the X account and the Telegram channel, and send their names in the project thread. Until then a person posts what is approved in Staff > Social. |
| 13c | Growth operator | hub.almash.ca > Growth > People: choose who does listings, links and promos for TokenRocket. |

## When you want them

| # | Step | What to click or type |
|---|---|---|
| 14 | App stores | `docs/apps/native-publish.md`: Apple, Google Play, Expo and Firebase accounts. |
| 14a | Investor documents | Admin > Investors: add the business plan, the financial forecast, the pitch deck and the feature decks. |
| 14b | Agents | Admin > Agents: switch on the agents you want. |
| 15 | Prize game | Admin > Settings: write the prize first, then switch the game on. It stays off without a prize. |
| 16 | Logo in inboxes (BIMI) | Needs a registered trademark and a mark certificate. The logo file is ready (`public/bimi.svg`). |
