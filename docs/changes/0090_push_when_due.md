# 0090: phone alerts after quiet hours (REQ-035)

- An alert that waited for a client's quiet hours was dropped when they were longer than 6 hours: its age was counted from when it was made. It now counts from the end of the quiet hours, also for an alert made just before they began.
- Quiet hours now hold for phone alerts also when the client switched the emails of that topic off, or gets them once a day or week. `app._quiet_end` is the one rule for being inside quiet hours.
- Alerts more than 6 hours past that time are closed, and every alert after 30 hours.
- A tap on an alert opens the page it is about: the project, its weekly report, the rewards. It opened the list of updates.
- Checked: a phone that another person signs in on gets none of the previous person's waiting alerts. An alert belongs to the client, not to the phone. `db/tests/50_push_owner.sql` keeps it so.

Rollback: the previous image runs on this schema.
