-- REQ-108: a customer's late chat message opens one To do; a staff reply closes it; a project message works the same way.
select test.suite('reply watch');
insert into app.chat_conversation (id, name, email) values (test.id('rw-conv'), 'Reply Visitor', 'rw@example.test');
insert into app.chat_message (conversation_id, sender, body, at) values (test.id('rw-conv'), 'visitor', 'Do you launch on Base?', now() - interval '15 minutes');
select test.eq('the late chat message opens a To do', app.reply_watch(), 1);
select test.eq('a second watch opens none', app.reply_watch(), 0);
insert into app.chat_message (conversation_id, sender, body, meta) values (test.id('rw-conv'), 'system', 'Handed to staff', '{"staff_only": true}');
select test.ok('a system note is not a reply', (select replied_at is null from app.reply_event where ref = test.id('rw-conv')::text));
insert into app.chat_message (conversation_id, sender, body) values (test.id('rw-conv'), 'staff', 'Yes, we do.');
select test.eq('a staff reply closes it as a person', (select replied_by from app.reply_event where ref = test.id('rw-conv')::text), 'person');
-- an automatic answer, then "Talk to a person" (0100)
insert into app.chat_conversation (id, token, name, status) values (test.id('rw-ask'), 'rw-ask-token', 'Asking Visitor', 'ai');
insert into app.chat_message (conversation_id, sender, body, at) values (test.id('rw-ask'), 'visitor', 'What does a launch cost?', now() - interval '3 minutes'), (test.id('rw-ask'), 'ai', 'See our prices.', now() - interval '2 minutes');
select test.eq('an automatic answer closes it', (select replied_by from app.reply_event where ref = test.id('rw-ask')::text), 'assistant');
select test.eq('the visitor asks for a person', app.chat_handoff('rw-ask-token', 'asked') ->> 'ok', 'true');
select test.ok('the chat waits again, from the moment of the tap', (select replied_at is null and received_at > now() - interval '1 minute' from app.reply_event where ref = test.id('rw-ask')::text));
select test.ok('and it is on the list the role agents read once its time is over', exists (select 1 from app.reply_unanswered(now() + interval '11 minutes') where ref = test.id('rw-ask')::text));
select test.eq('the matrix shows the chat row', (select x ->> 'label' from jsonb_array_elements(app.reply_channel_matrix()) x where x ->> 'channel' = 'chat'), 'Live chat');
select test.eq('the matrix shows the project row', (select x ->> 'label' from jsonb_array_elements(app.reply_channel_matrix()) x where x ->> 'channel' = 'project'), 'Project messages');

-- project messages: the client writes, staff answer in the same table
insert into app.lead (form, name, email, project_name) values ('contact', 'Rw Client', 'rwc@example.test', 'Rw Project');
insert into app.client (id, email, name, lead_id, activated_at) select test.id('rw-c'), 'rwc@example.test', 'Rw Client', id, now() from app.lead where email = 'rwc@example.test';
insert into app.enquiry (number, lead_id, project_name, token_hash) select 'TR-9108', id, 'Rw Project', repeat('d', 64) from app.lead where email = 'rwc@example.test';
insert into app.proposal (id, enquiry_id, client_id, deposit_pct, status) select test.id('rw-pr'), id, test.id('rw-c'), 50, 'accepted' from app.enquiry where number = 'TR-9108';
insert into app.project (id, number, proposal_id, enquiry_id, client_id, status, project_name, currency)
  select test.id('rw-pj'), 'TR-9108', test.id('rw-pr'), id, test.id('rw-c'), 'live', 'Rw Project', 'usd' from app.enquiry where number = 'TR-9108';
insert into app.project_message (project_id, author, body, at) values (test.id('rw-pj'), 'client', 'When is the next milestone?', now() - interval '20 minutes');
select test.eq('a late project message opens a To do', app.reply_watch(), 1);
insert into app.project_message (project_id, author, body) values (test.id('rw-pj'), 'staff', 'Friday.');
select test.eq('a staff reply closes it', (select replied_by from app.reply_event where channel = 'project' and ref = test.id('rw-pj')::text), 'person');
-- 0121: who waits is chased until somebody answers. All times are a fixed afternoon in Toronto.
\set at '2027-03-10 14:00-05'
insert into app.staff (id, email, name, role, active) values (test.id('rw-d'), 'rw-d@example.test', 'Dana Delivery', 'delivery', true) on conflict do nothing;
update app.project set delivery_id = test.id('rw-d') where id = test.id('rw-pj');
insert into app.project_message (project_id, author, body, at) values (test.id('rw-pj'), 'client', 'Can we move the launch?', :'at'::timestamptz - interval '20 minutes');
create function pg_temp.rw(p_like text) returns bigint language sql as $$ select count(*) from app.alert where staff_id = test.id('rw-d') and code = p_like $$;
create function pg_temp.open(p_key text) returns app.todo language sql as $$ select t from app.todo t where t.source = 'watch:reply_unanswered:' || p_key and t.done_at is null $$;
select app.reply_watch(:'at'::timestamptz);
select test.ok('the To do opens the project and is on the name of its delivery lead', (t).assignee_id = test.id('rw-d') and (t).role = 'delivery' and (t).url = '/staff/projects/' || test.id('rw-pj') and (t).title like 'The client of TR-9108 waits%')
  from (select pg_temp.open('project:' || test.id('rw-pj')) t) x;
select test.eq('one alert', pg_temp.rw('project_unanswered'), 1::bigint);
select app.reply_watch(:'at'::timestamptz + interval '1 hour');
select test.eq('an hour later nothing more', pg_temp.rw('project_unanswered'), 1::bigint);
select app.reply_watch(:'at'::timestamptz + interval '4 hours 5 minutes');
select test.eq('after 4 hours it comes back', pg_temp.rw('project_unanswered'), 2::bigint);
select app.reply_watch(:'at'::timestamptz + interval '9 hours');
select test.eq('not at night', pg_temp.rw('project_unanswered'), 2::bigint);
select app.reply_watch(:'at'::timestamptz + interval '30 days');
select test.eq('and still after 30 days', pg_temp.rw('project_unanswered'), 3::bigint);
update app.todo set done_at = :'at'::timestamptz + interval '30 days' where source = 'watch:reply_unanswered:project:' || test.id('rw-pj');
select app.reply_watch(:'at'::timestamptz + interval '30 days 5 hours');
select test.eq('ticked off: quiet for a day', pg_temp.rw('project_unanswered'), 3::bigint);
select app.reply_watch(:'at'::timestamptz + interval '31 days 1 hour');
select test.ok('no answer a day later: once more', (pg_temp.open('project:' || test.id('rw-pj') || ':again')).title like 'Still no answer: %');
insert into app.project_message (project_id, author, body, at) values (test.id('rw-pj'), 'staff', 'Yes.', :'at'::timestamptz + interval '32 days');
select app.reply_watch(:'at'::timestamptz + interval '32 days 1 hour');
select test.ok('answered: every To do about it closes by itself', not exists (select 1 from app.todo where source like 'watch:reply_unanswered:project:%' and done_at is null and source like '%' || test.id('rw-pj') || '%'));
-- a chat the visitor left: with an email it is still answered, without one there is nobody to answer
insert into app.chat_conversation (id, name, email, status, closed_at, closed_reason) values (test.id('rw-left'), 'Left', 'rw-left@example.test', 'closed', :'at', 'follow_up'), (test.id('rw-gone'), 'Gone', null, 'closed', :'at', 'visitor_left');
insert into app.chat_message (conversation_id, sender, body, at) select id, 'visitor', 'Hello, do you do quests?', :'at'::timestamptz - interval '1 hour' from app.chat_conversation where id in (test.id('rw-left'), test.id('rw-gone'));
select app.reply_watch(:'at'::timestamptz);
select test.ok('the one with an email waits, for Sales', (pg_temp.open('chat:' || test.id('rw-left'))).role = 'sales' and (pg_temp.open('chat:' || test.id('rw-left'))).detail like '%goes to their email. They wrote: Hello, do you do quests?');
select test.ok('the one without is not chased', pg_temp.open('chat:' || test.id('rw-gone')) is null);
select test.ok('the hand-off asks for an email, not a phone number', exists (select 1 from app.chat_message where conversation_id = test.id('rw-ask') and body like '%leave your email%' and body not ilike '%phone%'));

-- 0121: an email that is late, and one nobody can take
insert into app.notification_outbox (id, to_address, subject, html, body_text, category, code, created_at) values
  (test.id('ob-late'), 'ob@example.test', 'Sign today', 'x', 'x', 'transactional', 'proposal_start_near', now() - interval '13 hours'),
  (test.id('ob-time'), 'ob@example.test', 'Sign today', 'x', 'x', 'transactional', 'proposal_start_near', now() - interval '2 hours'),
  (test.id('ob-old'), 'ob@example.test', 'Receipt', 'x', 'x', 'transactional', 'payment_receipt', now() - interval '20 hours');
select app.outbox_due(200) as due \gset
select test.ok('"Sign today" from yesterday is not sent, and says why', (select status = 'suppressed' and last_error like 'Too late to send%' from app.notification_outbox where id = test.id('ob-late')) and position(test.id('ob-late')::text in :'due') = 0);
select test.ok('one in time and a receipt still go', position(test.id('ob-time')::text in :'due') > 0 and position(test.id('ob-old')::text in :'due') > 0);
select app.outbox_result(jsonb_build_array(jsonb_build_object('id', test.id('ob-old'), 'status', 'held', 'reason', 'Amazon SES is switched off.')));
select test.ok('held mail stays queued and tells the Admins why', exists (select 1 from app.heal_signals() s where s.fingerprint = 'queue:outbox_held' and s.detail like '%Reason: Held: Amazon SES is switched off.%'));
select app.outbox_result(jsonb_build_array(jsonb_build_object('id', test.id('ob-old'), 'status', 'sent', 'provider', 'ses', 'messageId', 'm')));
select test.ok('sent: the signal is gone', not exists (select 1 from app.heal_signals() s where s.fingerprint = 'queue:outbox_held'));
insert into app.email_job (id, code, to_address, category, data, dedupe_key, created_at) values
  (test.id('ej-late'), 'client_sign_in_link', 'ob@example.test', 'account', '{}', 'ej-late', now() - interval '16 minutes'), (test.id('ej-time'), 'client_sign_in_link', 'ob@example.test', 'account', '{}', 'ej-time', now());
select test.eq('a sign-in link that waited to be written is not sent once it is nearly over', app.email_enqueue(test.id('ej-late'), 'Sign in', 'x', 'x') ->> 'reason', 'too_late');
select test.eq('a fresh one is', app.email_enqueue(test.id('ej-time'), 'Sign in', 'x', 'x') ->> 'ok', 'true');
