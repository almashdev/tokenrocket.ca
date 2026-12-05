-- 0047 REQ-068: full bug reports through the door; the reporter sees only their own; an Admin triages; an urgent To do for "blocks work"; the hub inbox.
select test.suite('bug reports');
select test.mk_staff('bradm', 'admin') as adm \gset
select test.mk_staff('brsal', 'sales') as sal \gset
select test.mk_staff('brsal2', 'sales') as sal2 \gset
select test.throws('a short description is refused in plain words', format($$select app.door(%L, 'aal2', 'staff_do', 'bug_report', '{"happened":"broken","severity":"annoying","page_path":"/staff"}')$$, :'sal'), '%at least 30 characters%');
select test.throws('how bad it is must be chosen', format($$select app.door(%L, 'aal2', 'staff_do', 'bug_report', '{"happened":"The lead page shows an empty list after I claim a lead.","severity":"huge","page_path":"/staff"}')$$, :'sal'), '%how bad%');
select app.door(:'sal', 'aal2', 'staff_do', 'bug_report', '{"happened":"The lead page shows an empty list after I claim a lead.","severity":"blocks_work","page_path":"/staff/leads?tab=mine","portal":"staff"}') ->> 'number' as num \gset
select test.ok('the report has a BR number and the query string is cut from its page', :'num' ~ '^BR-[0-9]+$' and exists (select 1 from app.bug_report where page_path = '/staff/leads'));
select test.eq('"blocks my work" makes one urgent Admin To do', (select count(*) from app.todo where source like 'bug:%' and priority = 1 and done_at is null), 1::bigint);
select app.door(:'sal2', 'aal2', 'staff_do', 'bug_report', '{"happened":"The tasks page has a button that is cut off on my phone.","severity":"cosmetic","page_path":"/staff/tasks"}');
select test.eq('a reporter sees only their own reports', jsonb_array_length(app.door(:'sal', 'aal2', 'staff_read', 'bug_reports', '{}') -> 'reports'), 1);
select test.eq('an Admin sees every report', jsonb_array_length(app.door(:'adm', 'aal2', 'staff_read', 'bug_reports', '{}') -> 'reports'), 2);
select test.throws('another reporter cannot open a report', format($$select app.door(%L, 'aal2', 'staff_read', 'bug_reports', jsonb_build_object('id', %L))$$, :'sal2', (select id from app.bug_report where severity = 'blocks_work')), '%No such bug report%');
select test.throws('Sales cannot triage', format($$select app.door(%L, 'aal2', 'admin_do', 'bug_report_update', '{"status":"fixed"}')$$, :'sal'), '%administrators%');
select test.eq('the hub inbox lists both new reports', (select count(*) from jsonb_array_elements(app.internal_approvals()) x where x ->> 'kind' = 'bug_report'), 2::bigint);
select app.door(:'adm', 'aal2', 'admin_do', 'bug_report_update', jsonb_build_object('id', (select id from app.bug_report where severity = 'blocks_work'), 'status', 'fixed', 'fixed_in', 'train 1', 'note', 'Fixed the empty list'));
select test.ok('fixing it closes the urgent To do and records the release', not exists (select 1 from app.todo where source like 'bug:%' and done_at is null) and exists (select 1 from app.bug_report where status = 'fixed' and fixed_in = 'train 1'));
select test.eq('the hub inbox no longer lists a fixed report', (select count(*) from jsonb_array_elements(app.internal_approvals()) x where x ->> 'kind' = 'bug_report'), 1::bigint);
select test.ok('the service role can no longer reach bug reports directly', not has_function_privilege('service_role', 'app.bug_report_create(uuid, jsonb)', 'execute') and not has_table_privilege('service_role', 'app.bug_report', 'select'));
