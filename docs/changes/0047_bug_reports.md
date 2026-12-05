# 0047: bug reports at CarmaCars level (REQ-068)

CarmaCars has a full bug-report flow (supabase 2340, 3900); TokenRocket had one text box on Alerts.

## What it does
- The kit's Report a problem button (bottom right of every portal page, also above an open pop-up) takes a picture of the page, then asks what happened (30 letters or more), what was expected, the steps and how bad it is. The browser's last 50 errors, the page and the build go with it, cleaned in the browser and again on the server (`POST /api/bug-report`).
- Up to six private pictures (PNG, JPEG, WebP, under 5 MB, type read from the bytes), served only to the reporter and Admins (`/staff/bug-reports/shot`).
- "Blocks my work" makes an urgent Admin To do at once; fixing or declining closes it.
- Staff: `/staff/bug-reports` lists their own reports and where each stands. Admin: `/admin/bug-reports` lists every report, filter by status, triage (new, triaged, fixed, won't fix, fixed in, note).
- Open reports are also in the hub's Admin inbox (approve = triaged, decline with a reason = won't fix).
- Self-healing escalations already file a report here (`app.heal_escalate`, 0043 checked for `reporter_id`).

## Data
Table `app.bug_report` is the kit's (`sql/bug-report.sql.tmpl`). The R1 rows are copied (status open becomes new, done becomes fixed) and the old table dropped. Functions run through `app.door` only; `service_role` has no grant on them or the table. `app.bug_report_add` and `app.admin_bug_done` are removed.

## Tests
`db/tests/21_bug_reports.sql`.
