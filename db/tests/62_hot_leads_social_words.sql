-- 0158 (REQ-008, REQ-009): the lead lists start with the hottest open lead and say why; the social plan has written captions in
-- three formats.
select test.suite('hot leads and social words');
select test.mk_staff('hladm', 'admin') as adm \gset
select test.mk_staff('hlsal', 'sales') as sal \gset
insert into app.visitor_session (sid, visitor, first_at, last_at) values
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000157aa', now() - interval '5 days', now() - interval '5 days'), (gen_random_uuid(), '00000000-0000-4000-8000-0000000157aa', now() - interval '2 hours', now());
insert into app.lead (form, name, email, project_name, intent_score, intent_level, budget_band, services, launch_date, visitor, created_at, status) values
  ('contact', 'Hot', 'hl-hot@example.test', 'HL hot', 100, 'hot', '100k+', '{community-growth,token-launch-strategy}', (now() at time zone 'America/Toronto')::date + 10, '00000000-0000-4000-8000-0000000157aa', now() - interval '1 hour', 'new'),
  ('contact', 'Cold', 'hl-cold@example.test', 'HL cold', 0, 'cold', null, '{}', null, 'not-an-id', now(), 'new'),
  ('contact', 'Warm', 'hl-warm@example.test', 'HL warm', 45, 'warm', '10k-25k', '{community-growth}', (now() at time zone 'America/Toronto')::date + 400, null, now() - interval '3 hours', 'contacted'),
  ('contact', 'Won', 'hl-won@example.test', 'HL won', 100, 'hot', '100k+', '{}', null, null, now(), 'won');
create temp table hl as select x ->> 'project_name' as name, x ->> 'why' as why, n from jsonb_array_elements(app.door(:'sal', 'aal2', 'staff_read', 'leads', '{"limit":100}') -> 'rows') with ordinality r(x, n) where x ->> 'project_name' like 'HL %';
select test.eq('the hottest open lead is first, a cold new one later, a closed one last', (select string_agg(name, ', ' order by n) from hl), 'HL hot, HL warm, HL cold, HL won');
select test.eq('why it is hot, in words', (select why from hl where name = 'HL hot'), 'Budget $100k+, launch on ' || to_char((now() at time zone 'America/Toronto')::date + 10, 'FMMon FMDD') || ', 2 services, came back on another day');
select test.eq('a launch far away is no reason', (select why from hl where name = 'HL warm'), 'Budget $10k - $25k, 1 service');
select test.eq('a lead with no reason says nothing', (select why from hl where name = 'HL cold'), null::text);
select test.eq('the open pool has the same order', (select string_agg(x ->> 'project_name', ', ' order by n) from jsonb_array_elements(app.door(:'sal', 'aal2', 'staff_read', 'leads', '{"pool":true,"limit":100}') -> 'rows') with ordinality r(x, n) where x ->> 'project_name' like 'HL %'), 'HL hot, HL warm, HL cold');

select test.eq('every topic in Settings has its words', (select count(*) from jsonb_array_elements_text(app.setting('social.topics')) s where not exists (select 1 from app.social_topic t where t.active and t.pillar = s)), 0::bigint);
select test.eq('a caption fits every channel and opens one of our pages', (select count(*) from app.social_topic where length(caption) > 280 or path !~ '^/(playbooks|services|tools)'), 0::bigint);
select test.ok('a month is planned', app.social_plan_month(date '2028-03-01') > 0);
select test.eq('with photos, carousels and videos', (select string_agg(distinct format, ', ' order by format) from app.social_plan_post where month = date '2028-03-01'), 'carousel, photo, video');
select test.eq('and written captions on every channel', (select count(*) from app.social_plan_post where month = date '2028-03-01' and (caption like 'Draft for%' or path is null)), 0::bigint);
select test.eq('nothing is approved by itself', (select string_agg(distinct status, ',') from app.social_plan_post where month = date '2028-03-01'), 'draft');
update app.setting set value = '["Our own new topic"]' where key = 'social.topics';
select test.ok('a topic without words stays a draft for staff', app.social_compose(1, 'x', date '2028-04-01') ->> 'caption' like 'Draft for x: Our own new topic.%');
