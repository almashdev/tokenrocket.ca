# 0114: every page is offered to search (REQ-112, platform REQ-134)

Owner, Dec 26: "Make sure ... is offering every single page, then use the same rules for the other Almash builds."

- Every page that answers says index, names itself as canonical and stands in one sitemap file: coin pages in every place, place hubs, and the service, cost and comparison pages of every chain that is switched on.
- The quality gate, the fewest-facts number and the two family switches are gone (settings `seo.quality_gate`, `seo.min_facts`, `seo.index_tr1`, `seo.index_tr4`). A page with no price or old figures leaves them out or shows their date. Admin > Search pages lists what is still missing.
- A switched-off chain still has no page (404). Synonyms, coins and towns the lists name twice, and places outside a grid answer one permanent redirect.
- Sitemap files are worked out from their number (kit `seo/page-files`), strongest first, at most two made at once. robots.txt names every index.
- Every title is 20 to 60 characters and says its own coin, reason, feature and place (kit `seo/place-titles`).

Undo: a new migration that puts the function text of 0016 back and inserts the four settings again.
Test: db/tests/10_seo_pages.sql, src/lib/seo-grid/*.test.ts, and the sitemap check in the smoke run. Schema marker 0114.
