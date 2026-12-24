-- 0075 (REQ-112, REQ-103): the company in the customer lookup, a chat that waits, a new academy section. The kit's own SQL tests
-- (33, 34, 36, 37) check each rule in full; these check that they hold on this business's tables.
select test.suite('kit 0.50');
insert into app.staff (id, email, name, role) values ('00000000-0000-4000-8000-0000005000a1', 'k50-sales@example.test', 'Kia Sales', 'sales'), ('00000000-0000-4000-8000-0000005000a2', 'k50-done@example.test', 'Kia Done', 'delivery');

-- the client's company in the lookup
insert into app.lead (id, name, email) values ('00000000-0000-4000-8000-000000500011', 'Cora Firm', 'k50-cora@example.test');
select test.eq('no client yet: no company', app.int_customer('00000000-0000-4000-8000-000000500011') ->> 'company', null);
insert into app.client (email, name, company, lead_id) values ('k50-cora@example.test', 'Cora Firm', ' Cora Labs ', '00000000-0000-4000-8000-000000500011');
select test.eq('the company of the client account', app.int_customer('00000000-0000-4000-8000-000000500011') ->> 'company', 'Cora Labs');

-- a chat that waits
select app.chat_open('{"vid": "00000000-0000-4000-8000-0000005000e1", "page": "/"}') ->> 'token' as tok \gset
select app.chat_contact(:'tok', '{"name": "K50 Visitor"}');
select app.chat_handoff(:'tok', 'asked for a person');
select test.eq('a waiting chat takes known facts only', (select concat_ws(' ', r ->> 'ai', r ->> 'facts_only') from app.chat_visitor_message(:'tok', 'What services do you offer?') r), 'false true');
select test.eq('any other automatic reply is dropped', app.chat_ai_reply(:'tok', '{"body": "Not kept."}') ->> 'dropped', 'true');
select test.ok('the known answer is kept', app.chat_ai_reply(:'tok', '{"body": "We run launch strategy.", "facts_only": true}') ->> 'id' is not null);
select test.eq('and the chat still waits', (select status from app.chat_conversation where token = :'tok'), 'waiting');
select test.ok('no person has answered in the reply watch', exists (select 1 from app.reply_event e join app.chat_conversation c on e.ref = c.id::text where e.channel = 'chat' and c.token = :'tok' and e.replied_at is null));
select app.chat_visitor_message(:'tok', 'ok thanks');
select test.eq('a bare thanks does not hide the question before it', (select c ->> 'needs_reply' from jsonb_array_elements(app.chat_inbox('00000000-0000-4000-8000-0000005000a1', '{}') -> 'chats') c where c ->> 'name' = 'K50 Visitor'), 'true');

-- a new academy section does not lock a person who had finished
do $$
declare s uuid := '00000000-0000-4000-8000-0000005000a2'; v_got text; v_old boolean := (select gate from app.learn_setting);
begin
  insert into app.academy_attempt (staff_id, section_id, correct, total, score_bps, passed)
    select distinct s, ps.section_id, 5, 5, 10000, true from app.academy_path p join app.academy_path_section ps on ps.path_code = p.code where 'delivery' = any (p.roles);
  perform test.ok('delivery has an academy path', found);
  update app.learn_setting set gate = true;
  perform test.eq('finished: the portal is open', app.learn_gate(s) ->> 'blocked', 'false');
  begin   -- the real academy comes back after this check
    perform app.learn_seed(jsonb_build_object('academy', jsonb_build_object(
      'paths', '[{"code": "k50", "title": "K50", "roles": ["delivery"], "sections": ["k50-new"]}]'::jsonb,
      'sections', jsonb_build_array(jsonb_build_object('slug', 'k50-new', 'title', 'New', 'lessons', '[]'::jsonb, 'questions',
        (select jsonb_agg(jsonb_build_object('prompt', 'Question ' || i, 'options', '["Right", "Wrong"]'::jsonb, 'answer', 0)) from generate_series(1, 5) i))))));
    v_got := concat_ws(' ', app.learn_gate(s) ->> 'blocked', (select count(*) from app.academy_excused where staff_id = s));
    raise exception 'undo' using errcode = 'U0001';
  exception when sqlstate 'U0001' then null;
  end;
  perform test.eq('a new section keeps it open', v_got, 'false 1');
  update app.learn_setting set gate = v_old;
end $$;

delete from app.client where email = 'k50-cora@example.test';
delete from app.lead where id = '00000000-0000-4000-8000-000000500011';
update app.staff set active = false where email like 'k50-%';
