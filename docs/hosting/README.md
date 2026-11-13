# Hosting

Owner rule (2026-11-13): no Vercel and no Cloudflare Workers. TokenRocket runs on the Almash server.

- **App:** Next.js `output: 'standalone'` (Node 22) in this business's own container (slug `tokenrocket`), behind Caddy. Cloudflare is DNS and proxy only.
- **Database:** self-hosted Postgres on the same server. Numbered migrations in `db/migrations`, a schema marker, row-level security on every table. The app connects with `DATABASE_URL` as a role that is a member of `service_role`; that role can call only the functions pinned in `db/tests/02_security.sql`.
- **Files:** none in R1. From R2 the server's storage through the kit `storage` module.
- **Scheduler:** the server calls `POST /api/tick` every minute with `Authorization: Bearer $TICK_SECRET` (a systemd timer or the hub tick). The tick runs the database jobs, renders and sends email, and pings IndexNow.
- **Email:** Amazon SES for transactional and staff mail, with Resend as the fallback; marketing mail goes through Resend only. Bounces and complaints arrive at `/api/webhooks/ses` (SNS, signature verified).
- **Analytics:** the first-party beacon (`/api/t`) only. No third-party scripts on public pages.
- **Deploy:** GitHub Actions (`.github/workflows/ci.yml`): the check job, then the deploy job builds the image from `infra/Dockerfile` and hands it to `almash deploy tokenrocket` over SSH with the deploy key. The deploy stops when `/api/health` reports a schema newer than the database. GitHub is the source of truth for code and database.
- **Health:** `GET /healthz` (process up), `GET /api/health` (`{ok, biz, version, schema, db_schema}`).

Removed on import: the Vercel analytics and speed packages, and the direct Resend route. There is no `vercel.json`.
