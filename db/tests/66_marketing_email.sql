-- REQ-045 (0166): one marketing email an Admin writes. Only people who ticked the box, once each, at most half of the day's email limit,
-- never at night, never without the mailing address, stopped at any moment, and every count is a real one.
select test.suite('marketing email');
begin;
update app.client set closed_at = now();
delete from app.contact_consent; delete from app.notification_outbox; delete from app.email_job;
update app.setting set value = '""' where key = 'brand.mailing_address';
update app.setting set value = '8' where key = 'email.ses_daily_cap';
insert into app.staff (id, email, name, role) values ('00000000-0000-4000-8000-0000000066a1', 'sendadmin@example.test', 'Ann Admin', 'admin'), ('00000000-0000-4000-8000-0000000066a2', 'sendsales@example.test', 'Sam Sales', 'sales');
create function pg_temp.adm(p_name text, p jsonb) returns jsonb language sql as $$ select app.door('00000000-0000-4000-8000-0000000066a1', 'aal2', 'admin_do', p_name, p) $$;
create function pg_temp.page(p jsonb default '{}') returns jsonb language sql as $$ select app.door('00000000-0000-4000-8000-0000000066a1', 'aal2', 'admin_read', 'campaigns', p) $$;
-- six who agreed, and one of each kind who may not get it
insert into app.contact_consent (email, brand_id, channel, status, basis) select 'mail' || n || '@example.test', 'tokenrocket', 'email', 'granted', 'express' from generate_series(1, 6) n;
insert into app.client (email, name) values ('mail1@example.test', 'Ada Example'), ('owes@example.test', 'Owes Money'), ('waits@example.test', 'Waits Refund'), ('left@example.test', 'Gone Client');
update app.client set closed_at = now() where email = 'left@example.test';
insert into app.contact_consent (email, brand_id, channel, status, basis) select e, 'tokenrocket', 'email', 'granted', b from (values ('MAIL1@example.test', 'express'), ('owes@example.test', 'express'), ('waits@example.test', 'express'), ('left@example.test', 'express'),
  ('sendsales@example.test', 'express'), ('onlyasked@example.test', 'implied'), ('tookback@example.test', 'express'), ('bounced@example.test', 'express')) v(e, b);
select app.unsubscribe('tookback@example.test');
-- a later form without the tick does not bring a person back
insert into app.contact_consent (email, brand_id, channel, status, basis) values ('tookback@example.test', 'tokenrocket', 'email', 'granted', 'implied');
select app.email_suppress('bounced@example.test', 'bounce');
insert into app.invoice (number, project_id, client_id, kind, label, currency, subtotal_cents, total_cents, due_on)
select 'INV-SEND', (select id from app.project limit 1), id, 'other', 'Work', 'usd', 100, 100, current_date + 20 from app.client where email = 'owes@example.test';
select test.eq('only the six who ticked the box, one line a person', (select string_agg(split_part(email, '@', 1), ' ' order by email) from app.campaign_people() where email <> 'waits@example.test'), 'mail1 mail2 mail3 mail4 mail5 mail6');
select test.eq('by first name where we know it', (select name from app.campaign_people() where email = 'mail1@example.test'), 'Ada');
alter table app.refund_ask disable trigger user;
update app.project set client_id = (select id from app.client where email = 'waits@example.test') where id = (select id from app.project order by number limit 1);
insert into app.refund_ask (project_id, payment_id, amount_cents, reason, asked_by, asset_code, to_address)
select (select id from app.project where client_id = (select id from app.client where email = 'waits@example.test')), (select id from app.payment limit 1), 100, 'Test refund', '00000000-0000-4000-8000-0000000066a1', (select code from app.crypto_asset limit 1), '0x0' ;
select test.ok('somebody who waits for a refund gets none', not app.campaign_may('waits@example.test'));

-- writing it: who may, and what is refused
select test.throws('Sales cannot write one', $$select app.door('00000000-0000-4000-8000-0000000066a2', 'aal2', 'admin_do', 'campaign_save', '{"kind":"offer"}')$$, '%administrators%');
select test.throws('nor read them', $$select app.door('00000000-0000-4000-8000-0000000066a2', 'aal2', 'admin_read', 'campaigns', '{}')$$, '%administrators%');
select test.throws('and the function itself refuses', $$select app.campaign_save('{"kind":"offer"}')$$, '%Admin%');
select test.throws('a subject is needed', $$select pg_temp.adm('campaign_save', '{"kind":"newsletter","subject":"","body":"Two new guides are on the site."}')$$, '%subject%');
select test.throws('and a message', $$select pg_temp.adm('campaign_save', '{"kind":"newsletter","subject":"News","body":"Hi"}')$$, '%message%');
select test.throws('a button needs both halves', $$select pg_temp.adm('campaign_save', '{"kind":"newsletter","subject":"Our news","body":"Two new guides are on the site.","button_label":"Read"}')$$, '%Fill in both%');
select test.throws('a button to ' || x || ' is refused', format($$select pg_temp.adm('campaign_save', %L)$$, jsonb_build_object('kind', 'offer', 'subject', 'Our news', 'body', 'Two new guides are on the site.', 'button_label', 'Read', 'button_path', x)), '%page%')
  from unnest(array['https://other.example.test/x', '//other.example.test', '/admin/team', '/sign-in', '/a b', '/../x', 'javascript:alert(1)', 'https://tokenrocket.ca.example.test/x', '/Staff']) x;
select test.ok('refused: ' || x, app.promise_words(x) is not null) from unnest(array['Guaranteed results', 'We get your token listed on Binance', 'your token''s price ' || 'will go up', 'Returns of 20% a month', 'High returns for holders', 'A 10x launch',
  'Earn passive income', 'Invest now', 'Upcoming listing: confirmed listing', 'risk' || '-free launch', 'double your money', 'great ROI']) x;
select test.ok('fine: ' || x, app.promise_words(x) is null) from unnest(array['We list what we need from you before launch', 'The price of a landing page is now fixed', 'Return to your project to read the report', 'Our guide to token launches', '24/7 help, 3 new packages', 'Your invoice value is in USD']) x;
select test.throws('such words stop the save and are named', $$select pg_temp.adm('campaign_save', '{"kind":"offer","subject":"Big news","body":"We offer guaranteed growth for your launch."}')$$, '%"guaranteed"%');
create temp table t_c as select (pg_temp.adm('campaign_save', jsonb_build_object('kind', 'newsletter', 'subject', 'Two new guides ' || chr(8212) || ' read them', 'body', 'Two new guides are on the site. Read them before you launch.', 'button_label', 'Read the guides', 'button_path', 'https://tokenrocket.ca/playbooks')) ->> 'id')::uuid as id;
select test.ok('our own address becomes a path, a long dash a comma', (select button_path = '/playbooks' and subject = 'Two new guides, read them' from app.campaign));

-- a test goes to the Admin alone
select pg_temp.adm('campaign_test', jsonb_build_object('id', id)) from t_c;
select test.eq('a test goes to the person who asks', (select string_agg(to_address || ' ' || code || ' ' || category, ', ') from app.email_job), 'sendadmin@example.test campaign_test staff');
select pg_temp.adm('campaign_test', jsonb_build_object('id', t.id)) from t_c t, generate_series(1, 9);
select test.throws('not without end', $$select pg_temp.adm('campaign_test', jsonb_build_object('id', id)) from t_c$$, '%Wait a little%');

-- scheduling
create temp table t_d as select (now() at time zone 'America/Toronto')::date + 1 as day, (((now() at time zone 'America/Toronto')::date + 1) + time '10:00') at time zone 'America/Toronto' as at;
create function pg_temp.sch(p_day date, p_hour int) returns jsonb language sql as $$ select pg_temp.adm('campaign_schedule', jsonb_build_object('id', (select id from t_c), 'day', p_day, 'hour', p_hour)) $$;
select test.throws('no mailing address: refused', $$select pg_temp.sch(day, 10) from t_d$$, '%mailing address%');
update app.setting set value = '"1 Test Street, Toronto"' where key = 'brand.mailing_address';
select test.throws('at ' || h || ' it is night in Toronto', format($$select pg_temp.sch(day, %s) from t_d$$, h), '%never at night%') from unnest(array[0, 3, 8, 19, 22]) h;
select test.throws('an hour that has passed', $$select pg_temp.sch(day - 2, 10) from t_d$$, '%has passed%');
select test.throws('no day', $$select pg_temp.adm('campaign_schedule', jsonb_build_object('id', id, 'hour', 10)) from t_c$$, '%Pick the day%');
select test.throws('too far away', $$select pg_temp.sch(day + 400, 10) from t_d$$, '%within a year%');
select test.ok('an Admin schedules it, and hears how many get it', (select pg_temp.sch(day, 10) ->> 'note' like '%6 people get it%' from t_d));
select test.eq('it is in the audit log', (select count(*) from app.audit_log where action = 'campaign_schedule' and actor = '00000000-0000-4000-8000-0000000066a1'), 1::bigint);
select test.throws('scheduled: no more changes', $$select pg_temp.adm('campaign_save', jsonb_build_object('id', id, 'kind', 'offer', 'subject', 'Other', 'body', 'Two new guides are on the site.')) from t_c$$, '%Stop it first%');
select test.throws('and no removal', $$select pg_temp.adm('campaign_remove', jsonb_build_object('id', id)) from t_c$$, '%Only a draft%');
select pg_temp.adm('campaign_stop', jsonb_build_object('id', id)) from t_c;
select test.eq('stopped before its hour: a draft again', (select status || coalesce(send_at::text, '') from app.campaign), 'draft');
select pg_temp.sch(day, 10) from t_d;
select test.ok('the calendar of that month shows it', (select pg_temp.page(jsonb_build_object('month', to_char(day, 'YYYY-MM'))) -> 'calendar' -> 'emails' -> 0 ->> 'on' = day::text from t_d));

-- sending
select test.eq('not before its hour', (select app.campaign_next(25, at - interval '5 minutes') from t_d), '[]'::jsonb);
select test.eq('no room today: it waits', (select app.campaign_next(0, at) from t_d), '[]'::jsonb);
select test.eq('and is still only scheduled', (select status from app.campaign), 'scheduled');
create temp table t_n as select x ->> 'email' as email, (x ->> 'campaign_id')::uuid as c from t_d, jsonb_array_elements(app.campaign_next(app.greeting_room(), at)) x;
select test.eq('half of the day''s limit at most', (select count(*) from t_n), 4::bigint);
select test.ok('each is queued once', (select bool_and(app.campaign_queue(c, email, 'Two new guides', '<p>h</p>', 'h', 'https://tokenrocket.example.test/u')) from t_n));
select test.ok('never twice', (select not bool_or(app.campaign_queue(c, email, 'Two new guides', '<p>h</p>', 'h', 'https://tokenrocket.example.test/u')) from t_n));
select test.ok('never without the unsubscribe link', (select not app.campaign_queue(id, 'mail5@example.test', 's', 'h', 't', '') from t_c));
select test.eq('as marketing, with the link and an answer address', (select count(*) from app.notification_outbox where category = 'marketing' and code = 'campaign' and unsubscribe_url is not null and reply_to is not null), 4::bigint);
select test.eq('nothing at night, even while it runs', (select app.campaign_next(25, at + interval '12 hours') from t_d), '[]'::jsonb);
select app.outbox_result((select jsonb_agg(jsonb_build_object('id', id, 'status', case to_address when 'mail2@example.test' then 'failed' else 'sent' end, 'provider', 'ses', 'messageId', 'm', 'error', 'no such box')) from app.notification_outbox));
select test.eq('the room is used for today', app.greeting_room(), 1);
-- one of the two who wait leaves the list, one who got it too
select app.unsubscribe('mail5@example.test');
update app.notification_outbox set sent_at = now() - interval '1 hour' where status = 'sent';
select app.unsubscribe('mail1@example.test');
select test.eq('who left the list is not written to', (select string_agg(x ->> 'email', ' ') from t_d, jsonb_array_elements(app.campaign_next(25, at + interval '1 hour')) x), 'mail6@example.test');
select test.ok('the last one goes', (select app.campaign_queue(id, 'mail6@example.test', 's', 'h', 't', 'https://tokenrocket.example.test/u') from t_c));
select app.outbox_result((select jsonb_agg(jsonb_build_object('id', id, 'status', 'sent', 'provider', 'ses', 'messageId', 'm')) from app.notification_outbox where status = 'queued'));
select app.campaign_next(25, at + interval '2 hours') from t_d;
select test.eq('over: sent, failed, left out and unsubscribed are real counts', (select concat_ws(' ', r ->> 'status', r ->> 'sent', r ->> 'failed', r ->> 'skipped', r ->> 'unsubscribed', r ->> 'waiting') from jsonb_array_elements(pg_temp.page() -> 'rows') r), 'sent 4 1 1 1 0');
select test.eq('the Admin who scheduled it hears, with the email to open', (select string_agg(url, ' ') from app.alert where code = 'campaign_over' and staff_id = '00000000-0000-4000-8000-0000000066a1'), (select '/admin/greetings?id=' || id from t_c));
select test.throws('over is over', $$select pg_temp.adm('campaign_stop', jsonb_build_object('id', id)) from t_c$$, '%not waiting or going out%');

-- stopping one that runs; the address taken away; a day too late
update app.setting set value = '200' where key = 'email.ses_daily_cap';
create function pg_temp.start(p_at timestamptz) returns uuid language plpgsql as $$
declare v uuid := (pg_temp.adm('campaign_save', '{"kind":"event","subject":"A call about launches","body":"Join our open call on Friday at noon."}') ->> 'id')::uuid;
begin update app.campaign set status = 'scheduled', send_at = p_at, scheduled_by = '00000000-0000-4000-8000-0000000066a1' where id = v; return v; end $$;
create temp table t_s as select pg_temp.start(at) as id from t_d;
select app.campaign_queue((x ->> 'campaign_id')::uuid, x ->> 'email', 's', 'h', 't', 'https://tokenrocket.example.test/u') from t_d, jsonb_array_elements(app.campaign_next(2, at)) x;
select pg_temp.adm('campaign_stop', jsonb_build_object('id', id)) from t_s;
select test.eq('stopped while it runs: what waits does not leave', (select concat_ws(' ', c.status, (select count(*) from app.campaign_send w where w.campaign_id = c.id and w.status = 'waiting'), (select count(*) from app.notification_outbox where status = 'queued')) from app.campaign c join t_s using (id)), 'stopped 0 0');
select test.ok('and nothing more is queued', (select not app.campaign_queue(id, 'mail6@example.test', 's', 'h', 't', 'https://tokenrocket.example.test/u') from t_s));
update t_s set id = pg_temp.start((select at from t_d));
select app.campaign_queue((x ->> 'campaign_id')::uuid, x ->> 'email', 's', 'h', 't', 'https://tokenrocket.example.test/u') from t_d, jsonb_array_elements(app.campaign_next(2, at)) x;
update app.setting set value = '""' where key = 'brand.mailing_address';
select app.greeting_room();
select test.eq('the address taken away: nothing leaves', (select count(*) from app.notification_outbox where status = 'queued'), 0::bigint);
select test.eq('and nobody is added', (select app.campaign_next(25, at) from t_d), '[]'::jsonb);
update app.campaign set status = 'sent' where status = 'sending';
update t_s set id = pg_temp.start((select at - interval '2 days' from t_d));
select app.campaign_next(0, at) from t_d;
select test.ok('a day late: not sent, and the Admin hears why', (select c.status = 'stopped' and c.stop_reason like '%within a day%' and exists (select 1 from app.alert a where a.url like '%' || c.id) from app.campaign c join t_s using (id)));
select app.lead_erase('mail6@example.test', null);
select test.eq('a person who is erased leaves the lists', (select count(*) from app.campaign_send where email = 'mail6@example.test'), 0::bigint);
rollback;
