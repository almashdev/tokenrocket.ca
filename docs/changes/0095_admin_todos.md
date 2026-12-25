# 0095: To dos only an Admin can act on go to Admins (Almash REQ-116)

To dos about bug reports, crashes, self-healing and AI spend had no role, so every staff member saw them on Today and Tasks, with a link that only an Admin can open. They now carry the role admin, the old ones too. A To do that an Admin gives to one person still shows to that person.

Test: `db/tests/54_small_gaps.sql`. Rollback: the previous image runs on this schema.
