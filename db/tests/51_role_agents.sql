-- 0076 REQ-050: one agent for every staff role. First the kit's check over every tool of every role, then this business's own cases: a
-- waiting customer is listed for exactly one role and not after the answer, each role finishes one real item through app.agent_op, the
-- limits hold, and an agent's account is never treated as a colleague.
select test.suite('role agents');
select set_config('agents.roles', 'admin,delivery,finance,sales', false);
\ir ../../node_modules/@almash/kit/src/sql/checks/role-agents.sql
select test.eq('the roles are the ones the staff table allows', (select string_agg(m[1], ',' order by m[1]) from pg_constraint, regexp_matches(pg_get_constraintdef(oid), '''([a-z]+)''::text', 'g') m where conrelid = 'app.staff'::regclass and conname = 'staff_role_check'), current_setting('agents.roles'));

-- ---------------------------------------------------------------- one waiting customer of each kind
select test.mk_staff('ra-adm', 'admin') as adm \gset
select test.mk_staff('ra-sal', 'sales') as sal \gset
select test.mk_staff('ra-del', 'delivery') as del \gset
select staff_id as asal from app.agent_role where role = 'sales' \gset
select staff_id as adel from app.agent_role where role = 'delivery' \gset
insert into app.lead (id, form, name, email, country, project_name, message, created_at) values
  (test.id('ra-lead'), 'contact', 'Rana Orbit', 'rana@orbit-ra.example.test', 'US', 'Orbit RA', 'Can you run our community?', now() - interval '30 minutes'),
  (test.id('ra-lead-test'), 'contact', 'Test Person', 'someone@tokenrocket.invalid', 'US', 'Test RA', 'test', now() - interval '30 minutes'),
  (test.id('ra-lead-young'), 'contact', 'Young Lead', 'young@orbit-ra.example.test', 'US', 'Young RA', 'hello', now() - interval '2 minutes'),
  (test.id('ra-lead-held'), 'contact', 'Held Lead', 'held@orbit-ra.example.test', 'US', 'Held RA', 'hello', now() - interval '30 minutes'),
  (test.id('ra-lead-pj'), 'contact', 'Cleo Client', 'cleo@orbit-ra.example.test', 'US', 'Comet RA', 'hello', now() - interval '20 days');
update app.lead set owner_id = :'sal', claimed_at = now() where id = test.id('ra-lead-held');
update app.lead set status = 'won' where id = test.id('ra-lead-pj');
insert into app.enquiry (id, number, lead_id, project_name, token_hash) values
  (test.id('ra-enq'), 'TR-9801', test.id('ra-lead'), 'Orbit RA', encode(sha256('ra-1'::bytea), 'hex')),
  (test.id('ra-enq-pj'), 'TR-9802', test.id('ra-lead-pj'), 'Comet RA', encode(sha256('ra-2'::bytea), 'hex')),
  (test.id('ra-enq-pj2'), 'TR-9803', test.id('ra-lead-pj'), 'Comet Two RA', encode(sha256('ra-3'::bytea), 'hex'));
insert into app.price_item (id, service_slug, kind, name, usd_cents, cad_cents, weeks) select test.id('ra-price'), 'community-growth', kind, 'Community package RA', 500000, 680000, 6 from (select (regexp_matches(pg_get_constraintdef(oid), '''([a-z_]+)''::text'))[1] as kind from pg_constraint where conrelid = 'app.price_item'::regclass and pg_get_constraintdef(oid) ~ 'kind' limit 1) k;
insert into app.client (id, email, name, lead_id) values (test.id('ra-client'), 'cleo@orbit-ra.example.test', 'Cleo Client', test.id('ra-lead-pj'));
insert into app.proposal (id, enquiry_id, client_id, deposit_pct, status, subtotal_cents, total_cents) values (test.id('ra-prop'), test.id('ra-enq-pj'), test.id('ra-client'), 50, 'accepted', 100000, 100000), (test.id('ra-prop2'), test.id('ra-enq-pj2'), test.id('ra-client'), 50, 'accepted', 100000, 100000);
insert into app.project (id, number, proposal_id, enquiry_id, client_id, sales_id, project_name, currency, status, created_at) values
  (test.id('ra-pj'), 'TR-9802', test.id('ra-prop'), test.id('ra-enq-pj'), test.id('ra-client'), :'sal', 'Comet RA', 'usd', 'live', now() - interval '10 days'),
  (test.id('ra-pj2'), 'TR-9803', test.id('ra-prop2'), test.id('ra-enq-pj2'), test.id('ra-client'), :'sal', 'Comet Two RA', 'usd', 'accepted', now() - interval '3 days');
insert into app.milestone (project_id, title, due_on, status, sort) values (test.id('ra-pj'), 'Community plan', current_date - 3, 'open', 1);
insert into app.invoice (id, number, project_id, client_id, kind, label, currency, subtotal_cents, total_cents, due_on, chase_count, chased_at) values (test.id('ra-inv'), 'TR-9802-B', test.id('ra-pj'), test.id('ra-client'), 'other', 'Extra campaign', 'usd', 50000, 50000, current_date - 5, 1, now());
insert into app.project_message (project_id, author, body) values (test.id('ra-pj'), 'client', 'Where are we with the plan?'), (test.id('ra-pj2'), 'client', 'What do I sign?');
select app.chat_open('{"vid":"51111111-2222-4333-8444-555555555555","page":"/services","greeting":"Hello"}') ->> 'token' as tok \gset
select app.chat_contact(:'tok', '{"email":"vera@orbit-ra.example.test","name":"Vera"}');
select app.chat_visitor_message(:'tok', 'Do you run ambassador programs?');
select app.chat_handoff(:'tok', 'asked for a person');
select id as chat from app.chat_conversation where token = :'tok' \gset
select app.todo_open('invoice_overdue:' || test.id('ra-inv'), 'invoice', 'Overdue invoice TR-9802-B', 'finance', '/staff/projects/' || test.id('ra-pj'), 2);
select app.todo_open('project_kickoff:' || test.id('ra-pj2'), 'project_kickoff', 'Assign a delivery lead for TR-9803', 'admin', '/staff/projects/' || test.id('ra-pj2'), 2);
select app.todo_open('refund_send:ra', 'approval', 'Send the approved refund RA', 'finance', '/staff/approvals', 1);
select app.todo_open('crypto_late:ra', 'payment', 'A late transfer RA', 'finance', '/staff/payments', 1);
insert into app.todo (title, kind, role, source) values ('Refund the RA client', 'task', 'finance', 'staff:x'), ('Prepare the RA deck', 'task', 'delivery', 'staff:x'), ('AG-1 needs a person RA', 'agent_handback', 'sales', 'agent_handback:sales:x');

create temp view ra_work as select r.role, w.* from app.agent_role r cross join lateral app._agent_work(r.role) w;
create function pg_temp.who(p_ref text) returns text language sql as $$ select coalesce(string_agg(role, ',' order by role), 'nobody') from ra_work where ref like p_ref || '%' $$;
select test.eq('a message of 1 minute waits for nobody yet', pg_temp.who('chat:' || :'chat') || pg_temp.who('project:' || test.id('ra-pj')), 'nobodynobody');
update app.reply_event set received_at = now() - interval '25 minutes' where ref in (:'chat', test.id('ra-pj')::text, test.id('ra-pj2')::text);
-- To dos other suites left open would take the three places a role has at once
update app.todo set done_at = now() where done_at is null and title !~ 'RA|980';
update app.todo set created_at = now() - interval '30 minutes' where done_at is null;
select test.eq('a chat waits for Sales alone', pg_temp.who('chat:' || :'chat'), 'sales');
select test.eq('a new lead waits for Sales alone', pg_temp.who('lead:' || test.id('ra-lead')), 'sales');
select test.eq('a client of a running project waits for Delivery alone', pg_temp.who('project:' || test.id('ra-pj') || '@'), 'delivery');
select test.eq('a client who has not signed yet waits for Sales alone', pg_temp.who('project:' || test.id('ra-pj2') || '@'), 'sales');
select test.eq('a test lead, a lead of two minutes and a lead a colleague holds wait for no agent', pg_temp.who('lead:' || test.id('ra-lead-test')) || pg_temp.who('lead:' || test.id('ra-lead-young')) || pg_temp.who('lead:' || test.id('ra-lead-held')), 'nobodynobodynobody');
select test.eq('an overdue invoice goes to Finance, a kickoff to Admin, a task to Delivery',
  (select string_agg(role || ':' || title, '; ' order by role) from ra_work where source = 'todo' and title in ('Overdue invoice TR-9802-B', 'Assign a delivery lead for TR-9803', 'Prepare the RA deck')),
  'admin:Assign a delivery lead for TR-9803; delivery:Prepare the RA deck; finance:Overdue invoice TR-9802-B');
select test.eq('refunds and handed-back To dos are for people', (select count(*) from ra_work where title in ('Send the approved refund RA', 'Refund the RA client', 'AG-1 needs a person RA')), 0::bigint);
select test.eq('no wait has two roles', (select count(*) from (select ref from ra_work where source <> 'routine' group by source, ref having count(distinct role) > 1) x), 0::bigint);
select test.ok('the daily check comes from 09:00 and says what to look at', extract(hour from now() at time zone 'America/Toronto') < 9 or exists (select 1 from ra_work where role = 'delivery' and source = 'routine' and ref ~ '^daily:\d{4}-\d{2}-\d{2}$' and detail ~ 'late milestone' and detail ~ 'TR-9802'));

-- ---------------------------------------------------------------- each role finishes one real item
insert into app.academy_attempt (staff_id, section_id, correct, total, score_bps, passed) select r.staff_id, ps.section_id, 1, 1, 10000, true
  from app.agent_role r join app.academy_path p on r.role = any (p.roles) join app.academy_path_section ps on ps.path_code = p.code;
create function pg_temp.op(p_role text, p_op text, p jsonb default '{}') returns jsonb language sql as $$ select app.agent_op((select key_hash from app.agent_role where role = p_role), p_op, p) $$;
select test.throws('staff cannot switch an agent on', format($$select app.agent_desk_do(%L, 'switch', '{"role":"sales","on":true}')$$, :'sal'), '%administrators%');
select app.agent_desk_do(:'adm', 'switch', jsonb_build_object('role', r.role, 'on', true)) from app.agent_role r;
select test.eq('an Admin switches the trained agents on', (select count(*) from app.agent_role where enabled), 4::bigint);
update app.agent_setting set swept_at = null;
select test.ok('the sweep queues what waits', (pg_temp.op('sales', 'sweep') ->> 'queued')::int >= 6);
-- one item at a time: the rest is put aside
create function pg_temp.take(p_role text, p_ref text) returns text language plpgsql as $$
declare v jsonb;
begin
  update app.agent_item set status = 'cancelled' where role = p_role and status = 'queued';
  update app.agent_item set status = 'queued' where role = p_role and source_ref like p_ref || '%' and status = 'cancelled';
  v := pg_temp.op(p_role, 'next');
  perform test.ok(p_role || ' gets its item with the brief and the rules', v -> 'item' ->> 'id' is not null and length(v ->> 'brief') > 1000 and length(v ->> 'rules') > 1000, v ->> 'why');
  return v -> 'item' ->> 'id';
end $$;
create function pg_temp.use(p_role text, p_item text, p_tool text, p_args jsonb, p_confirm boolean default false) returns jsonb language sql as $$ select pg_temp.op(p_role, 'call', jsonb_build_object('id', p_item, 'tool', p_tool, 'args', p_args, 'confirm', p_confirm)) $$;
create function pg_temp.both(p_role text, p_item text, p_tool text, p_args jsonb) returns jsonb language plpgsql as $$ begin perform pg_temp.use(p_role, p_item, p_tool, p_args); return pg_temp.use(p_role, p_item, p_tool, p_args, true); end $$;

-- Sales: a new lead gets an answer by email
select pg_temp.take('sales', 'lead:' || test.id('ra-lead')) as it \gset
select jsonb_build_object('id', test.id('ra-lead')) as l \gset
select test.ok('the lead opens with its enquiry', pg_temp.use('sales', :'it', 'lead', :'l') #>> '{result,enquiries,0,number}' = 'TR-9801');
select test.ok('an email before the lead is claimed is refused', pg_temp.use('sales', :'it', 'lead_email', :'l'::jsonb || '{"body":"Thank you for your brief, we read it."}') ->> 'message' ~ 'Claim');
select test.ok('the claim previews, then runs', (pg_temp.use('sales', :'it', 'lead_claim', :'l') ->> 'preview')::boolean and (select owner_id from app.lead where id = test.id('ra-lead')) is null and pg_temp.use('sales', :'it', 'lead_claim', :'l', true) #>> '{result,ok}' = 'true');
select test.ok('a price without the price list is refused', pg_temp.use('sales', :'it', 'lead_email', :'l'::jsonb || '{"body":"The community package is $5,000 before tax."}') ->> 'message' ~ 'prices');
select test.eq('the price list shows our price', pg_temp.use('sales', :'it', 'prices', '{"q":"community"}') #>> '{result,prices,0,usd_cents}', '500000');
select test.ok('a promise, a wallet address, a phone call and an email address are refused', (select bool_and(coalesce((pg_temp.use('sales', :'it', 'lead_email', :'l'::jsonb || jsonb_build_object('body', b)) ->> 'refused')::boolean, false)) from unnest(array[
  'We guarantee a listing within two weeks of the launch.', 'Pay to 0x52908400098527886E0F7030069857D2E4169EE7 to start the work.', 'Send it to 7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU and tell us.', 'Give us a call and we talk it over today.', 'Write to desk@orbit-ra.example.test and we answer there.', 'Your token will go up after the launch campaign.']) b));
select test.ok('the honest sentence is allowed', (pg_temp.use('sales', :'it', 'lead_email', :'l'::jsonb || '{"body":"Nobody can honestly promise a listing or a price. We commit to the work in the proposal. When do you plan to launch?"}') ->> 'preview')::boolean);
select test.ok('the preview sent nothing', not exists (select 1 from app.email_job where code = 'enquiry_reply'));
select test.ok('confirmed, the email is queued', pg_temp.both('sales', :'it', 'lead_email', :'l'::jsonb || '{"body":"Thank you for the Orbit brief. Yes, we run communities. When do you plan to launch?"}') #>> '{result,ok}' = 'true');
select test.eq('to the lead, with the number', (select to_address || ' ' || (data ->> 'number') || ' ' || category from app.email_job where code = 'enquiry_reply'), 'rana@orbit-ra.example.test TR-9801 transactional');
select test.ok('the lead is contacted, with a note', (select status = 'contacted' and first_reply_at is not null from app.lead where id = test.id('ra-lead')) and exists (select 1 from app.lead_note where lead_id = test.id('ra-lead') and body like 'Emailed the lead:%'));
select test.eq('Sales cannot use a tool of Finance', pg_temp.use('sales', :'it', 'project_close', jsonb_build_object('id', test.id('ra-pj'))) ->> 'message', 'That tool is not one of yours. Hand back if a person must do it.');
select test.ok('a draft proposal takes its price from the list', pg_temp.use('sales', :'it', 'proposal', jsonb_build_object('enquiry_id', test.id('ra-enq'))) ? 'result'
  and pg_temp.both('sales', :'it', 'proposal_draft', jsonb_build_object('enquiry_id', test.id('ra-enq'), 'summary', 'We run your community.', 'lines', jsonb_build_array(jsonb_build_object('item_id', test.id('ra-price'), 'qty', 1)))) #>> '{result,ok}' = 'true');
select test.eq('and waits as a draft for a person', (select status || total_cents from app.proposal where enquiry_id = test.id('ra-enq')), 'draft500000');
select test.eq('the item is done', pg_temp.op('sales', 'finish', jsonb_build_object('id', :'it', 'result', 'done', 'summary', 'Answered TR-9801.')) ->> 'status', 'done');
select test.eq('and the lead waits for nobody', pg_temp.who('lead:' || test.id('ra-lead')), 'nobody');

-- Sales: the visitor left, so the chat answer also goes by email; then a person takes the chat over
update app.chat_conversation set visitor_seen_at = now() - interval '20 minutes', status = 'closed', closed_reason = 'follow_up', closed_at = now() where id = :'chat';
select test.eq('a chat that closed while the visitor waited still waits for Sales', pg_temp.who('chat:' || :'chat'), 'sales');
select pg_temp.take('sales', 'chat:' || :'chat') as it \gset
select test.ok('an answer before reading the chat is refused', pg_temp.use('sales', :'it', 'chat_reply', jsonb_build_object('id', :'chat', 'body', 'Yes, we do.')) ->> 'message' ~ 'read chat');
select pg_temp.use('sales', :'it', 'chat', jsonb_build_object('id', :'chat'));
select test.eq('the answer goes to the chat and by email', pg_temp.both('sales', :'it', 'chat_reply', jsonb_build_object('id', :'chat', 'body', 'Yes, community growth covers it.')) #>> '{result,emailed}', 'true');
select test.ok('the visitor reads it from the brand, not from an agent', exists (select 1 from jsonb_array_elements(app.chat_poll(:'tok', 0) -> 'messages') m where m ->> 'body' = 'Yes, community growth covers it.' and m ->> 'staff' = 'TokenRocket') and exists (select 1 from app.email_job where code = 'chat_reply' and to_address = 'vera@orbit-ra.example.test'));
select test.eq('answered, it waits for nobody', pg_temp.who('chat:' || :'chat'), 'nobody');
select test.lives('a salesperson takes the chat over from the agent', format($$select app.door(%L, 'aal2', 'staff_do', 'chat_do', jsonb_build_object('action', 'take', 'id', %L))$$, :'sal', :'chat'));
select test.eq('a hand-back opens one To do for Sales with the page and the reason', pg_temp.op('sales', 'finish', jsonb_build_object('id', :'it', 'result', 'hand_back', 'summary', 'They ask for a custom program.')) ->> 'status', 'handed_back');
select test.ok('the To do says it', exists (select 1 from app.todo where kind = 'agent_handback' and role = 'sales' and url = '/staff/chat?c=' || :'chat' and detail = 'They ask for a custom program.'));

-- Delivery: a client message
select pg_temp.take('delivery', 'project:' || test.id('ra-pj')) as it \gset
select jsonb_build_object('project_id', test.id('ra-pj'), 'body', 'The community plan is still open and later than planned. Our team confirms the new date here.') as m \gset
select test.ok('the answer needs the project first', pg_temp.use('delivery', :'it', 'project_message', :'m') ->> 'message' ~ 'read project');
select test.ok('the project shows the plan and the message, no address and no email', pg_temp.use('delivery', :'it', 'project', jsonb_build_object('id', test.id('ra-pj')))::text ~ 'Community plan.*Where are we' and pg_temp.use('delivery', :'it', 'project', jsonb_build_object('id', test.id('ra-pj')))::text !~ 'orbit-ra\.example|address|tx_hash');
select test.ok('the client gets the answer', pg_temp.both('delivery', :'it', 'project_message', :'m') #>> '{result,ok}' = 'true');
select test.ok('signed as the brand', exists (select 1 from app.notice where code = 'client_staff_message' and project_id = test.id('ra-pj') and vars ->> 'from' = 'TokenRocket'));
select test.ok('a second message to the same client in one run is refused', pg_temp.use('delivery', :'it', 'project_message', :'m'::jsonb || '{"body":"One more thing."}') ->> 'message' ~ 'already answered');
select pg_temp.op('delivery', 'finish', jsonb_build_object('id', :'it', 'result', 'done', 'summary', 'Answered TR-9802.'));
select test.eq('answered, the project waits for nobody', pg_temp.who('project:' || test.id('ra-pj') || '@'), 'nobody');

-- Finance: an overdue invoice
select id as todo from app.todo where subject = 'invoice_overdue:' || test.id('ra-inv') \gset
select pg_temp.take('finance', :'todo') as it \gset
select test.eq('the invoice shows what is due', (select x ->> 'due_cents' from jsonb_array_elements(pg_temp.use('finance', :'it', 'invoices', '{"q":"TR-9802","overdue":true,"limit":5}') #> '{result,invoices}') x where x ->> 'number' = 'TR-9802-B'), '50000');
select pg_temp.use('finance', :'it', 'project', jsonb_build_object('id', test.id('ra-pj')));
select test.ok('the reminder is sent and the To do closed', pg_temp.both('finance', :'it', 'project_message', jsonb_build_object('project_id', test.id('ra-pj'), 'body', 'Invoice TR-9802-B for the extra campaign has 500.00 USD due. You can pay it on the payment page in your account.')) #>> '{result,ok}' = 'true'
  and pg_temp.both('finance', :'it', 'todo_close', jsonb_build_object('id', :'todo')) #>> '{result,ok}' = 'true');
select test.ok('the To do is done', (select done_at is not null from app.todo where id = :'todo'));
select test.ok('a To do about a refund or a transfer is closed by a person', (select count(*) = 2 and bool_and(pg_temp.use('finance', :'it', 'todo_close', jsonb_build_object('id', id)) ->> 'message' ~ 'about money') from app.todo where subject in ('refund_send:ra', 'crypto_late:ra')));
select test.ok('a project with an open invoice cannot be closed', pg_temp.use('finance', :'it', 'project_close', jsonb_build_object('id', test.id('ra-pj'))) ->> 'message' ~ 'cannot go|still open');
select pg_temp.op('finance', 'finish', jsonb_build_object('id', :'it', 'result', 'done', 'summary', 'Reminded about TR-9802-B.'));

-- Admin: prepares, never does
select id as todo from app.todo where subject = 'project_kickoff:' || test.id('ra-pj2') \gset
select pg_temp.take('admin', :'todo') as it \gset
select pg_temp.use('admin', :'it', 'project', jsonb_build_object('id', test.id('ra-pj2')));
select test.ok('the team list has no agent on it', pg_temp.use('admin', :'it', 'team', '{}')::text ~ 'ra-del' and pg_temp.use('admin', :'it', 'team', '{}')::text !~ 'TokenRocket agent');
select jsonb_build_object('id', test.id('ra-pj2'), 'staff_id', :'del') as a \gset
select test.ok('the Admin agent previews', (pg_temp.use('admin', :'it', 'project_assign', :'a') ->> 'preview')::boolean);
select test.ok('and cannot confirm', pg_temp.use('admin', :'it', 'project_assign', :'a', true) ->> 'message' ~ 'only preview' and (select delivery_id is null from app.project where id = test.id('ra-pj2')));
select test.ok('an agent is not a delivery lead', pg_temp.use('admin', :'it', 'project_assign', jsonb_build_object('id', test.id('ra-pj2'), 'staff_id', :'adel')) ->> 'message' ~ 'Pick someone');
select test.eq('it hands back', pg_temp.op('admin', 'finish', jsonb_build_object('id', :'it', 'result', 'hand_back', 'summary', 'Assign the free lead.')) ->> 'status', 'handed_back');

-- ---------------------------------------------------------------- the account is not a colleague
select app.alert_raise('proposal_accepted', 'RA alert', 'RA', '/staff');
select app.chat_visitor_message(:'tok', 'And one more question?');
select app.chat_staff_do(:'sal', 'release', jsonb_build_object('id', :'chat'));
select app.chat_alert(:'chat', (select max(id) from app.chat_message where conversation_id = :'chat'));
select app.tick_minute();
insert into app.email_job (code, to_address, category) values ('staff_digest', 'agent-sales@agents.invalid', 'staff');
select test.ok('people get the alerts', exists (select 1 from app.alert where staff_id = :'sal' and code in ('chat_waiting', 'lead_unassigned')));
select test.eq('no agent gets an alert or an email', (select count(*) from app.alert a join app.agent_role r on r.staff_id = a.staff_id) + (select count(*) from app.email_job where to_address like '%@agents.invalid'), 0::bigint);
select test.eq('a waiting lead is given to nobody by itself', (select count(*) from app.lead l join app.agent_role r on r.staff_id = l.owner_id where l.id <> test.id('ra-lead')), 0::bigint);
select test.eq('the hub, the team, the weekly figures, the academy board and the task list leave agents out', (select count(*) from app.agent_role r where
  (app.int_staff(200, 0)::text || app.door(:'adm', 'aal2', 'admin_read', 'staff', '{}')::text || app.door(:'adm', 'aal2', 'admin_read', 'kpis', '{}')::text || (app.learn_admin(:'adm') -> 'progress')::text || (app.door(:'adm', 'aal2', 'staff_read', 'tasks', '{}') -> 'staff')::text) like '%' || r.staff_id || '%'), 0::bigint);
select test.ok('self-healing never reports as an agent', not app._agent_is(app.heal_reporter()));
select test.ok('Sales still see and claim a lead the agent holds', exists (select 1 from jsonb_array_elements(app.door(:'sal', 'aal2', 'staff_read', 'leads', '{"pool":true,"limit":200}') -> 'rows') x where x ->> 'id' = test.id('ra-lead')::text)
  and app.door(:'sal', 'aal2', 'staff_do', 'lead_claim', jsonb_build_object('id', test.id('ra-lead'))) ->> 'ok' = 'true');
select test.ok('the lead and its enquiry are theirs', (select owner_id from app.lead where id = test.id('ra-lead')) = :'sal' and (select assignee_id from app.enquiry where id = test.id('ra-enq')) = :'sal');
select app.door(:'sal', 'aal2', 'staff_do', 'proposal_send', jsonb_build_object('id', (select id from app.proposal where enquiry_id = test.id('ra-enq')), 'token', repeat('r', 30), 'token_sha256', app.sha256_hex(repeat('r', 30))));
select test.eq('the person who sends the draft is its author', (select created_by from app.proposal where enquiry_id = test.id('ra-enq')), :'sal'::uuid);
select test.throws('an agent cannot run the agents', format($$select app.agent_desk_do(%L, 'ask', '{"role":"sales","title":"More work"}')$$, :'asal'), '%cannot run%');
select test.ok('a salesperson asks the agent of their own role, and no other', app.agent_desk_do(:'sal', 'ask', '{"role":"sales","title":"Look at TR-9801"}') ->> 'ok' = 'true');
select test.throws('another role is refused', format($$select app.agent_desk_do(%L, 'ask', '{"role":"finance","title":"Look at TR-9801"}')$$, :'sal'), '%your own role%');
select test.eq('staff see their own agent, an Admin sees all four', jsonb_array_length(app.agent_overview(:'sal') -> 'roles') || ',' || jsonb_array_length(app.agent_overview(:'adm') -> 'roles'), '1,4');
select test.ok('the server role calls three functions and none of the helpers', has_function_privilege('service_role', 'app.agent_op(text,text,jsonb)', 'execute') and has_function_privilege('service_role', 'app.agent_overview(uuid)', 'execute') and has_function_privilege('service_role', 'app.agent_desk_do(uuid,text,jsonb)', 'execute')
  and not exists (select 1 from pg_proc p where p.pronamespace = 'app'::regnamespace and p.proname like '\_agent\_%' and has_function_privilege('service_role', p.oid, 'execute')));
update app.agent_role set enabled = false;
