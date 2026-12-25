# TokenRocket setup

Everything outside the code. Owner clicks are in `OWNER_STEPS.md`; the order of the opening is in `GO_LIVE.md`. Secrets go into the server env file (`almash secret set tokenrocket NAME`) and the GitHub environment `production`, never into chat, a commit or a doc.

| Part | How it is set |
|---|---|
| Hosting | The Almash server: one container (Next.js standalone, `infra/Dockerfile`) behind Caddy (`infra/site.caddy`) and Cloudflare. Deploy from GitHub Actions. |
| Database | Own Postgres database on the server; migrations run in the deploy; the app signs in as a role that may only call the functions pinned in `db/tests/02_security.sql`. |
| Env names | `.env.example` lists every one with what it is for. |
| DNS | Proxied records for `@` and `www`; SES DKIM, SPF, DMARC and MAIL FROM records. |
| Forms | A Turnstile widget for the domain: `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET`. |
| Email | Amazon SES for every email: `AWS_SES_*`; bounces and complaints through SNS to `/api/webhooks/ses` (`SES_SNS_TOPIC_ARN`). Desk addresses (projects@, privacy@, hello@, investors@) are aliases. |
| Files | Nothing to do: the server sets the site's own storage. |
| Staff sign-in | The hub: `HUB_*`, `SSO_AUDIENCE`, `SESSION_SECRET`, internal key pair `INTERNAL_KEY_*`. |
| Jobs | The server calls `POST /api/tick` every minute with `TICK_SECRET`. |
| Payments | Admin > Wallets holds public addresses only. Network and price readers use public addresses by default; `CRYPTO_*` points them elsewhere. No key here can move funds. |
| Apps | `docs/apps/native-publish.md`. |

There is no phone line, no texts, no card processor and no third-party analytics.
