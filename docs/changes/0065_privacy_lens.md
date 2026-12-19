# 0065: privacy policy names Lens (REQ-103)

A new privacy policy version adds the section Page analytics above Cookies: what Lens records after a yes in the cookie notice, what is masked, the pages it never runs on, clicks and scrolling only while signed in, live views logged, data deleted after the keep days (30 by default, at most 180). Earlier versions stay on record.

Test: `db/tests/48_lens.sql` (the newest privacy version names Lens).
