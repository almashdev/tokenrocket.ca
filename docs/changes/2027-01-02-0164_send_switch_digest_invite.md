# 0164 Marketing email

An Admin writes one email (a newsletter, an event or an offer), sees it in our look, sends a test to themselves, picks a day and an hour and presses Schedule. It goes once to each person who ticked the box for marketing email, never at night, with the unsubscribe link and our mailing address, and uses half of the day's email limit at most. A running send can be stopped. A calendar shows holidays, greetings and emails for each month. Nothing is sent or switched on by the migration.

Migration: 0164_send_switch_digest_invite
Test: db/tests/66_marketing_email.sql, tests/e2e/marketing.spec.ts
Agent instructions: none, no agent may write or send a marketing email
Guide: docs/guides/src/admin.md, Marketing email
What's new: yes, for Admins
Deck: none

## An evening and a weekly digest

Under Alerts each person can switch on two more emails: what is still open at the end of the day, and last week in numbers on Monday. Both are off until the person asks, show the numbers of the person's role, and are not sent when there is nothing to say.

Test: db/tests/67_staff_digests.sql, tests/e2e/staff-own.spec.ts
Guide: docs/guides/src/staff.md, Notifications and the reminders table
What's new: yes, for every staff role
