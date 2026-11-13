# Migrations 0001 to 0012: R1 foundation

| Migration | Change | Source |
|---|---|---|
| 0001 to 0006 | Kit templates: platform, door, signals, alerts, telephony, Search Console | `packages/kit/src/sql/*.tmpl`. The door's allow-list moved to `app.door_route` so later releases add names without editing 0002. |
| 0007 | Settings, services (six seeded from the existing site), results stats (hidden without a source), legal texts, redirects, the public read | New: existing-site rows of the build plan. |
| 0008 | Enquiries and leads: capture with validation, rate limit, region refusal and dedupe; intent rules; visitor sessions and the beacon; to-do and site alert shapes; client errors; bug reports | Ported patterns: contact capture, request part of request to book, sales leads, lead intent rules, visitor signals and history, client errors. Rewritten for project enquiries. |
| 0009 | Email jobs, outbox results, suppression, unsubscribe, stale outbox alert | Ported patterns: outbox, outbox stale, marketing consent. |
| 0010 | Staff sign-in records, break-glass, staff and admin functions behind the door, call scripts | Ported patterns: person roles, lead claims and pool, lead hold, call helper script data. |
| 0011 | Hub read models and actions, phone lookup, missed calls, minute tick, IndexNow queue, pinned grants | Ported patterns: unassigned lead alerts, tasks that close themselves, IndexNow queue. |
| 0012 | Site alert emails (raised and recovered), job failure alerts from the tick, the IndexNow key made public for `/indexnow.txt` | Ported pattern: site alert and recovered sends. |

New code where no source row applied: `app.door_route`, the email job table (templates are rendered by the app, so a job carries a code and data), `POST /internal/v1/calls/missed`, the results stats proof rule, the compliance settings.
