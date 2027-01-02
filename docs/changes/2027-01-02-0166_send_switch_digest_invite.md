# 0166 Marketing email

An Admin writes one email (a newsletter, an event or an offer), sees it in our look, sends a test to themselves, picks a day and an hour and presses Schedule. It goes once to each person who ticked the box for marketing email, never at night, with the unsubscribe link and our mailing address, and uses half of the day's email limit at most. A running send can be stopped. A calendar shows holidays, greetings and emails for each month. Nothing is sent or switched on by the migration.

Migration: 0166_send_switch_digest_invite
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

## A second role

An Admin can give a person a second role on the Team page. The person is in one role at a time and switches under their name in the menu, or on Today in the app. Roles are not added up: about 60 functions test the one role in different directions (Sales sees its own leads only, Finance sees no messages), and many read it from the staff table, so a union could open something no single role may see. The role a person is in is kept in the database for the person, so a phone and a laptop always agree. The hub stays the source of the main role; access that ends there ends both.

Test: db/tests/68_second_role.sql, tests/e2e/staff-own.spec.ts
Guide: docs/guides/src/admin.md, A second role, and docs/guides/src/staff.md
What's new: yes, for every staff role

## Calendar invitations

A person who switches it on under Alerts gets an invitation by email for each new milestone and project start of the projects they lead. When the day moves an update follows, and a cancellation when it goes, is done or is handed over. Days planned before the switch stay out. The subject names the project, never the client. It is off for everybody until they switch it on.

Test: db/tests/69_calendar_invites.sql, src/server/invite-ics.test.ts, tests/e2e/staff-own.spec.ts
Guide: docs/guides/src/staff.md, Notifications and the social calendar
What's new: yes, for Delivery and Admins
