# 0094: self-healing clears old limits again (Almash REQ-116)

The self-healing step `purge_expired` named a column that `app.rate_limit_hits` does not have, so it failed each time it ran. No page showed it. It now removes a count when its own window is over. A limit that still counts is never lifted.

Test: `db/tests/54_small_gaps.sql`. Rollback: the previous image runs on this schema.
