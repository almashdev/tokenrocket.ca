# 0110: pages people found stay in search (almash REQ-112, kit 0.87.1)

- `seo_earned`: every page with a click, or with 5 showings at average place 20 or better, is remembered for good. A trigger on the daily Search Console read fills it. Such a page stays open to search and stands in a sitemap, also when a gate would hide it. Never one that is gone, moved or written another way. The list stays empty until Search Console is connected.
- The logo picture is WebP at the size it is shown: 19 KB, was 172 KB.
- Backward compatible: the site before this one never asks for the list. Undo: put the previous site version back; the table may stay.

Migration: 0110_seo_earned.sql. Test: db/tests/08_r1_finish.sql.
