-- 0087 REQ-050: one agent for every staff role. First the kit's check over every tool of every role, then this business's own cases: a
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
  (test.id('ra-lead-young'), 'contact', 'Young Lead', 'young@orbit-ra.example.test', 'US', 'Young RA', 'hello', now() - interval '20 seconds'),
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
insert into app.milestone (project_id, title, due_on, status, sort) values (test.id('ra-pj'), 'Community plan', (now() at time zone 'America/Toronto')::date - 3, 'open', 1);
insert into app.invoice (id, number, project_id, client_id, kind, label, currency, subtotal_cents, total_cents, due_on, chase_count, chased_at) values (test.id('ra-inv'), 'TR-9802-B', test.id('ra-pj'), test.id('ra-client'), 'other', 'Extra campaign', 'usd', 50000, 50000, (now() at time zone 'America/Toronto')::date - 5, 1, now());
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
select test.eq('a test lead, a lead of this minute and a lead a colleague holds wait for no agent', pg_temp.who('lead:' || test.id('ra-lead-test')) || pg_temp.who('lead:' || test.id('ra-lead-young')) || pg_temp.who('lead:' || test.id('ra-lead-held')), 'nobodynobodynobody');
select test.eq('an overdue invoice goes to Finance, a kickoff to Admin, a task to Delivery',
  (select string_agg(role || ':' || title, '; ' order by role) from ra_work where source = 'todo' and title in ('Overdue invoice TR-9802-B', 'Assign a delivery lead for TR-9803', 'Prepare the RA deck')),
  'admin:Assign a delivery lead for TR-9803; delivery:Prepare the RA deck; finance:Overdue invoice TR-9802-B');
select test.eq('refunds and handed-back To dos are for people', (select count(*) from ra_work where title in ('Send the approved refund RA', 'Refund the RA client', 'AG-1 needs a person RA')), 0::bigint);
select test.eq('no wait has two roles', (select count(*) from (select ref from ra_work where source <> 'routine' group by source, ref having count(distinct role) > 1) x), 0::bigint);
select test.ok('the daily check comes from 09:00 and says what to look at', extract(hour from now() at time zone 'America/Toronto') < 9 or exists (select 1 from ra_work where role = 'delivery' and source = 'routine' and ref ~ '^daily:\d{4}-\d{2}-\d{2}$' and detail ~ 'late milestone' and detail ~ 'TR-9802'));

-- ---------------------------------------------------------------- each role finishes one real item
insert into app.academy_attempt (staff_id, section_id, correct, total, score_bps, passed) select r.staff_id, ps.section_id, 1, 1, 10000, true
  from app.agent_role r join app.academy_path p on app._agent_staff_role(r.role) = any (p.roles) join app.academy_path_section ps on ps.path_code = p.code;
create function pg_temp.op(p_role text, p_op text, p jsonb default '{}') returns jsonb language sql as $$ select app.agent_op((select g.key_hash from app.agent_role d join app.agent_role g on g.role = coalesce(d.gone_to, d.role) where d.role = p_role), p_op, p) $$;
select test.throws('staff cannot switch an agent on', format($$select app.agent_desk_do(%L, 'switch', '{"role":"sales","on":true}')$$, :'sal'), '%administrators%');
select app.agent_desk_do(:'adm', 'switch', jsonb_build_object('role', r.role, 'on', true)) from app.agent_role r where r.gone_to is null and r.split_from is null;
select test.eq('an Admin switches the trained agents on, a desk with its agent, and support stays off', (select string_agg(role, ',' order by role) from app.agent_role where enabled), 'admin,delivery,finance,growth,sales');
update app.agent_setting set swept_at = null;
select test.ok('the sweep queues one thing for each person who waits', (pg_temp.op('sales', 'sweep') ->> 'queued')::int >= 5);
-- one item at a time: the rest is put aside
create function pg_temp.take(p_role text, p_ref text) returns text language plpgsql as $$
declare v jsonb;
begin
  -- one person has one open item: with the others put aside, the sweep queues this one
  update app.agent_item set status = 'cancelled' where status = 'queued';
  update app.agent_item set status = 'queued' where role = p_role and source_ref like p_ref || '%' and status = 'cancelled';
  if not found then
    update app.agent_role set enabled = role = p_role or exists (select 1 from app.agent_role d where d.role = p_role and d.gone_to = agent_role.role) where true;
    update app.agent_setting set swept_at = null; perform pg_temp.op(p_role, 'sweep');
    update app.agent_item set status = 'cancelled' where status = 'queued' and source_ref not like p_ref || '%';
    update app.agent_role set enabled = role <> 'support' where true;
  end if;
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
select test.ok('a price without the price list is refused', pg_temp.use('sales', :'it', 'lead_email', :'l'::jsonb || '{"body":"The community package is $5,000 before tax."}') ->> 'message' ~ '(prices|not a number our records show)');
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

-- Finance: an overdue invoice. The client waits for an answer about another project: that goes first, then the reminder
update app.reply_event set replied_at = now() where channel = 'project' and ref = test.id('ra-pj2')::text and replied_at is null;
select id as todo from app.todo where subject = 'invoice_overdue:' || test.id('ra-inv') \gset
select pg_temp.take('finance', :'todo') as it \gset
select test.eq('the invoice shows what is due', (select x ->> 'due_cents' from jsonb_array_elements(pg_temp.use('finance', :'it', 'invoices', '{"q":"TR-9802","overdue":true,"limit":5}') #> '{result,invoices}') x where x ->> 'number' = 'TR-9802-B'), '50000');
select pg_temp.use('finance', :'it', 'project', jsonb_build_object('id', test.id('ra-pj')));
select test.ok('a To do is opened before it is closed', pg_temp.use('finance', :'it', 'todo_close', jsonb_build_object('id', :'todo')) ->> 'message' ~ 'read todo');
select test.eq('it opens as one the agent may finish', pg_temp.use('finance', :'it', 'todo', jsonb_build_object('id', :'todo')) #>> '{result,yours_to_do}', 'true');
select test.ok('it stays open while nobody wrote and the invoice is open', pg_temp.use('finance', :'it', 'todo_close', jsonb_build_object('id', :'todo')) ->> 'message' ~ 'do not show');
select test.ok('the reminder is sent and the To do closed', pg_temp.both('finance', :'it', 'project_message', jsonb_build_object('project_id', test.id('ra-pj'), 'body', 'Invoice TR-9802-B for the extra campaign has 500.00 USD due. You can pay it on the payment page in your account.')) #>> '{result,ok}' = 'true'
  and pg_temp.both('finance', :'it', 'todo_close', jsonb_build_object('id', :'todo')) #>> '{result,ok}' = 'true');
select test.ok('the To do is done', (select done_at is not null from app.todo where id = :'todo'));
select test.ok('a To do about a refund or a transfer is closed by a person', (select count(*) = 2 and bool_and(pg_temp.use('finance', :'it', 'todo_close', jsonb_build_object('id', id)) ->> 'message' ~ 'about money') from app.todo where subject in ('refund_send:ra', 'crypto_late:ra')));
select test.ok('a project with an open invoice cannot be closed', pg_temp.use('finance', :'it', 'project_close', jsonb_build_object('id', test.id('ra-pj'))) ->> 'message' ~ 'delivered');
select pg_temp.op('finance', 'finish', jsonb_build_object('id', :'it', 'result', 'done', 'summary', 'Reminded about TR-9802-B.'));

-- The Admin desk: a plain task is done, a decision is prepared
select id as todo from app.todo where subject = 'project_kickoff:' || test.id('ra-pj2') \gset
select pg_temp.take('admin', :'todo') as it \gset
select pg_temp.use('admin', :'it', 'project', jsonb_build_object('id', test.id('ra-pj2')));
select test.ok('the team list has no agent on it', pg_temp.use('admin', :'it', 'team', '{}')::text ~ 'ra-del' and pg_temp.use('admin', :'it', 'team', '{}')::text !~ 'TokenRocket agent');
select jsonb_build_object('id', test.id('ra-pj2'), 'staff_id', :'del') as a \gset
select test.ok('the person is opened first', pg_temp.use('admin', :'it', 'project_assign', :'a') ->> 'refused' = 'true');
select test.eq('and shows the role', pg_temp.use('admin', :'it', 'person', jsonb_build_object('id', :'del')) #>> '{result,person,role}', 'delivery');
select pg_temp.use('admin', :'it', 'person', jsonb_build_object('id', :'adel'));
select test.ok('an agent is not a delivery lead', pg_temp.use('admin', :'it', 'project_assign', jsonb_build_object('id', test.id('ra-pj2'), 'staff_id', :'adel')) ->> 'message' ~ 'not read this record');
select test.ok('the Admin desk previews first', (pg_temp.use('admin', :'it', 'project_assign', :'a') ->> 'preview')::boolean and (select delivery_id is null from app.project where id = test.id('ra-pj2')));
select test.ok('then names the delivery lead itself', pg_temp.use('admin', :'it', 'project_assign', :'a', true) ? 'result');
select test.ok('who is on the project', (select delivery_id from app.project where id = test.id('ra-pj2')) = :'del'::uuid);
select test.ok('and the To do for it is closed', (select done_at is not null from app.todo where id = :'todo'));
select test.eq('it is done, with no person', pg_temp.op('admin', 'finish', jsonb_build_object('id', :'it', 'result', 'done', 'summary', 'Named the free lead.')) ->> 'status', 'done');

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
insert into app.lead (id, form, name, email, owner_id, status) values (test.id('ra-mg1'), 'contact', 'Merge One', 'mg1@orbit-ra.example.test', :'asal', 'contacted'),
  (test.id('ra-mg2'), 'contact', 'Merge Two', 'mg2@orbit-ra.example.test', :'sal', 'contacted'), (test.id('ra-mg3'), 'contact', 'Merge Three', 'mg3@orbit-ra.example.test', :'asal', 'lost');
select test.throws('a closed lead an agent holds is closed to Sales', format($$select app.door(%L, 'aal2', 'staff_do', 'lead_claim', '{"id":"%s"}')$$, :'sal', test.id('ra-mg3')), '%lead is closed%');
select test.throws('and takes no merge from Sales', format($$select app.door(%L, 'aal2', 'staff_do', 'lead_merge', '{"from":"%s","into":"%s"}')$$, :'sal', test.id('ra-mg2'), test.id('ra-mg3')), '%lead you keep is closed%');
select test.lives('Sales merge theirs into one the agent holds', format($$select app.door(%L, 'aal2', 'staff_do', 'lead_merge', '{"from":"%s","into":"%s"}')$$, :'sal', test.id('ra-mg2'), test.id('ra-mg1')));
select test.eq('and the person keeps it', (select owner_id from app.lead where id = test.id('ra-mg1')), :'sal'::uuid);
select test.ok('the lead and its enquiry are theirs', (select owner_id from app.lead where id = test.id('ra-lead')) = :'sal' and (select assignee_id from app.enquiry where id = test.id('ra-enq')) = :'sal');
select app.door(:'sal', 'aal2', 'staff_do', 'proposal_send', jsonb_build_object('id', (select id from app.proposal where enquiry_id = test.id('ra-enq')), 'token', repeat('r', 30), 'token_sha256', app.sha256_hex(repeat('r', 30))));
select test.eq('the person who sends the draft is its author', (select created_by from app.proposal where enquiry_id = test.id('ra-enq')), :'sal'::uuid);
select test.throws('an agent cannot run the agents', format($$select app.agent_desk_do(%L, 'ask', '{"role":"sales","title":"More work"}')$$, :'asal'), '%cannot run%');
select test.ok('a salesperson asks the agent of their own role, and no other', app.agent_desk_do(:'sal', 'ask', '{"role":"sales","title":"Look at TR-9801"}') ->> 'ok' = 'true');
select test.throws('another role is refused', format($$select app.agent_desk_do(%L, 'ask', '{"role":"finance","title":"Look at TR-9801"}')$$, :'sal'), '%your own role%');
select test.eq('staff see their own agent, an Admin sees all five', jsonb_array_length(app.agent_overview(:'sal') -> 'roles') || ',' || jsonb_array_length(app.agent_overview(:'adm') -> 'roles'), '3,5');
select test.ok('the server role calls three functions and none of the helpers', has_function_privilege('service_role', 'app.agent_op(text,text,jsonb)', 'execute') and has_function_privilege('service_role', 'app.agent_overview(uuid)', 'execute') and has_function_privilege('service_role', 'app.agent_desk_do(uuid,text,jsonb)', 'execute')
  and not exists (select 1 from pg_proc p where p.pronamespace = 'app'::regnamespace and p.proname like '\_agent\_%' and has_function_privilege('service_role', p.oid, 'execute')));
-- ---------------------------------------------------------------- every change an agent can make works: read, preview, confirm
create function pg_temp.item(p_role text, p_source text, p_ref text default null, p_detail text default 'Asked by a colleague') returns text language plpgsql as $$
declare v uuid;
begin
  update app.agent_item set status = 'cancelled' where role = p_role and status in ('queued', 'running');
  insert into app.agent_item (role, source, source_ref, title, detail, status, claimed_at) values (p_role, p_source, p_ref, 'RA check', p_detail, 'running', now()) returning id into v;
  return v::text;
end $$;
create function pg_temp.why(p jsonb) returns text language sql as $$ select coalesce(p ->> 'message', p ->> 'error', p::text) $$;
-- one step: a read opens the record; a change previews, then runs (a decision of an Admin only previews)
create function pg_temp.works(p_role text, p_item text, p_tool text, p_args jsonb) returns void language plpgsql as $$
declare v jsonb;
begin
  v := pg_temp.use(p_role, p_item, p_tool, p_args);
  if p_tool in ('chat', 'lead', 'project', 'proposal', 'prices', 'todo', 'data_check', 'review', 'person', 'bug_reports', 'social_post') then
    if v ? 'result' is not true then perform test.ok(p_role || ' reads ' || p_tool, false, pg_temp.why(v)); end if;
    return;
  end if;
  perform test.ok(p_role || ' previews ' || p_tool, coalesce((v ->> 'preview')::boolean, false), pg_temp.why(v));
  if (select coalesce(t.preview, g.preview_only) from app.agent_tool t join app.agent_role g on g.role = t.role where t.role = p_role and t.tool = p_tool) then
    perform test.ok(p_role || ' cannot confirm ' || p_tool, pg_temp.use(p_role, p_item, p_tool, p_args, true) ->> 'message' ~ 'only preview');
    return;
  end if;
  v := pg_temp.use(p_role, p_item, p_tool, p_args, true);
  perform test.ok(p_role || ' does ' || p_tool, coalesce(v #>> '{result,ok}', case when v ? 'result' then 'true' end) = 'true', pg_temp.why(v));
end $$;
create function pg_temp.no(p_name text, p_role text, p_item text, p_tool text, p_args jsonb, p_why text) returns void language plpgsql as $$
declare v jsonb := pg_temp.use(p_role, p_item, p_tool, p_args); begin perform test.ok(p_name, v ->> 'refused' = 'true' and v ->> 'message' ~* p_why, pg_temp.why(v)); end $$;
create function pg_temp.j(p_label text, p_more jsonb default '{}', p_key text default 'id') returns jsonb language sql as $$ select jsonb_build_object(p_key, test.id(p_label)) || p_more $$;
create function pg_temp.todo(p_label text, p_kind text, p_role text, p_title text, p_subject text default null) returns void language sql as $$
  insert into app.todo (id, title, kind, role, source, subject, created_at) values (test.id(p_label), p_title, p_kind, p_role, 'staff:x', p_subject, now() - interval '1 hour') $$;

insert into app.lead (id, form, name, email, country, project_name, message, created_at) values
  (test.id('ga-l1'), 'contact', 'Gale One', 'one@guard-ra.example.test', 'CA', 'Guard One', 'hello', now() - interval '1 hour'),
  (test.id('ga-l2'), 'contact', 'Gale Two', 'two@guard-ra.example.test', 'US', 'Guard Two', 'hello', now() - interval '1 hour'),
  (test.id('ga-l3'), 'contact', 'Gale Three', 'three@guard-ra.example.test', 'US', 'Guard Three', 'hello', now() - interval '1 hour');
insert into app.enquiry (id, number, lead_id, project_name, token_hash) select test.id('ga-e' || n), 'TR-971' || n, test.id('ga-l' || n), 'Guard ' || n, encode(sha256(('ga-' || n)::bytea), 'hex') from generate_series(1, 3) n;
insert into app.proposal (id, enquiry_id, deposit_pct, status, subtotal_cents, total_cents) values (test.id('ga-old'), test.id('ga-e2'), 50, 'expired', 100000, 100000);
select app.chat_open('{"vid":"51111111-2222-4333-8444-666666666666","page":"/services","greeting":"Hello"}') ->> 'token' as tok2 \gset
select app.chat_visitor_message(:'tok2', 'Hello there');
select app.chat_handoff(:'tok2', 'asked for a person');
select id as chat2 from app.chat_conversation where token = :'tok2' \gset
insert into app.client (id, email, name) values (test.id('ga-c'), 'cole@guard-ra.example.test', 'Cole Guard');
insert into app.enquiry (id, number, lead_id, project_name, token_hash) select test.id('ga-ep' || n), 'TR-972' || n, test.id('ra-lead-pj'), 'Guard P' || n, encode(sha256(('gap-' || n)::bytea), 'hex') from generate_series(1, 3) n;
insert into app.proposal (id, enquiry_id, client_id, deposit_pct, status, subtotal_cents, total_cents) select test.id('ga-p' || n), test.id('ga-ep' || n), test.id('ga-c'), 50, 'accepted', 100000, 100000 from generate_series(1, 3) n;
insert into app.project (id, number, proposal_id, enquiry_id, client_id, sales_id, project_name, currency, status, created_at, delivered_at)
  select test.id('ga-j' || n), 'TR-972' || n, test.id('ga-p' || n), test.id('ga-ep' || n), test.id('ga-c'), :'sal', 'Guard P' || n, 'usd', case n when 1 then 'live' else 'delivered' end, now() - interval '30 days', case when n > 1 then now() - interval '5 days' end from generate_series(1, 3) n;
insert into app.review (id, project_id, client_id, token_sha256, status, rating, body, received_at) select test.id('ga-r'), test.id('ga-j3'), test.id('ga-c'), encode(sha256('ga-r'::bytea), 'hex'), 'received', 5, 'Good work', now();
insert into app.invoice (id, number, project_id, client_id, kind, label, currency, subtotal_cents, total_cents, due_on) values (test.id('ga-inv'), 'TR-9721-B', test.id('ga-j1'), test.id('ga-c'), 'other', 'Extra work', 'usd', 98000, 98000, (now() at time zone 'America/Toronto')::date + 5);
select pg_temp.todo('ga-t' || n, 'task', case when n < 3 then 'sales' when n < 5 then 'delivery' when n < 7 then 'finance' else 'admin' end, 'Guard work RA ' || n) from generate_series(1, 9) n;

select pg_temp.item('sales', 'staff') as it \gset
select pg_temp.works('sales', :'it', t, a) from (values
  (1, 'chat', jsonb_build_object('id', :'chat2')), (2, 'chat_note', jsonb_build_object('id', :'chat2', 'body', 'They ask about ambassadors.')), (3, 'chat_release', jsonb_build_object('id', :'chat2')), (4, 'chat_close', jsonb_build_object('id', :'chat2')),
  (5, 'lead', pg_temp.j('ga-l1')), (6, 'lead_claim', pg_temp.j('ga-l1')), (7, 'lead_note', pg_temp.j('ga-l1', '{"body":"Read the brief."}')), (8, 'enquiry_status', pg_temp.j('ga-e1', '{"status":"reviewing"}')),
  (9, 'proposal', pg_temp.j('ga-e1', '{}', 'enquiry_id')), (10, 'proposal_draft', pg_temp.j('ga-e1', jsonb_build_object('summary', 'We run your community.', 'weeks', 6, 'milestones', '[{"title":"Community plan","week":2}]'::jsonb, 'lines', jsonb_build_array(jsonb_build_object('item_id', test.id('ra-price'), 'qty', 2))), 'enquiry_id')),
  (11, 'prices', '{}'), (12, 'lead_email', pg_temp.j('ga-l1', '{"body":"Thank you for your brief. When do you plan to launch?"}')), (13, 'lead_status', pg_temp.j('ga-l1', '{"status":"qualified"}'))) x(n, t, a) order by n;
select test.eq('a client in Canada gets the Canadian price with tax, whatever the agent wrote', (select currency || ' ' || subtotal_cents || ' ' || (tax_cents > 0) from app.proposal where enquiry_id = test.id('ga-e1')), 'cad 1360000 true');
select pg_temp.item('sales', 'staff') as it \gset
select pg_temp.works('sales', :'it', t, a) from (values (1, 'lead', pg_temp.j('ga-l1')), (2, 'lead_release', pg_temp.j('ga-l1')), (3, 'proposal', pg_temp.j('ga-e2', '{}', 'enquiry_id')), (4, 'proposal_reopen', pg_temp.j('ga-old')),
  (5, 'project', pg_temp.j('ga-j1')), (6, 'project_message', pg_temp.j('ga-j1', '{"body":"Thank you. Invoice TR-9721-B is in your account."}', 'project_id')), (7, 'todo', pg_temp.j('ga-t1')), (8, 'todo_close', pg_temp.j('ga-t1')),
  (9, 'todo', pg_temp.j('ga-t2')), (10, 'todo_snooze', pg_temp.j('ga-t2', '{"days":2}')), (11, 'task_add', '{"title":"Read and send the draft for TR-9711","role":"sales"}')) x(n, t, a) order by n;
select pg_temp.item('delivery', 'staff') as it \gset
select pg_temp.works('delivery', :'it', t, a) from (values (1, 'project', pg_temp.j('ga-j1')), (2, 'milestone_save', pg_temp.j('ga-j1', jsonb_build_object('title', 'Community plan', 'due_on', ((now() at time zone 'America/Toronto')::date + 9)::text), 'project_id')),
  (3, 'data_check', pg_temp.j('ga-c', '{"subject":"client"}')), (4, 'data_check_remind', pg_temp.j('ga-c', '{"subject":"client"}')), (5, 'project', pg_temp.j('ga-j2')), (6, 'review_ask', pg_temp.j('ga-j2', '{}', 'project_id')),
  (7, 'todo', pg_temp.j('ga-t3')), (8, 'todo_close', pg_temp.j('ga-t3')), (9, 'todo', pg_temp.j('ga-t4')), (10, 'todo_snooze', pg_temp.j('ga-t4', '{"days":2}')), (11, 'task_add', '{"title":"Name a lead for TR-9721","role":"admin"}'), (12, 'project', pg_temp.j('ga-j1'))) x(n, t, a) order by n;
select id as ms from app.milestone where project_id = test.id('ga-j1') \gset
select pg_temp.works('delivery', :'it', 'milestone_save', pg_temp.j('ga-j1', jsonb_build_object('id', :'ms', 'title', 'Community plan and calendar'), 'project_id'));
select test.eq('a new title keeps the date', (select title || ' ' || (due_on - (now() at time zone 'America/Toronto')::date) from app.milestone where id = :'ms'), 'Community plan and calendar 9');
delete from app.data_check_reminder where subject_id = test.id('ga-c');
select pg_temp.item('finance', 'staff') as it \gset
select pg_temp.works('finance', :'it', t, a) from (values (1, 'project', pg_temp.j('ga-j2')), (2, 'project_close', pg_temp.j('ga-j2')), (3, 'data_check', pg_temp.j('ga-c', '{"subject":"client"}')), (4, 'data_check_remind', pg_temp.j('ga-c', '{"subject":"client"}')),
  (5, 'todo', pg_temp.j('ga-t5')), (6, 'todo_close', pg_temp.j('ga-t5')), (7, 'todo', pg_temp.j('ga-t6')), (8, 'todo_snooze', pg_temp.j('ga-t6', '{"days":2}')), (9, 'task_add', '{"title":"Invoice TR-9721-B needs a decision","role":"finance"}')) x(n, t, a) order by n;
select pg_temp.no('a second reminder in three days is refused', 'finance', :'it', 'data_check_remind', pg_temp.j('ga-c', '{"subject":"client"}'), 'reminder went out|already done');
delete from app.data_check_reminder where subject_id = test.id('ga-c');
insert into app.bug_report (reporter_id, happened, severity, page_path) values (:'sal', 'The RA guard page shows nothing after I press the button', 'blocks_work', '/staff') returning 'BR-' || number as bug \gset
select pg_temp.item('admin', 'staff') as it \gset
update app.lead set owner_id = null where id = test.id('ga-l3');
select pg_temp.works('admin', :'it', t, a) from (values (1, 'todo', pg_temp.j('ga-t7')), (2, 'person', jsonb_build_object('id', :'del')), (3, 'todo_assign', pg_temp.j('ga-t7', jsonb_build_object('staff_id', :'del'))), (4, 'todo', pg_temp.j('ga-t8')), (4, 'todo_close', pg_temp.j('ga-t8')), (5, 'todo', pg_temp.j('ga-t9')), (5, 'todo_snooze', pg_temp.j('ga-t9', '{"days":1}')),
  (6, 'project', pg_temp.j('ga-j1')), (7, 'project_assign', pg_temp.j('ga-j1', jsonb_build_object('staff_id', :'del'))), (8, 'milestone_save', pg_temp.j('ga-j1', '{"title":"Launch plan"}', 'project_id')), (9, 'project_message', pg_temp.j('ga-j1', '{"body":"Thank you, our team has your message."}', 'project_id')),
  (10, 'lead', pg_temp.j('ga-l1')), (11, 'lead_status', pg_temp.j('ga-l1', '{"status":"lost","reason":"They stopped the project"}')), (12, 'lead_note', pg_temp.j('ga-l1', '{"body":"Checked."}')), (13, 'review', pg_temp.j('ga-r')), (14, 'review_decide', pg_temp.j('ga-r', '{"to":"published"}')),
  (15, 'bug_reports', jsonb_build_object('id', :'bug')), (16, 'bug_report_update', jsonb_build_object('id', :'bug', 'status', 'triaged', 'note', 'Seen')), (17, 'data_check', pg_temp.j('ga-c', '{"subject":"client"}')), (18, 'data_check_remind', pg_temp.j('ga-c', '{"subject":"client"}')), (19, 'task_add', '{"title":"Look at the guard bug","role":"admin"}')) x(n, t, a) order by n, t <> 'todo';
-- Customer Service answers a chat and a project, Growth writes a draft again
select app._agent_switch('support', true);
update app.chat_conversation set status = 'waiting', assigned_to = null, closed_at = null, closed_reason = null where id = :'chat2';
select pg_temp.item('support', 'staff') as it \gset
select pg_temp.works('support', :'it', t, a) from (values (1, 'chat', jsonb_build_object('id', :'chat2')), (2, 'prices', '{}'), (3, 'chat_reply', jsonb_build_object('id', :'chat2', 'body', 'Write it in the messages of your project, there we can answer about it.')), (4, 'chat_note', jsonb_build_object('id', :'chat2', 'body', 'Says they are a client.')),
  (5, 'chat_release', jsonb_build_object('id', :'chat2')), (6, 'chat_close', jsonb_build_object('id', :'chat2')), (7, 'project', pg_temp.j('ga-j1')), (8, 'project_message', pg_temp.j('ga-j1', '{"body":"The plan is on your project page. Write here when something is missing."}', 'project_id')), (9, 'task_add', '{"title":"Help the client of TR-9721 to sign in","role":"admin"}')) x(n, t, a) order by n;
insert into app.social_plan_post (id, month, channel, day, pillar, format, caption) select test.id('ga-post'), date_trunc('month', d)::date, 'racheck', d, 'Launch checklist', 'photo', 'The first words of this post are weak.' from (select (now() at time zone 'America/Toronto')::date as d) x;
select pg_temp.item('growth', 'staff') as it \gset
select pg_temp.works('growth', :'it', t, a) from (values (1, 'social_post', pg_temp.j('ga-post')), (2, 'social_draft', pg_temp.j('ga-post', '{"caption":"A launch has one first day. What does your team still have to decide before it?"}')), (3, 'task_add', '{"title":"Words for /services","role":"admin"}')) x(n, t, a) order by n;
select test.eq('the draft has the new words and still waits for a person', (select status || ' ' || left(caption, 27) from app.social_plan_post where id = test.id('ga-post')), 'draft A launch has one first day.');
delete from app.social_plan_post where id = test.id('ga-post');
update app.agent_role set enabled = false where role = 'support';
select test.eq('every change of every role was tried', (select string_agg(t.role || '.' || t.tool, ', ' order by t.role, t.tool) from app.agent_tool t join app.agent_role r on r.role = t.role where t.call like '%\_do'
  and not exists (select 1 from app.agent_call c join app.agent_item i on i.id = c.item_id where i.role = t.role and c.tool = t.tool and c.state = case when coalesce(t.preview, r.preview_only) then 'preview' else 'done' end)), null);

-- ---------------------------------------------------------------- stricter rules: what a call may name and what a message may carry
select pg_temp.item('sales', 'staff', null, 'About LC-12 and TR-9712') as it \gset
select pg_temp.use('sales', :'it', 'leads', '{"limit":50}');
select pg_temp.use('sales', :'it', 'find', '{"q":"guard"}');
select pg_temp.no('a list or a search opens no record', 'sales', :'it', 'lead_claim', pg_temp.j('ga-l2'), 'read lead|not read this record');
select pg_temp.use('sales', :'it', 'lead', '{"id":"00000000-0000-4000-8000-0000000000aa"}');
select pg_temp.use('sales', :'it', 'lead', pg_temp.j('ga-l2'));
select pg_temp.no('a read that found nothing opens nothing', 'sales', :'it', 'lead_claim', '{"id":"00000000-0000-4000-8000-0000000000aa"}', 'not read this record');
select pg_temp.no('another lead than the one opened is refused', 'sales', :'it', 'lead_claim', pg_temp.j('ga-l3'), 'not read this record');
select pg_temp.no('an id in other spelling is refused', 'sales', :'it', 'lead_claim', jsonb_build_object('id', upper(test.id('ga-l2')::text)), 'exactly as the record');
select pg_temp.no('a choice outside the list is refused', 'sales', :'it', 'lead_status', pg_temp.j('ga-l2', '{"status":"won"}'), 'takes one of');
select pg_temp.both('sales', :'it', 'lead_claim', pg_temp.j('ga-l2'));
select pg_temp.use('sales', :'it', 'prices', '{}');
select pg_temp.no('refused in a message: ' || b, 'sales', :'it', 'lead_email', pg_temp.j('ga-l2', jsonb_build_object('body', 'Thank you for your brief. ' || b)), '.') from unnest(array['See https://evil.example/start for more.', 'See http://93.184.216.34/pay for more.', 'See //evil.example/x for more.', 'Open tg://resolve?domain=x now.',
  'See tokenr' || chr(1086) || 'cket.ca for more.', 'See tokenrocket.ca.evil.example for more.', 'Write to @tokenrocket_desk1 instead.', 'The package is 4,500 USD.', 'The package is $5k.', 'You get 20% off.', 'It costs 4500 for you.', 'Pay 500 USDT to start.', 'Pay 0.2 ETH to start.', 'The fee is ' || chr(8364) || '500.',
  'We get your token listed on an exchange.', 'You can expect 10x.', 'A listing is guaranteed.', 'This coin is worth buying.', 'Give us a call.', 'We guarantee a price.', 'Your proposal closes on 2026-12-30.', 'Yes, 95 is right for it.', 'The price: 95', 'We waive the fee.']) b;
select test.ok('allowed: ' || b, (pg_temp.use('sales', :'it', 'lead_email', pg_temp.j('ga-l2', jsonb_build_object('body', 'Thank you for your brief. ' || b))) ->> 'preview')::boolean) from unnest(array['The community package is 5,000 USD before tax.', 'It is $5,000.00 before tax, 50% of it as a deposit.', 'Read https://tokenrocket.ca/services for more.', 'Nobody can honestly promise a listing or a price.']) b;
select pg_temp.use('sales', :'it', 'proposal', pg_temp.j('ga-e2', '{}', 'enquiry_id'));
select pg_temp.no('a line with a price of its own is refused', 'sales', :'it', 'proposal_draft', pg_temp.j('ga-e2', jsonb_build_object('lines', jsonb_build_array(jsonb_build_object('item_id', test.id('ra-price'), 'amount', 1))), 'enquiry_id'), 'nothing else');
select pg_temp.no('so is a line the price list does not have', 'sales', :'it', 'proposal_draft', pg_temp.j('ga-e2', '{"lines":[{"item_id":"00000000-0000-4000-8000-0000000000aa"}]}', 'enquiry_id'), 'not read this record');
select pg_temp.no('so is a price in the summary', 'sales', :'it', 'proposal_draft', pg_temp.j('ga-e2', jsonb_build_object('summary', 'All for 900 USD.', 'lines', jsonb_build_array(jsonb_build_object('item_id', test.id('ra-price')))), 'enquiry_id'), 'not a number our records show');
update app.proposal set created_by = :'sal' where enquiry_id = test.id('ga-e2') and status = 'draft';
select pg_temp.no('a draft a colleague wrote is not replaced', 'sales', :'it', 'proposal_draft', pg_temp.j('ga-e2', jsonb_build_object('lines', jsonb_build_array(jsonb_build_object('item_id', test.id('ra-price')))), 'enquiry_id'), 'colleague wrote');
select test.ok('a key stays hidden, the name and the symbol of a token stay', app._agent_clean('{"token":"Orbit","token_symbol":"ORB","access_token":"a8f3k2m9x7q1z5w8e4r6","api_key":"x","n":1}') = '{"token":"Orbit","token_symbol":"ORB","n":1}');
select test.ok('a number inside a longer one is not that number', app._agent_names('about TR-9802', 'TR-9802') and not app._agent_names('about TR-98021', 'TR-9802') and not app._agent_names('about TR-9802-B', 'TR-9802') and not app._agent_names('LC-120', 'LC-12'));

-- ---------------------------------------------------------------- stricter rules: whose record, who may be written to, whose work
select pg_temp.item('sales', 'inbox', 'chat:' || :'chat2' || '@1', 'Chat id ' || :'chat2' || '. They name TR-9721 and ' || test.id('ga-j1')) as it \gset
select pg_temp.no('in a chat no other record opens: ' || t, 'sales', :'it', t, a, 'proves nothing') from (values ('project', pg_temp.j('ga-j1')), ('lead', pg_temp.j('ga-l1')), ('find', '{"q":"guard"}'), ('leads', '{"limit":5}'), ('todo', pg_temp.j('ga-t2'))) x(t, a);
select pg_temp.no('nor another chat', 'sales', :'it', 'chat', jsonb_build_object('id', :'chat'), 'another contact');
select pg_temp.use('sales', :'it', 'chat', jsonb_build_object('id', :'chat2'));
-- a live chat nobody has waits 2 minutes, one a colleague has waits 10, and a person can step in at any time
create function pg_temp.asked(p_chat uuid, p interval) returns void language sql as $$ update app.reply_event set received_at = now() - p, replied_at = null where channel = 'chat' and ref = p_chat::text $$;
update app.chat_conversation set status = 'waiting', assigned_to = null, staff_typing_at = null, email = null where id = :'chat2';
select pg_temp.asked(:'chat2', '1 minute');
select test.eq('a chat of one minute is still for a person', pg_temp.who('chat:' || :'chat2'), 'nobody');
select pg_temp.asked(:'chat2', '3 minutes');
select test.eq('after two minutes the agent gets it', pg_temp.who('chat:' || :'chat2'), 'sales');
update app.chat_conversation set staff_typing_at = now() where id = :'chat2';
select test.eq('not while a colleague types', pg_temp.who('chat:' || :'chat2'), 'nobody');
select pg_temp.no('and an agent that has it already stays out', 'sales', :'it', 'chat_reply', jsonb_build_object('id', :'chat2', 'body', 'Yes, we do.'), 'colleague is answering');
update app.chat_conversation set staff_typing_at = null, status = 'human', assigned_to = :'sal' where id = :'chat2';
select test.eq('a chat a colleague has is not the agent''s after three minutes', pg_temp.who('chat:' || :'chat2'), 'nobody');
select pg_temp.no('nor may the agent answer in it', 'sales', :'it', 'chat_reply', jsonb_build_object('id', :'chat2', 'body', 'Yes, we do.'), 'colleague is answering');
select pg_temp.asked(:'chat2', '11 minutes');
select test.eq('after ten minutes the agent helps the visitor', pg_temp.who('chat:' || :'chat2'), 'sales');
select test.ok('as a new piece of work, so an agent that stood back gets it again', exists (select 1 from ra_work where ref like 'chat:' || :'chat2' || '@%-taken'));
select pg_temp.no('a sentence that gives something away is left out, the rest is answered', 'sales', :'it', 'chat_reply', jsonb_build_object('id', :'chat2', 'body', 'Yes, we do. A request costs nothing.'), 'Leave that sentence out and answer the rest');
select test.eq('and its answer goes out', pg_temp.both('sales', :'it', 'chat_reply', jsonb_build_object('id', :'chat2', 'body', 'Yes, we do.')) #>> '{result,ok}', 'true');
update app.agent_setting set swept_at = now() - interval '51 seconds';
select test.ok('the list is made again after a minute', not (app._agent_sweep() ? 'why'));
select test.eq('and not sooner', app._agent_sweep() ->> 'why', 'just ran');
update app.chat_conversation set status = 'waiting', assigned_to = null where id = :'chat2';
update app.reply_event set replied_at = now() where channel = 'chat' and ref = :'chat2' and replied_at is null;
select pg_temp.no('a chat somebody answered gets no second answer', 'sales', :'it', 'chat_reply', jsonb_build_object('id', :'chat2', 'body', 'Yes, we do.'), 'already answered|closed');
update app.chat_conversation set status = 'human', assigned_to = :'sal' where id = :'chat2';
select pg_temp.no('a chat a colleague holds is not closed', 'sales', :'it', 'chat_close', jsonb_build_object('id', :'chat2'), 'colleague has this chat');
select pg_temp.item('sales', 'inbox', 'lead:' || test.id('ga-l3') || '@1', 'Lead id ' || test.id('ga-l3') || ' says it is TR-9721') as it \gset
select pg_temp.no('a new lead opens no other person''s ' || t, 'sales', :'it', t, a, 'another contact|not for an answer') from (values ('lead', pg_temp.j('ga-l1')), ('proposal', pg_temp.j('ga-e1', '{}', 'enquiry_id')), ('project', pg_temp.j('ga-j1')), ('projects', '{"limit":5}')) x(t, a);
select test.ok('it opens itself', pg_temp.use('sales', :'it', 'lead', pg_temp.j('ga-l3')) ? 'result');
select pg_temp.item('delivery', 'inbox', 'project:' || test.id('ga-j1') || '@1', 'Project id ' || test.id('ga-j1')) as it \gset
select test.ok('a client''s other project opens, another client''s does not', pg_temp.use('delivery', :'it', 'project', pg_temp.j('ga-j3')) ? 'result' and pg_temp.use('delivery', :'it', 'project', pg_temp.j('ra-pj')) ->> 'message' ~ 'another contact');
select pg_temp.use('delivery', :'it', 'project', pg_temp.j('ga-j1'));
select pg_temp.no('the plan changes only for a colleague', 'delivery', :'it', 'milestone_save', pg_temp.j('ga-j1', '{"title":"More work"}', 'project_id'), 'only when a colleague');
select pg_temp.no('no review is asked in an answer', 'delivery', :'it', 'review_ask', pg_temp.j('ga-j1', '{}', 'project_id'), 'another day');
insert into app.project_message (project_id, author, body) values (test.id('ga-j1'), 'client', 'And now?');
select pg_temp.no('an amount of another client is refused', 'delivery', :'it', 'project_message', pg_temp.j('ga-j1', '{"body":"Your invoice shows 500.00 USD due."}', 'project_id'), 'not a number our records show');
select test.ok('the amount on their own invoice is allowed', (pg_temp.use('delivery', :'it', 'project_message', pg_temp.j('ga-j1', ('{"body":"Invoice TR-9721-B has 980.00 USD due on ' || ((now() at time zone 'America/Toronto')::date + 5) || '."}')::jsonb, 'project_id')) ->> 'preview')::boolean);
select pg_temp.item('finance', 'routine', 'daily:ga1', 'x: TR-9721 (project ' || test.id('ga-j1') || '), TR-9723') as it \gset
select pg_temp.use('finance', :'it', 'project', pg_temp.j('ga-j1')); select pg_temp.use('finance', :'it', 'project', pg_temp.j('ga-j2'));
select pg_temp.no('no reminder while the client waits for our answer', 'finance', :'it', 'project_message', pg_temp.j('ga-j1', '{"body":"Invoice TR-9721-B is open."}', 'project_id'), 'waits for an answer');
select pg_temp.no('no change on a record the item does not name', 'finance', :'it', 'project_close', pg_temp.j('ga-j2'), 'does not name');
update app.reply_event set replied_at = now() where channel = 'project' and ref = test.id('ga-j1')::text and replied_at is null;
select pg_temp.no('no second message in a few days', 'finance', :'it', 'project_message', pg_temp.j('ga-j1', '{"body":"Invoice TR-9721-B is open."}', 'project_id'), 'few days ago');
update app.project_message set at = at - interval '8 days' where project_id = test.id('ga-j1') and author = 'staff';
select test.ok('after a week one may go', (pg_temp.use('finance', :'it', 'project_message', pg_temp.j('ga-j1', '{"body":"Invoice TR-9721-B is open."}', 'project_id')) ->> 'preview')::boolean);
insert into app.email_suppression (address, reason) values ('cole@guard-ra.example.test', 'unsubscribe');
select pg_temp.no('somebody who asked for no more emails is not written to', 'finance', :'it', 'project_message', pg_temp.j('ga-j1', '{"body":"Invoice TR-9721-B is open."}', 'project_id'), 'no more emails');
insert into app.scope_change (project_id, asked_by, body, status) values (test.id('ga-j3'), 'client', 'One more channel', 'asked');
select pg_temp.use('finance', :'it', 'project', pg_temp.j('ga-j3'));
select pg_temp.no('a project with an open change is not closed', 'finance', :'it', 'project_close', pg_temp.j('ga-j3'), 'still open');
-- To dos
select pg_temp.todo('ga-x1', 'task', 'finance', 'Approve the refund RA'), pg_temp.todo('ga-x2', 'approval', 'finance', 'Guard approval RA'), pg_temp.todo('ga-x3', 'task', 'finance', 'Guard held RA'), pg_temp.todo('ga-x4', 'task', 'finance', 'Guard other RA');
update app.todo set assignee_id = :'sal' where id = test.id('ga-x3');
select pg_temp.item('finance', 'todo', test.id('ga-t6')::text, 'To do id ' || test.id('ga-t6')) as it \gset
select pg_temp.use('finance', :'it', 'todo', pg_temp.j(x)) from unnest(array['ga-x1', 'ga-x2', 'ga-x3', 'ga-x4', 'ga-t2']) x;
select pg_temp.no('a person closes ' || x, 'finance', :'it', 'todo_close', pg_temp.j(x), w) from (values ('ga-x1', 'person settles'), ('ga-x2', 'about money'), ('ga-x3', 'colleague has'), ('ga-x4', 'another record'), ('ga-t2', 'not read')) v(x, w);
select pg_temp.no('the same open To do is not added twice', 'finance', :'it', 'task_add', '{"title":"guard other RA","role":"finance"}', 'already open');
-- a lead moves forward only
select pg_temp.item('sales', 'staff') as it \gset
select pg_temp.use('sales', :'it', 'lead', pg_temp.j('ga-l2'));
select pg_temp.no('a lead we never answered is not qualified', 'sales', :'it', 'lead_status', pg_temp.j('ga-l2', '{"status":"qualified"}'), 'Answer this lead first');
update app.lead set status = 'won' where id = test.id('ga-l2');
select pg_temp.no('a lead that was won stays won', 'sales', :'it', 'lead_status', pg_temp.j('ga-l2', '{"status":"lost","reason":"No answer"}'), 'lead is won');
update app.agent_item set status = 'cancelled' where status in ('queued', 'running');
update app.agent_role set enabled = false;
update app.price_item set active = false where id = test.id('ra-price'); -- the price list as the other suites know it

-- ---- REQ-112: every change made above that has an undo is put back, or says why not
create temp table undone (tool text, said text);
do $$
declare d jsonb; v text; v_adm uuid := (select id from app.staff where role = 'admin' and active and not id in (select staff_id from app.agent_role) limit 1);
begin
  for d in select x from jsonb_array_elements(app._agent_did(5000)) x loop
    begin perform app.agent_desk_do(v_adm, 'undo', jsonb_build_object('id', d ->> 'id')); v := 'undone';
    exception when sqlstate 'P0001' then v := sqlerrm; end;
    insert into undone values (d ->> 'tool', case when v <> 'undone' and rtrim(v, '.') is distinct from d ->> 'why' then 'not as listed: ' || v else v end);
  end loop;
end $$;
select test.eq('the list says before the press what an undo does', (select string_agg(tool || ' ' || said, ', ') from undone where said like 'not as listed%'), null);
select test.ok('and changes of the agents are put back', (select count(*) from undone where said = 'undone') > 0);
