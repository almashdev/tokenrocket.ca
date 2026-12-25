-- 0105: a proposal nobody signed near the day the work must start: the client's reminders, the To do and the alert that comes back.
select test.suite('proposal start watch');
select test.mk_staff('pswsales', 'sales') as s1 \gset
select test.mk_staff('pswfin', 'finance') as fin \gset
update app.proposal set status = 'withdrawn' where status = 'sent';
update app.project set status = 'cancelled' where status = 'accepted';
select ((now() at time zone 'America/Toronto')::date + time '11:00') at time zone 'America/Toronto' as noon, (now() at time zone 'America/Toronto')::date as d \gset
insert into app.lead (form, name, email, project_name) values ('contact', 'Pia Client', 'pia@example.test', 'Pulsar') returning id as lead \gset
insert into app.client (email, name) values ('pia@example.test', 'Pia Client') returning id as cl \gset
-- six weeks of work before a launch 45 days away: it must start in 3 days
insert into app.enquiry (number, lead_id, project_name, token_hash, launch_date) values ('TR-9157', :'lead', 'Pulsar', md5('psw') || md5('psw1'), :'d'::date + 45) returning id as enq \gset
insert into app.proposal (enquiry_id, client_id, created_by, status, weeks, deposit_pct, total_cents, subtotal_cents, token_sha256, link_token, sent_at, expires_at)
  values (:'enq', :'cl', :'s1', 'sent', 6, 50, 100000, 100000, repeat('7', 64), 'tokentokentokentokentoken07', :'noon'::timestamptz - interval '4 days', :'noon'::timestamptz + interval '6 days') returning id as prop \gset
create function pg_temp.n(p_code text) returns integer language sql as $$ select count(*)::integer from app.alert a join app.staff s on s.id = a.staff_id where a.code = p_code and s.email like 'pswsales%' $$;
create function pg_temp.mails() returns integer language sql as $$ select count(*)::integer from app.email_job where code = 'proposal_start_near' and to_address = 'pia@example.test' $$;

select test.eq('the start day is the launch less the weeks', app.proposal_start_by(pr), :'d'::date + 3) from app.proposal pr where id = :'prop';
select app.proposals_watch(:'noon'::timestamptz - interval '1 day');
select test.ok('four days before, nothing yet', not exists (select 1 from app.watch_open where kind = 'proposal_start') and pg_temp.mails() = 0);
select app.proposals_watch(:'noon');
select test.ok('three days before: a To do for the person who wrote it, with the page', exists (select 1 from app.todo where source = 'watch:proposal_start:' || :'prop' and done_at is null and role = 'sales' and assignee_id = :'s1' and url = '/staff/proposals/' || :'enq'));
select test.eq('one alert, one email', pg_temp.n('proposal_unsigned') || ' ' || pg_temp.mails(), '1 1');
select test.ok('an agent never takes this To do', not app._agent_todo_can(t, 'sales')) from app.todo t where source = 'watch:proposal_start:' || :'prop';
select test.eq('Finance is not told', (select count(*) from app.alert where staff_id = :'fin' and code like 'proposal_unsigned%'), 0::bigint);
select app.proposals_watch(:'noon'::timestamptz + interval '1 hour');
select test.eq('an hour later nothing more is said', pg_temp.n('proposal_unsigned') || ' ' || pg_temp.mails(), '1 1');
select app.proposals_watch(:'noon'::timestamptz + interval '12 hours');
select app.proposals_watch(:'noon'::timestamptz + interval '1 day 1 hour');
select test.eq('the next day the alert comes back, the client is not written to again', pg_temp.n('proposal_unsigned') || ' ' || pg_temp.mails(), '2 1');
select test.eq('only the last alert is unread', (select count(*) from app.alert where staff_id = :'s1' and code = 'proposal_unsigned' and read_at is null), 1::bigint);
select app.proposals_watch(:'noon'::timestamptz + interval '3 days');
select test.eq('on the day: urgent, and the client a last time', pg_temp.n('proposal_unsigned_late') || ' ' || pg_temp.mails(), '1 2');
select app.proposals_watch(:'noon'::timestamptz + interval '3 days 5 hours');
select test.eq('urgent comes back after 4 hours', pg_temp.n('proposal_unsigned_late') || ' ' || pg_temp.mails(), '2 2');
select app.proposals_watch(:'noon'::timestamptz + interval '3 days 13 hours');
select test.eq('never at night', pg_temp.n('proposal_unsigned_late'), 2);
select test.ok('the client page has the day and the launch', (v ->> 'start_by')::date = :'d'::date + 3 and (v ->> 'launch_on')::date = :'d'::date + 45) from (select app.proposal_view(repeat('7', 64)) v) x;
-- a person takes it: silence
select app.door(:'s1', 'aal2', 'staff_do', 'todo_close', jsonb_build_object('id', (select id from app.todo where source = 'watch:proposal_start:' || :'prop')));
select app.proposals_watch(:'noon'::timestamptz + interval '4 days');
select test.eq('a closed To do ends the alerts', pg_temp.n('proposal_unsigned_late'), 2);
-- accepted and not signed is still not signed; signed ends it
select app.proposal_accept(repeat('7', 64), '{"terms":true}') ->> 'project_id' as proj \gset
select test.ok('accepted without a signature is still watched', app.proposal_start_by(pr) is not null) from app.proposal pr where id = :'prop';
update app.watch_open set todo_id = (select id from app.todo where source = 'watch:proposal_start:' || :'prop') where kind = 'proposal_start';
update app.todo set done_at = null where source = 'watch:proposal_start:' || :'prop';
select app.proposals_watch(:'noon'::timestamptz + interval '4 days');
update app.project set status = 'signed', signed_at = now() where id = :'proj';
select app.proposals_watch(:'noon'::timestamptz + interval '4 days 1 hour');
select test.ok('signed: the To do closes by itself and its alerts are read', not exists (select 1 from app.todo where source = 'watch:proposal_start:' || :'prop' and done_at is null)
  and not exists (select 1 from app.alert where code like 'proposal_unsigned%' and read_at is null and staff_id = :'s1') and not exists (select 1 from app.watch_open where kind = 'proposal_start'));
-- the edges of the day
select test.eq('a plan longer than the time left still gives the client two days', app.proposal_start_by(jsonb_populate_record(pr, jsonb_build_object('status', 'sent', 'id', gen_random_uuid(), 'weeks', 30))), (pr.sent_at at time zone 'America/Toronto')::date + 2) from app.proposal pr where id = :'prop';
update app.enquiry set launch_date = null where id = :'enq';
select test.ok('no launch day: a sent proposal has no start day, an accepted one has three days', app.proposal_start_by(jsonb_populate_record(pr, jsonb_build_object('status', 'sent', 'id', gen_random_uuid()))) is null
  and app.proposal_start_by(jsonb_populate_record(pr, jsonb_build_object('id', gen_random_uuid()))) = (pr.accepted_at at time zone 'America/Toronto')::date + 3) from app.proposal pr where id = :'prop';
insert into app.enquiry (number, lead_id, project_name, token_hash, launch_date) values ('TR-9158', :'lead', 'Quasar', md5('psw') || md5('psw2'), '2026-12-30') returning id as enq2 \gset
insert into app.proposal (enquiry_id, client_id, created_by, status, weeks, deposit_pct, total_cents, subtotal_cents, token_sha256, link_token, sent_at, expires_at)
  values (:'enq2', :'cl', :'s1', 'sent', 2, 50, 100000, 100000, repeat('8', 64), 'tokentokentokentokentoken08', '2026-12-01 15:00Z', :'noon'::timestamptz + interval '30 days') returning id as prop2 \gset
select test.ok('its start day is before the rule', app.proposal_start_by(pr) < '2026-12-25') from app.proposal pr where id = :'prop2';
select app.proposals_watch(:'noon'::timestamptz + interval '6 days');
select test.ok('a proposal from before the rule is not chased', not exists (select 1 from app.watch_open where kind = 'proposal_start'));
select test.ok('the 5 minute job runs it', (app.r2_jobs()) ? 'unsigned');
select test.throws('the browser roles cannot call it', 'set local role anon; select app.proposals_watch()', '%permission denied%');
