-- REQ-150 (0141): each new email is raised once, at its moment, to the right person, and not when it is switched off, suppressed or refused.
select test.suite('emails and leads');
insert into app.staff (id, email, name, role, owner) values (test.id('el-adm'), 'el-adm@example.test', 'El Admin', 'admin', false), (test.id('el-a'), 'el-a@example.test', 'El Sales', 'sales', false),
  (test.id('el-b'), 'el-b@example.test', 'Ell Sales', 'sales', false), (test.id('el-d'), 'el-d@example.test', 'El Delivery', 'delivery', false);
create function pg_temp.noon() returns timestamptz language sql as $$ select ((now() at time zone 'America/Toronto')::date + time '12:00') at time zone 'America/Toronto' $$;
create function pg_temp.mails(p_code text, p_to text) returns bigint language sql as $$ select count(*) from app.email_job where code = p_code and to_address = p_to $$;
create function pg_temp.say(p_who text, p_call text, p_name text, p jsonb) returns text language plpgsql as $$
begin return coalesce(app.door(test.id(p_who), 'aal2', p_call, p_name, p) ->> 'note', 'done'); exception when others then return sqlerrm; end $$;
create function pg_temp.token(p_code text, p_to text) returns text language sql as $$ select data ->> 'token' from app.email_job where code = p_code and to_address = p_to order by created_at desc limit 1 $$;

-- an email left in the chat
insert into app.chat_conversation (id, token, name) values (test.id('el-c1'), 'el-chat-1', null), (test.id('el-c2'), 'el-chat-2', null);
select app.chat_contact('el-chat-1', '{"name":"Buy now at evil.example","email":"El-Chat@example.test"}'), app.chat_contact('el-chat-1', '{"email":"el-chat@example.test"}'), app.chat_contact('el-chat-2', '{"email":"el-chat@example.test"}');
select test.eq('an email left in the chat is confirmed once a day', pg_temp.mails('chat_received', 'el-chat@example.test'), 1::bigint);
select test.ok('the words a visitor typed are not in it', (select data::text not like '%evil%' from app.email_job where code = 'chat_received' and to_address = 'el-chat@example.test'));
select app.chat_contact('el-chat-1', '{"email":"el-chat2@example.test"}'), app.chat_contact('el-chat-1', '{"email":"el-chat3@example.test"}');
select test.eq('one chat writes to two addresses at most', pg_temp.mails('chat_received', 'el-chat2@example.test') || '|' || pg_temp.mails('chat_received', 'el-chat3@example.test'), '1|0');
insert into app.email_suppression (address, reason) values ('el-dead@example.test', 'bounce');
select app.chat_contact('el-chat-2', '{"email":"el-dead@example.test"}'), app.chat_contact('el-chat-2', '{"email":"el-a@example.test"}'), app.chat_contact('el-chat-2', '{"phone":"+15550100777"}');
select test.eq('a dead address, a colleague and a phone number get none', pg_temp.mails('chat_received', 'el-dead@example.test') + pg_temp.mails('chat_received', 'el-a@example.test'), 0::bigint);

-- a game code
insert into app.game_play (token, visitor, prize) values ('el-game-1', 'el-v1', '5% off'), ('el-game-2', 'el-v2', '5% off');
select app.game_claim('{"token":"el-game-1","name":"Gil","email":"el-game@example.test","consent_marketing":true}', 'el-g1') ->> 'code' as code \gset
select test.eq('the code goes to the player, with its last day', (select (data ->> 'code') || '|' || ((data ->> 'valid_until')::timestamptz > now() + interval '20 days')::text from app.email_job where code = 'game_code' and to_address = 'el-game@example.test'), :'code' || '|true');
select app.game_claim('{"token":"el-game-1","name":"Gil","email":"el-game@example.test"}', 'el-g1'), app.game_claim('{"token":"el-game-2","name":"Gus","email":"el-game2@example.test"}', 'el-g2');
select test.eq('a code is sent once', pg_temp.mails('game_code', 'el-game@example.test'), 1::bigint);

-- the marketing emails: agreed, our address filled in, the switch on
update app.game_play set claimed_at = now() - interval '28 days', valid_until = pg_temp.noon() + interval '2 days' where token in ('el-game-1', 'el-game-2');
select value::text as addr from app.setting where key = 'brand.mailing_address' \gset
update app.setting set value = '""' where key = 'brand.mailing_address';
select app.offers_run(pg_temp.noon());
select test.eq('no marketing email while our mailing address is empty', pg_temp.mails('game_code_ending', 'el-game@example.test'), 0::bigint);
update app.setting set value = '"1 Test Street"' where key = 'brand.mailing_address';
update app.greeting_settings set enabled = false where id; select app.offers_run(pg_temp.noon());
select test.eq('none while the switch is off', pg_temp.mails('game_code_ending', 'el-game@example.test'), 0::bigint);
update app.greeting_settings set enabled = true where id; select app.offers_run(pg_temp.noon() - interval '9 hours');
select test.eq('none at night', pg_temp.mails('game_code_ending', 'el-game@example.test'), 0::bigint);
select app.offers_run(pg_temp.noon()), app.offers_run(pg_temp.noon());
select test.eq('a code that ends soon is told once, and only to who agreed', pg_temp.mails('game_code_ending', 'el-game@example.test') || '|' || pg_temp.mails('game_code_ending', 'el-game2@example.test'), '1|0');

-- the notes to an address somebody typed: 30 a day in all, chat and game together
delete from app.rate_limit_hits where true;
insert into app.chat_conversation (token) select 'el-many-' || n from generate_series(1, 20) n; insert into app.game_play (token, visitor, prize) select 'el-gm-' || n, 'el-gm' || n, '5% off' from generate_series(1, 20) n;
select app.chat_contact('el-many-' || n, jsonb_build_object('email', 'el-many-' || n || '@example.test')), app.game_claim(jsonb_build_object('token', 'el-gm-' || n, 'name', 'Gm', 'email', 'el-gm-' || n || '@example.test'), 'el-gm' || n) from generate_series(1, 20) n;
select test.eq('30 a day in all, so the day''s email limit is left for clients', (select count(*) from app.email_job where code in ('chat_received', 'game_code') and to_address ~ '^el-(many|gm)-'), 30::bigint);

-- a saved enquiry
insert into app.enquiry_draft (email, data, token_hash, created_at) values ('el-d1@example.test', '{"name":"Dee","project_name":"Dune"}', repeat('a1', 32), pg_temp.noon() - interval '25 hours'), ('el-d2@example.test', '{}', repeat('a2', 32), pg_temp.noon() - interval '3 hours'),
  ('el-d3@example.test', '{}', repeat('a3', 32), pg_temp.noon() - interval '9 days'), ('el-d4@example.test', '{}', repeat('a4', 32), pg_temp.noon() - interval '25 hours'), ('el-dead@example.test', '{}', repeat('a5', 32), pg_temp.noon() - interval '25 hours');
insert into app.lead (name, email, created_at) values ('Wrote', 'el-d4@example.test', pg_temp.noon() - interval '2 hours');
select app.enquiry_remind(pg_temp.noon() - interval '9 hours');
select test.eq('nobody is reminded at night', pg_temp.mails('enquiry_unfinished', 'el-d1@example.test'), 0::bigint);
select app.enquiry_remind(pg_temp.noon()), app.enquiry_remind(pg_temp.noon() + interval '1 hour');
select test.eq('a saved enquiry is brought back once', pg_temp.mails('enquiry_unfinished', 'el-d1@example.test'), 1::bigint);
select test.eq('not too early, not days late, not after they wrote, not to a dead address', (select count(*) from app.email_job where code = 'enquiry_unfinished' and to_address in ('el-d2@example.test', 'el-d3@example.test', 'el-d4@example.test', 'el-dead@example.test')), 0::bigint);
select test.eq('its link opens the saved answers', app.draft_read(pg_temp.token('enquiry_unfinished', 'el-d1@example.test')) ->> 'project_name', 'Dune');
update app.setting set value = '0' where key = 'form.remind_hours';
insert into app.enquiry_draft (email, data, token_hash, created_at) values ('el-d5@example.test', '{}', repeat('a6', 32), pg_temp.noon() - interval '25 hours');
select app.enquiry_remind(pg_temp.noon());
select test.eq('0 hours turns it off', pg_temp.mails('enquiry_unfinished', 'el-d5@example.test'), 0::bigint);

-- the link to finish, sent by a person
insert into app.lead (id, name, email, source, status) values (test.id('el-u'), 'Una', 'el-u@example.test', 'unfinished_form', 'new');
select test.eq('an unfinished form is claimed before anybody writes', pg_temp.say('el-a', 'staff_do', 'lead_finish_link', jsonb_build_object('id', test.id('el-u'))), 'Claim this lead first.');
update app.lead set owner_id = test.id('el-a'), claimed_at = now() where id = test.id('el-u');
select test.eq('Delivery does not write to leads', pg_temp.say('el-d', 'staff_do', 'lead_finish_link', jsonb_build_object('id', test.id('el-u'))), 'That lead was not found.');
select test.eq('the person who holds it sends the link', pg_temp.say('el-a', 'staff_do', 'lead_finish_link', jsonb_build_object('id', test.id('el-u'))), 'Sent. They can finish the form from the link.');
select test.ok('a second press sends nothing', pg_temp.say('el-a', 'staff_do', 'lead_finish_link', jsonb_build_object('id', test.id('el-u'))) like 'They got this link already%' and pg_temp.mails('enquiry_finish', 'el-u@example.test') = 1);
select test.eq('the link opens the form with their address', app.draft_read(pg_temp.token('enquiry_finish', 'el-u@example.test')) ->> 'email', 'el-u@example.test');

-- a question about an enquiry, and a no
insert into app.lead (id, name, email, project_name, owner_id, claimed_at) values (test.id('el-q'), 'Quinn Ask', 'el-q@example.test', 'Quartz', test.id('el-a'), now());
insert into app.enquiry (id, number, lead_id, project_name, token_hash) values (test.id('el-qe'), 'TR-9951', test.id('el-q'), 'Quartz', app.sha(repeat('b1', 32)));
select test.eq('a colleague does not answer it', pg_temp.say('el-b', 'staff_do', 'enquiry_answer', jsonb_build_object('id', test.id('el-q'), 'do', 'ask', 'body', 'Which chain do you use?')), 'That lead was not found.');
select test.ok('a question needs words', pg_temp.say('el-a', 'staff_do', 'enquiry_answer', jsonb_build_object('id', test.id('el-q'), 'do', 'ask', 'body', 'Eh?')) like 'Write your question%');
select pg_temp.say('el-a', 'staff_do', 'enquiry_answer', jsonb_build_object('id', test.id('el-q'), 'do', 'ask', 'body', 'Which chain do you use?')), pg_temp.say('el-a', 'staff_do', 'enquiry_answer', jsonb_build_object('id', test.id('el-q'), 'do', 'ask', 'body', 'Which chain do you use?'));
select test.eq('the question is sent once and the enquiry is in review', pg_temp.mails('enquiry_needs_info', 'el-q@example.test') || '|' || (select e.status || '|' || l.status from app.enquiry e join app.lead l on l.id = e.lead_id where e.id = test.id('el-qe')), '1|reviewing|contacted');
select test.eq('the link in the email and the first link both show the question', (app.my_request(pg_temp.token('enquiry_needs_info', 'el-q@example.test')) ->> 'question') || '|' || (app.my_request(repeat('b1', 32)) ->> 'question'), 'Which chain do you use?|Which chain do you use?');
select test.ok('another link shows nothing', app.my_request(repeat('b2', 32)) is null);
select test.throws('a wrong link cannot answer', format($$select app.my_request_answer(%L, 'Base', 'el-r1')$$, repeat('b2', 32)), '%does not work%');
select app.my_request_answer(pg_temp.token('enquiry_needs_info', 'el-q@example.test'), 'We launch on Base.', 'el-r1');
select test.throws('an answer is taken once', format($$select app.my_request_answer(%L, 'Again', 'el-r1')$$, repeat('b1', 32)), '%your answer already%');
select test.eq('the answer is on the lead, and only its owner is told', (select string_agg(body, '') from app.lead_note where lead_id = test.id('el-q') and body like 'They answered%') || '|' || (select string_agg(s.name, ',') from app.alert a join app.staff s on s.id = a.staff_id where a.code = 'lead_answered' and a.url = '/staff/leads/' || test.id('el-q')), 'They answered our question: We launch on Base.|El Sales');
select test.eq('one To do reads it', (select count(*) from app.todo where subject = 'lead_again:' || test.id('el-q') and done_at is null), 1::bigint);
insert into app.proposal (id, enquiry_id, deposit_pct, status) values (test.id('el-qp'), test.id('el-qe'), 50, 'sent');
select test.ok('no "no" while a proposal is out', pg_temp.say('el-a', 'staff_do', 'enquiry_answer', jsonb_build_object('id', test.id('el-q'), 'do', 'decline', 'body', 'We do not run trading groups.')) like 'A proposal is out%');
update app.proposal set status = 'withdrawn' where id = test.id('el-qp');
select test.eq('a declined enquiry is told why', pg_temp.say('el-a', 'staff_do', 'enquiry_answer', jsonb_build_object('id', test.id('el-q'), 'do', 'decline', 'body', 'We do not run trading groups.')), 'Sent, and the lead is closed.');
select test.eq('once, and the lead and its enquiry are closed', pg_temp.mails('enquiry_declined', 'el-q@example.test') || '|' || pg_temp.say('el-a', 'staff_do', 'enquiry_answer', jsonb_build_object('id', test.id('el-q'), 'do', 'decline', 'body', 'We do not run trading groups.')) || '|' || (select e.status || '|' || l.status from app.enquiry e join app.lead l on l.id = e.lead_id where e.id = test.id('el-qe')), '1|This lead is closed.|lost|lost');

-- leads gone quiet
insert into app.lead (id, name, email, project_name, owner_id, status, last_contact_at, created_at) values
  (test.id('el-s1'), 'Sol', 'el-s1@example.test', 'Solar', test.id('el-a'), 'contacted', now() - interval '6 days', now() - interval '9 days'), (test.id('el-s2'), 'Sia', 'el-s2@example.test', 'Silk', test.id('el-b'), 'contacted', now() - interval '6 days', now() - interval '9 days'),
  (test.id('el-s3'), 'Stu', 'el-s3@example.test', 'Stone', test.id('el-a'), 'contacted', now() - interval '1 day', now() - interval '9 days'), (test.id('el-s4'), 'Stop', 'el-s4@example.test', 'Stop', test.id('el-a'), 'contacted', now() - interval '6 days', now() - interval '9 days');
insert into app.email_suppression (address, reason) values ('el-s4@example.test', 'unsubscribe');
select test.eq('Gone quiet holds my leads we wrote to days ago, not who unsubscribed', (select string_agg(x ->> 'project_name', ',') from jsonb_array_elements(app.door(test.id('el-a'), 'aal2', 'staff_read', 'leads_quiet', '{}') -> 'rows') x), 'Solar');
select test.eq('an Admin sees those of everybody', (select count(*) from jsonb_array_elements(app.door(test.id('el-adm'), 'aal2', 'staff_read', 'leads_quiet', '{}') -> 'rows') x where x ->> 'email' in ('el-s1@example.test', 'el-s2@example.test')), 2::bigint);
select test.eq('reading the list sends nothing', pg_temp.mails('lead_follow_up', 'el-s1@example.test'), 0::bigint);
select test.eq('only a ticked lead of mine is written to', pg_temp.say('el-a', 'staff_do', 'leads_follow_up', jsonb_build_object('ids', concat_ws(',', test.id('el-s1'), test.id('el-s2'), test.id('el-s3'), test.id('el-s4')))), '1 email sent.');
update app.lead set last_contact_at = now() - interval '9 days' where id = test.id('el-s1');
select test.ok('once for each lead', pg_temp.say('el-a', 'staff_do', 'leads_follow_up', jsonb_build_object('ids', test.id('el-s1')::text)) like 'None of these%' and pg_temp.mails('lead_follow_up', 'el-s1@example.test') = 1 and pg_temp.mails('lead_follow_up', 'el-s2@example.test') = 0);

-- they wrote to us since
insert into app.lead (id, name, email, project_name, owner_id, status, last_contact_at, created_at, visitor) select test.id(k), k, k || '@example.test', k, test.id('el-a'), 'contacted', now() - interval '6 days', now() - interval '9 days', test.id(k || 'v')::text from unnest(array['el-y1', 'el-y2', 'el-y3', 'el-y4', 'el-y5']) k;
insert into app.chat_conversation (email, last_visitor_at) values ('El-Y1@example.test', now() - interval '2 days');
insert into app.chat_conversation (visitor_id, last_visitor_at) values (test.id('el-y2v'), now() - interval '2 days');
insert into app.lead_note (lead_id, body, at) values (test.id('el-y3'), 'Sent again with a new message: hello', now() - interval '2 days');
insert into app.enquiry_draft (email, data, token_hash, created_at) values ('el-y4@example.test', '{}', repeat('a7', 32), now() - interval '2 days');
select test.eq('who wrote in the chat, sent the form again or saved one since is not in Gone quiet', (select string_agg(x ->> 'project_name', ',') from jsonb_array_elements(app.door(test.id('el-a'), 'aal2', 'staff_read', 'leads_quiet', '{}') -> 'rows') x where x ->> 'email' like 'el-y%'), 'el-y5');

-- the Sales agent leaves a lead alone who got the Gone quiet email
insert into app.enquiry (number, lead_id, project_name, token_hash) select 'TR-998' || right(k, 1), id, k, app.sha(k) from (select id, name as k from app.lead where id in (test.id('el-y4'), test.id('el-y5'))) q;
update app.lead set owner_id = null, followed_up_at = case when id = test.id('el-y5') then now() end where id in (test.id('el-y4'), test.id('el-y5'));
create function pg_temp.agent_recs() returns text language sql as $$ select coalesce(string_agg(detail, ' '), '') from app._agent_work('sales') where source = 'routine' $$;
select (pg_get_functiondef('app._agent_work(text)'::regprocedure)) as agent_def \gset
select replace(:'agent_def', '>= 9 as day_on', '>= 0 as day_on') as agent_day \gset
:agent_day;
select test.ok('the agent follows up the one and not the other', pg_temp.agent_recs() like '%TR-9984%' and pg_temp.agent_recs() not like '%TR-9985%');
:agent_def;

-- an enquiry nobody takes
update app.lead set hold_until = now() + interval '30 days' where owner_id is null;   -- those of the tests before are not in this one
insert into app.lead (id, name, email, source, unassigned_alerted_at, created_at) select test.id(k), k, k || '@example.test', s, pg_temp.noon() - interval '31 minutes', pg_temp.noon() - make_interval(mins => m)
  from (values ('el-w1', 'website', 50), ('el-w2', 'website', 41), ('el-w3', 'game', 41), ('el-w4', 'website', 41)) v(k, s, m);
insert into app.enquiry (number, lead_id, project_name, token_hash) values ('TR-9971', test.id('el-w1'), 'Wax', repeat('e1', 32)), ('TR-9972', test.id('el-w2'), 'Web', repeat('e2', 32));
create function pg_temp.waits() returns text language sql as $$ select count(*) || ': ' || coalesce(max(title) filter (where read_at is null), '') from app.alert where staff_id = test.id('el-a') and code = 'lead_unassigned' $$;
select count(*) as n0 from app.alert where staff_id = test.id('el-a') and code = 'lead_unassigned' \gset
select app.lead_alerts(pg_temp.noon() - interval '5 minutes');
select test.eq('not told again before the time in Settings', pg_temp.waits(), :'n0' || ': ' || coalesce((select max(title) from app.alert where staff_id = test.id('el-a') and code = 'lead_unassigned' and read_at is null), ''));
select app.lead_alerts(pg_temp.noon()), app.lead_alerts(pg_temp.noon() + interval '1 minute');
select test.eq('two that wait are one alert; a game and a lead without an enquiry are not in it', pg_temp.waits(), (:n0 + 1) || ': 2 enquiries wait for an owner');
update app.lead set owner_id = test.id('el-b'), claimed_at = now() where id = test.id('el-w1');
select app.lead_alerts(pg_temp.noon() + interval '40 minutes');
select test.eq('the second wait is longer', pg_temp.waits(), (:n0 + 1) || ': 2 enquiries wait for an owner');
select app.lead_alerts(pg_temp.noon() + interval '61 minutes');
select test.eq('then it comes back, for the one that still waits', pg_temp.waits(), (:n0 + 2) || ': Still waiting for an owner');
select app.lead_alerts(pg_temp.noon() + interval '11 hours');
select test.eq('not at night', pg_temp.waits(), (:n0 + 2) || ': Still waiting for an owner');
select app.lead_alerts(pg_temp.noon() + interval '4 hours'), app.lead_alerts(pg_temp.noon() + interval '8 hours'), app.lead_alerts(pg_temp.noon() + interval '1 day'), app.lead_alerts(pg_temp.noon() + interval '2 days');
select test.eq('three times at most', pg_temp.waits(), (:n0 + 3) || ': Still waiting for an owner');
update app.lead set owner_id = test.id('el-a'), claimed_at = now() where id = test.id('el-w2');
select pg_temp.say('el-a', 'staff_do', 'lead_release', jsonb_build_object('id', test.id('el-w2')));
select test.ok('a lead given back starts again', (select unassigned_times = 0 and unassigned_last_at is null and unassigned_alerted_at is null from app.lead where id = test.id('el-w2')));

-- a hot lead
update app.setting set value = '60' where key = 'intent.hot_at';
select (app.capture_enquiry(jsonb_build_object('name', 'Hot Hal', 'email', 'el-hot@example.test', 'project_name', 'Helios', 'stage', 'live', 'budget_band', '100k+', 'launch_date', current_date + 20), 'el-hot') ->> 'lead_id') as hot \gset
select test.eq('a hot enquiry is urgent, and told once', (select string_agg(code || '/' || tier, ',') from app.alert where staff_id = test.id('el-a') and url = '/staff/leads/' || :'hot'), 'lead_hot/urgent');
select (app.capture_enquiry('{"name":"Cold Cal","email":"el-cold@example.test","project_name":"Coral","stage":"idea","budget_band":"10k-25k"}', 'el-cold') ->> 'lead_id') as cold \gset
select test.eq('an ordinary one is not', (select string_agg(code, ',') from app.alert where staff_id = test.id('el-a') and url = '/staff/leads/' || :'cold'), 'lead_new');
insert into app.lead (id, name, email, project_name, visitor, owner_id, status, created_at) values (test.id('el-h'), 'Back', 'el-h@example.test', 'Borealis', test.id('el-vis')::text, test.id('el-a'), 'contacted', now() - interval '3 days');
insert into app.visitor_session (sid, visitor, first_at, last_at, score, level) values (test.id('el-sid'), test.id('el-vis'), now() - interval '5 minutes', now(), 80, 'hot');
select app.lead_alerts(now()), app.lead_alerts(now() + interval '1 minute');
select test.eq('a lead back on the site and hot alerts its owner once', (select string_agg(s.name || ': ' || a.title, ',') from app.alert a join app.staff s on s.id = a.staff_id where a.url = '/staff/leads/' || test.id('el-h')), 'El Sales: Borealis is back on the site');

-- the price of a change
insert into app.lead (id, name, email) values (test.id('el-cl'), 'Cleo', 'el-client@example.test');
insert into app.client (id, email, name, activated_at) values (test.id('el-cc'), 'el-client@example.test', 'Cleo Client', now());
insert into app.enquiry (id, number, lead_id, project_name, token_hash, status) values (test.id('el-ce'), 'TR-9952', test.id('el-cl'), 'Comet', repeat('c1', 32), 'won');
insert into app.proposal (id, enquiry_id, client_id, deposit_pct, status, currency) values (test.id('el-cp'), test.id('el-ce'), test.id('el-cc'), 50, 'accepted', 'usd');
insert into app.project (id, number, proposal_id, enquiry_id, client_id, status, project_name, currency) values (test.id('el-pj'), 'TR-9952', test.id('el-cp'), test.id('el-ce'), test.id('el-cc'), 'live', 'Comet', 'usd');
select app.door(test.id('el-a'), 'aal2', 'staff_do', 'change_quote', jsonb_build_object('project_id', test.id('el-pj'), 'body', 'Add a second AMA', 'amount', '150')) ->> 'id' as chg \gset
select app.door(test.id('el-a'), 'aal2', 'staff_do', 'change_quote', jsonb_build_object('project_id', test.id('el-pj'), 'body', 'Told by voice', 'amount', '90', 'tell', 'false')) ->> 'id' as quiet \gset
select test.eq('a price holds 14 days; one saved without an email has no last day', (select answer_by - (now() at time zone 'America/Toronto')::date from app.scope_change where id = :'chg') || '|' || (select answer_by is null from app.scope_change where id = :'quiet'), '14|true');
select app.change_answers(pg_temp.noon() + interval '5 days');
select test.eq('no reminder too early', pg_temp.mails('scope_change_reminder', 'el-client@example.test'), 0::bigint);
select app.change_answers(pg_temp.noon() + interval '11 days'), app.change_answers(pg_temp.noon() + interval '12 days');
select test.eq('one reminder before it closes', pg_temp.mails('scope_change_reminder', 'el-client@example.test'), 1::bigint);
select app.change_answers(pg_temp.noon() + interval '14 days');
select test.eq('the last day still counts', (select status from app.scope_change where id = :'chg'), 'quoted');
select app.change_answers(pg_temp.noon() + interval '15 days'), app.change_answers(pg_temp.noon() + interval '16 days');
select test.eq('then it closes, the client is told once and Sales has one To do', (select status from app.scope_change where id = :'chg') || '|' || pg_temp.mails('scope_change_expired', 'el-client@example.test') || '|' || (select count(*) from app.todo where subject = 'change_expired:' || :'chg' and done_at is null), 'expired|1|1');
select test.eq('the one nobody told about stays', (select status from app.scope_change where id = :'quiet'), 'quoted');
select test.throws('a closed price is not accepted', format($$select app.client_post(%L, '{"kind":"change_answer","id":"%s","accept":true,"amount_cents":15000}')$$, test.id('el-cc'), :'chg'), '%not waiting for your answer%');
select test.ok('a big cut of a closed price still needs an Admin', pg_temp.say('el-a', 'staff_do', 'change_quote', jsonb_build_object('id', :'chg', 'amount', '10')) like '%Admin%');
select app.door(test.id('el-a'), 'aal2', 'staff_do', 'change_quote', jsonb_build_object('id', :'chg', 'amount', '140'));
select test.eq('priced again it waits again and the To do is done', (select status || '|' || (reminded_at is null) from app.scope_change where id = :'chg') || '|' || (select count(*) from app.todo where subject = 'change_expired:' || :'chg' and done_at is null), 'quoted|true|0');

-- the next project
insert into app.client (id, email, name) values (test.id('el-nc'), 'el-next@example.test', 'Nia Next'), (test.id('el-oc'), 'el-old@example.test', 'Olu Old'), (test.id('el-xc'), 'el-nocon@example.test', 'Xan None');
insert into app.contact_consent (email, brand_id, channel, status, basis) values ('el-next@example.test', 'tokenrocket', 'email', 'granted', 'express'), ('el-old@example.test', 'tokenrocket', 'email', 'granted', 'express');
insert into app.enquiry (id, number, lead_id, project_name, token_hash, status) select test.id('el-ne' || n), 'TR-996' || n, test.id('el-cl'), 'Nova', repeat('d' || n, 32), 'won' from generate_series(1, 3) n;
insert into app.proposal (id, enquiry_id, client_id, deposit_pct, status) select test.id('el-np' || n), test.id('el-ne' || n), test.id(c), 50, 'accepted' from (values (1, 'el-nc'), (2, 'el-oc'), (3, 'el-xc')) v(n, c);
insert into app.project (id, number, proposal_id, enquiry_id, client_id, status, project_name, currency, delivered_at) select test.id('el-nj' || n), 'TR-996' || n, test.id('el-np' || n), test.id('el-ne' || n), test.id(c), 'delivered', 'Nova', 'usd', pg_temp.noon() - d
  from (values (1, 'el-nc', interval '61 days'), (2, 'el-oc', interval '200 days'), (3, 'el-xc', interval '61 days')) v(n, c, d);
select app.offers_run(pg_temp.noon()), app.offers_run(pg_temp.noon() + interval '1 day');
select test.eq('a client is asked about the next project once; not long after, and not without consent', pg_temp.mails('client_next_project', 'el-next@example.test') || '|' || pg_temp.mails('client_next_project', 'el-old@example.test') || '|' || pg_temp.mails('client_next_project', 'el-nocon@example.test'), '1|0|0');
select test.ok('both offers are marketing, so the unsubscribe rules hold', (select bool_and(category = 'marketing') from app.email_job where code in ('game_code_ending', 'client_next_project')));
update app.setting set value = :'addr'::jsonb where key = 'brand.mailing_address';
update app.setting set value = '24' where key = 'form.remind_hours';
update app.staff set active = false where id in (test.id('el-adm'), test.id('el-a'), test.id('el-b'), test.id('el-d'));
