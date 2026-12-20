# 0067: data checks and the notification matrix (REQ-029, REQ-035)

Kit 0.42.0 data checks, wired for TokenRocket.

- Registry `app.data_check` with one function per check. Client checks wrap the existing `app.client_checks` codes: `client_country` (must fix), `client_company` and `client_name` (warnings). Project checks: `project_agreement` (must fix: accepted but not signed), `project_tax_region` and `project_signer_name` (the signer's typed name matches neither contact).
- Staff answer a warning with "It is correct" (with a reason) or "Remind me later" (setting `portal.data_check_later_hours`). The client's own pop-up drops a warning staff marked correct.
- `/staff/data-checks` lists every open issue on projects under way and their clients, with a reminder button (email `client_data_check`, at most one a day per record). The project page shows its checks on the web and in the app.
- Door routes: `staff_read:data_checks`, `staff_do:data_check_answer`, `staff_do:data_check_remind`. New functions are revoked from public, anon and authenticated.
- Tests: `db/tests/49_data_checks.sql`, `db/tests/50_notification_matrix.sql` (every catalogued notice has a recipient and a channel, every topic has a template).
- No phone check: TokenRocket has no phone line.

New code: the kit data-checks module is new; nothing in the inventory covers it.
