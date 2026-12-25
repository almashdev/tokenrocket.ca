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
