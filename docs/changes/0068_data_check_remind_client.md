# 0068: Data check reminders, one a day per client (REQ-029)

Review fix on 0067. `app.data_check_remind` kept the 20 hour limit per record kind, so a client could get a reminder for a project and another for their account on the same day. The limit is now on the client, whichever path staff use: a reminder through any of their projects or through the client holds both back for 20 hours.

Test: `db/tests/49_data_checks.sql` (the client path waits a day after the project path, one email only). `db/tests/06_internal.sql` now expects schema 68.
