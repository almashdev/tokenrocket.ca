-- 0090 phone alerts and quiet hours. An alert that waited for a client's quiet hours was dropped when the quiet hours were
-- longer than 6 hours, because its age was counted from when it was made. It now counts from the end of the quiet hours. Quiet hours
-- also hold for phone alerts when the client switched the emails of that topic off or gets them once a day or week.
-- A tap opens the page the alert is about, not only the list of updates.
-- A waiting alert belongs to the client, never to the phone, so a phone that changes hands gets none of them
-- (db/tests/50_push_owner.sql keeps that true).

-- the end of the person's quiet hours when p_at falls inside them, else null (Toronto hours)
create function app._quiet_end(p_kind text, p_owner uuid, p_at timestamptz) returns timestamptz language sql stable security definer set search_path = app, pg_temp as $$
  select (d.day + make_interval(hours => s.quiet_to) + case when d.day + make_interval(hours => s.quiet_to) <= d.l then interval '1 day' else interval '0' end) at time zone 'America/Toronto'
    from app.notify_setting s, lateral (select p_at at time zone 'America/Toronto' l, date_trunc('day', p_at at time zone 'America/Toronto') as day, extract(hour from p_at at time zone 'America/Toronto')::integer h) d
   where s.owner_kind = p_kind and s.owner_id = p_owner and s.quiet_from is not null
     and case when s.quiet_from < s.quiet_to then d.h >= s.quiet_from and d.h < s.quiet_to when s.quiet_from > s.quiet_to then d.h >= s.quiet_from or d.h < s.quiet_to else false end $$;
revoke all on function app._quiet_end(text, uuid, timestamptz) from public, anon, authenticated;

-- the last time a client's quiet hours ended, null without quiet hours
create function app._quiet_last(p_client uuid) returns timestamptz language sql stable security definer set search_path = app, pg_temp as $$
  select (d.day + make_interval(hours => s.quiet_to) - case when d.day + make_interval(hours => s.quiet_to) > d.l then interval '1 day' else interval '0' end) at time zone 'America/Toronto'
    from app.notify_setting s, lateral (select now() at time zone 'America/Toronto' l, date_trunc('day', now() at time zone 'America/Toronto') as day) d
   where s.owner_kind = 'client' and s.owner_id = p_client and s.quiet_from is not null and s.quiet_from <> s.quiet_to $$;
revoke all on function app._quiet_last(uuid) from public, anon, authenticated;

create or replace function app._notify_route(p_kind text, p_owner uuid, p_code text, p_urgent boolean default false) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare t app.notice_topic; s app.notify_setting; v_on boolean; v_at timestamptz;
begin
  select * into t from app.notice_topic where code = p_code and audience = p_kind;
  if t.code is null or t.locked or p_owner is null then return jsonb_build_object('action', 'send'); end if;
  select enabled into v_on from app.notify_pref where owner_kind = p_kind and owner_id = p_owner and topic = t.topic and channel = 'email';
  if v_on is false then return jsonb_build_object('action', 'skip'); end if;
  select * into s from app.notify_setting where owner_kind = p_kind and owner_id = p_owner;
  if s.owner_id is null then return jsonb_build_object('action', 'send'); end if;
  if s.frequency <> 'instant' then return jsonb_build_object('action', 'hold'); end if;
  if not p_urgent then v_at := app._quiet_end(p_kind, p_owner, now()); end if;
  return jsonb_strip_nulls(jsonb_build_object('action', 'send', 'at', v_at));
end $$;

create or replace function app.push_due(p_limit integer default 50) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_out jsonb;
begin
  -- notices nobody can push are closed: no phone, switched off, or 6 hours old. Hours before the end of the last quiet hours
  -- do not count, and nothing is closed for its age inside quiet hours. After 30 hours an alert is closed in any case.
  update app.notice n set pushed_at = now() where n.audience = 'client' and n.pushed_at is null and n.created_at < now() - interval '10 minutes'
     and (not exists (select 1 from app.native_push p where p.client_id = n.client_id)
          or n.created_at < now() - interval '30 hours'
          or (app._quiet_end('client', n.client_id, now()) is null and greatest(n.created_at, app._quiet_last(n.client_id)) < now() - interval '6 hours')
          or coalesce((select pf.enabled from app.notice_topic t join app.notify_pref pf on pf.owner_kind = 'client' and pf.owner_id = n.client_id and pf.topic = t.topic and pf.channel = 'push' where t.code = n.code and not t.locked), true) is false);
  select coalesce(jsonb_agg(x), '[]') into v_out from (
    select jsonb_build_object('notice_id', n.id, 'token', p.token, 'title', coalesce(t.label, initcap(replace(n.code, '_', ' '))), 'body', 'Open the TokenRocket app for details.', 'path',
        -- the page the alert is about
        case when t.topic = 'rewards' then '/account/rewards' when n.project_id is null then case when t.topic = 'proposals' then '/account' else '/account/updates' end
             else '/account/projects/' || n.project_id || case when n.code = 'report_ready' then '/reports' else '' end end) x
      from app.notice n join app.native_push p on p.client_id = n.client_id left join app.notice_topic t on t.code = n.code
     where n.audience = 'client' and n.pushed_at is null
       and (n.urgent or coalesce(t.locked, false) or app._quiet_end('client', n.client_id, now()) is null)
       and (coalesce(t.locked, false) or coalesce((select pf.enabled from app.notify_pref pf where pf.owner_kind = 'client' and pf.owner_id = n.client_id and pf.topic = t.topic and pf.channel = 'push'), true))
     order by n.created_at limit least(greatest(p_limit, 1), 200)) q;
  return v_out;
end $$;

update app.schema_marker set version = 90, applied_at = now();
