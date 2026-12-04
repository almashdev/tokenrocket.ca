# 0043: site errors, self-healing and the Admin's quiet inbox

Ported from CarmaCars release 50 (`4701_r50_site_errors`, `4800_r50_self_heal`, `4801_r50_self_heal_guides`, `5051_r50_admin_email_quiet`, `5052_r50_crash_todo_groups`, `5063_r50_admin_now_cap`) through the kit 0.2.0 templates `sql/site-errors.sql.tmpl`, `sql/self-heal.sql.tmpl` and `sql/admin-email-quiet.sql.tmpl`, as they are (round 5 of the port, REQ-003, REQ-010).

## What it does

- **Site errors**: the server's own request errors (`src/instrumentation.ts`, Next's onRequestError, kit `serverErrorRow`; not-found and redirect signals left out) and real browser crashes (kit `clientErrorKind` = crash, from `/api/client-error`, at most 5 an hour from one address) are kept 30 days, at most 300 an hour. A crash adds to the open To do of its error signature; the To do closes after 24 quiet hours (tick job `crash_sweep`).
- **Self-healing**: every minute the tick reports each job's result (`app.heal_tick_report`), runs again once a job a fix asked for, then runs the engine (`app.job_heal`, kit `tickWithHeal`). What no fix clears is escalated once: one alert to each Admin, one top To do. Money is never fixed automatically; here that also covers the crypto jobs (`heal_is_money` matches crypto, wallet and chain).
- **Admin > Self-healing** (`/admin/self-healing`, in the Admin menu): what needs you, what is being fixed, what was fixed this week, the fix library (Switch off, Switch on) and the server's last report. Admins only.
- **The Admin's quiet inbox**: a staff email to an Admin goes at once only for the kinds set to "at once" (approvals, site alerts, payments received, client messages, and the emails that are already one a day or a month), at most 3 an hour (more wait for the daily email: the kit's cap); the rest becomes one line in a daily email at 07:00 Toronto (`admin_digest`, in the TokenRocket theme). Each Admin sets each kind under Admin > Settings, **Emails to you**.

## Changed for TokenRocket

- The site calls the app functions directly as `service_role`; 13 functions are added to the pinned list in `db/tests/02_security.sql`. The tables keep no grant for the server role.
- The outbox names its email in `code`; the gate reads `code` when `template` is empty.
- The daily email is an email job (`app.admin_digest_queue`), rendered by the email pipeline like every other email.

## Not ported, and why

- The site_errors, site_health and search_console_issues connector tools: this build has no Admin connector.
- Staff roles other than Admin: self-healing and email rules are Admin-only (no staff role sees site health).

## Security

New tables in `app` with row-level security and no browser or server-role grant; every function `security definer` with a fixed `search_path` ending in `pg_temp`; the gate is a plain trigger that calls a definer function.

## Tests

`db/tests/43_self_heal.sql` (the wiring here), the kit's `sql/tests/16_site_errors.sql`, `17_self_heal.sql` and `18_admin_email_quiet.sql`, and the kit unit tests `heal.test.ts`, `client-error/server.test.ts`, `email/admin-digest.test.ts`. Email: `admin_digest` renders in the TokenRocket theme (`emails/emails.test.ts`).

## Guides

Admin guide: **Self-healing** and **Emails to you**.
