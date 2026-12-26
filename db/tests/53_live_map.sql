-- REQ-112 Live map (0098, kit 0.73.0): what a visit keeps, who may open the map, a lead and its project take their place from the visit, 8 days.
select test.suite('live map');
insert into app.staff (id, email, name, role, owner) values
  ('00000000-0000-4000-8000-0000000112e1', 'map-sales@example.test', 'Mapa Sales', 'sales', false),
  ('00000000-0000-4000-8000-0000000112e2', 'map-finance@example.test', 'Fina Finance', 'finance', false);
insert into app.lead (id, name, email, visitor, services, intent_level, project_name) values
  ('00000000-0000-4000-8000-0000000112a1', 'Vera Visitor', 'vera@example.test', '10000000-0000-4000-8000-000000001121', '{community-growth}', 'cold', 'Secret Name'),
  ('00000000-0000-4000-8000-0000000112a2', 'Spam Person', 'spam@example.test', 'nobody-here-1', '{}', 'hot', 'Spam');
update app.lead set status = 'spam' where id = '00000000-0000-4000-8000-0000000112a2';
set role service_role;
select test.eq('a page is kept', app.visit_seen('{"session": "20000000-0000-4000-8000-000000001121", "visitor": "10000000-0000-4000-8000-000000001121", "event": "page", "path": "/services?x=1", "country": "CA", "region": "ON", "city": "Toronto", "lat": "43.6532", "lng": "-79.3832"}'), true);
select test.eq('Sales opens the map: the lead stands where its visit is, in the words of the service', (select concat_ws('|', x ->> 'kind', x ->> 'title', x ->> 'level', x ->> 'city', x ->> 'lat', x ->> 'path', x ->> 'live', x ->> 'href')
  from jsonb_array_elements(app.live_map('{"by": "00000000-0000-4000-8000-0000000112e1", "aal": "aal2"}') -> 'pins') x where x ->> 'id' = 'lead:00000000-0000-4000-8000-0000000112a1'),
  'lead|Community Growth|cool|Toronto|43.65|/services|true|/staff/leads/00000000-0000-4000-8000-0000000112a1');
reset role;
insert into app.staff (id, email, name, role, owner) values ('00000000-0000-4000-8000-0000000112e3', 'map-colleague@example.test', 'Cole Colleague', 'sales', false);
update app.lead set owner_id = '00000000-0000-4000-8000-0000000112e3' where id = '00000000-0000-4000-8000-0000000112a1';
set role service_role;
create function pg_temp.map_href(p_by text) returns text language sql as $$ select x ->> 'href' from jsonb_array_elements(app.live_map(jsonb_build_object('by', p_by, 'aal', 'aal2')) -> 'pins') x where x ->> 'id' = 'lead:00000000-0000-4000-8000-0000000112a1' $$;
select test.ok('a colleague''s lead has no link for Sales, its owner has it', pg_temp.map_href('00000000-0000-4000-8000-0000000112e1') is null and pg_temp.map_href('00000000-0000-4000-8000-0000000112e3') is not null);
select test.ok('no name, email or project name is in it, and no spam', app.live_map_data()::text !~* 'vera|secret|example\.test|spam');
select test.throws('Finance has no live map', $$select app.live_map('{"by": "00000000-0000-4000-8000-0000000112e2", "aal": "aal2"}')$$, '%do not have access%');
select test.throws('Sales without the second step has none', $$select app.live_map('{"by": "00000000-0000-4000-8000-0000000112e1", "aal": "aal1"}')$$, '%second step%');
-- the small read every few seconds (0110): the same person, place and rules, and it moves when a lead comes in
create temp table small as select app.live_map('{"by": "00000000-0000-4000-8000-0000000112e1", "aal": "aal2", "part": "now"}') as d;
select test.eq('who is on the site now, under the pin the whole map gives them', (select concat_ws('|', d ->> 'live_now', x ->> 'id', x ->> 'kind', x ->> 'city', x ->> 'path') from small, jsonb_array_elements(d -> 'now') x where x ->> 'id' like 'lead:%0112a1'),
  (select app.live_map_data() ->> 'live_now') || '|lead:00000000-0000-4000-8000-0000000112a1|lead|Toronto|/services');
select test.ok('no name, email, project name or link is in the small read', (select d::text !~* 'vera|secret|example\.test|spam|href' and not d ? 'pins' from small));
reset role;
insert into app.lead (id, name, email, visitor, services, intent_level, project_name) values ('00000000-0000-4000-8000-0000000112a3', 'Vera Visitor', 'vera@example.test', '10000000-0000-4000-8000-000000001121', '{community-growth}', 'cold', 'Second');
set role service_role;
select test.eq('a person with two leads is live once, under the same pin on the whole map and in the small read',
  (select string_agg(x ->> 'id', ',') from jsonb_array_elements(app.live_map_now() -> 'now') x where x ->> 'id' ~ '0112a[13]$'),
  (select string_agg(x ->> 'id', ',') from jsonb_array_elements(app.live_map_data() -> 'pins') x where x ->> 'id' ~ '0112a[13]$' and (x ->> 'live')::boolean));
select test.eq('and counts once', (select count(*) from jsonb_array_elements(app.live_map_now() -> 'now') x where x ->> 'id' ~ '0112a[13]$'), 1::bigint);
select test.throws('Finance has no small read', $$select app.live_map('{"by": "00000000-0000-4000-8000-0000000112e2", "aal": "aal2", "part": "now"}')$$, '%do not have access%');
reset role;
select test.eq('the server role has no table grant on the visits', has_table_privilege('service_role', 'app.visit_live', 'select'), false);
select test.ok('browser roles cannot reach it', not has_function_privilege('anon', 'app.visit_seen(jsonb)', 'execute') and not has_function_privilege('authenticated', 'app.live_map(jsonb)', 'execute'));
update app.visit_live set last_seen = now() - interval '9 days' where visitor = '10000000-0000-4000-8000-000000001121';
select test.eq('a visit goes after 8 days', app.visit_live_purge(), 1);
select test.ok('the privacy policy says what is kept and how long', (select body like '%position rounded to about 1 km%' and body like '%approximate place of a visit for 8 days%' from app.legal_text where code = 'privacy' order by version desc limit 1));
