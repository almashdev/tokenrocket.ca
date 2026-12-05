# 0046: desks TokenRocket lacked (REQ-068)

Owner: "Make sure every Almash build is just as nice if not nicer than the CarmaCars build ..." and "There's a lot of gaps, not just that. Fill them".

## What it does
- Tasks (`/staff/tasks`): every open To do the person may see, add a task (for self, a person or a role: Admin), done in the last 30 days.
- Unanswered (`/staff/unanswered`): leads with no first reply and client messages with no answer, longest wait first, late ones marked. Targets: `leads.first_reply_target_minutes`, new setting `unanswered.message_target_minutes`.
- Messages (`/staff/messages`): one line per client conversation, "Needs a reply" when the client spoke last.
- Live now (`/staff/live`): visitors in the last 5 minutes and the counts that need a person now.
- Reports (`/staff/reports`): twelve weeks of the funnel, lead sources, money by month (Admin and Finance).
- KPIs (`/admin/kpis`): each person's week against the targets (new setting `kpi.reply_rate_target_pct`).
- Money (`/staff/money`): aging of open invoices, received, refunds to decide, transfers to match.
All read through `app.door`; none is callable by `service_role`. Roles: Tasks, Unanswered, Live now: every role; Messages: Admin, Delivery, Sales; Reports: Admin, Sales, Finance; Money: Admin, Finance; KPIs: Admin.

## Not ported, and why
- CarmaCars "missed call" rows in Unanswered: no phone line here (owner decision 2026-11-15).
- Reconciliation as its own desk: Payments (transfers to match) and Accounting (month close, ledger) already do it; Money links to both.

## Tests
`db/tests/20_parity_desks.sql`, `src/features/portal/wait.test.ts`; the e2e crawl lists the new pages for every role.
