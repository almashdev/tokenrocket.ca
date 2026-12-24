-- REQ-112 Live map (0082, kit 0.54.0): what a visit keeps, who may open the map, a lead and its project take their place from the visit, 8 days.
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
select test.ok('no name, email or project name is in it, and no spam', app.live_map_data()::text !~* 'vera|secret|example\.test|spam');
select test.throws('Finance has no live map', $$select app.live_map('{"by": "00000000-0000-4000-8000-0000000112e2", "aal": "aal2"}')$$, '%do not have access%');
select test.throws('Sales without the second step has none', $$select app.live_map('{"by": "00000000-0000-4000-8000-0000000112e1", "aal": "aal1"}')$$, '%second step%');
reset role;
select test.eq('the server role has no table grant on the visits', has_table_privilege('service_role', 'app.visit_live', 'select'), false);
select test.ok('browser roles cannot reach it', not has_function_privilege('anon', 'app.visit_seen(jsonb)', 'execute') and not has_function_privilege('authenticated', 'app.live_map(jsonb)', 'execute'));
update app.visit_live set last_seen = now() - interval '9 days' where visitor = '10000000-0000-4000-8000-000000001121';
select test.eq('a visit goes after 8 days', app.visit_live_purge(), 1);
select test.ok('the privacy policy says what is kept and how long', (select body like '%position rounded to about 1 km%' and body like '%approximate place of a visit for 8 days%' from app.legal_text where code = 'privacy' order by version desc limit 1));
