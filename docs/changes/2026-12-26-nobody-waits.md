# 0121: a person who waits is never forgotten (almash REQ-135)

Found by going through the ways a customer can be left waiting, and through the jobs that say "done" while nothing happened.

- **A message with no answer** (live chat, project): the site told staff once, after 10 minutes, and never again. Now one To do opens the chat or the project, on the name of the delivery lead, and an alert comes back while the person waits: a live chat every hour, a project every 4 hours, 9 am to 8 pm Toronto time. It closes by itself once somebody answered. A To do ticked off without an answer comes back once, after a day. A chat a person closed, and a chat left without an email, are not chased.
- **An email about a moment** ("Sign today", a sign-in link, a payment window, the daily digest) is not sent when that moment is over (`app.notice_topic.late_minutes`).
- **Mail no service can take** (Amazon SES off, not set up, or over its limit for the day) was put back every 5 minutes and nobody was told. The reason is now on the email, and after an hour self-healing tells the Admins with that reason.
- **The live chat asks for an email only** (kit 0.99.18). There is no phone line, so a phone number left in the chat could not be answered.
- **The payment page is looked at every hour from the outside** (`src/server/jobs/pay-page.ts`): a script that is not ours, or a missing protection, fails the job and tells the Admins.
- **Phone alerts**: when a phone waits for an alert and Firebase is not set up, the job now fails instead of saying "ok". A blog note that could not be written waits a day before the next try.
- **Start a project**: a signed-in client finds their name and email in the form.

Not changed: phone alerts have no default quiet hours. Clients live all over the world and the site does not know their clock, so a default night would hold back alerts in their daytime. Each client can set their own.

Tests: `db/tests/47_reply_watch.sql`, `src/pay-page-check.test.ts`. Rollback: the previous image runs on this schema.
