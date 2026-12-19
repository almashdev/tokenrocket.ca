-- 0065 REQ-103 Privacy policy: names Lens, the site's own page analytics (0064). Earlier versions stay on record.
insert into app.legal_text (code, version, title, published_at, body)
select code, version + 1, title, now(),
       replace(body, '## Cookies',
         '## Page analytics
If you accept analytics in the cookie notice, our own page analytics (not another company''s) records how our public pages are used: where you click, how far you scroll, clicks that get no answer, quick repeated clicks and the site that sent you. For some visits it also keeps a copy of the page as you saw it, so our team can replay the visit or view the page while you are on it. Before a copy leaves your browser, what you type in a form is removed and email addresses, phone numbers and long numbers are hidden. It never runs on sign-in, account, proposal, payment or form pages. While you are signed in, we keep only your clicks and scrolling on public pages: no copy of the page, and nobody can view it live. Each time our team views a visit live, it is logged. This data is deleted after 30 days, or the number of days our team sets, which is never more than 180. If you choose essential cookies only, nothing is recorded.

## Cookies')
  from app.legal_text where code = 'privacy' and version = (select max(version) from app.legal_text where code = 'privacy');
update app.schema_marker set version = 65, applied_at = now();
