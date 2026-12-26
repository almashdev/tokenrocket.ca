-- REQ-045 (0119): a greeting on each holiday goes only to clients who agreed, never without the mailing address, once a person,
-- and uses at most half of the day's email limit.
select test.suite('holiday greetings');
begin;
update app.client set closed_at = now();
delete from app.notification_outbox;
update app.setting set value = '""' where key = 'brand.mailing_address';
update app.setting set value = '10' where key = 'email.ses_daily_cap';
insert into app.client (email, name) select 'greet' || n || '@example.test', 'Ada Example' || n from generate_series(1, 8) n;
insert into app.client (email, name) values ('greetnone@example.test', 'No Consent'), ('greetleft@example.test', 'Left List'), ('greetowes@example.test', 'Owes Money'), ('greetstaff@example.test', 'Staff Person');
insert into app.contact_consent (email, brand_id, channel, status, basis) select email, 'tokenrocket', 'email', 'granted', 'express' from app.client where email like 'greet%' and email <> 'greetnone@example.test';
select app.unsubscribe('greetleft@example.test');
insert into app.staff (id, email, name, role) values ('00000000-0000-4000-8000-0000000058a1', 'greetstaff@example.test', 'Staff Person', 'sales'), ('00000000-0000-4000-8000-0000000058a2', 'greetadmin@example.test', 'Ann Admin', 'admin');
insert into app.invoice (number, project_id, client_id, kind, label, currency, subtotal_cents, total_cents, due_on)
select 'INV-GREET', (select id from app.project limit 1), id, 'other', 'Late work', 'usd', 100, 100, '2026-01-02' from app.client where email = 'greetowes@example.test';

select test.ok('it is on (0121)', (select enabled from app.greeting_settings));
update app.greeting_settings set enabled = false where id;
select test.eq('no mailing address: not run at all', app.greeting_room(), null);
select test.throws('Sales cannot switch it on', $$select app.door('00000000-0000-4000-8000-0000000058a1', 'aal2', 'admin_do', 'greeting_save', '{"enabled":true}')$$, '%administrators%');
select app.door('00000000-0000-4000-8000-0000000058a2', 'aal2', 'admin_do', 'greeting_save', '{"enabled":true}');
select test.eq('an Admin does, and the audit log keeps the old value', (select detail -> 'old' ->> 'enabled' from app.audit_log where action = 'greeting_save' order by id desc limit 1), 'false');
select test.eq('still nothing without the address', app.greeting_room(), null);
update app.setting set value = '"1 Test Street, Toronto"' where key = 'brand.mailing_address';
select test.eq('with it: half of the day''s limit', app.greeting_room(), 5);

-- 2027-01-01 10:30 in Toronto
select test.eq('the day opens with who may get it', app.greeting_open('2027-01-01 15:30+00'), 'new_year: 8');
select test.eq('words only: no code and no points', (select offer from app.greeting_run), '{}'::jsonb);
create temp table t_g as select x ->> 'email' as email, (x ->> 'run_id')::uuid as run, (x ->> 'points')::int as points from jsonb_array_elements(app.greeting_next(5, '2027-01-01 15:30+00')) x;
select test.eq('no points for anybody', (select sum(points) from t_g), 0::bigint);
select test.ok('each is queued', (select bool_and(app.greeting_queue(run, email, 'Happy New Year', '<p>h</p>', 'h', 'https://tokenrocket.example.test/u', '2027-01-01 15:30+00')) from t_g));
select test.ok('and not twice', (select not bool_or(app.greeting_queue(run, email, 'Happy New Year', '<p>h</p>', 'h', 'https://tokenrocket.example.test/u', '2027-01-01 15:30+00')) from t_g));
select test.eq('five people, marketing, named on the Emails page', (select count(distinct to_address) from app.notification_outbox where code = 'holiday_greeting' and category = 'marketing' and reply_to = app.setting_text('contact.desk_email')), 5::bigint);
update app.notification_outbox set created_at = now();
select test.eq('the other half of the limit is left for other email', app.greeting_room(), 0);
select app.outbox_result((select jsonb_agg(jsonb_build_object('id', id, 'status', 'sent', 'provider', 'ses', 'messageId', 'm')) from app.notification_outbox));
select test.eq('a sent greeting is written down as sent, so it never goes again', (select count(*) from app.notification_outbox where status = 'sent'), 5::bigint);
select test.eq('and still counts', app.greeting_room(), 0);
update app.notification_outbox set status = 'queued', sent_at = null;
update app.setting set value = '""' where key = 'brand.mailing_address';
select app.greeting_room();
select test.eq('the address taken away: what waits does not leave', (select count(*) from app.notification_outbox where status = 'queued'), 0::bigint);
update app.setting set value = '"1 Test Street, Toronto"' where key = 'brand.mailing_address';
insert into app.notification_outbox (to_address, subject, html, body_text, category, template, unsubscribe_url, created_at)
values ('greetheld@example.test', 'Happy New Year', '<p>h</p>', 'h', 'marketing', 'holiday_greeting', 'https://tokenrocket.example.test/u', '2027-01-01 15:30+00');
select app.greeting_open('2027-01-02 15:30+00');
select test.eq('one held past its day never leaves', (select status from app.notification_outbox where to_address = 'greetheld@example.test'), 'suppressed');
rollback;
