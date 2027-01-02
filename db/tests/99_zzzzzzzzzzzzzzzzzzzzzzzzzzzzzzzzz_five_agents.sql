-- Five agents (platform REQ-162): every wait has exactly one holder before and after the new agents are on, every task of the agents before has
-- one, and what this business wrote itself: who a record is about, who wants to work with us, our figures, and what no answer may name.
select test.suite('five agents');
set app.agent_waits_now = 'on';
select app._agent_setup_make((select jsonb_object_agg(role, md5(role) || md5(role)) from app.agent_role));
insert into app.academy_attempt (staff_id, section_id, correct, total, score_bps, passed, answers)
  select distinct r.staff_id, ps.section_id, 1, 1, 10000, true, '[]'::jsonb from app.agent_role r join app.academy_path p on app._agent_staff_role(r.role) = any (p.roles) join app.academy_path_section ps on ps.path_code = p.code;
update app.agent_role set enabled = false, max_per_day = 500, max_per_hour = 120 where true;
update app.agent_item set status = 'cancelled' where status in ('queued', 'running');
update app.todo set done_at = now() where done_at is null;
update app.reply_event set replied_at = now() where replied_at is null;
update app.lead set status = 'lost' where status in ('new', 'contacted') and merged_into is null;
select app._agent_switch(r, true) from unnest(array['sales', 'delivery', 'finance']) r;
create function pg_temp.op(p_role text, p_op text, p jsonb default '{}') returns jsonb language sql as $$ select app.agent_op((select key_hash from app.agent_role where role = p_role), p_op, p) $$;

-- ---------------------------------------------------------------- one waiting thing of every kind
select test.mk_staff('f5-adm', 'admin') as adm \gset
select test.mk_staff('f5-del', 'delivery') as del \gset
insert into app.lead (id, form, name, email, country, project_name, message, created_at) values
  (test.id('f5-new'), 'contact', 'Nia New', 'nia@five.example.test', 'US', 'New Five', 'Can you run our community?', now() - interval '30 minutes'),
  (test.id('f5-old'), 'contact', 'Cleo Client', 'cleo@five.example.test', 'US', 'Comet Five', 'hello', now() - interval '60 days');
update app.lead set status = 'won' where id = test.id('f5-old');
insert into app.enquiry (id, number, lead_id, project_name, token_hash) select test.id('f5-e' || n), 'TR-95F' || n, test.id('f5-old'), 'Five ' || n, encode(sha256(('f5-' || n)::bytea), 'hex') from generate_series(1, 4) n;
insert into app.client (id, email, second_email, name, lead_id) values (test.id('f5-c'), 'cleo@five.example.test', 'office@five.example.test', 'Cleo Client', test.id('f5-old')), (test.id('f5-c2'), 'abe@five.example.test', null, 'Abe Accepted', null);
insert into app.proposal (id, enquiry_id, client_id, deposit_pct, status, subtotal_cents, total_cents) select test.id('f5-p' || n), test.id('f5-e' || n), test.id(case n when 2 then 'f5-c2' else 'f5-c' end), 50, 'accepted', 100000, 100000 from generate_series(1, 4) n;
insert into app.project (id, number, proposal_id, enquiry_id, client_id, project_name, currency, status, created_at, delivered_at, delivery_id) select test.id('f5-j' || n), 'TR-95F' || n, test.id('f5-p' || n), test.id('f5-e' || n), test.id(case n when 2 then 'f5-c2' else 'f5-c' end), 'Five ' || n, 'usd',
  (array['live', 'accepted', 'delivered', 'live'])[n], now() - interval '40 days', case n when 3 then now() - interval '10 days' end, case when n <> 4 then :'del'::uuid end from generate_series(1, 4) n;
insert into app.invoice (id, number, project_id, client_id, kind, label, currency, subtotal_cents, total_cents, due_on) values (test.id('f5-i'), 'TR-95F1-B', test.id('f5-j1'), test.id('f5-c'), 'other', 'Extra work', 'usd', 50000, 50000, (now() at time zone 'America/Toronto')::date + 5);
insert into app.project_message (project_id, author, body, at) values (test.id('f5-j1'), 'client', 'Where are we?', now() - interval '25 minutes'), (test.id('f5-j2'), 'client', 'What do I sign?', now() - interval '25 minutes');
insert into app.chat_conversation (id, token, status, name, email) values (test.id('f5-visit'), 'f5-chat-token-00000000000000000v', 'waiting', 'Vi Visitor', 'vi@five.example.test'), (test.id('f5-chat'), 'f5-chat-token-00000000000000000c', 'waiting', 'Cleo', 'Office@five.example.test'),
  (test.id('f5-early'), 'f5-chat-token-00000000000000000e', 'waiting', 'Abe', 'abe@five.example.test'), (test.id('f5-nomail'), 'f5-chat-token-00000000000000000n', 'waiting', 'Nobody', null);
insert into app.chat_message (conversation_id, sender, body, at) select id, 'visitor', 'How do I pay my invoice?', now() - interval '25 minutes' from app.chat_conversation where token like 'f5-chat-token%';
insert into app.reply_event (channel, ref, received_at) select k, r, now() - interval '25 minutes' from (select 'chat' as k, id::text as r from app.chat_conversation where token like 'f5-chat-token%' union all select 'project', test.id('f5-j' || n)::text from generate_series(1, 2) n) v
  where not exists (select 1 from app.reply_event e where e.ref = v.r and e.replied_at is null);
update app.reply_event set received_at = now() - interval '25 minutes' where replied_at is null;
create function pg_temp.todo(p_kind text, p_role text, p_source text default 'manual:five', p_detail text default null) returns void language sql as $$ insert into app.todo (title, kind, role, source, detail, created_at) values ('Five ' || p_kind || ' ' || p_role, p_kind, p_role, p_source, p_detail, now() - interval '1 hour') $$;
select pg_temp.todo(k, r) from (values ('proposal', 'sales'), ('task', 'sales'), ('milestone', 'delivery'), ('task', 'delivery'), ('invoice', 'finance'), ('ledger_failed', 'finance'), ('task', 'finance'), ('project_kickoff', 'admin'), ('review', 'admin'), ('email', 'admin'), ('task', 'admin')) v(k, r);
insert into app.todo (title, kind, role, source, created_at) values ('Five bug', 'bug', null, 'bug:' || gen_random_uuid(), now() - interval '1 hour');

-- every kind of work there was before this release, who had it, and who has it now: before support is on, and after
create temp view f5_work as select r.role, coalesce(r.gone_to, r.role) as agent, w.* from app.agent_role r cross join lateral app._agent_work_for(r.role) w where app._agent_holder(r.role, w.kind) = r.role and (r.split_from is null or r.enabled);
create function pg_temp.who(p_like text) returns text language sql as $$ select coalesce(string_agg(agent || case when agent <> role then ' (' || role || ')' else '' end, ', ' order by role), 'nobody') from f5_work where title like p_like or ref like p_like $$;
create temp table f5_tasks (n integer, what text, needle text, before text, after text);
insert into f5_tasks values
  (1, 'a visitor in the chat', 'chat:' || test.id('f5-visit') || '%', 'sales', 'sales'), (2, 'a chat with no email', 'chat:' || test.id('f5-nomail') || '%', 'sales', 'sales'),
  (3, 'a client who has not signed, in the chat', 'chat:' || test.id('f5-early') || '%', 'sales', 'sales'), (4, 'a client with a signed project in the chat, by the second email', 'chat:' || test.id('f5-chat') || '%', 'sales', 'support'),
  (5, 'a new lead', 'lead:' || test.id('f5-new') || '%', 'sales', 'sales'), (6, 'a client before the start', 'project:' || test.id('f5-j2') || '%', 'sales', 'sales'), (7, 'a client of a running project', 'project:' || test.id('f5-j1') || '%', 'delivery', 'delivery'),
  (8, 'an expired proposal', 'Five proposal sales', 'sales', 'sales'), (9, 'a task of Sales', 'Five task sales', 'sales', 'sales'), (10, 'changes asked on a deliverable', 'Five milestone delivery', 'delivery', 'delivery'), (11, 'a task of Delivery', 'Five task delivery', 'delivery', 'delivery'),
  (12, 'an overdue invoice', 'Five invoice finance', 'finance', 'finance'), (13, 'an entry the books refused', 'Five ledger_failed finance', 'finance', 'finance'), (14, 'a task of Finance', 'Five task finance', 'finance', 'finance'),
  (15, 'a project with no lead', 'Five project_kickoff admin', 'delivery (admin)', 'delivery (admin)'), (16, 'a review that came in', 'Five review admin', 'delivery (admin)', 'delivery (admin)'), (17, 'an email that failed', 'Five email admin', 'delivery (admin)', 'delivery (admin)'),
  (18, 'a bug report', 'Five bug', 'delivery (admin)', 'delivery (admin)'), (19, 'a task of an Admin', 'Five task admin', 'delivery (admin)', 'delivery (admin)');
select test.eq('before support is on: ' || what, pg_temp.who(needle), before) from f5_tasks order by n;
select test.eq('no wait has two holders', (select count(*) from (select 1 from f5_work where source <> 'routine' group by source, ref having count(*) > 1) x), 0::bigint);
select app._agent_switch(r, true) from unnest(array['support', 'growth']) r;
select test.eq('with support on: ' || what, pg_temp.who(needle), after) from f5_tasks order by n;
select test.eq('and still no wait has two holders', (select count(*) from (select 1 from f5_work where source <> 'routine' group by source, ref having count(*) > 1) x), 0::bigint);
select test.eq('the follow-up, the daily checks and every To do kind were on that list', (select string_agg(distinct w.kind, ', ') from f5_work w where w.source <> 'routine' and not exists (select 1 from f5_tasks t where w.title like t.needle or w.ref like t.needle)), null);
select test.ok('the daily checks of sales, delivery, finance and the Admin desk stay with them', (select pg_get_functiondef('app._agent_work(text)'::regprocedure) ~ 'select ''sales'' as role.*select ''delivery'', ''late milestone''.*select ''finance'', ''invoice still open.*select ''admin'', ''project with no delivery lead'''));
select test.eq('a follow-up is for Sales', (select count(*) from app.agent_role r cross join lateral app._agent_follow_work(r.role) w where r.role <> 'sales'), 0::bigint);

-- ---------------------------------------------------------------- the sweep gives the client to support, and the chat opens no project
update app.agent_setting set swept_at = null;
select pg_temp.op('sales', 'sweep');
select test.eq('the chat of a client is queued for support alone', (select string_agg(role, ',') from app.agent_item where source_ref like 'chat:' || test.id('f5-chat') || '%' and status = 'queued'), 'support');
update app.agent_item set status = 'cancelled' where status = 'queued' and source_ref not like 'chat:' || test.id('f5-chat') || '%';
select pg_temp.op('support', 'next') -> 'item' ->> 'id' as it \gset
create function pg_temp.use(p_role text, p_item text, p_tool text, p_args jsonb, p_yes boolean default false) returns jsonb language sql as $$ select pg_temp.op(p_role, 'call', jsonb_build_object('id', p_item, 'tool', p_tool, 'args', p_args, 'confirm', p_yes)) $$;
select test.ok('an email somebody typed opens no project', pg_temp.use('support', :'it', 'project', jsonb_build_object('id', test.id('f5-j1'))) ->> 'message' ~ 'proves nothing');
select pg_temp.use('support', :'it', 'chat', jsonb_build_object('id', test.id('f5-chat'))), pg_temp.use('support', :'it', 'prices', '{}');
select test.ok('refused: ' || b, pg_temp.use('support', :'it', 'chat_reply', jsonb_build_object('id', test.id('f5-chat'), 'body', b)) ->> 'refused' = 'true') from unnest(array['We will call you this afternoon.', 'Please do not send the payment yet.', 'The first call is free.', 'Your token will go up after the launch.', 'Your project is confirmed.']) b;
select test.ok('the plain answer passes', (pg_temp.use('support', :'it', 'chat_reply', jsonb_build_object('id', test.id('f5-chat'), 'body', 'Each invoice has its payment page in your account. Write in the messages of your project when something does not match.')) ->> 'preview')::boolean);
select test.ok('work on a project cannot be passed from a chat to a team that cannot answer there', pg_temp.use('support', :'it', 'pass_to', '{"to":"finance","why":"They ask about an invoice"}') ->> 'message' ~ 'cannot take');
select test.ok('somebody who wants to buy goes to Sales', pg_temp.use('support', :'it', 'pass_to', '{"to":"sales","why":"They want a second campaign"}')::text ~ 'They have it now');
select test.eq('with the same chat', (select string_agg(role || ' ' || passes, ',') from app.agent_item where source_ref like 'chat:' || test.id('f5-chat') || '%' and status = 'queued'), 'sales 1');

-- ---------------------------------------------------------------- the Admin desk
create function pg_temp.item(p_role text, p_source text, p_ref text default null, p_detail text default 'x') returns text language plpgsql as $$
declare v uuid; begin
  update app.agent_item set status = 'cancelled' where status in ('queued', 'running');
  insert into app.agent_item (role, source, source_ref, title, detail, status, claimed_at) values (p_role, p_source, p_ref, 'Five check', p_detail, 'running', now()) returning id into v; return v::text; end $$;
select test.eq('the tools of the Admin desk that do and the ones that only prepare', (select string_agg(tool, ',' order by tool) filter (where not coalesce(preview, true)) || ' | ' || string_agg(tool, ',' order by tool) filter (where coalesce(preview, true)) from app.agent_tool where role = 'admin' and call like '%\_do'),
  'bug_report_update,data_check_remind,lead_note,milestone_save,project_assign,project_message,task_add,todo_assign,todo_close,todo_snooze | lead_status,review_decide');
select test.throws('no seed can free a decision', $$update app.agent_tool set preview = false where role = 'admin' and tool = 'review_decide'$$, '%agent_tool_preview%');
-- a bug report that stops somebody's work: its To do is a task for the close check, and stays open until the report is fixed or will not be fixed
select (app.bug_report_create(:'adm', '{"happened":"The five page does not open at all.","severity":"blocks_work"}') ->> 'id') as bug \gset
select id as bugtodo, kind as bugkind from app.todo where source = 'bug:' || :'bug' \gset
select pg_temp.item('admin', 'todo', :'bugtodo', 'To do id ' || :'bugtodo') as it \gset
select test.eq('the To do of a bug that blocks work is a task, and the Admin desk may take it', :'bugkind' || ' ' || app._agent_todo_can((select t from app.todo t where t.id = :'bugtodo'), 'admin'), 'task true');
select pg_temp.use('delivery', :'it', 'todo', jsonb_build_object('id', :'bugtodo'));
select test.ok('the Admin desk does not ' || tool || ' it while the bug is open', r ->> 'message' ~ 'Only an Admin settles' and r ->> 'refused' = 'true', r::text)
  from (values ('todo_close', '{}'::jsonb), ('todo_snooze', '{"days":2}')) v(tool, more) cross join lateral pg_temp.use('delivery', :'it', tool, jsonb_build_object('id', :'bugtodo') || more) r;
select pg_temp.use('delivery', :'it', 'todo_close', jsonb_build_object('id', :'bugtodo'), true);
select test.ok('also when it confirms: the To do is open', (select done_at is null from app.todo where id = :'bugtodo'));
select app.bug_report_update(:'adm', jsonb_build_object('id', :'bug', 'status', 'triaged'));
select test.ok('a triaged bug leaves it open', (select done_at is null from app.todo where id = :'bugtodo'));
select app.bug_report_update(:'adm', jsonb_build_object('id', :'bug', 'status', 'wont_fix'));
select test.ok('the decision of an Admin closes it', (select done_at is not null from app.todo where id = :'bugtodo'));

-- ---------------------------------------------------------------- Growth: at most one new item of each kind a week, drafts and To dos only
insert into app.social_plan_post (id, month, channel, day, pillar, format, caption, status) select test.id('f5-s' || n), date_trunc('month', d)::date, 'fivech' || chr(96 + n), d, 'Launch checklist', 'photo', 'The first words of this post are weak.', case n when 1 then 'draft' else 'approved' end from (select (now() at time zone 'America/Toronto')::date as d) x, generate_series(1, 2) n;
insert into app.gsc_rewrite_queue (ref, path, reason, impressions, queries, queued_day) values ('/services/f5', '/services/f5', 'low_ctr', 900000, '[{"query":"token launch plan"}]', current_date);
create temp table f5_growth as select * from app._agent_work('growth');
select test.ok('each item comes once a week', not exists (select 1 from f5_growth where ref <> kind || ':' || to_char((now() at time zone 'America/Toronto')::date, 'IYYY-IW')) and (select count(*) = count(distinct ref) from f5_growth));
select test.eq('on its day, from nine', (select count(*) from f5_growth), (select case when extract(hour from d) < 9 then 0 else least(extract(isodow from d), 4) end from (select now() at time zone 'America/Toronto' as d) x)::bigint);
select test.ok('the page item names the page and what people searched', (select detail ~ '/services/f5' and detail ~ 'token launch plan' from f5_growth where kind = 'page_words')) where exists (select 1 from f5_growth where kind = 'page_words');
select test.ok('the review item names the project nobody asked', (select detail ~ 'TR-95F3' from f5_growth where kind = 'review_asks')) where exists (select 1 from f5_growth where kind = 'review_asks');
select pg_temp.item('growth', 'routine', 'social:x') as it \gset
select pg_temp.use('growth', :'it', 'social_post', jsonb_build_object('id', test.id('f5-s' || n))) from generate_series(1, 2) n;
create function pg_temp.words(p_item text, p_n integer, p_text text) returns text language sql as $$ select coalesce(r ->> 'message', r::text) from (select pg_temp.use('growth', p_item, 'social_draft', jsonb_build_object('id', test.id('f5-s' || p_n), 'caption', p_text)) as r) x $$;
select test.ok('a post a person approved is not rewritten', pg_temp.words(:'it', 2, 'A launch has one first day. What does your team decide before it?') ~ 'Only a draft');
select test.ok('a post does not say: ' || b, pg_temp.words(:'it', 1, b) ~* 'never says|Take it out|Never write|do not say') from unnest(array['The price of your token follows the work of your community, week after week.', 'A listing on an exchange is the first step for every project this year.', 'Our clients see returns of a kind that other agencies do not show.', 'Our first call is free for every team that plans a launch this year.', 'Invest in projects that show their work in public, week after week.']) b;
select test.ok('a post about the work passes', pg_temp.words(:'it', 1, 'A launch has one first day. What does your team still have to decide before it?') ~ 'Nothing changed yet');
select test.ok('Growth has no tool that writes to a customer, decides or posts', not exists (select 1 from app.agent_tool where role = 'growth' and (body_key is not null or call like '%\_do' and tool not in ('social_draft', 'task_add'))));

-- ---------------------------------------------------------------- who a record is about, and who wants to work with us
select pg_temp.todo('task', 'sales', 'x:' || test.id('f5-new')); update app.todo set id = test.id('f5-t'), url = '/staff/projects/' || test.id('f5-j1') where source = 'x:' || test.id('f5-new');
select test.eq('people of ' || what, array_to_string(app._agent_people(ref), ','), who) from (values ('a chat', 'chat:' || test.id('f5-chat') || '@1', 'office@five.example.test'), ('a lead', 'lead:' || test.id('f5-new'), 'nia@five.example.test'),
  ('a bare lead id', test.id('f5-new')::text, 'nia@five.example.test'), ('a project, both emails', 'project:' || test.id('f5-j1') || '@5', 'cleo@five.example.test,office@five.example.test'), ('an invoice', test.id('f5-i')::text, 'cleo@five.example.test,office@five.example.test'),
  ('a To do about a project', test.id('f5-t')::text, 'cleo@five.example.test,office@five.example.test'), ('a follow-up', 'follow:' || test.id('f5-new') || ':2', 'nia@five.example.test')) v(what, ref, who);
select test.ok('nobody is null: ' || coalesce(r, 'no ref'), app._agent_people(r) is null) from unnest(array['chat:' || test.id('f5-nomail'), 'daily:2027-01-02', 'social:2027-01', '', null]) r;
insert into app.referral_partner (code, kind, name, email) values ('FIVE99', 'partner', 'Pat Partner', 'Pat@five.example.test');
insert into app.lead (id, form, name, email, message, created_at) values (test.id('f5-pat'), 'contact', 'Pat Partner', 'pat@five.example.test', 'I have a project for you', now() - interval '30 minutes');
select test.eq('a partner an Admin added wants to work with us, a customer does not', (select string_agg(coalesce(app._agent_supply(l), 'customer'), ', ' order by l.name) from app.lead l where l.id in (test.id('f5-new'), test.id('f5-pat'))), 'customer, a partner who sends projects to us');
select test.ok('and the item says it', (select detail like 'They want to work with us: a partner who sends projects to us.%' from app._agent_work_of('sales') where ref like 'lead:' || test.id('f5-pat') || '%'));

-- ---------------------------------------------------------------- what we tell customers
select test.eq('each figure has a value', (select string_agg(token || ' ' || coalesce(value, 'none'), ', ' order by token) from app._agent_tokens()), 'change_open 14 days, deposit 50%, invoice_due 14 days, proposal_open 7 days, reply_time within 24 hours');
select set_config('f5.adm', :'adm', false);
create function pg_temp.add(p_ask text, p_answer text) returns text language plpgsql as $$ begin
  return app.agent_desk_do(current_setting('f5.adm')::uuid, 'know_add', jsonb_build_object('topic', 'Five', 'ask', p_ask, 'answer', p_answer)) ->> 'ok'; exception when others then return sqlerrm; end $$;
create temp table f5_lines (ask text, answer text);
insert into f5_lines values ('What will our token be worth after the launch?', 'Most of them are worth more after the first month.'), ('Does the price of a coin move with the community?', 'It does when the community is active.'),
  ('Do you help with a listing?', 'Yes, we know people at the exchange.'), ('Can you get us listed somewhere?', 'We do that for every project in the plan.'), ('What return do your clients see?', 'They see a good return in the first quarter.'),
  ('Is a launch a good investment?', 'It is for a team that plans well ahead.'), ('How much can we grow with you?', 'You can expect 10x in the first quarter.'), ('Do you help with trading volume?', 'Our market makers look after that.');
select test.ok('an Admin cannot add: ' || ask, pg_temp.add(ask, answer) ~ 'Leave out token prices, listings and returns') from f5_lines;
select test.ok('and the team does not teach it: ' || ask, not app._agent_known_ok(ask || ' ' || answer)) from f5_lines;
select test.eq('nothing of it is on the list', (select count(*) from app.agent_knowledge where topic = 'Five'), 0::bigint);
select test.eq('a plain answer with our own figure goes on', pg_temp.add('How long does our proposal stay open?', 'A proposal stays open for {proposal_open}. Ask us when you need it longer.'), 'true');
select test.ok('the team can teach a plain one', app._agent_known_ok('Who writes the posts for our channels? Our writers draft them and your team approves each one.'));
select test.ok('the website reads it with today''s figure', app.site_knowledge()::text ~ 'stays open for 7 days');
select test.ok('what the website''s own assistant wrote is known as ours', (select count(*) from app._agent_site_said(now() - interval '400 days')) = (select count(*) from app.chat_message where sender not in ('visitor', 'staff') and at > now() - interval '400 days'));
select test.ok('the site reads the list, and the server calls no helper', has_function_privilege('service_role', 'app.site_knowledge()', 'execute') and not exists (select 1 from pg_proc p where p.pronamespace = 'app'::regnamespace and p.proname like '\_agent\_%' and has_function_privilege('service_role', p.oid, 'execute')));
select test.ok('nobody without the server reads it', not has_function_privilege('anon', 'app.site_knowledge()', 'execute') and not has_function_privilege('authenticated', 'app.site_knowledge()', 'execute'));
