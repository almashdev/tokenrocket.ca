-- 0052 Privacy policy version 5: names the live chat. Earlier versions stay on record.
insert into app.legal_text (code, version, title, published_at, body)
select code, version + 1, title, now(),
       replace(body, '## Cookies',
         '## Live chat
If you use the chat on this site, we keep what you write, the page you were on and, if you give them, your name, email address or phone number, so that a person can answer and follow up. An automated assistant on our own server answers first; it does not send your messages to another company. A person from our team can read the chat.

## Cookies')
  from app.legal_text where code = 'privacy' and version = (select max(version) from app.legal_text where code = 'privacy');
update app.schema_marker set version = 52, applied_at = now();
