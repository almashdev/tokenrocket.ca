-- 0156: the lead feed says the person's words and the heat, the hottest lead is first, only Admin and Sales write to leads.
select test.suite('staff tools');
insert into app.staff (id, name, email, role, active) values ('00000000-0000-4000-8000-000000155001', 'Tess Admin', 'tess.155@example.test', 'admin', true), ('00000000-0000-4000-8000-000000155002', 'Sol Sales', 'sol.155@example.test', 'sales', true),
  ('00000000-0000-4000-8000-000000155003', 'Fay Finance', 'fay.155@example.test', 'finance', true), ('00000000-0000-4000-8000-000000155004', 'Del Delivery', 'del.155@example.test', 'delivery', true);
insert into app.lead (id, name, email, message, services, chain, launch_date, intent_score, created_at) values
  ('00000000-0000-4000-8000-0000001551a1', 'Hot and old', 'hot.155@example.test', E'  We launch\n\n in March.  ', '{}', null, null, 1000, now() - interval '90 days'),
  ('00000000-0000-4000-8000-0000001551a2', 'Cold and new', 'cold.155@example.test', ' ', array[(select slug from app.service order by sort, slug limit 1), 'made-up-work'], 'Solana', '2027-03-05', 1, now() + interval '1 minute'),
  ('00000000-0000-4000-8000-0000001551a3', 'Long', 'long.155@example.test', repeat('word ', 200), '{}', null, null, 2, now()),
  ('00000000-0000-4000-8000-0000001551a4', 'Empty', 'empty.155@example.test', null, '{}', null, null, 999, now());
insert into app.lead (name, email, status, intent_score) values ('Won', 'won.155@example.test', 'won', 1001);
insert into app.enquiry (id, number, lead_id, project_name, message, token_hash) values ('00000000-0000-4000-8000-0000001551e1', 'TR-T155', '00000000-0000-4000-8000-0000001551a1', 'Test', E'Please\nstart soon', 'hash-155');
create temp view feed as select x ->> 'id' as id, x from jsonb_array_elements(app.int_leads(200, 0)) x;
select test.eq('the feed says what they wrote, folded', (select x ->> 'message' from feed where id like '%1551a1'), 'We launch in March.');
select test.eq('without a message it says what they asked for', (select x ->> 'message' from feed where id like '%1551a2'), 'Asks about ' || (select title from app.service order by sort, slug limit 1) || ', made up work. Chain: Solana. Launch: March 5, 2027.');
select test.ok('a long message is cut at 500 characters', (select length(x ->> 'message') = 500 and x ->> 'message' like '%...' from feed where id like '%1551a3'));
select test.ok('nothing said is null, and the key is there', (select x ? 'message' and x ->> 'message' is null from feed where id like '%1551a4'));
select test.ok('the heat is the intent score, a whole number', (select x -> 'heat' = '1000'::jsonb from feed where id like '%1551a1'));
select test.ok('the feed of one person says the same', (select x ->> 'message' = 'We launch in March.' and x -> 'heat' = '1000'::jsonb from jsonb_array_elements(app.int_leads_for(200, 0, null, '00000000-0000-4000-8000-000000155002')) x where x ->> 'id' like '%1551a1'));
select test.eq('the order feed says the words of the enquiry', (select x ->> 'message' from jsonb_array_elements(app.int_orders(200, 0)) x where x ->> 'number' = 'TR-T155'), 'Please start soon');
-- the order, in the database: a cut list still holds the hot old lead
select test.eq('the hottest open lead is first, however old, and a won one is not', (select string_agg(x ->> 'name', ',') from jsonb_array_elements(app.door('00000000-0000-4000-8000-000000155001', 'aal2', 'staff_read', 'leads', '{"limit": 2}') -> 'rows') x), 'Hot and old,Empty');
select test.eq('the same for Sales in the pool', app.door('00000000-0000-4000-8000-000000155002', 'aal2', 'staff_read', 'leads', '{"limit": 1, "pool": true}') -> 'rows' -> 0 ->> 'name', 'Hot and old');
-- who writes to a lead
do $$
declare r record; w record;
begin
  for r in select * from (values ('Finance', '00000000-0000-4000-8000-000000155003'), ('Delivery', '00000000-0000-4000-8000-000000155004')) x(who, id) loop
    for w in select * from (values ('lead_claim', '{}'), ('lead_hold', '{}'), ('lead_release', '{}'), ('lead_status', '{"status": "contacted"}'), ('lead_note', '{"body": "A note"}'), ('lead_phone_ask', '{}'),
        ('lead_email', '{"subject": "Hello", "body": "Hello there", "html": "x", "text": "x"}')) y(name, p) loop
      perform test.throws(r.who || ' is refused ' || w.name, format('select app.door(%L, ''aal2'', ''staff_do'', %L, %L)', r.id, w.name, w.p::jsonb || '{"id": "00000000-0000-4000-8000-0000001551a1"}'), '%Your role cannot do this%');
    end loop;
    perform test.throws(r.who || ' does not assign a lead from the hub', format('select app.int_action(%L, %L, ''lead.assign'', ''{"id": "00000000-0000-4000-8000-0000001551a1"}'', %L)', 'k155' || r.who, r.id, jsonb_build_object('staff_id', r.id)), '%Your role cannot do this%');
  end loop;
end $$;
select test.throws('an Admin gives a lead to Sales or an Admin only', $$select app.int_action('k155a', '00000000-0000-4000-8000-000000155001', 'lead.assign', '{"id": "00000000-0000-4000-8000-0000001551a1"}', '{"staff_id": "00000000-0000-4000-8000-000000155003"}')$$, '%Choose an Admin or a Sales person%');
select test.lives('and to Sales it works', $$select app.int_action('k155b', '00000000-0000-4000-8000-000000155001', 'lead.assign', '{"id": "00000000-0000-4000-8000-0000001551a4"}', '{"staff_id": "00000000-0000-4000-8000-000000155002"}')$$);
select test.ok('nobody took the lead', (select owner_id is null from app.lead where id = '00000000-0000-4000-8000-0000001551a1'));
do $$
declare w record;
begin
  for w in select * from (values ('lead_claim', '{}'), ('lead_hold', '{}'), ('lead_note', '{"body": "A note"}'), ('lead_status', '{"status": "contacted"}'), ('lead_release', '{}')) y(name, p) loop
    perform test.lives('Sales may use ' || w.name, format('select app.door(''00000000-0000-4000-8000-000000155002'', ''aal2'', ''staff_do'', %L, %L)', w.name, w.p::jsonb || '{"id": "00000000-0000-4000-8000-0000001551a1"}'));
  end loop;
end $$;
-- who leaves Sales gives the leads back, and no longer reads the full email
select app.door('00000000-0000-4000-8000-000000155002', 'aal2', 'staff_do', 'lead_claim', '{"id": "00000000-0000-4000-8000-0000001551a1"}');
select app.door('00000000-0000-4000-8000-000000155002', 'aal2', 'staff_do', 'lead_hold', '{"id": "00000000-0000-4000-8000-0000001551a1"}');
select app.todo_open('lead_reply:00000000-0000-4000-8000-0000001551a1', 'lead_reply', 'Answer the lead', 'sales', '/staff/leads', 1);
update app.todo set assignee_id = '00000000-0000-4000-8000-000000155002' where subject = 'lead_reply:00000000-0000-4000-8000-0000001551a1';
update app.staff set role = 'finance' where id = '00000000-0000-4000-8000-000000155002';
select test.ok('their leads are in the pool again', (select owner_id is null and claimed_at is null and hold_until is null from app.lead where id = '00000000-0000-4000-8000-0000001551a1') and not exists (select 1 from app.lead where owner_id = '00000000-0000-4000-8000-000000155002'));
select test.ok('with the To do and the enquiry', (select assignee_id is null from app.todo where subject = 'lead_reply:00000000-0000-4000-8000-0000001551a1' and done_at is null) and (select assignee_id is null from app.enquiry where id = '00000000-0000-4000-8000-0000001551e1'));
select test.eq('the email is masked for them', app.door('00000000-0000-4000-8000-000000155002', 'aal2', 'staff_read', 'lead', '{"id": "00000000-0000-4000-8000-0000001551a1"}') ->> 'email', 'h***@example.test');
update app.staff set role = 'sales' where id = '00000000-0000-4000-8000-000000155002';
update app.lead set owner_id = '00000000-0000-4000-8000-000000155002', claimed_at = now() where id = '00000000-0000-4000-8000-0000001551a1';
select test.eq('a Sales person keeps theirs', app.leads_back(), 0);
select test.ok('the agents read that the hottest is first', (select count(*) > 0 and bool_and(about like '%hottest open one first%') from app.agent_tool where tool = 'leads'));
-- a waiting chat: the last three messages of one day, oldest first, in the To do the hub reads
insert into app.chat_conversation (id) values ('00000000-0000-4000-8000-0000001551c1');
insert into app.chat_message (conversation_id, sender, body, at) values ('00000000-0000-4000-8000-0000001551c1', 'visitor', 'Two days ago', now() - interval '2 days'), ('00000000-0000-4000-8000-0000001551c1', 'visitor', E'What does an\n audit cost?', now() - interval '4 minutes'),
  ('00000000-0000-4000-8000-0000001551c1', 'visitor', 'hello?', now() - interval '1 minute');
update app.reply_event set received_at = now() - interval '3 hours' where ref = '00000000-0000-4000-8000-0000001551c1';
select app.reply_watch();
create temp view waits as select t.detail from app.todo t join app.watch_open w on w.todo_id = t.id where w.key = 'chat:00000000-0000-4000-8000-0000001551c1';
select test.ok('"hello?" does not hide the question, and an old day stays out', (select detail like 'Waiting since %. They wrote: What does an audit cost? / hello?' from waits));
insert into app.chat_message (conversation_id, sender, body) values ('00000000-0000-4000-8000-0000001551c1', 'visitor', 'Anyone?'), ('00000000-0000-4000-8000-0000001551c1', 'visitor', 'Please answer');
select app.reply_watch();
select test.ok('three messages, no more', (select detail like '%They wrote: hello? / Anyone? / Please answer' from waits));
insert into app.chat_message (conversation_id, sender, body) values ('00000000-0000-4000-8000-0000001551c1', 'visitor', repeat('a', 400)), ('00000000-0000-4000-8000-0000001551c1', 'visitor', repeat('b', 400)), ('00000000-0000-4000-8000-0000001551c1', 'visitor', 'Newest: can you start on Monday?');
select app.reply_watch();
select test.ok('two long messages before it do not hide the newest', (select detail like '%They wrote: aaa%a... / bbb%b... / Newest: can you start on Monday?' from waits));
insert into app.chat_message (conversation_id, sender, body) values ('00000000-0000-4000-8000-0000001551c1', 'visitor', repeat('c', 400)), ('00000000-0000-4000-8000-0000001551c1', 'visitor', repeat('d', 400));
select app.reply_watch();
select test.ok('a long newest one is there too, each cut by itself', (select detail ~ 'They wrote: Newest: can you start on Monday\? / c{127}\.\.\. / d{127}\.\.\.$' from waits));
select test.ok('the new function is for the database only', not has_function_privilege('anon', 'app.asked_words(text,text[],text,date)', 'execute') and not has_function_privilege('authenticated', 'app.asked_words(text,text[],text,date)', 'execute'));
drop view feed; drop view waits;
delete from app.staff where id::text like '%00155003' or id::text like '%00155004';
