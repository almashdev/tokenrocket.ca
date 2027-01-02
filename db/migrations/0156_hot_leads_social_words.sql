-- 0157_hot_leads_social_words (REQ-008, REQ-009): staff see the hottest open leads first with the reason, and the monthly
-- social plan has written captions in three formats. See docs/changes/0157_hot_leads_social_words.md.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

-- ------------------------------------------------------------------------------------------------ leads
-- The parts of the intent score (app.lead_intent) in words, as they were on the day the lead arrived.
create function app.lead_why(l app.lead) returns text language sql stable security definer set search_path = app, pg_temp as $$
  select nullif(upper(left(w, 1)) || substr(w, 2), '') from (select concat_ws(', ',
    (select 'budget ' || (b ->> 'label') from jsonb_array_elements(app.setting('form.budget_bands')) b where b ->> 'id' = l.budget_band and (b ->> 'score')::integer > 0 limit 1),
    case when l.launch_date - (l.created_at at time zone 'America/Toronto')::date between 0 and app.setting_int('intent.launch_soon_days', 60)
      then 'launch on ' || to_char(l.launch_date, 'FMMon FMDD') end,
    case cardinality(l.services) when 0 then null when 1 then '1 service' else cardinality(l.services) || ' services' end,
    case when (select count(distinct (v.first_at at time zone 'America/Toronto')::date) from app.visitor_session v
                where v.visitor = case when l.visitor ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then l.visitor::uuid end and v.first_at <= l.created_at) > 1
      then 'came back on another day' end) as w) x $$;
revoke all on function app.lead_why(app.lead) from public, anon, authenticated, service_role;

select pg_temp.patch_fn('app.lead_row(app.lead)'::regprocedure, $o$'intent_level', l.intent_level,$o$, $n$'intent_level', l.intent_level, 'why', app.lead_why(l),$n$);
-- hottest first; what is closed comes after everything that is open. Of a long list the new ones are always in it, so each can be claimed
select pg_temp.patch_fn('app.leads_list(jsonb)'::regprocedure, 'jsonb_agg(app.lead_row(l) order by l.created_at desc)',
  $n$jsonb_agg(app.lead_row(l) order by l.status in ('won', 'lost', 'spam'), l.intent_score desc, l.created_at desc, l.id)$n$);
select pg_temp.patch_fn('app.leads_list(jsonb)'::regprocedure, 'order by l.created_at desc limit',
  $n$order by l.status in ('won', 'lost', 'spam'), l.status <> 'new', l.intent_score desc, l.created_at desc, l.id limit$n$);

-- ------------------------------------------------------------------------------------------------ social
-- The words of each topic in Settings (social.topics): the caption, its format and the page it opens. Short enough for every
-- channel of the plan. A topic an Admin adds without words here stays a draft that staff write, in the three formats in turn.
insert into app.social_topic (pillar, format, caption, path, sort)
select x.pillar, x.format, x.caption, x.path, x.sort from (values
  ('A launch checklist most teams skip', 'carousel', 'Who answers questions on launch day? Who can pause the contract? Who posts when something breaks? Write the names down before the date is public. Our checklist goes step by step.', '/playbooks/token-launch-checklist', 1),
  ('What a security review catches before listing', 'photo', 'An audit goes better when the code is frozen, the tests run and the docs say what each function should do. Here is what to prepare before the auditors start.', '/playbooks/smart-contract-audit-preparation', 2),
  ('How we keep a community healthy without bots', 'video', 'A big member count says little. Look at who asks, who answers and who comes back next week. How to run a safe community, from the first channel to the first scam attempt.', '/playbooks/run-a-safe-crypto-community', 3),
  ('Reading on-chain data for a launch', 'carousel', 'Followers are easy to count and easy to buy. Pick numbers that anyone can check, write down where each one comes from, and read them every week. Our guide shows which ones.', '/playbooks/measure-a-crypto-campaign', 4),
  ('Why docs are part of the product', 'photo', 'If people need to ask in chat what the token is for, the document is not done. What a clear tokenomics document holds, section by section.', '/playbooks/tokenomics-document', 5),
  ('What a good token page says and does not say', 'carousel', 'Say what it does, who runs it and what the risks are. Leave out promises about value. The rules for crypto marketing differ by region: here they are side by side.', '/playbooks/crypto-marketing-rules-by-region', 6),
  ('A week of community growth, honestly', 'video', 'Monday: read every question. Midweek: one event with a clear point. Friday: what worked, what did not, what changes next week. That is how community work looks with us.', '/services/community-growth', 7),
  ('Questions to ask any web3 agency', 'photo', 'Who does the work? What happens when a number is missed? Can we check the report ourselves? Ask us too. The full list of questions is in our guide.', '/playbooks/vet-a-crypto-marketing-agency', 8)
) x (pillar, format, caption, path, sort)
where not exists (select 1 from app.social_topic t where t.pillar = x.pillar);

create or replace function app.social_compose(p_seed integer, p_channel text, p_month date) returns jsonb
language plpgsql stable security definer set search_path = app, pg_temp as $$
declare v_topics jsonb := coalesce(app.setting('social.topics'), '[]'::jsonb); v_n integer; v_i integer; v_t text; w app.social_topic;
begin
  v_n := jsonb_array_length(v_topics);
  if v_n = 0 then raise exception 'Add a topic to the social plan settings first.' using errcode = 'P0001'; end if;
  v_i := abs(p_seed) + extract(month from p_month)::integer;
  v_t := v_topics ->> (v_i % v_n);
  select * into w from app.social_topic t where t.active and t.pillar = v_t order by t.sort, t.id limit 1;
  if found then return jsonb_build_object('pillar', w.pillar, 'format', w.format, 'path', w.path, 'caption', w.caption); end if;
  return jsonb_build_object('pillar', left(v_t, 80), 'format', (array['photo', 'carousel', 'video'])[v_i % 3 + 1], 'path', null,
    'caption', 'Draft for ' || p_channel || ': ' || v_t || '. Staff write the final copy before approving; nothing posts until it is approved.');
end $$;

update app.schema_marker set version = 156, applied_at = now();
