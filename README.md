# TokenRocket

The tokenrocket.ca site and staff portal: a public marketing site that takes project enquiries, and one portal for staff. Next.js (standalone) with Postgres, hosted in a container on the Almash server behind Caddy.

Start with `CLAUDE.md` (standing rules) and `docs/KNOWLEDGE_BASE.md` (what exists, what is next).

## Run the checks

```
export DATABASE_URL=postgres://postgres@127.0.0.1:5432/postgres   # a throwaway database: it is reset
npm ci
WEB_PORT=3000 bash scripts/check-all.sh
```

`scripts/check-all.sh` runs the text check, lint, types, the migration guard, unit tests, the database suite, the generated types check, the build, the smoke run (pages, enquiry flow, emails, staff sign-in against the kit's fake hub, the hub contract and the SEO audit) and `npm audit`.

## Layout

`src/app` pages and routes, `src/features` UI by area, `src/server` server-only modules, `src/lib` shared code (`src/lib/db/repo.ts` is the only database driver import), `db/migrations` numbered migrations, `db/tests` database tests, `emails/` catalogue and checks, `packages/kit` the vendored `@almash/kit` (see `packages/kit/VENDORED_FROM`), `infra/` container and Caddy files, `docs/` knowledge base, releases, owner steps.
