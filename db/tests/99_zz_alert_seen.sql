-- 0089: two people of the team, one opens a waiting chat or a project, the numbers of both drop and it still waits for an answer;
-- an alert opened on one device is read on the other, for that person only.
select test.suite('alert seen');
select test.mk_staff('seenada', 'sales') as ada \gset
select test.mk_staff('seensam', 'sales') as sam \gset
create function pg_temp.bell(p_who uuid) returns integer language sql as $$ select (app.door(p_who, 'aal2', 'staff_read', 'alerts', '{"limit":1}') ->> 'unread')::integer $$;
create function pg_temp.desk(p_who uuid) returns integer language sql as $$ select (app.door(p_who, 'aal2', 'staff_read', 'live', '{}') ->> 'unread_alerts')::integer $$;
select pg_temp.bell(:'ada') as a0, pg_temp.bell(:'sam') as s0, app.chat_unread() as c0 \gset
select app.chat_open('{"vid":"11111111-2222-4333-8444-0000000089e1","page":"/"}') ->> 'token' as tok \gset
select app.chat_visitor_message(:'tok', 'May I speak with a person?');
select app.chat_handoff(:'tok', 'asked for a person');
select id as cid from app.chat_conversation where token = :'tok' \gset
select test.eq('it waits: an alert each', concat_ws(' ', app.chat_unread(), pg_temp.bell(:'ada'), pg_temp.bell(:'sam')), concat_ws(' ', :c0 + 1, :a0 + 1, :s0 + 1));
select app.door(:'ada', 'aal2', 'staff_read', 'chat_thread', jsonb_build_object('id', :'cid'));
select test.eq('Ada opens it: Sam''s number drops too', concat_ws(' ', app.chat_unread(), pg_temp.bell(:'ada'), pg_temp.bell(:'sam')), concat_ws(' ', :c0, :a0, :s0));
select test.eq('it still waits for an answer', (select concat_ws(' ', x ->> 'unread', x ->> 'needs_reply', x ->> 'status') from jsonb_array_elements(app.door(:'sam', 'aal2', 'staff_read', 'chat_inbox', '{}') -> 'chats') x where x ->> 'id' = :'cid'), '0 true waiting');
insert into app.alert (staff_id, code, tier, title, url) select x, c, 'normal', 'About a project', '/staff/projects/00000000-0000-4000-8000-0000000089aa' from unnest(array[:'ada', :'sam']::uuid[]) x, unnest(array['client_message', 'payment_received']) c;
select test.eq('two alerts each', concat_ws(' ', pg_temp.bell(:'ada'), pg_temp.bell(:'sam')), concat_ws(' ', :a0 + 2, :s0 + 2));
select app.alert_seen(:'ada', null, '/staff/projects/00000000-0000-4000-8000-0000000089aa');
select test.eq('Ada opens the project on her phone: read on her computer; for Sam the message is read, the payment is not', concat_ws(' ', pg_temp.bell(:'ada'), pg_temp.bell(:'sam')), concat_ws(' ', :a0, :s0 + 1));
select test.eq('Live now shows the same number as the menu', pg_temp.desk(:'sam'), pg_temp.bell(:'sam'));
insert into app.alert (staff_id, code, tier, title, url, created_at) select :'sam', 'test_89', 'normal', 'Old ' || g, '/staff/leads', now() - interval '1 year' from generate_series(1, 130) g;
select test.eq('the page lists every alert that counts', (select count(*) from jsonb_array_elements(app.door(:'sam', 'aal2', 'staff_read', 'alerts', '{"limit":100}') -> 'rows') x where x ->> 'read_at' is null)::integer, pg_temp.bell(:'sam'));
