-- 0155 REQ-120 Privacy policy: chat text is read by AI services, the app's alert token and error reports. Earlier versions stay on record.
insert into app.legal_text (code, version, title, published_at, body)
select code, version + 1, title, now(),
       replace(replace(body,
         'An automated assistant on our own server answers first; it does not send your messages to another company.',
         'An automated assistant answers first. Chat text is read by AI services that Cloudflare and Anthropic run for us, to write answers.'),
         '## Cookies',
         '## Our app and error reports
If you turn on alerts in our app, we keep the token your phone gives us for them, so we can send them. Turning alerts off removes it. When the app or a page has an error, it sends us the error message and the page it happened on, with email addresses and long numbers hidden, so we can fix it.

## Cookies')
  from app.legal_text where code = 'privacy' and version = (select max(version) from app.legal_text where code = 'privacy');
update app.schema_marker set version = 155, applied_at = now();
