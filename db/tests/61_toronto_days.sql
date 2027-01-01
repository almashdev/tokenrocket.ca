-- 0140: a day and a week are Toronto's. At nine in the evening in Toronto it is already the next day on the server.
select test.suite('toronto days');
select test.eq('no function takes the day from the server''s clock: use (now() at time zone ''America/Toronto'')::date', (select coalesce(string_agg(p.proname, ', ' order by p.proname), '')
  from pg_proc p join pg_language l on l.oid = p.prolang where p.pronamespace = 'app'::regnamespace and l.lanname in ('sql', 'plpgsql')
    and not exists (select 1 from unnest(p.proconfig) c where c ilike 'timezone=%')
    and p.prosrc ~* '\mcurrent_date\M|\mnow\(\)::date|\mfirst_at::date|date_trunc\(''(week|month|year)'', now\(\)\)'), '');

begin;
-- the clock stands at Sunday, March 7, 2027, nine in the evening in Toronto: Monday already on the server
create function pg_temp.at_nine(p_sig regprocedure) returns void language plpgsql as $$
begin execute replace(pg_get_functiondef(p_sig), 'now()', '''2027-03-07 21:00 America/Toronto''::timestamptz'); end $$;
select pg_temp.at_nine('app.lead_intent(text,date,text[],text)'), pg_temp.at_nine('app.d_kpis(jsonb)'), pg_temp.at_nine('app.d_reports(jsonb)'), pg_temp.at_nine('app.bug_report_create(uuid,jsonb)');

select test.eq('a launch today still counts as soon at nine in the evening', app.lead_intent(null, '2027-03-07', null, null), app.setting_int('intent.launch_soon_score', 20));
insert into app.visitor_session (sid, visitor, first_at) values (gen_random_uuid(), test.id('tdv'), '2027-03-07 18:30 America/Toronto'), (gen_random_uuid(), test.id('tdv'), '2027-03-07 20:30 America/Toronto');
select test.eq('two visits in one evening are one day', app.lead_intent(null, null, null, test.id('tdv')::text), 0);

select test.mk_staff('tdadm', 'admin') as adm \gset
select test.mk_staff('tdsal', 'sales') as sal \gset
insert into app.lead (form, name, email, created_at, owner_id, claimed_at) values
  ('contact', 'Sunday Evening', 'td1@example.test', '2027-03-07 20:45 America/Toronto', :'sal', '2027-03-07 20:50 America/Toronto');
select test.eq('KPIs: Sunday evening is still that week, and there is no next week yet', (select jsonb_build_array(k ->> 'week', k ->> 'next', (select x -> 'claimed' from jsonb_array_elements(k -> 'people') x where x ->> 'id' = :'sal'))
  from (select app.door(:'adm', 'aal2', 'admin_read', 'kpis', '{}') as k) t), '["2027-03-01", null, 1]'::jsonb);
select test.eq('Reports: the lead of Sunday evening is in its own week', (select jsonb_build_array(r -> 'weeks' -> 0 -> 'week', r -> 'weeks' -> 0 -> 'leads') from (select app.door(:'adm', 'aal2', 'staff_read', 'reports', '{}') as r) t), '["2027-03-01", 1]'::jsonb);

select app.bug_report_create(:'sal', '{"kind":"bug","happened":"The list stays empty in the evening","severity":"blocks_work"}'::jsonb) is not null as made \gset
select test.eq('a To do from a bug report is due the same day', (select due from app.todo where title like '%The list stays empty in the evening%' order by created_at desc limit 1), '2027-03-07'::date);
rollback;
