-- 0051 REQ-068: live chat through the kit template: the visitor opens a chat, the assistant hands over, staff take and answer through the door.
select test.suite('live chat');
select test.mk_staff('lcsal', 'sales') as sal \gset
select test.mk_staff('lcsal2', 'sales') as sal2 \gset
select app.chat_open('{"vid":"11111111-2222-4333-8444-555555555555","page":"/services?x=1","greeting":"Hello"}') ->> 'token' as tok \gset
select test.ok('a chat opens with its token, a number and the greeting, and the query string is cut from the page',
  :'tok' is not null and exists (select 1 from app.chat_conversation where token = :'tok' and page = '/services') and exists (select 1 from app.chat_message m join app.chat_conversation c on c.id = m.conversation_id where c.token = :'tok' and m.body = 'Hello'));
select app.chat_visitor_message(:'tok', 'How long does a launch take?');
select app.chat_handoff(:'tok', 'asked for a person');
select test.eq('the hand-over makes the chat wait for a person', (select status from app.chat_conversation where token = :'tok'), 'waiting');
select test.eq('and the visitor message raises one urgent alert for each active staff member', (select count(*) from app.alert where code = 'chat_waiting' and staff_id in (:'sal'::uuid, :'sal2'::uuid)), 2::bigint);
select test.eq('the inbox lists the waiting chat through the door', jsonb_array_length(app.door(:'sal', 'aal2', 'staff_read', 'chat_inbox', '{"status":"open"}') -> 'chats') >= 1, true);
select id as cid from app.chat_conversation where token = :'tok' \gset
select app.door(:'sal', 'aal2', 'staff_do', 'chat_do', jsonb_build_object('action', 'take', 'id', :'cid'));
select test.throws('another member cannot take a chat that is taken', format($$select app.door(%L, 'aal2', 'staff_do', 'chat_do', jsonb_build_object('action', 'take', 'id', %L))$$, :'sal2', :'cid'), '%Another team member%');
select app.door(:'sal', 'aal2', 'staff_do', 'chat_do', jsonb_build_object('action', 'reply', 'id', :'cid', 'body', 'About six weeks.'));
select test.ok('the visitor reads the staff reply', exists (select 1 from jsonb_array_elements(app.chat_poll(:'tok', 0) -> 'messages') m where m ->> 'body' = 'About six weeks.'));
select app.door(:'sal', 'aal2', 'staff_do', 'chat_do', jsonb_build_object('action', 'note', 'id', :'cid', 'body', 'Asked about price.'));
select test.ok('a staff note never reaches the visitor', not exists (select 1 from jsonb_array_elements(app.chat_poll(:'tok', 0) -> 'messages') m where m ->> 'body' = 'Asked about price.'));
select test.throws('a browser role cannot call the staff functions', $$set local role anon; select app.chat_staff_do('00000000-0000-0000-0000-000000000000', 'take', '{}')$$, '%permission denied%');
reset role;
update app.chat_conversation set status = 'ai', last_message_at = now() - interval '2 hours', visitor_seen_at = now() - interval '2 hours' where token = :'tok';
select app.job_chat_auto_close();
select test.eq('an idle chat the visitor left closes by itself', (select status || ':' || closed_reason from app.chat_conversation where token = :'tok'), 'closed:visitor_left');
