# TokenRocket knowledge base

What exists and where. History is in `docs/changes`, `docs/releases` and git. Checked Jan 2, 2027; the newest database change is in `src/lib/schema-marker.ts`.

## Where things stand

- The website, client account, investor portal, staff portal, internal API and phone app are built and on the server. The site is not open to visitors before the domain points to it: `docs/handoff/GO_LIVE.md`.
- Payments are crypto only. There is no card processor, no phone line and no texts. Email is Amazon SES only.
- Hosting is the Almash server (container behind Caddy, Cloudflare in front, Postgres on the same server): `docs/hosting/README.md`.
- Status of every owner request: `docs/owner/requirements.md`. Open security points: `docs/security/audit-2026-12.md`.
- **An agent for every staff role** (REQ-050, `0087`, `docs/changes/0087_role_agents.md`): Sales, Delivery, Finance and Admin, each a staff account with only the tools in `docs/agents/agents.json`; after a change there, write a new migration with the output of `almash-agents-sql`. All are off until an Admin switches them on in Admin > Agents. The runner calls `POST /api/agent`.
- **Five agents** (REQ-162, `0168`, `docs/changes/2027-01-02-0168_five_agents.md`): Olivia `support`, Felix `sales`, Gordon `delivery` with the desk `admin`, Victoria `finance`, Skye `growth`. What our team tells clients is in `app.agent_knowledge`; the website's assistant reads the lines an Admin allowed (`src/server/brand-chat.ts`).

## Who uses what

| Person | Sign-in | Where |
|---|---|---|
| Visitor | None | The website, live chat, search, cookie jar game |
| Client | One-time email link | `/account`, `/proposal/<token>`, `/pay/<token>`, the phone app |
| Investor | One-time email link, only addresses an Admin added | `/investor` |
| Staff: admin, sales, delivery, finance | Almash hub with a second step (hub `service` is `delivery` here) | `/staff`, `/admin` (Admin), the phone app |
| Break-glass Admin | Password and authenticator code | `/sign-in/local` |

## Where the code is

| Part | Place |
|---|---|
| Public pages | `src/app/(site)`; page data, sitemap files and counts of the search pages: `docs/seo/grid.md` |
| Client, staff, admin, investor pages | `src/app/account`, `src/app/staff`, `src/app/admin`, `src/app/investor`; shared parts in `src/features` |
| Server actions | `src/server/actions` |
| Phone app API | `src/app/api/m`, `src/server/mobile.ts`, `src/server/mobile-views` |
| Phone app | `apps/tokenrocket-native` (`apps/tokenrocket` is the older web shell); `docs/apps` |
| Hub contract | `src/app/internal/v1`, `src/server/internal.ts` |
| Jobs | `src/server/jobs/tick.ts` lists every job and how often it runs. `POST /api/tick?job=<name>` with the secret runs one now |
| Emails | `emails/catalogue.json`, `src/emails` (one theme), `docs/notifications/registry.md` |
| Crypto | `src/integrations/crypto-chain` (reads chains), `src/integrations/rates` (coin prices), `src/server/jobs/crypto.ts` (the watcher) |
| Shared modules | `@almash/kit`, vendored. Do not edit it here |

## Database

- Schema `app`, 151 tables, numbered files in `db/migrations`. A merged file is never edited.
- The server calls functions by name with `rpc()` and never writes free SQL. It can call only the functions listed in `db/tests/02_security.sql`.
- Staff actions go through `app.door`; `app.door_route` maps each name to a function and its roles. A new name is added with `patch_fn` in a new migration.
- Money, permissions and state rules are in the database, each with a test in `db/tests`.
- The newest number is in `src/lib/schema-marker.ts`. The deploy stops when the code expects a newer database.

## How money moves

1. A signed proposal makes a deposit invoice; the balance is invoiced on delivery. `app.client_owed` lists what a client owes; every page and the app read it. An accepted change moves the price up or down (`app.scope_change_apply`).
2. On `/pay/<token>` the client picks a coin and gets an exact amount, an address and a time limit.
3. The watcher reads the chain every minute, matches the transfer to the quote and waits for confirmations.
4. Too little, too much, late, a wrong coin or an unknown transfer goes to Finance as a to-do. Finance links it or ignores it.
5. A person sends refunds by hand and records the transaction hash. Company wallets are public addresses only.
6. Every payment and refund makes one balanced entry in the books.

## Checks

`npm run check` runs everything. The parts are in `scripts/check-all.sh`: text, lint, types, unit tests, migration guard, database tests, generated types, build, smoke, end to end at 375 and 1440, `npm audit`.

Settings are at Admin > Settings. Environment names are in `.env.example`; what each is for is in `docs/handoff/SETUP.md`.
