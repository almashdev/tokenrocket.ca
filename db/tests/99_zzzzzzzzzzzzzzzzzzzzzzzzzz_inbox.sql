-- 0155 One inbox (REQ-150): one conversation a person over chat, emails, forms and the messages on projects; a typed address opens no client;
-- each role sees and answers what it may; the answer comes back to the same conversation; emails that were set aside; slow pages; failed jobs.
select test.suite('one inbox');
insert into app.staff (id, email, name, role, active) select test.id('ib:' || n), 'ib-' || n || '@example.test', initcap(n) || ' Inbox', r, true
  from (values ('admin', 'admin'), ('sales', 'sales'), ('rival', 'sales'), ('delivery', 'delivery'), ('other', 'delivery'), ('finance', 'finance')) x(n, r);
create function pg_temp.d(p_who text, p_call text, p_name text, p jsonb default '{}') returns jsonb language sql as $$ select app.door(test.id('ib:' || p_who), 'aal2', p_call, p_name, p) $$;
create function pg_temp.say(p_who text, p_call text, p_name text, p jsonb default '{}') returns text language plpgsql as $$ begin return pg_temp.d(p_who, p_call, p_name, p)::text; exception when others then return sqlerrm; end $$;
create function pg_temp.find(p_who text, p_q text) returns text language sql as $$
  select coalesce(string_agg(concat_ws('|', r ->> 'name', case when (r ->> 'waits')::boolean then 'waits' end, r ->> 'guess', r ->> 'with'), ', ' order by o), '') from jsonb_array_elements(pg_temp.d(p_who, 'staff_read', 'inbox', jsonb_build_object('tab', 'all', 'q', p_q)) -> 'rows') with ordinality x(r, o) $$;
create function pg_temp.all_of(p_q text) returns text language sql as $$ select string_agg(w || ':' || pg_temp.find(w, p_q), ' ' order by o) from unnest(array['admin', 'sales', 'rival', 'delivery', 'other']) with ordinality x(w, o) $$;
create function pg_temp.th(p_who text, p_c text) returns jsonb language sql as $$ select pg_temp.d(p_who, 'staff_read', 'inbox', jsonb_build_object('what', 'thread', 'c', p_c)) $$;
create function pg_temp.lines(p_who text, p_c text) returns text language sql as $$ select string_agg(l ->> 'body', ' / ' order by o) from jsonb_array_elements(pg_temp.th(p_who, p_c) -> 'lines') with ordinality x(l, o) $$;
create function pg_temp.ways(p_who text, p_c text) returns text language sql as $$ select coalesce(string_agg(w ->> 'channel', ' ' order by w ->> 'channel'), '') from jsonb_array_elements(pg_temp.th(p_who, p_c) -> 'ways') w $$;
create function pg_temp.act(p_who text, p_do text, p_c text, p_more jsonb default '{}') returns text language sql as $$ select pg_temp.say(p_who, 'staff_do', 'inbox_do', jsonb_build_object('do', p_do, 'c', p_c) || p_more) $$;
create function pg_temp.mail(p_id text, p_from text, p_words text, p_more jsonb default '{}') returns text language sql as $$
  select app.inbox_mail_in(jsonb_build_object('message_id', p_id, 'from', p_from, 'to', 'hello@desk.example.test', 'subject', 'Re: Heron', 'body', p_words || ' (old words)', 'words', p_words, 'received_at', now()) || p_more) $$;
create function pg_temp.lead(p_id text) returns text language sql as $$ select lead_id::text from app.inbound_mail where message_id = p_id $$;
create function pg_temp.send(p_who text, p_id text, p_body text) returns text language sql as $$
  select pg_temp.say(p_who, 'staff_do', 'lead_email', jsonb_build_object('id', p_id, 'subject', 'Re: Heron', 'body', p_body, 'html', '<p>x</p>', 'text', p_body)) $$;
create function pg_temp.sent(p_id text, p_n text) returns void language sql as $$ update app.notification_outbox set message_id = '0100019a-heron-' || p_n where id = (select outbox_id from app.lead_email_sent where lead_id = p_id order by id desc limit 1) $$;
create function pg_temp.re(p_n text) returns jsonb language sql as $$ select jsonb_build_object('in_reply_to', '<0100019a-heron-' || p_n || '@us-east-2.amazonses.com>') $$;
create function pg_temp.a(p text) returns text language sql as $$ select test.id('ib:' || p)::text $$;
-- a client with a project of Sales and Delivery, and a lead that became that client
insert into app.lead (id, name, email, message, source, form, status, owner_id, first_reply_at, created_at) values (test.id('ib:old'), 'Cleo Heron', 'ib-cleo@example.test', 'Heron first form', 'website', 'contact', 'won', test.id('ib:sales'), now() - interval '20 days', now() - interval '21 days');
insert into app.client (id, email, name, company, lead_id) values (test.id('ib:cleo'), 'ib-cleo@example.test', 'Cleo Heron', 'Heron Labs', test.id('ib:old'));
insert into app.enquiry (id, number, lead_id, project_name, token_hash, status) values (test.id('ib:enq'), 'TR-880154', test.id('ib:old'), 'Heron launch', repeat('e', 64), 'won');
insert into app.proposal (id, enquiry_id, client_id, status, deposit_pct, currency) values (test.id('ib:prop'), test.id('ib:enq'), test.id('ib:cleo'), 'accepted', 50, 'usd');
insert into app.project (id, number, proposal_id, enquiry_id, client_id, status, project_name, currency, sales_id, delivery_id) values (test.id('ib:pj'), 'TR-880154', test.id('ib:prop'), test.id('ib:enq'), test.id('ib:cleo'), 'live', 'Heron launch', 'usd', test.id('ib:sales'), test.id('ib:delivery'));

-- ---- a form: a typed address opens no client, and Sales sees the address once the lead is theirs
insert into app.lead (id, name, email, message, source, form, created_at) values (test.id('ib:l1'), 'Somebody', 'ib-cleo@example.test', 'Heron form one', 'website', 'contact', now() - interval '3 hours'), (test.id('ib:l2'), null, 'ib-mo@example.test', 'Heron form two', 'website', 'contact', now() - interval '2 hours');
insert into app.lead (name, email, message, source, form) values ('Una Sent', 'ib-una@example.test', 'Heron unsent', 'unfinished_form', 'contact');
select test.eq('the address of a client is suggested to who may see that client; Delivery has no leads', pg_temp.all_of('heron form one'), 'admin:Somebody|waits|Cleo Heron, Heron Labs sales:Somebody|waits|Cleo Heron, Heron Labs rival:Somebody|waits delivery: other:');
select test.eq('Sales sees no address and no way to email before it is theirs', pg_temp.find('sales', 'heron form two') || ' ' || pg_temp.ways('sales', 'lead:' || pg_temp.a('l2')) || (pg_temp.th('sales', 'lead:' || pg_temp.a('l2')) ->> 'email') || ' ' || pg_temp.find('admin', 'heron form two'), 'i***@example.test|waits i***@example.test ib-mo@example.test|waits');
select test.eq('a form nobody sent is no message', pg_temp.find('admin', 'heron unsent'), '');
select pg_temp.act('sales', 'take', 'lead:' || pg_temp.a('l2')) as r \gset
select test.eq('Take it is to claim the lead', (:'r'::jsonb ->> 'ok') || (select (owner_id = test.id('ib:sales') and claimed_at is not null)::text from app.lead where id = test.id('ib:l2')), 'truetrue');
select test.eq('then they see and answer it, a colleague does not see it', pg_temp.find('sales', 'heron form two') || ' ' || pg_temp.ways('sales', 'lead:' || pg_temp.a('l2')) || ' ' || pg_temp.find('rival', 'heron form two') || pg_temp.say('rival', 'staff_read', 'inbox', jsonb_build_object('what', 'thread', 'c', 'lead:' || pg_temp.a('l2'))),
  'ib-mo@example.test|waits|Sales email That conversation was not found.');
select test.eq('Finance has no inbox', pg_temp.say('finance', 'staff_read', 'inbox') || pg_temp.act('finance', 'done', pg_temp.a('cleo')), 'Your role cannot do this.Your role cannot do this.');
select pg_temp.act('sales', 'take', 'lead:' || pg_temp.a('l1'));
select pg_temp.act('sales', 'release', 'lead:' || pg_temp.a('l1')) as r \gset
select test.eq('given back, it is in the pool again', (:'r'::jsonb ->> 'ok') || (select (owner_id is null)::text from app.lead where id = test.id('ib:l1')), 'truetrue');

-- ---- an email becomes a lead and is one conversation; the answer to our answer stays in it
select test.eq('Sales answers its lead', pg_temp.send('sales', pg_temp.a('l2'), 'Heron, shall we help?')::jsonb ->> 'ok', 'true');
select pg_temp.sent(pg_temp.a('l2'), '000001');
select pg_temp.mail('<hr1>', 'ib-mo@example.test', 'Heron yes please', pg_temp.re('000001'));
select test.eq('the answer is with the lead, for its seller', pg_temp.find('sales', 'heron yes please') || ' ' || pg_temp.find('rival', 'heron yes please') || pg_temp.lines('sales', 'lead:' || pg_temp.a('l2')), 'ib-mo|waits|Sales Heron form two / Heron, shall we help? / Heron yes please');
select pg_temp.send('sales', pg_temp.a('l2'), 'Heron, here you are.');
select test.eq('answered once: nobody else answers it again', (select status from app.lead where id::text = pg_temp.lead('<hr1>')) || (pg_temp.th('sales', 'lead:' || pg_temp.a('l2')) ->> 'waits'), 'contactedfalse');
select pg_temp.mail('<hr2>', 'ib-cleo@example.test', 'Heron unproven mail');
select test.eq('an email from nobody we can prove is only suggested', pg_temp.find('admin', 'heron unproven mail'), 'ib-cleo|waits|Cleo Heron, Heron Labs');
select test.eq('and it is no key: the address of a client stands in no row', (select count(*) from app.inbound_mail where person like '%@%' or person like 'at:%')::int, 0);
select pg_temp.mail('<hr3>', 'ib-cleo@example.test', 'Heron proven mail', '{"proven": true}');
select test.ok('the mail server vouches for it: it is with the client, also for Delivery', pg_temp.lines('delivery', pg_temp.a('cleo')) like '%Heron first form%Heron proven mail' and pg_temp.find('other', 'heron proven') = '' and pg_temp.find('rival', 'heron proven') = '');
select test.ok('the client sees their number named in the note for the desk', (select string_agg(body, ' ') from app.lead_note where lead_id::text = pg_temp.lead('<hr3>')) like '%Theirs: TR-880154.%');
select pg_temp.act('sales', 'link', 'lead:' || pg_temp.lead('<hr2>'), jsonb_build_object('to', pg_temp.a('cleo'))) as r \gset
select test.eq('linked by a person, in the log with who did it', (:'r'::jsonb ->> 'c') || (select count(*) from app.audit_log where actor = pg_temp.a('sales') and action = 'inbox.link'), pg_temp.a('cleo') || '1');
select test.eq('not to a client they may not see', pg_temp.act('rival', 'link', 'lead:' || pg_temp.a('l1'), jsonb_build_object('to', pg_temp.a('cleo'))), 'Choose a customer or a lead from the list.');
select test.eq('Delivery links nothing', pg_temp.act('delivery', 'unlink', pg_temp.a('cleo'), jsonb_build_object('conv', 'lead:' || pg_temp.lead('<hr2>'))), 'You can read this conversation, not change it.');

-- ---- the messages on a project
insert into app.project_message (project_id, author, body, at) values (test.id('ib:pj'), 'client', 'Heron: is the page ready?', now() + interval '1 second');
select test.eq('a message on the project is in the same conversation, for who works on it', pg_temp.all_of('heron: is the page'), 'admin:Cleo Heron, Heron Labs|waits|Sales sales:Cleo Heron, Heron Labs|waits|Sales rival: delivery:Cleo Heron, Heron Labs|waits|Sales other:');
select test.eq('with the project beside it', pg_temp.th('delivery', 'text:' || pg_temp.a('pj')) #> '{card,records,0}', jsonb_build_object('label', 'TR-880154', 'status', 'live', 'url', '/staff/projects/' || pg_temp.a('pj')));
select test.eq('Delivery answers on the project or by email, not the chat', pg_temp.ways('delivery', pg_temp.a('cleo')), 'email text');
select pg_temp.act('delivery', 'reply', pg_temp.a('cleo'), jsonb_build_object('channel', 'text', 'id', 'text:' || pg_temp.a('pj'), 'body', 'Heron: it is ready.')) as r \gset
select test.eq('the answer is the message on the project, and the client is told', (:'r'::jsonb ->> 'ok')
  || (select count(*) from app.notice where client_id = test.id('ib:cleo') and code = 'client_staff_message'), 'true1');
select test.eq('kept there once, by who wrote it', (select string_agg(author || ':' || body, ' / ' order by at) from app.project_message where project_id = test.id('ib:pj') and staff_id = test.id('ib:delivery')), 'staff:Heron: it is ready.');
update app.project_message set at = now() + interval '2 seconds' where project_id = test.id('ib:pj') and author = 'staff';
select app.inbox_wait_fill();
select test.eq('nobody waits for it now', pg_temp.th('sales', pg_temp.a('cleo')) ->> 'waits', 'false');
insert into app.project_message (project_id, author, body, at) values (test.id('ib:pj'), 'client', 'Heron thanks, and the next one?', now() + interval '3 seconds');
select app.inbox_wait_fill();
select test.eq('the number in the menu is for who may answer', (pg_temp.d('delivery', 'staff_read', 'inbox_count') ->> 'waiting') || (pg_temp.d('other', 'staff_read', 'inbox_count') ->> 'waiting'), '10');
select test.throws('and refused to who has no inbox', $$select pg_temp.d('finance', 'staff_read', 'inbox_count')$$, 'Your role cannot do this%');
update app.project_message set at = at - interval '10 seconds' where project_id = test.id('ib:pj');
select test.ok('it is in Unanswered', pg_temp.d('delivery', 'staff_read', 'unanswered')::text like '%Heron thanks%');
select pg_temp.act('delivery', 'done', pg_temp.a('cleo')) as r \gset
select test.eq('No answer needed: it waits no longer, here and in Unanswered, and the watch ends', (:'r'::jsonb ->> 'ok') || (pg_temp.th('delivery', pg_temp.a('cleo')) ->> 'waits') || (pg_temp.d('delivery', 'staff_read', 'unanswered')::text like '%Heron thanks%')
  || (select count(*) from app.reply_event where channel = 'project' and ref = pg_temp.a('pj') and replied_at is null), 'truefalsefalse0');
select test.ok('the history of the client has messages and the project', pg_temp.d('sales', 'staff_read', 'inbox', jsonb_build_object('what', 'history', 'person', pg_temp.a('cleo')))::text like '%TR-880154: proposal accepted%');
select test.eq('and is closed for who does not work with them', pg_temp.say('rival', 'staff_read', 'inbox', jsonb_build_object('what', 'history', 'person', pg_temp.a('cleo'))), 'That conversation was not found.');
select test.eq('Delivery emails the client, also in answer to a lead a colleague holds', pg_temp.send('delivery', 'inbox:' || pg_temp.a('cleo'), 'Heron, by email.') || (pg_temp.send('delivery', pg_temp.lead('<hr3>'), 'Heron, in answer.')::jsonb ->> 'ok'), '{"ok": true, "first": true}true');
select test.eq('but no lead of nobody', pg_temp.send('delivery', pg_temp.a('l1'), 'Heron, hello.'), 'Claim this lead before you email it.');

-- ---- the notes on a lead stay between Admin and Sales
insert into app.lead_note (lead_id, author, body) values (test.id('ib:old'), test.id('ib:sales'), 'Heron pays late, ask the deposit first');
select test.eq('a note on the lead is for Admin and Sales, not for Delivery', (select string_agg(w || ':' || (pg_temp.lines(w, pg_temp.a('cleo')) like '%Heron pays late%') || ':' || (pg_temp.d(w, 'staff_read', 'inbox', jsonb_build_object('what', 'history', 'person', pg_temp.a('cleo')))::text like '%Heron pays late%'), ' ') from unnest(array['admin', 'sales', 'delivery']) w), 'admin:true:true sales:true:true delivery:false:false');

-- ---- the alert of a client's message opens the conversation, for who may see it
select app.client_post(test.id('ib:cleo'), jsonb_build_object('kind', 'message', 'project_id', test.id('ib:pj'), 'body', 'Heron alert words'));
create function pg_temp.alerts() returns text language sql as $$ select string_agg(split_part(s.email, '@', 1) || ':' || replace(a.url, pg_temp.a('pj'), 'ID') || case when a.read_at is null then '' else ' read' end, ', ' order by s.email) from app.alert a join app.staff s on s.id = a.staff_id where a.code = 'client_message' and a.body = 'Heron alert words' and s.email like 'ib-%' $$;
select test.eq('to the conversation, and to the project for who does not work with this client', pg_temp.alerts(), 'ib-admin:/staff/inbox?c=text:ID, ib-delivery:/staff/inbox?c=text:ID, ib-other:/staff/projects/ID, ib-rival:/staff/projects/ID, ib-sales:/staff/inbox?c=text:ID');
select test.ok('it opens there', (pg_temp.th('delivery', 'text:' || pg_temp.a('pj')) ->> 'c') = pg_temp.a('cleo'));
select test.ok('one opened it: read for the whole team', (select bool_and(read_at is not null) from app.alert where code = 'client_message' and body = 'Heron alert words'));
update app.alert set read_at = null where code = 'client_message' and body = 'Heron alert words';
select app.alert_seen(test.id('ib:other'), null, '/staff/projects/' || pg_temp.a('pj'));
select test.ok('also when they opened the project', (select bool_and(read_at is not null) from app.alert where code = 'client_message' and body = 'Heron alert words'));

-- ---- the clients a colleague may see are found in one query, by the same rule as one client
create function pg_temp.same(p_who text) returns text language plpgsql as $$
declare a text[]; b text[];
begin
  perform set_config('app.staff_id', pg_temp.a(p_who), true);
  select array_agg(distinct person order by person) into a from app._inbox_people();
  select array_agg(distinct k.id::text order by k.id::text) into b from app.client k where k.closed_at is null and app._inbox_sees(test.id('ib:' || p_who), k.id::text, null);
  return case when app.me() is distinct from test.id('ib:' || p_who) then 'who' when a is distinct from b then 'differs' else 'same' end;
end $$;
select test.eq('for every role', (select string_agg(w || ':' || pg_temp.same(w), ' ') from unnest(array['admin', 'sales', 'rival', 'delivery', 'other', 'finance']) w), 'admin:same sales:same rival:same delivery:same other:same finance:same');
select test.ok('the clients are not asked one by one', pg_get_functiondef('app._inbox_people()'::regprocedure) not like '%_inbox_sees(app.me()%');

-- ---- the website chat
insert into app.chat_conversation (id, name, email, status, created_at, last_message_at, last_visitor_at) values (test.id('ib:chat'), 'Cher Chat', 'ib-cher@example.test', 'waiting', now() - interval '20 minutes', now() - interval '5 minutes', now() - interval '5 minutes');
insert into app.chat_message (conversation_id, sender, body, at) values (test.id('ib:chat'), 'visitor', 'Heron in the chat?', now() - interval '6 minutes');
select test.eq('a chat is there for Admin and Sales', pg_temp.all_of('heron in the chat'), 'admin:Cher Chat|waits sales:Cher Chat|waits rival:Cher Chat|waits delivery: other:');
select pg_temp.act('rival', 'reply', 'chat:' || pg_temp.a('chat'), jsonb_build_object('channel', 'chat', 'id', pg_temp.a('chat'), 'body', 'Yes, heron.')) as r \gset
select test.eq('answered from the inbox', (:'r'::jsonb ->> 'ok') || (select status || (assigned_to = test.id('ib:rival')) from app.chat_conversation where id = test.id('ib:chat')), 'truehumantrue');

-- ---- take, give back and No answer needed do on the lead what Leads does; in a chat nothing waits
insert into app.lead (id, name, email, message, source, form, created_at) values (test.id('ib:d1'), 'Dora Heron', 'ib-dora@example.test', 'Heron done form', 'website', 'contact', now() - interval '3 hours');
select app.todo_open('lead_reply:' || pg_temp.a('d1'), 'lead_reply', 'Reply to Dora', 'sales', '/staff/leads/' || pg_temp.a('d1'), 1);
create function pg_temp.dora() returns text language sql as $$ select concat_ws(' ', l.status, case when l.owner_id is not null then 'owned' end, case when pg_temp.d('admin', 'staff_read', 'unanswered')::text like '%Dora Heron%' then 'unanswered' end,
  case when exists (select 1 from app.todo t where t.subject = 'lead_reply:' || l.id and t.done_at is null) then 'to do' end, case when exists (select 1 from app._agent_work('sales') w where w::text like '%' || l.id || '%') then 'agent' end, case when l.first_reply_at is not null then 'replied' end) from app.lead l where l.id = test.id('ib:d1') $$;
create function pg_temp.may(p_who text, p_c text) returns text language sql as $$ select (pg_temp.th(p_who, p_c) ->> 'can_take') || ' ' || (pg_temp.th(p_who, p_c) ->> 'can_done') $$;
select test.eq('it waits everywhere; Sales may take it, and finish it once it is theirs', pg_temp.dora() || ' / ' || pg_temp.may('sales', 'lead:' || pg_temp.a('d1')) || ' ' || pg_temp.act('sales', 'done', 'lead:' || pg_temp.a('d1')), 'new unanswered to do agent / true false You can read this conversation, not answer it.');
select pg_temp.act('sales', 'take', 'lead:' || pg_temp.a('d1'));
select test.eq('taken', pg_temp.dora() || ' / ' || pg_temp.may('sales', 'lead:' || pg_temp.a('d1')), 'new owned unanswered to do / true true');
select test.eq('a lead a colleague holds is refused in the words of Leads, and nothing changed', pg_temp.act('admin', 'take', 'lead:' || pg_temp.a('d1')) || (select (assigned_to = test.id('ib:sales'))::text from app.inbox_state where conv = 'lead:' || pg_temp.a('d1')), 'This lead is already claimed by a colleague.true');
select pg_temp.act('sales', 'done', 'lead:' || pg_temp.a('d1'));
select test.eq('No answer needed: no Unanswered, no To do, no agent, and it counts as no reply', pg_temp.dora() || (pg_temp.th('sales', 'lead:' || pg_temp.a('d1')) ->> 'waits'), 'contacted ownedfalse');
select pg_temp.act('sales', 'undone', 'lead:' || pg_temp.a('d1'));
select test.eq('and back', pg_temp.dora() || (pg_temp.th('sales', 'lead:' || pg_temp.a('d1')) ->> 'waits'), 'new owned unanswered to dotrue');
select pg_temp.act('sales', 'done', 'lead:' || pg_temp.a('d1'), jsonb_build_object('at', now() - interval '4 hours'));
select test.eq('not when it came after what they read', pg_temp.dora(), 'new owned unanswered to do');
select pg_temp.act('admin', 'done', 'lead:' || pg_temp.a('d1'));
select pg_temp.act('sales', 'release', 'lead:' || pg_temp.a('d1'));
select app.tick_minute();
select test.eq('given back, nobody is told that it waits', pg_temp.dora() || (select count(*) from app.alert where code = 'lead_unassigned' and url like '%' || pg_temp.a('d1')), 'contacted0');
insert into app.chat_conversation (id, name, token, status, human_requested_at, last_visitor_at, last_message_at) values (test.id('ib:cd'), 'Cedar Chat', repeat('c', 64), 'waiting', now() - interval '1 hour', now() - interval '1 hour', now() - interval '1 hour');
insert into app.chat_message (conversation_id, sender, body, at) values (test.id('ib:cd'), 'visitor', 'Heron cedar?', now() - interval '1 hour');
select app.reply_watch();
create function pg_temp.cedar() returns text language sql as $$ select concat_ws(' ', c.status, case when exists (select 1 from app.reply_event e where e.channel = 'chat' and e.ref = c.id::text and e.replied_at is null) then 'reminder' end, pg_temp.th('admin', 'chat:' || c.id) ->> 'waits') from app.chat_conversation c where c.id = test.id('ib:cd') $$;
select test.eq('a chat that waits', pg_temp.cedar(), 'waiting reminder true');
select pg_temp.act('sales', 'done', 'chat:' || pg_temp.a('cd'));
select test.eq('needs no answer: it waits nowhere', pg_temp.cedar(), 'closed false');
select pg_sleep(0.01), app.chat_visitor_message(repeat('c', 64), 'And what about Sunday?');
select test.eq('a later question waits again', pg_temp.cedar(), 'waiting reminder true');

-- ---- set aside: the bank and codes are for Admin; Sales has the list without their words, and passes a customer on, once
select pg_temp.mail('<hr6>', 'ib-bank@example.test', 'Heron bank statement', '{"why": "bank", "subject": "Heron 88 dollars came in", "name": "Heron Savings"}'), pg_temp.mail('<hr7>', 'ib-lost@example.test', 'Heron newsletter idea', '{"why": "pitch"}');
create function pg_temp.aside(p_who text) returns text language sql as $$ select string_agg(concat_ws('|', r ->> 'from', r ->> 'why', nullif(r ->> 'body', '')), ', ' order by r ->> 'why') from jsonb_array_elements(pg_temp.d(p_who, 'staff_read', 'mail_aside') -> 'rows') r where (r ->> 'id')::uuid in (select id from app.inbound_mail where message_id in ('<hr6>', '<hr7>')) $$;
create function pg_temp.customer(p_who text, p_id text) returns text language sql as $$ select pg_temp.say(p_who, 'staff_do', 'mail_customer', jsonb_build_object('id', (select id from app.inbound_mail where message_id = p_id))) $$;
select test.eq('only an Admin reads the bank in the inbox', pg_temp.all_of('heron bank'), 'admin:Heron Savings sales: rival: delivery: other:');
select test.eq('the list has the reasons, no words of the bank, and for Sales no address', pg_temp.aside('admin') || ' / ' || pg_temp.aside('sales'), 'ib-bank@example.test|bank, ib-lost@example.test|pitch|Heron newsletter idea (old words) / Only an Admin sees who|bank, i***@example.test|pitch|Heron newsletter idea (old words)');
select test.ok('nor the subject or the name of the bank for Sales', pg_temp.d('sales', 'staff_read', 'mail_aside')::text not like '%Heron 88 dollars%' and pg_temp.d('sales', 'staff_read', 'mail_aside')::text not like '%Heron Savings%' and pg_temp.d('admin', 'staff_read', 'mail_aside')::text like '%Heron 88 dollars%');
select test.eq('the other roles have no list and no button', pg_temp.say('delivery', 'staff_read', 'mail_aside') || pg_temp.customer('finance', '<hr7>'), 'Your role cannot do this.Your role cannot do this.');
select test.eq('the bank is no customer', pg_temp.customer('admin', '<hr6>'), 'Nobody can be answered at that address.');
select test.eq('This is a customer', pg_temp.customer('sales', '<hr7>')::jsonb ->> 'ok', 'true');
select test.eq('a lead with their words, in the pool and the inbox, and a second press is refused', (select status || message from app.lead where id::text = pg_temp.lead('<hr7>')) || ' ' || pg_temp.find('rival', 'heron newsletter idea') || ' ' || pg_temp.customer('sales', '<hr7>'), 'newHeron newsletter idea ib-lost|waits That email is with the team already.');

-- ---- a deleted account takes its emails and our answers with it
update app.project set status = 'delivered' where id = test.id('ib:pj');
update app.project set status = 'closed', closed_at = now() where id = test.id('ib:pj');
insert into app.client_delete_ask (token_sha256, client_id, expires_at) values (repeat('b7', 32), test.id('ib:cleo'), now() + interval '1 hour');
select app.client_delete_finish(repeat('b7', 32));
select test.eq('no email of theirs, no answer to them, no conversation', (select count(*) from app.inbound_mail where from_address = 'ib-cleo@example.test')::text || (select count(*) from app.lead_email_sent where lead_id like '%' || pg_temp.a('cleo')) || (select count(*) from app.lead where email = 'ib-cleo@example.test') || pg_temp.find('admin', 'cleo heron') || pg_temp.say('admin', 'staff_read', 'inbox', jsonb_build_object('what', 'thread', 'c', pg_temp.a('cleo'))), '000That conversation was not found.');

-- ---- slow pages and failed jobs
select test.eq('what is no page and no time is left out', app.page_time_add('[{"route":"/staff/heron","ms":9000},{"route":"/staff/heron","ms":9000},{"route":"/staff/heron","ms":9000},{"route":"/staff/heron","ms":9000},{"route":"/staff/heron","ms":9000},{"route":"x y","ms":1},{"route":"/staff/heron","ms":"1"}]'), 5);
update app.page_time set at = now() - interval '1 day' where route = '/staff/heron';
select app.slow_pages_tick()::text || app.slow_pages_tick() as r \gset
select test.eq('a slow page is told once a day, to Admin', :'r' || (select count(*) || max(role) || max(url) || max((title like '%/staff/heron 9.0 s (opened 5 times)%')::text) from app.todo where source = 'slow_pages' and done_at is null), '101admin/admin/healthtrue');
select app.heal_tick_report('[{"name":"heron_job","ok":false,"error":"x"}]', now() - interval '6 hours');
select test.ok('a job that failed stays visible until it ran well', (select not ok from app.heal_tick_run where job = 'heron_job') and exists (select 1 from app.heal_signals(now()) h where h::text like '%heron_job%'));
select app.heal_tick_report('[{"plan":["heal"]},{"name":"heal","ok":true}]');
select test.eq('one that is no longer in the plan is forgotten', (select count(*) from app.heal_tick_run where job = 'heron_job')::int, 0);

-- ---- a large inbox is kept in app.inbox_row: for everybody and every tab it says the same as one built from everything. All of it is rolled back
select coalesce(max(id), 0) as mark from test.results \gset
begin;
create function pg_temp.large_list(p_who text, p jsonb) returns jsonb language plpgsql as $$ begin return pg_temp.d(p_who, 'staff_read', 'inbox', p); exception when insufficient_privilege or raise_exception then return to_jsonb(sqlerrm); end $$;
create function pg_temp.large_same() returns text language plpgsql as $$
declare r record; a jsonb; b jsonb; n int := 0; v_was timestamptz := (select ticked_at from app.inbox_sync);
begin
  if not app._inbox_ready() then return 'not the large way'; end if;
  for r in select w, jsonb_build_object('what', 'list', 'tab', t, 'from', f, 'q', q) as p from unnest(array['admin', 'sales', 'rival', 'delivery', 'other', 'finance']) w, unnest(array['waiting', 'mine', 'link', 'all', 'aside']) t, unnest(array[0, 50]) f, unnest(array[null, 'large', 'e']) q where q is null or t = 'all' loop
    delete from app.inbox_links where true;
    a := pg_temp.large_list(r.w, r.p);
    update app.inbox_sync set ticked_at = null where one; b := pg_temp.large_list(r.w, r.p); update app.inbox_sync set ticked_at = v_was where one;
    if a is distinct from b then return r.w || ' ' || r.p || ' ' || coalesce((select x::text || ' / ' || y::text from jsonb_array_elements(a -> 'rows') with ordinality i(x, o) full join jsonb_array_elements(b -> 'rows') with ordinality j(y, o) using (o) where x is distinct from y order by o limit 1), (a - 'rows')::text || ' / ' || (b - 'rows')::text); end if;
    if jsonb_typeof(a) = 'object' and jsonb_array_length(a -> 'rows') > 0 then n := n + 1; end if;
  end loop;
  return case when n > 5 then 'same' else 'only ' || n || ' looks with rows' end;
end $$;
create function pg_temp.large_mail(n int, p_from int, p_at interval) returns void language sql as $$
  select app.inbox_mail_in(jsonb_build_object('message_id', '<large-' || n || '>', 'from', 'large' || p_from || '@example.test', 'to', 'hello@desk.example.test', 'subject', 'Large', 'body', 'Large words ' || n, 'words', 'Large words ' || n, 'received_at', now() - p_at, 'why', case when n % 7 = 0 then 'pitch' end)) $$;
-- no two at the same moment: then the newest one is not open to choice
create function pg_temp.large_spread() returns void language sql as $$
  update app.lead l set created_at = now() - x.o * interval '3 seconds' from (select i.id, row_number() over (order by i.id) as o from app.lead i where i.created_at = now()) x where x.id = l.id;
  update app.inbound_mail m set received_at = now() - x.o * interval '3 seconds' - interval '1 second' from (select i.id, row_number() over (order by i.id) as o from app.inbound_mail i where i.created_at = now()) x where x.id = m.id $$;
create function pg_temp.large_do(p_do text, p_c text) returns void language plpgsql as $$ begin perform pg_temp.d('admin', 'staff_do', 'inbox_do', jsonb_build_object('do', p_do, 'c', p_c)); exception when raise_exception then null; end $$;
create function pg_temp.large_top(p_tab text, n int) returns text language sql as $$ select pg_temp.large_list('admin', jsonb_build_object('what', 'list', 'tab', p_tab)) -> 'rows' -> n ->> 'c' $$;
create or replace function app._inbox_big() returns integer language sql immutable set search_path = pg_catalog as $$ select 0 $$;
update app.lead l set created_at = l.created_at - x.o * interval '1 millisecond' from (select i.id, row_number() over (order by i.id) as o from app.lead i) x where x.id = l.id;
select pg_temp.large_mail(n, n % 23, n * interval '40 minutes') from generate_series(1, 90) n;
select pg_temp.large_spread();
select app.inbox_minute();
select test.eq('a large inbox: as it is', pg_temp.large_same(), 'same');
select pg_temp.large_mail(91, 3, interval '1 second'), pg_temp.large_mail(92, 99, interval '2 seconds'), pg_temp.large_mail(98, 98, interval '3 seconds');
select pg_temp.large_spread();
select test.eq('what came in since the last minute is there at once', pg_temp.large_same(), 'same');
select pg_temp.large_do('done', pg_temp.large_top('waiting', 0)), pg_temp.large_do('take', pg_temp.large_top('waiting', 2)), pg_temp.large_do('take', pg_temp.large_top('all', 9));
select pg_temp.large_do('release', pg_temp.large_top('mine', 0));
select test.eq('what staff do too', pg_temp.large_same(), 'same');
update app.lead set name = 'Large renamed' where email = 'large5@example.test';
select app.inbox_minute();
select test.eq('and what changes on another page, within a minute', pg_temp.large_same(), 'same');
select test.eq('row by row', (select count(*) from ((select to_jsonb(r) - 'guess' from app.inbox_row r except all select to_jsonb(a) from app._inbox_all() a) union all (select to_jsonb(a) from app._inbox_all() a except all select to_jsonb(r) - 'guess' from app.inbox_row r)) q)::int, 0);
select app.inbox_forget('large4@example.test', null);
select test.eq('nothing is kept of somebody who is forgotten', (select count(*) from app.inbox_row where email = 'large4@example.test')::int, 0);
update app.inbox_sync set ticked_at = now() - interval '6 minutes' where one;
select pg_temp.large_mail(93, 97, interval '0');
select test.ok('the list does not stand still when the minute job does', not app._inbox_ready() and pg_temp.large_list('admin', '{"what": "list", "tab": "all", "q": "large97@example.test"}')::text like '%Large words 93%');
select coalesce(jsonb_agg(to_jsonb(r) order by r.id), '[]') as large from test.results r where r.id > :mark \gset
rollback;
select test.ok(r ->> 'name', (r ->> 'passed')::boolean, r ->> 'detail') from jsonb_array_elements(:'large'::jsonb) r;
select test.ok('the public reads none of what is kept', not (has_table_privilege('anon', 'app.inbox_row', 'select') or has_table_privilege('authenticated', 'app.inbox_row', 'select') or has_table_privilege('authenticated', 'app.inbox_links', 'select')));
