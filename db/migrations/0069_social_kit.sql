-- 0069: The social calendar moves to the kit (almash REQ-008, REQ-078: "Don't rebuild a feature everywhere it has to
-- be used."). 0033 built it here; the same rules now live once in @almash/kit sql/social-plan.sql.tmpl (kit 0.43.1),
-- copied below unchanged, and TokenRocket only configures it: its settings (app.social_config, from social.channels and
-- social.posts_per_week), its topics in turn (app.social_compose, from social.topics), Sales' To do (app.social_after),
-- and who decided. Every row of app.social_post is copied to app.social_plan_post with its id and state (title and
-- planned_on become pillar and day, skipped becomes rejected); the migration stops if one is missing.
-- Backward compatible with the 0068 image: the door names social and social_decide (with 'action': save, approve,
-- skip, posted) and the tick's app.social_plan_sweep() keep their names and answer the same shape. 0033's
-- app.social_decide(jsonb) has the kit's name: it is replaced, and the door routes social_decide to app.social_act.
-- To drop one release later: table app.social_post (not read or written any more).

create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

-- 0033's function with the kit's name; the door reaches it through app.social_act below
drop function app.social_decide(jsonb);

-- from @almash/kit sql/social-plan.sql.tmpl (kit 0.43.0, almash REQ-008, REQ-078): the monthly social content plan with
-- an approval queue, built once for every brand. On and after the plan day the daily job writes next month's posts for
-- each channel (a pillar, a format, the caption with its hashtags, the time and the page it links to). Staff edit, write
-- again, approve or set aside each draft. Nothing is marked posted that was not approved first: a trigger holds the rule
-- for every writer. Apply after alerts.sql.tmpl (app.todo).
--
-- The brand configures it, never forks it. Five hooks keep the same signatures and are replaced in the brand's migration:
--   app.social_config()                     the brand's settings as jsonb (on, channels, per_channel, plan_day,
--                                           post_time, hashtags, hashtag_channels, video_channels, role, path)
--   app.social_compose(seed, channel, month) one post's words (pillar, format, caption, path). The default rotates over
--                                           the rows of app.social_topic, which the brand seeds in its own voice.
--   app.social_actor()                      the signed-in staff id (default none)
--   app.social_who(staff uuid)              the name shown beside a decision (default none)
--   app.social_after(event, p)              'ready' (month, count), 'decided' (id, do, month), 'cleared' (month): the
--                                           brand's To do, notice, live update and audit. The default writes and closes
--                                           one app.todo per month. Its jsonb answer is merged into social_generate's.
-- A replaced hook keeps the grants below (create or replace keeps them). A brand whose web app reaches the database only
-- through its door may revoke the lot from service_role, as its security test pins.
-- Calls: app.social_generate(p) and app.social_plan_job() (tick), app.social_plan(p) (staff read),
-- app.social_decide(p) (staff do: save, regenerate, approve, reject, posted, approve_all) and app.social_approvals()
-- (the hub's approvals feed: add it to app.internal_approvals and route 'social_post' in app.internal_approval_decide).

create table app.social_topic (
  id       bigint generated always as identity primary key,
  pillar   text not null check (length(pillar) between 3 and 80),
  format   text not null default 'photo' check (format in ('photo', 'carousel', 'video')),
  caption  text not null check (length(caption) between 10 and 2000),
  path     text check (path ~ '^(/[A-Za-z0-9/_?=&.-]*|https://[^ ]+)$' and length(path) <= 300),
  sort     integer not null default 0,
  active   boolean not null default true
);

create table app.social_plan_post (
  id          uuid primary key default gen_random_uuid(),
  month       date not null check (extract(day from month) = 1),
  channel     text not null check (channel ~ '^[a-z]{1,20}$'),
  day         date not null,
  post_time   time not null default '18:00',
  seed        integer not null default 0,
  pillar      text not null check (length(pillar) between 3 and 80),
  format      text not null check (format in ('photo', 'carousel', 'video')),
  caption     text not null check (length(caption) between 10 and 2200),
  path        text check (path ~ '^(/[A-Za-z0-9/_?=&.-]*|https://[^ ]+)$' and length(path) <= 300),
  status      text not null default 'draft' check (status in ('draft', 'approved', 'rejected', 'posted')),
  decided_by  uuid,
  decided_at  timestamptz,
  posted_at   timestamptz,
  posted_url  text check (posted_url ~ '^https://' and length(posted_url) <= 300),
  created_at  timestamptz not null default now(),
  unique (month, channel, day),
  check (date_trunc('month', day)::date = month)
);
create index social_plan_post_status on app.social_plan_post (status, day);
alter table app.social_topic enable row level security;
alter table app.social_plan_post enable row level security;
revoke all on app.social_topic, app.social_plan_post from public, anon, authenticated;
revoke all on sequence app.social_topic_id_seq from public, anon, authenticated;

-- nothing is marked posted that was not approved first, whoever writes the row
create function app.social_plan_guard() returns trigger language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  if new.status = 'posted' and old.status is distinct from 'posted' and old.status is distinct from 'approved' then
    raise exception 'Approve this post before it is marked as posted.' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger social_plan_guard before update on app.social_plan_post for each row execute function app.social_plan_guard();

-- ------------------------------------------------------------------ hooks (the brand replaces these, same signatures)
create function app.social_config() returns jsonb language sql stable set search_path = pg_catalog, pg_temp as $$
  select jsonb_build_object('on', true, 'channels', jsonb_build_array('instagram', 'facebook'), 'per_channel', 12, 'plan_day', 20,
    'post_time', '18:00', 'hashtags', '', 'hashtag_channels', jsonb_build_array('instagram', 'tiktok'), 'video_channels', jsonb_build_array('tiktok'),
    'role', 'admin', 'path', '/staff/social') $$;

create function app.social_actor() returns uuid language sql stable set search_path = pg_catalog, pg_temp as $$ select null::uuid $$;
create function app.social_who(p_staff uuid) returns text language sql stable set search_path = pg_catalog, pg_temp as $$ select null::text $$;

-- one post's words from a seed: the default rotates over the brand's topics; {month} and {year} name the plan month
create function app.social_compose(p_seed integer, p_channel text, p_month date) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp as $$
declare v_n integer; t record;
begin
  select count(*) into v_n from app.social_topic where active;
  if v_n = 0 then raise exception 'Add a social topic first.' using errcode = 'P0001'; end if;
  select * into t from app.social_topic where active order by sort, id offset (abs(p_seed) + extract(month from p_month)::integer) % v_n limit 1;
  return jsonb_build_object('pillar', t.pillar, 'format', t.format, 'path', t.path,
    'caption', replace(replace(t.caption, '{month}', to_char(p_month, 'FMMonth')), '{year}', to_char(p_month, 'YYYY')));
end $$;

create function app.social_after(p_event text, p jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare v_month date := (p ->> 'month')::date;
begin
  if p_event = 'ready' and not exists (select 1 from app.todo t where t.source = 'social:' || v_month and t.done_at is null) then
    insert into app.todo (title, due, priority, source)
    values ('Approve the social plan for ' || to_char(v_month, 'FMMonth YYYY') || ' (' || (p ->> 'count') || ' posts)', v_month - 3, 2, 'social:' || v_month);
  elsif p_event = 'cleared' then
    update app.todo set done_at = now() where source = 'social:' || v_month and done_at is null;
  end if;
  return '{}'::jsonb;
end $$;

-- ------------------------------------------------------------------ rules (the brand never replaces these)
-- the channel's rules on a composed post: video channels post video, hashtag channels end with the hashtags
create function app.social_dress(x jsonb, p_channel text, c jsonb) returns jsonb language plpgsql immutable set search_path = pg_catalog, pg_temp as $$
declare v_tags text := btrim(coalesce(c ->> 'hashtags', '')); v_cap text := btrim(x ->> 'caption');
begin
  if coalesce(c -> 'hashtag_channels', '[]'::jsonb) ? p_channel and v_tags <> '' and position(v_tags in v_cap) = 0 then v_cap := v_cap || E'\n\n' || left(v_tags, 300); end if;
  return jsonb_build_object('pillar', left(x ->> 'pillar', 80), 'path', nullif(x ->> 'path', ''), 'caption', left(v_cap, 2200),
    'format', case when coalesce(c -> 'video_channels', '[]'::jsonb) ? p_channel then 'video' else coalesce(x ->> 'format', 'photo') end);
end $$;

-- Writes one month's drafts for every channel that has none, spread evenly over the month. Without p.month it writes
-- next month, and only on or after the plan day.
create function app.social_generate(p jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare c jsonb := app.social_config(); v_today date := (now() at time zone 'America/Toronto')::date; v_month date;
  v_n integer := least(greatest(coalesce((c ->> 'per_channel')::integer, 12), 1), 31); v_days integer; v_time time; ch text; i integer; v_made integer := 0; x jsonb;
begin
  begin v_month := date_trunc('month', nullif(p ->> 'month', '')::date)::date;
  exception when others then raise exception 'Choose a month.' using errcode = 'P0001'; end;
  if v_month is null then
    if extract(day from v_today) < least(greatest(coalesce((c ->> 'plan_day')::integer, 20), 1), 28) then return jsonb_build_object('created', 0); end if;
    v_month := (date_trunc('month', v_today) + interval '1 month')::date;
  end if;
  if not coalesce((c ->> 'on')::boolean, true) then return jsonb_build_object('created', 0, 'month', v_month); end if;
  begin v_time := coalesce(c ->> 'post_time', '18:00')::time; exception when others then v_time := '18:00'; end;
  v_days := extract(day from (v_month + interval '1 month - 1 day'))::integer;
  for ch in select distinct btrim(lower(e)) from jsonb_array_elements_text(coalesce(c -> 'channels', '[]'::jsonb)) e where btrim(lower(e)) ~ '^[a-z]{1,20}$' loop
    continue when exists (select 1 from app.social_plan_post s where s.month = v_month and s.channel = ch);
    for i in 0 .. v_n - 1 loop
      x := app.social_dress(app.social_compose(i, ch, v_month), ch, c);
      insert into app.social_plan_post (month, channel, day, post_time, seed, pillar, format, caption, path)
      values (v_month, ch, v_month + least((i * v_days) / v_n, v_days - 1), v_time, i, x ->> 'pillar', x ->> 'format', x ->> 'caption', x ->> 'path')
      on conflict do nothing;
      if found then v_made := v_made + 1; end if;
    end loop;
  end loop;
  if v_made > 0 then
    return jsonb_build_object('created', v_made, 'month', v_month) || coalesce(app.social_after('ready', jsonb_build_object('month', v_month, 'count', v_made)), '{}'::jsonb);
  end if;
  return jsonb_build_object('created', 0, 'month', v_month);
end $$;

create function app.social_plan_job() returns jsonb language sql security definer set search_path = pg_catalog, pg_temp as $$ select app.social_generate('{}'::jsonb) $$;

-- the staff page: one month (asked, else the first with drafts, else the latest), its counts and format mix, its posts
create function app.social_plan(p jsonb) returns jsonb language plpgsql stable security definer set search_path = pg_catalog, pg_temp as $$
declare v_month date; v_now date := date_trunc('month', now() at time zone 'America/Toronto')::date;
begin
  begin v_month := date_trunc('month', nullif(p ->> 'month', '')::date)::date; exception when others then v_month := null; end;
  v_month := coalesce(v_month, (select min(s.month) from app.social_plan_post s where s.month >= v_now and s.status = 'draft'),
    (select max(s.month) from app.social_plan_post s), v_now);
  return jsonb_build_object('month', v_month,
    'months', (select coalesce(jsonb_agg(m order by m desc), '[]'::jsonb) from (select distinct s.month m from app.social_plan_post s) z),
    'counts', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) from (select s.status, count(*) n from app.social_plan_post s where s.month = v_month group by 1) z),
    'formats', (select coalesce(jsonb_object_agg(format, n), '{}'::jsonb) from (select s.format, count(*) n from app.social_plan_post s where s.month = v_month group by 1) z),
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'channel', s.channel, 'day', s.day, 'time', to_char(s.post_time, 'HH24:MI'), 'pillar', s.pillar,
        'theme', s.pillar, 'format', s.format, 'caption', s.caption, 'path', s.path, 'status', s.status, 'by', app.social_who(s.decided_by), 'decided_at', s.decided_at,
        'posted_at', s.posted_at, 'posted_url', s.posted_url) order by s.day, s.channel), '[]'::jsonb) from app.social_plan_post s where s.month = v_month));
end $$;

create function app.social_decide(p jsonb) returns jsonb language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare s app.social_plan_post; v_do text := coalesce(p ->> 'do', ''); x jsonb; v_seed integer; v_url text := nullif(btrim(coalesce(p ->> 'url', '')), ''); c jsonb;
begin
  begin select * into s from app.social_plan_post where id = (p ->> 'id')::uuid for update; exception when invalid_text_representation then s := null; end;
  if s.id is null then raise exception 'That post was not found.' using errcode = 'P0001'; end if;
  if v_do = 'save' then
    if s.status = 'posted' then raise exception 'This post is already out.' using errcode = 'P0001'; end if;
    if length(btrim(coalesce(p ->> 'caption', ''))) < 10 then raise exception 'Write the caption (at least a sentence).' using errcode = 'P0001'; end if;
    update app.social_plan_post set caption = left(btrim(p ->> 'caption'), 2200), status = 'draft', decided_by = null, decided_at = null where id = s.id;
  elsif v_do = 'regenerate' then
    if s.status not in ('draft', 'rejected') then raise exception 'Only a draft or a post set aside can be written again.' using errcode = 'P0001'; end if;
    c := app.social_config();
    -- the next seed whose words differ, so writing again always changes the post and keeps its day and channel
    for i in 1 .. 50 loop
      v_seed := s.seed + i;
      x := app.social_dress(app.social_compose(v_seed, s.channel, s.month), s.channel, c);
      exit when x ->> 'caption' is distinct from s.caption;
    end loop;
    update app.social_plan_post set seed = v_seed, pillar = x ->> 'pillar', format = x ->> 'format', caption = x ->> 'caption', path = x ->> 'path',
      status = 'draft', decided_by = null, decided_at = null where id = s.id;
  elsif v_do in ('approve', 'reject') then
    if s.status = 'posted' then raise exception 'This post is already out.' using errcode = 'P0001'; end if;
    update app.social_plan_post set status = case v_do when 'approve' then 'approved' else 'rejected' end, decided_by = app.social_actor(), decided_at = now() where id = s.id;
  elsif v_do = 'posted' then
    if s.status = 'posted' then raise exception 'This post is already marked as posted.' using errcode = 'P0001'; end if;
    if v_url is not null and (v_url !~ '^https://' or length(v_url) > 300) then raise exception 'Paste the full post address, starting with https://.' using errcode = 'P0001'; end if;
    update app.social_plan_post set status = 'posted', posted_at = now(), posted_url = v_url where id = s.id;
  elsif v_do = 'approve_all' then
    update app.social_plan_post set status = 'approved', decided_by = app.social_actor(), decided_at = now() where month = s.month and status = 'draft';
  else raise exception 'That action is not available.' using errcode = 'P0001';
  end if;
  perform app.social_after('decided', jsonb_build_object('id', s.id, 'do', v_do, 'month', s.month, 'channel', s.channel, 'day', s.day));
  if not exists (select 1 from app.social_plan_post x2 where x2.month = s.month and x2.status = 'draft') then
    perform app.social_after('cleared', jsonb_build_object('month', s.month));
  end if;
  return jsonb_build_object('id', s.id, 'do', v_do);
end $$;

-- the drafts as items of the hub's approvals feed (hub-bridge.sql.tmpl shape), decided in the hub as 'social_post:<id>'
create function app.social_approvals() returns jsonb language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select coalesce(jsonb_agg(x order by x ->> 'raised_at' desc), '[]'::jsonb) from (
    select jsonb_build_object('id', 'social_post:' || s.id, 'kind', 'social_post', 'title', initcap(s.channel) || ' post for ' || to_char(s.day, 'FMMon FMDD'),
             'detail', left(s.caption, 280), 'amount_cents', null, 'currency', null, 'money', false, 'decide', 'hub',
             'role', coalesce(app.social_config() ->> 'role', 'admin'), 'requested_by', 'Social plan',
             'url', coalesce(app.social_config() ->> 'path', '/staff/social') || '?month=' || s.month,
             'raised_at', s.created_at, 'due_at', (s.day + s.post_time) at time zone 'America/Toronto') x
      from app.social_plan_post s where s.status = 'draft' order by s.day limit 100) q $$;

revoke all on function app.social_plan_guard(), app.social_config(), app.social_actor(), app.social_who(uuid), app.social_compose(integer, text, date),
  app.social_after(text, jsonb), app.social_dress(jsonb, text, jsonb), app.social_generate(jsonb), app.social_plan_job(), app.social_plan(jsonb),
  app.social_decide(jsonb), app.social_approvals() from public, anon, authenticated;
grant select, insert, update on app.social_topic, app.social_plan_post to service_role;
grant usage on sequence app.social_topic_id_seq to service_role;
grant execute on function app.social_config(), app.social_actor(), app.social_who(uuid), app.social_compose(integer, text, date), app.social_after(text, jsonb), app.social_dress(jsonb, text, jsonb),
  app.social_generate(jsonb), app.social_plan_job(), app.social_plan(jsonb), app.social_decide(jsonb), app.social_approvals() to service_role;

-- ------------------------------------------------------------------ TokenRocket configures the kit
alter table app.social_plan_post add constraint social_plan_post_decided_by_fkey foreign key (decided_by) references app.staff (id) on delete set null;
create index social_plan_post_staff on app.social_plan_post (decided_by);

-- the settings of 0033: social.channels, and social.posts_per_week as a monthly count per channel (2 a week is 9 a month)
create or replace function app.social_config() returns jsonb language sql stable set search_path = app, pg_temp as $$
  select jsonb_build_object('on', true, 'channels', coalesce(app.setting('social.channels'), '[]'::jsonb),
    'per_channel', round(least(greatest(coalesce(app.setting_int('social.posts_per_week', 2), 2), 1), 5) * 52 / 12.0)::integer, 'plan_day', 20, 'post_time', '10:00',
    'hashtags', '', 'hashtag_channels', '[]'::jsonb, 'video_channels', '[]'::jsonb, 'role', 'sales', 'path', '/staff/social') $$;

create or replace function app.social_actor() returns uuid language sql stable set search_path = app, pg_temp as $$ select app.me() $$;
create or replace function app.social_who(p_staff uuid) returns text language sql stable set search_path = app, pg_temp as $$ select st.name from app.staff st where st.id = p_staff $$;

-- 0033's topics in turn (social.topics); each draft is a starting point the staff rewrite before approving
create or replace function app.social_compose(p_seed integer, p_channel text, p_month date) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare v_topics jsonb := coalesce(app.setting('social.topics'), '[]'::jsonb); v_n integer; v_t text;
begin
  v_n := jsonb_array_length(v_topics);
  if v_n = 0 then raise exception 'Add a topic to the social plan settings first.' using errcode = 'P0001'; end if;
  v_t := v_topics ->> ((abs(p_seed) + extract(month from p_month)::integer) % v_n);
  return jsonb_build_object('pillar', left(v_t, 80), 'format', 'photo', 'path', null,
    'caption', 'Draft for ' || p_channel || ': ' || v_t || '. Staff write the final copy before approving; nothing posts until it is approved.');
end $$;

-- Sales' To do of 0033, closed once no draft of the month is left
create or replace function app.social_after(p_event text, p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_month date := (p ->> 'month')::date;
begin
  if p_event = 'ready' then
    perform app.todo_open('social_plan:' || to_char(v_month, 'YYYY-MM'), 'social', 'Approve the social plan for ' || to_char(v_month, 'FMMonth YYYY'), 'sales', '/staff/social?month=' || v_month, 3);
  elsif p_event = 'cleared' then
    perform app.todo_done('social_plan:' || to_char(v_month, 'YYYY-MM'));
  end if;
  return '{}'::jsonb;
end $$;

-- every post of 0033, with its id and state; a title longer than the kit's pillar keeps its words at the top of the caption
insert into app.social_plan_post (id, month, channel, day, post_time, seed, pillar, format, caption, path, status, decided_by, decided_at, posted_at, created_at)
select id, date_trunc('month', planned_on)::date, channel, planned_on, '10:00', 0, left(title, 80), 'photo',
  left(case when length(title) > 80 or length(btrim(body)) < 10 then title || E'\n\n' || body else body end, 2200), null,
  case status when 'skipped' then 'rejected' else status end, approved_by, approved_at, posted_at, created_at
from app.social_post
on conflict do nothing;
do $$ begin
  if exists (select 1 from app.social_post o where not exists (select 1 from app.social_plan_post p where p.id = o.id and p.status = case o.status when 'skipped' then 'rejected' else o.status end)) then
    raise exception 'a social post of 0033 was not copied with its state';
  end if;
end $$;

-- the names of 0033 answer through the kit, with the same shape (each row also carries 0033's fields)
create or replace function app.social_plan_month(p_month date) returns integer language sql security definer set search_path = app, pg_temp as $$
  select coalesce((app.social_generate(jsonb_build_object('month', date_trunc('month', p_month)::date)) ->> 'created')::integer, 0) $$;
create or replace function app.social_plan_sweep() returns integer language sql security definer set search_path = app, pg_temp as $$
  select coalesce((app.social_plan_job() ->> 'created')::integer, 0) $$;
create or replace function app.social_list(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare v jsonb;
begin
  perform app.need_role('admin', 'sales');
  v := app.social_plan(p);
  return v || jsonb_build_object('rows', (select coalesce(jsonb_agg(r || jsonb_build_object('planned_on', r -> 'day', 'title', r -> 'pillar', 'body', r -> 'caption', 'approved_by', r -> 'by') order by o), '[]'::jsonb)
    from jsonb_array_elements(v -> 'rows') with ordinality e(r, o)));
end $$;
-- social_decide through the door: the kit's actions ('do') and 0033's ('action': save with title and body, approve, skip, posted)
create function app.social_act(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_do text := coalesce(nullif(p ->> 'do', ''), case p ->> 'action' when 'skip' then 'reject' else p ->> 'action' end); v_cap text := coalesce(p ->> 'caption', p ->> 'body');
begin
  perform app.need_role('admin', 'sales');
  if v_do = 'save' and nullif(btrim(coalesce(p ->> 'title', '')), '') is not null then
    perform app.social_decide(jsonb_build_object('id', p ->> 'id', 'do', 'save', 'caption', coalesce(v_cap, (select caption from app.social_plan_post where id = (p ->> 'id')::uuid))));
    update app.social_plan_post set pillar = left(btrim(p ->> 'title'), 80) where id = (p ->> 'id')::uuid and length(btrim(p ->> 'title')) >= 3;
    return jsonb_build_object('ok', true, 'id', p ->> 'id', 'do', 'save');
  end if;
  return jsonb_build_object('ok', true) || app.social_decide(jsonb_strip_nulls(jsonb_build_object('id', p ->> 'id', 'do', v_do, 'caption', v_cap, 'url', p ->> 'url')));
end $$;
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure,
  $o$    when 'staff_do:social_decide' then return app.social_decide(p);$o$,
  $n$    when 'staff_do:social_decide' then return app.social_act(p);$n$);

-- the hub's approvals feed reads the kit's drafts (decided as before through staff_do social_decide)
select pg_temp.patch_fn('app.internal_approvals()'::regprocedure,
  $old$    select jsonb_build_object('id', 'social_post:' || s.id, 'kind', 'social_post', 'title', initcap(s.channel) || ': ' || s.title,
             'detail', left(s.body, 280), 'amount_cents', null, 'currency', null, 'money', false, 'decide', 'hub', 'role', 'sales', 'requested_by', 'Content plan',
             'url', '/staff/social', 'raised_at', s.created_at, 'due_at', (s.planned_on::timestamp at time zone 'America/Toronto'))
      from app.social_post s where s.status = 'draft'$old$,
  $new$    select x from jsonb_array_elements(app.social_approvals()) x$new$);

-- the server reaches the plan only through the door and the tick's app.social_plan_sweep (db/tests/02_security.sql pins the list)
revoke all on app.social_topic, app.social_plan_post from service_role;
revoke all on sequence app.social_topic_id_seq from service_role;
revoke all on function app.social_plan_guard(), app.social_config(), app.social_actor(), app.social_who(uuid), app.social_compose(integer, text, date),
  app.social_after(text, jsonb), app.social_dress(jsonb, text, jsonb), app.social_generate(jsonb), app.social_plan_job(), app.social_plan(jsonb),
  app.social_decide(jsonb), app.social_approvals(), app.social_act(jsonb) from public, anon, authenticated, service_role;

update app.schema_marker set version = 69, applied_at = now();
