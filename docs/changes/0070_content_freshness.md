# 0070: content freshness (almash REQ-110, TokenRocket REQ-026, CarmaCars REQ-1229)

- Note dates: trigger `note_post_content_touch` (kit `app.content_touch`). `updated_at` moves only when title, description or body changes; a hand-edited date, and `note_save` re-saving the same text, leave it unchanged.
- Stale winners: a note with 3 or more Search Console clicks in 28 days and no content change for 180 days joins `app.gsc_rewrite_queue` with reason `stale`. `app.gsc_begin` returns `content_dates`; `app.gsc_finish` accepts the reason; `app.seo_paths` now lists published notes and the written-page pattern in `src/server/jobs/gsc.ts` includes `/notes`. Admin > SEO and the app view say why in words (`rewriteReasonText`).
- Service and cost pages are not stale-checked: they have no content date column (generated from state), so `content_dates` covers notes only.
- Kit 0.44.2. Test: db/tests/99_content_freshness.sql.
