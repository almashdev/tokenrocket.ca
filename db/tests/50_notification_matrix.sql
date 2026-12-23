-- REQ-035: the notification matrix. Every email in emails/catalogue.json has a recipient and a channel; every code the
-- database sends through app.notify is catalogued with the same recipient and has its topic (the client's or staff
-- member's email choices).
select test.suite('50 notification matrix');
\set cat `cat "$(git rev-parse --show-toplevel 2>/dev/null || pwd)/emails/catalogue.json"`
create temp table nm_cat as select e ->> 'code' code, e ->> 'to' aud, e ->> 'category' cat from jsonb_array_elements((:'cat'::jsonb) -> 'emails') e;
select test.ok('the catalogue was read', (select count(*) from nm_cat) > 40);
select test.eq('every catalogued email has a recipient', (select string_agg(code, ', ' order by code) from nm_cat where aud is null or aud not in ('client', 'staff', 'visitor')), null);
select test.eq('every catalogued email has a channel the outbox takes', (select string_agg(code, ', ' order by code) from nm_cat
  where cat is null or not (cat in ('transactional', 'staff', 'marketing')) or (aud = 'staff') <> (cat = 'staff')), null);
select test.eq('every email topic is catalogued for the same recipient', (select string_agg(t.code, ', ' order by t.code) from app.notice_topic t
  where not exists (select 1 from nm_cat c where c.code = t.code and c.aud = t.audience)), null);
create temp table nm_sent as select distinct m[1] code, m[2] aud from pg_proc p join pg_namespace n on n.oid = p.pronamespace,
  regexp_matches(p.prosrc, $$app\.notify\(\s*'([a-z_]+)'\s*,\s*'([a-z]+)'$$, 'g') m where n.nspname = 'app';
select test.ok('the database sends through app.notify', (select count(*) from nm_sent) > 20);
select test.eq('every code the database sends is catalogued for the same recipient', (select string_agg(s.code, ', ' order by s.code) from nm_sent s
  where not exists (select 1 from nm_cat c where c.code = s.code and c.aud = s.aud)), null);
select test.eq('every code the database sends has its topic', (select string_agg(s.code, ', ' order by s.code) from nm_sent s
  where not exists (select 1 from app.notice_topic t where t.code = s.code)), null);
drop table nm_cat; drop table nm_sent;
-- a chat answer for a visitor who has left (0074): once per send key, never to a broken address
select test.ok('a chat answer is queued', app.chat_reply_email('Chat50@example.test', 'Ana', 'Yes, we can.', 'chat_reply:50:1'));
select test.ok('the same key sends nothing more', not app.chat_reply_email('chat50@example.test', 'Ana', 'And more.', 'chat_reply:50:1'));
select test.ok('a broken address is refused', not app.chat_reply_email('nope', 'Ana', 'Yes.', 'chat_reply:50:2'));
select test.eq('one email waits', (select count(*) from app.email_job where code = 'chat_reply' and to_address = 'chat50@example.test'), 1::bigint);
