-- REQ-150 (0164): a day of a project goes in the calendar of the person who leads it: off until they switch it on, only what is planned
-- after that, one UID for the life of the event, a higher sequence on each change, and a cancellation when it goes or is handed over.
select test.suite('calendar invitations');
begin;
delete from app.email_job; update app.alert_prefs set calendar_invites = false; delete from app.staff_invite;
insert into app.staff (id, email, name, role) values ('00000000-0000-4000-8000-0000000069a1', 'caladmin@example.test', 'Ann Admin', 'admin'), ('00000000-0000-4000-8000-0000000069a2', 'cal@example.test', 'Dan Delivery', 'delivery'), ('00000000-0000-4000-8000-0000000069a3', 'cal3@example.test', 'Eli Delivery', 'delivery');
create temp table t_p as select id, 'Orbit' as name from app.project where status in ('deposit_paid', 'live') order by number limit 1;
update app.project set delivery_id = '00000000-0000-4000-8000-0000000069a2', project_name = 'Orbit', starts_on = null where id = (select id from t_p);
update app.milestone set status = 'done' where project_id = (select id from t_p);
create function pg_temp.d(p_id text, p_call text, p_name text, p jsonb) returns jsonb language sql as $$ select app.door(('00000000-0000-4000-8000-0000000069' || p_id)::uuid, 'aal2', p_call, p_name, p) $$;
create function pg_temp.ms(p_title text, p_due date, p_id uuid default null) returns jsonb language sql as $$ select pg_temp.d('a2', 'staff_do', 'milestone_save', jsonb_build_object('project_id', (select id from t_p), 'id', p_id, 'title', p_title, 'due_on', p_due)) $$;
-- what the newest run wrote: method, sequence, day, to whom
create function pg_temp.run() returns text language plpgsql as $$
declare v text; begin
  delete from app.email_job; perform app.staff_invites_sync();
  select string_agg(concat_ws(' ', data ->> 'method', data ->> 'sequence', (data ->> 'on')::date - current_date, split_part(to_address, '@', 1)), ', ' order by data ->> 'method', to_address, data ->> 'on') into v from app.email_job where code = 'staff_calendar_invite';
  return coalesce(v, 'nothing');
end $$;
select pg_temp.ms('Planned before', current_date + 20);
select test.eq('off by default: nothing', pg_temp.run(), 'nothing');
select pg_temp.d('a2', 'staff_do', 'my_emails_save', '{"calendar_invites":"on"}'), pg_temp.d('a3', 'staff_do', 'my_emails_save', '{"calendar_invites":"on"}');
select test.eq('switched on: what was planned before stays out', pg_temp.run(), 'nothing');
update app.milestone set due_on = current_date + 21 where title = 'Planned before';
select test.eq('also when it moves', pg_temp.run(), 'nothing');
select pg_temp.ms('Strategy ready', current_date + 30);
select test.eq('a new milestone: an invitation', pg_temp.run(), 'REQUEST 0 30 cal');
create temp table t_u as select data ->> 'uid' as uid, data from app.email_job;
select test.ok('for the project by its name, without the client', (select data ->> 'project_name' = 'Orbit' and not exists (select 1 from app.client c join app.project j on j.client_id = c.id join t_p on t_p.id = j.id where data::text like '%' || c.name || '%' or data::text like '%' || c.email || '%') from t_u));
select test.eq('once', pg_temp.run(), 'nothing');
select pg_temp.ms('Strategy ready', current_date + 33, (select id from app.milestone where title = 'Strategy ready'));
select test.eq('it moves: an update', pg_temp.run(), 'REQUEST 1 33 cal');
select test.ok('of the same event, with the day it was', (select data ->> 'uid' = (select uid from t_u) and (data ->> 'was')::date = current_date + 30 from app.email_job));
select pg_temp.d('a2', 'staff_do', 'my_emails_save', '{}');
select pg_temp.ms('Not for him', current_date + 40);
select test.eq('switched off: nothing new', pg_temp.run(), 'nothing');
select pg_temp.ms('Strategy ready', current_date + 34, (select id from app.milestone where title = 'Strategy ready'));
select test.eq('but what he has stays right', pg_temp.run(), 'REQUEST 2 34 cal');
select pg_temp.d('a1', 'staff_do', 'project_assign', jsonb_build_object('id', id, 'staff_id', '00000000-0000-4000-8000-0000000069a3')) from t_p;
select test.eq('handed over: a cancellation for one, invitations for the other', pg_temp.run(), 'CANCEL 3 34 cal, REQUEST 0 21 cal3, REQUEST 0 34 cal3, REQUEST 0 40 cal3');
select test.eq('with the reason', (select data ->> 'why' from app.email_job where data ->> 'method' = 'CANCEL'), 'Somebody else leads this project now.');
update app.project set starts_on = current_date + 5 where id = (select id from t_p);
select test.eq('the start of the project too', pg_temp.run(), 'REQUEST 0 5 cal3');
delete from app.milestone where title = 'Strategy ready';
select test.eq('a milestone that goes: a cancellation', pg_temp.run(), 'CANCEL 1 34 cal3');
update app.milestone set status = 'done' where title = 'Not for him';
select test.eq('one that is done: off the calendar', pg_temp.run(), 'CANCEL 1 40 cal3');
update app.staff_invite set on_date = current_date - 2 where kind = 'start'; update app.project set starts_on = current_date - 2 where id = (select id from t_p);
select test.eq('a day that has passed is left alone', pg_temp.run(), 'nothing');
update app.staff set active = false where id = '00000000-0000-4000-8000-0000000069a3';
select test.eq('a person who left gets no more email', pg_temp.run(), 'nothing');
rollback;
