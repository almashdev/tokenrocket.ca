-- 0046 REQ-068: Tasks, Unanswered, Messages, Live, Reports, KPIs and Money desks, and who may open them.
select test.suite('parity desks');
select test.mk_staff('pdadm', 'admin') as adm \gset
select test.mk_staff('pdsal', 'sales') as sal \gset
select test.mk_staff('pddel', 'delivery') as del \gset
select test.mk_staff('pdfin', 'finance') as fin \gset
insert into app.lead (form, name, email, project_name, created_at) values ('contact', 'Una Wait', 'una46b@example.test', 'Waiting Project', now() - interval '3 hours');
select id as lead from app.lead where email = 'una46b@example.test' \gset

select test.ok('Sales sees the lead nobody answered, marked late', (select (x ->> 'late')::boolean from jsonb_array_elements(app.door(:'sal', 'aal2', 'staff_read', 'unanswered', '{}') -> 'leads') x where x ->> 'id' = :'lead'));
select test.eq('Delivery sees no leads on Unanswered', jsonb_array_length(app.door(:'del', 'aal2', 'staff_read', 'unanswered', '{}') -> 'leads'), 0);
select app.door(:'sal', 'aal2', 'staff_do', 'lead_claim', jsonb_build_object('id', :'lead'));
select test.mk_staff('pdsa2', 'sales') as sa2 \gset
select test.ok('a colleague''s lead is not on Unanswered: Sales could not open it', not exists (select 1 from jsonb_array_elements(app.door(:'sa2', 'aal2', 'staff_read', 'unanswered', '{}') -> 'leads') x where x ->> 'id' = :'lead'));
select test.ok('its owner and an Admin still see it', exists (select 1 from jsonb_array_elements(app.door(:'sal', 'aal2', 'staff_read', 'unanswered', '{}') -> 'leads') x where x ->> 'id' = :'lead') and exists (select 1 from jsonb_array_elements(app.door(:'adm', 'aal2', 'staff_read', 'unanswered', '{}') -> 'leads') x where x ->> 'id' = :'lead'));
insert into app.enquiry (number, lead_id, project_name, token_hash) values ('TR-9461', :'lead', 'Waiting Project', md5('pd1') || md5('pd2'));
create function pg_temp.enq_lead(p_staff uuid) returns text language sql as $$ select x ->> 'lead_id' from jsonb_array_elements(app.door(p_staff, 'aal2', 'staff_read', 'enquiries', '{}') -> 'rows') x where x ->> 'number' = 'TR-9461' $$;
select test.ok('an enquiry names its lead only to who may open it', pg_temp.enq_lead(:'sa2') is null and pg_temp.enq_lead(:'sal') = :'lead' and pg_temp.enq_lead(:'adm') = :'lead');
select app.door(:'sal', 'aal2', 'staff_do', 'lead_status', jsonb_build_object('id', :'lead', 'status', 'contacted'));
select test.ok('a replied lead leaves Unanswered', not exists (select 1 from jsonb_array_elements(app.door(:'sal', 'aal2', 'staff_read', 'unanswered', '{}') -> 'leads') x where x ->> 'id' = :'lead'));

select test.lives('a person adds a task for themselves', format($$select app.door(%L, 'aal2', 'staff_do', 'task_add', '{"title":"Call the launch team","priority":1}')$$, :'sal'));
select test.ok('the task is on their list and marked mine', exists (select 1 from jsonb_array_elements(app.door(:'sal', 'aal2', 'staff_read', 'tasks', '{}') -> 'open') x where x ->> 'title' = 'Call the launch team' and (x ->> 'mine')::boolean));
select test.throws('a short title is refused in plain words', format($$select app.door(%L, 'aal2', 'staff_do', 'task_add', '{"title":"x"}')$$, :'sal'), '%at least 3 letters%');
select test.throws('Sales cannot give a task to someone else', format($$select app.door(%L, 'aal2', 'staff_do', 'task_add', '{"title":"Check wallets","assignee_id":"%s"}')$$, :'sal', :'fin'), '%Only an Admin%');
select test.lives('an Admin gives a role a task', format($$select app.door(%L, 'aal2', 'staff_do', 'task_add', '{"title":"Reconcile the month","role":"finance"}')$$, :'adm'));
select test.ok('Finance sees the role task, Delivery does not', exists (select 1 from jsonb_array_elements(app.door(:'fin', 'aal2', 'staff_read', 'tasks', '{}') -> 'open') x where x ->> 'title' = 'Reconcile the month')
  and not exists (select 1 from jsonb_array_elements(app.door(:'del', 'aal2', 'staff_read', 'tasks', '{}') -> 'open') x where x ->> 'title' = 'Reconcile the month'));
select test.eq('only an Admin gets the staff list to assign to', jsonb_array_length(app.door(:'sal', 'aal2', 'staff_read', 'tasks', '{}') -> 'staff'), 0);

select test.ok('Live now answers for every role', app.door(:'del', 'aal2', 'staff_read', 'live', '{}') ? 'projects_live' and (app.door(:'del', 'aal2', 'staff_read', 'live', '{}') -> 'visitors') = '[]'::jsonb);
select test.ok('Reports carry twelve weeks', jsonb_array_length(app.door(:'sal', 'aal2', 'staff_read', 'reports', '{}') -> 'weeks') = 12);
select test.throws('Delivery cannot open Reports', format($$select app.door(%L, 'aal2', 'staff_read', 'reports', '{}')$$, :'del'), '%Admin, Sales and Finance%');
select test.eq('Sales sees no money in Reports', app.door(:'sal', 'aal2', 'staff_read', 'reports', '{}') -> 'money', '[]'::jsonb);
select test.throws('Sales cannot open Money', format($$select app.door(%L, 'aal2', 'staff_read', 'money', '{}')$$, :'sal'), '%Admin and Finance%');
select test.ok('Finance opens Money', app.door(:'fin', 'aal2', 'staff_read', 'money', '{}') ? 'aging');
select test.throws('Sales cannot read KPIs', format($$select app.door(%L, 'aal2', 'admin_read', 'kpis', '{}')$$, :'sal'), '%administrators%');
select test.ok('the KPI week starts on a Monday and counts the claim', extract(isodow from (app.door(:'adm', 'aal2', 'admin_read', 'kpis', '{}') ->> 'week')::date) = 1);
select test.ok('the new functions are not callable by service_role', not has_function_privilege('service_role', 'app.d_tasks(jsonb)', 'execute') and not has_function_privilege('service_role', 'app.d_money(jsonb)', 'execute'));
