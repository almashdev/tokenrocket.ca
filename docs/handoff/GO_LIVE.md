# TokenRocket go-live

What is left between this code and an open site (Jan 2, 2027; the newest database change is in `src/lib/schema-marker.ts`, the server shows its own at `/api/health`). Owner clicks: `OWNER_STEPS.md`. The site is not open to visitors yet: `tokenrocket.ca` has no nameservers at its registrar yet.

## Order

1. Owner: the domain (OWNER_STEPS 1).
2. Claude: take the three temporary `tls internal` lines out of `infra/site.caddy` (Cloudflare's Full (strict) refuses that certificate), DNS records, SSL Full (strict), Turnstile widget and keys, the SES identity with DKIM, SPF, DMARC and its bounce topic, email aliases for the desks, all named in `.env.example`.
3. Claude: run the deploy (GitHub Actions, `ci`, Run workflow, deploy). It stops by itself when the checks fail or the database is older than the code (`/api/health` compares both).
4. Claude: check live: `/healthz`, `/api/health`, an enquiry and its email, a staff sign-in through the hub (site and app), a proposal to a paid deposit with a small real transfer on each network that has a wallet, the minute tick (Admin > Site health).
5. Owner: OWNER_STEPS 2 to 5, then open the site.

## State of the checks

| Check | State (load and outage tests of Dec 24, 2026) |
|---|---|
| Security audit, 20 points | Done in November, done again against today's code: `docs/security/audit-2026-12.md`. Nothing high is open. |
| Database suite, unit tests, types, build, browser tests, guides, notification registry | Run on every pull request (`.github/workflows/ci.yml`) |
| Load | 200 visitors at the same moment on the home page and a search page: every answer 200, under 2 seconds on the 4 core test machine |
| Database away | Public pages stay up, forms say what happened and keep the answers, the health address answers 503 |
| Hub, price feed or a network away | The site stays up; a coin that cannot be priced is refused in plain words; a transfer on a network we cannot read stays "seen" |

## Fails closed

Without `TURNSTILE_SECRET` public forms accept only a browser on our own page (a stand-in until the widget exists). Without `LOCAL_FILES_DIR` (the server sets it to a folder outside the container) no document is stored or opened in production. Without `TICK_SECRET` no job runs.
