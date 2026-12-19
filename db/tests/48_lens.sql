-- REQ-103 Lens (0064, kit 0.41.1): Sales reads and watches a live visitor, Delivery may not, a signed-in client keeps clicks only, browser roles reach nothing.
select test.suite('lens');
insert into app.staff (id, email, name, role, owner) values
  ('00000000-0000-4000-8000-0000000103e1', 'lens-sales@example.test', 'Lena Sales', 'sales', false),
  ('00000000-0000-4000-8000-0000000103e2', 'lens-delivery@example.test', 'Dara Delivery', 'delivery', false);
set role service_role;
select app.lens_ingest('{"sid": "10000000-0000-4000-8000-0000000103e1", "pv": "20000000-0000-4000-8000-0000000103e1", "visitor": "vkey-lens-0001", "path": "/services", "dev": "phone", "vw": 390, "vh": 800, "dh": 2400, "start": true, "channel": "claude", "grp": "ai", "clicks": [{"k": "d", "x": 300, "y": 900, "sel": "div.card"}]}');
select app.lens_ingest('{"sid": "10000000-0000-4000-8000-0000000103e2", "pv": "20000000-0000-4000-8000-0000000103e2", "visitor": "vkey-lens-0002", "signed_in": true, "path": "/services", "dev": "phone", "z": "H4sIADBHJmsC/7PJKMnNsbNJyk+ptLMpsPPItNEvsLPRh/D1wZIAgWAo9CMAAAA="}');
select test.eq('the recorder reads its state', jsonb_typeof(app.lens_state()), 'object');
select test.eq('Sales sees the AI visit in the overview', (select (x ->> 'sessions')::int from jsonb_array_elements(app.lens_read('00000000-0000-4000-8000-0000000103e1', 'aal2', 'lens_overview', '{}') -> 'channels') x where x ->> 'channel' = 'claude'), 1);
select test.eq('Sales may watch a live visitor', (app.lens_do('00000000-0000-4000-8000-0000000103e1', 'aal2', 'lens_watch', '{"session": "10000000-0000-4000-8000-0000000103e1"}') ->> 'ok')::boolean, true);
select test.throws('Delivery has no Lens', $$select app.lens_read('00000000-0000-4000-8000-0000000103e2', 'aal2', 'lens_live', '{}')$$, 'You do not have access');
select test.throws('a signed-in client is never watched', $$select app.lens_do('00000000-0000-4000-8000-0000000103e1', 'aal2', 'lens_watch', '{"session": "10000000-0000-4000-8000-0000000103e2"}')$$, 'signed in');
select test.eq('the hourly job runs', jsonb_typeof(app.lens_housekeeping()), 'object');
reset role;
select test.eq('a signed-in client has no page copy', (select count(*) from app.lens_recording where session_id = '10000000-0000-4000-8000-0000000103e2'), 0::bigint);
select test.eq('the watch is in the audit log', (select count(*) from app.audit_log where action = 'lens_watch'), 1::bigint);
select test.eq('the server role has no table grant on the recordings', has_table_privilege('service_role', 'app.lens_recording', 'select'), false);
select test.eq('browser roles cannot call the recorder', has_function_privilege('anon', 'app.lens_ingest(jsonb)', 'execute'), false);
select test.throws('Sales without the second step has no Lens', $$select app.lens_read('00000000-0000-4000-8000-0000000103e1', 'aal1', 'lens_overview', '{}')$$, 'second step');
select test.ok('the privacy policy names Lens', (select body like '%## Page analytics%' from app.legal_text where code = 'privacy' order by version desc limit 1));
