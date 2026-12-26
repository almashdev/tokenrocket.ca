# 0108: a greeting on every holiday (REQ-045, almash REQ-132)

- Kit 0.85.0 (`sql/holiday-greetings.sql.tmpl`, `@almash/kit/greetings`): 25 holidays to the end of 2036. On the day, 10:00 to 18:00 Toronto time, one marketing email to each client who agreed, once a person and holiday (unique keys in the database), never late.
- Words only. TokenRocket has no discount code that works on an invoice and no points: `app.greeting_code` answers false and `app.greeting_points` answers 0. A referral reward is money and is not touched.
- Who: `app.greeting_people`: clients with an open account. Not staff, not a client whose invoice is due, not one who waits for a refund, not one who asked to close the account. The kit adds the consent and unsubscribe rules. The database has no mark for a test account.
- **Off when it ships** (`app.greeting_settings.enabled` is false). Filling in the mailing address does not start it: an Admin switches it on in Admin > Marketing email.
- `app.greeting_room` is asked before anything opens. No mailing address, or email switched off: nothing opens and nothing waiting leaves. Otherwise it gives how many may be written now, so that all email of the day stays under half of `email.ses_daily_cap`. With the limit at 200 that is 100 greetings a day at most; who does not fit is skipped.
- Fixed on the way: the rule `notification_outbox_marketing_not_ses` (0015) refused to write down that SES sent a marketing email. Every email goes through SES, so the first marketing email would have stayed in the queue and gone out again every 5 minutes. The rule is gone.
- Screens: Admin > Marketing email, on the site and in the phone app. The save goes through `app.door` (Admin only) and the audit log keeps the old and the new value.
- To stop it: untick Send a greeting on each holiday. Nobody still waiting is greeted.
- Tests: `db/tests/58_holiday_greetings.sql`, `db/tests/09_email_routing.sql`, `emails/emails.test.ts`, `src/server/mobile-views/admin-build.test.ts`. Rollback: the previous image runs on this schema and never calls it.
- The same migration publishes the guide and the academy line that go with it.

## For Admin
- **Marketing email**: a greeting for each client on a holiday. It is off until you switch it on, and it needs the mailing address in Settings.
