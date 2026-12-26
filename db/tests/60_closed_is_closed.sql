-- 0130: closing the work closes what hangs from it, and a To do goes to a person who can do it.
select test.suite('closed is closed');
select test.mk_staff('clsal', 'sales') as sal \gset
select test.mk_staff('clsal2', 'sales') as sal2 \gset
select test.mk_staff('cladm', 'admin') as adm \gset
create function pg_temp.hash(p text) returns text language sql as $$ select md5(p) || md5(p || 'y') $$;
create function pg_temp.sent(p_staff uuid, p_no text) returns uuid language plpgsql as $$
declare v uuid; begin
  insert into app.lead (form, name, email, project_name, owner_id, status) values ('contact', 'Clo Client', p_no || '@example.test', p_no, p_staff, 'qualified');
  insert into app.enquiry (number, lead_id, project_name, token_hash, assignee_id) select p_no, id, 'Project ' || p_no, pg_temp.hash('t' || p_no), p_staff from app.lead where email = p_no || '@example.test' returning id into v;
  perform app.door(p_staff, 'aal2', 'staff_do', 'proposal_save', jsonb_build_object('enquiry_id', v, 'lines', '[{"name":"Plan","amount":"1000"}]'::jsonb, 'milestones', '[{"title":"First plan","week":1}]'::jsonb));
  perform app.door(p_staff, 'aal2', 'staff_do', 'proposal_send', jsonb_build_object('id', (select id from app.proposal where enquiry_id = v), 'token', 'tokentokentokentoken' || p_no, 'token_sha256', pg_temp.hash(p_no)));
  return v; end $$;
create function pg_temp.titles(p_staff uuid, p_name text, p_key text) returns text language sql as $$
  select coalesce(string_agg(x ->> 'title', '|' order by x ->> 'title'), '') from jsonb_array_elements(app.door(p_staff, 'aal2', 'staff_read', p_name, '{"limit":200}') -> p_key) x where x ->> 'title' like 'clo %' $$;

-- a cancelled project
select pg_temp.sent(:'sal', 'TR-98301') as e1 \gset
select app.proposal_accept(pg_temp.hash('TR-98301'), '{"terms":true}') ->> 'project_id' as p1 \gset
select client_id as c1 from app.project where id = :'p1' \gset
select app.client_post(:'c1', jsonb_build_object('kind', 'change', 'project_id', :'p1', 'body', 'Add a second launch week')) \g /dev/null
select (app.door(:'sal', 'aal2', 'staff_do', 'change_quote', jsonb_build_object('project_id', :'p1', 'body', 'A bigger plan', 'amount', '200')) ->> 'id') as ch \gset
update app.milestone set status = 'review' where project_id = :'p1';
select app.todo_open('invoice_overdue:' || id, 'invoice', 'Overdue', 'finance', '/staff/projects/' || project_id, 2) from app.invoice where project_id = :'p1' \g /dev/null
select test.eq('before the end: two changes, a deliverable and three To dos are open', (select (select count(*) from app.scope_change where project_id = :'p1' and status in ('asked', 'quoted')) || ' ' || (select count(*) from app.milestone where project_id = :'p1' and status = 'review')
  || ' ' || (select count(*) from app.todo where url = '/staff/projects/' || :'p1' and done_at is null)), '2 1 3');
select app.door(:'adm', 'aal2', 'staff_do', 'project_status', jsonb_build_object('id', :'p1', 'status', 'cancelled', 'reason', 'The client stopped')) \g /dev/null
select test.eq('a cancelled project leaves nothing open', (select (select count(*) from app.scope_change where project_id = :'p1' and status in ('asked', 'quoted')) || ' ' || (select count(*) from app.milestone where project_id = :'p1' and status = 'review')
  || ' ' || (select count(*) from app.todo where url = '/staff/projects/' || :'p1' and done_at is null) || ' ' || (select count(*) from app.invoice where project_id = :'p1' and status = 'open')), '0 0 0 0');
select test.eq('the client has nothing to answer and no next step', (select (x ->> 'to_answer') || ' ' || jsonb_array_length(x -> 'waiting') || ' ' || coalesce(x ->> 'next', 'none') from jsonb_array_elements(app.client_home(:'c1') -> 'projects') x where x ->> 'id' = :'p1'), '0 0 none');
select test.throws('its payment link takes no money', format($$select app.crypto_pay_begin(jsonb_build_object('invoice_id', (select id from app.invoice where project_id = %L), 'client_id', %L, 'token_sha256', %L))$$, :'p1', :'c1', pg_temp.hash('pay')), 'no longer due');

-- an enquiry of a colleague: no button, and the server refuses too
select pg_temp.sent(:'sal', 'TR-98303') as e3 \gset
select test.eq('the pages know who may write', (select string_agg(app.door(s, 'aal2', 'staff_read', 'proposal_editor', jsonb_build_object('enquiry_id', :'e3')) -> 'enquiry' ->> 'may', ' ' order by n) from unnest(array[:'sal', :'sal2', :'adm']::uuid[]) with ordinality u(s, n)), 'true false true');
select test.throws('a colleague cannot close it', format($$select app.door(%L, 'aal2', 'staff_do', 'enquiry_status', '{"id":"%s","status":"lost"}')$$, :'sal2', :'e3'), 'belongs to a colleague');
update app.proposal set status = 'expired' where enquiry_id = :'e3';
select app.todo_open('proposal_expired:' || id, 'proposal', 'Follow up', 'sales', '/staff/leads/x', 2) from app.proposal where enquiry_id = :'e3' \g /dev/null
select app.proposal_ask_again(pg_temp.hash('TR-98303'), 'k-closed3') \g /dev/null
select app.door(:'sal', 'aal2', 'staff_do', 'enquiry_status', jsonb_build_object('id', :'e3', 'status', 'lost')) \g /dev/null
select test.eq('a lost enquiry leaves no To do about its proposal', (select count(*) from app.todo where done_at is null and (subject = 'proposal_asked:' || :'e3' or subject in (select 'proposal_expired:' || id from app.proposal where enquiry_id = :'e3'))), 0::bigint);

-- a closed enquiry closes its proposal, without an email, and the client can still ask for a fresh one
select pg_temp.sent(:'sal', 'TR-98302') as e2 \gset
select app.door(:'sal', 'aal2', 'staff_do', 'lead_status', jsonb_build_object('id', (select lead_id from app.enquiry where id = :'e2'), 'status', 'lost', 'reason', 'Chose another team')) \g /dev/null
select test.eq('a lost lead closes its proposal', (select status from app.proposal where enquiry_id = :'e2'), 'withdrawn');
select test.eq('the client gets no email about it', (select count(*) from app.notice n join app.proposal pr on pr.id = n.proposal_id where pr.enquiry_id = :'e2' and n.code = 'proposal_withdrawn'), 0::bigint);
select test.throws('the old price cannot be signed', format($$select app.proposal_accept(%L, '{"terms":true}')$$, pg_temp.hash('TR-98302')), 'no longer open');
select app.proposal_ask_again(pg_temp.hash('TR-98302'), 'k-closed') \g /dev/null
select test.eq('who comes back is an urgent To do', (select priority from app.todo where subject = 'proposal_asked:' || :'e2' and done_at is null), 1);

-- a To do of a colleague's lead
insert into app.todo (title, role, url) select 'clo lead ' || coalesce(who, 'pool'), 'sales', '/staff/leads/' || id from (
  select 'mine' who, lead_id id from app.enquiry where id = :'e2') x;
insert into app.lead (id, form, name, email) values ('00000000-0000-4000-8000-0000000c1001', 'contact', 'Pool Lead', 'clopool@example.test');
insert into app.todo (title, role, url) values ('clo lead pool', 'sales', '/staff/leads/00000000-0000-4000-8000-0000000c1001'), ('clo proposal', 'sales', '/staff/proposals/' || :'e2'), ('clo page', 'sales', '/staff/leads/origins');
select test.eq('the holder sees all of them', pg_temp.titles(:'sal', 'todos', 'rows'), 'clo lead mine|clo lead pool|clo page|clo proposal');
select test.eq('a colleague sees what they can open', pg_temp.titles(:'sal2', 'todos', 'rows'), 'clo lead pool|clo page');
select test.eq('Tasks shows the same as Today', pg_temp.titles(:'sal2', 'tasks', 'open'), 'clo lead pool|clo page');
select test.eq('an Admin sees every one', pg_temp.titles(:'adm', 'todos', 'rows'), 'clo lead mine|clo lead pool|clo page|clo proposal');

-- a lead let go is free at once
select app.door(:'sal', 'aal2', 'staff_do', n, '{"id":"00000000-0000-4000-8000-0000000c1001"}') from unnest(array['lead_claim', 'lead_hold', 'lead_release']) with ordinality u(n, i) order by i \g /dev/null
select test.eq('a released lead can be claimed at once', app.door(:'sal2', 'aal2', 'staff_do', 'lead_claim', '{"id":"00000000-0000-4000-8000-0000000c1001"}') ->> 'ok', 'true');

-- one number for one thing
select test.eq('New leads counts the list behind it', (app.door(:'sal2', 'aal2', 'staff_read', 'today', '{}') ->> 'new_leads')::int, jsonb_array_length(app.door(:'sal2', 'aal2', 'staff_read', 'leads', '{"status":"new","limit":200}') -> 'rows'));
select test.eq('Live on Projects opens every project it counts', jsonb_array_length(app.door(:'adm', 'aal2', 'staff_read', 'projects', '{"status":"live","limit":200}') -> 'rows'), (app.door(:'adm', 'aal2', 'staff_read', 'live', '{}') ->> 'projects_live')::int);
select test.ok('the hub hears when a customer last ordered', (select bool_or(x ? 'last_order_at') from jsonb_array_elements(app.int_customer_changes(50, 0, null)) x));
delete from app.todo where title like 'clo %';
