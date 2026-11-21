-- 0034 native app alerts (Expo push): a client's phone registers a token; each client notice whose topic they allow by
-- push is delivered once, outside their quiet hours; a token the phone service says is dead is removed, and the client
-- is told by email that app alerts stopped (the comms fallback). Locked topics (payments, agreements, sign-in) always push.

create table app.native_push (
  token      text primary key check (length(token) between 20 and 400),
  client_id  uuid not null references app.client (id) on delete cascade,
  platform   text not null check (platform in ('ios', 'android')),
  created_at timestamptz not null default now(),
  last_ok_at timestamptz
);
create index native_push_client on app.native_push (client_id);
alter table app.notice add column pushed_at timestamptz;
create index notice_push_due on app.notice (created_at) where pushed_at is null and audience = 'client';
alter table app.native_push enable row level security;
revoke all on app.native_push from public, anon, authenticated, service_role;

insert into app.notice_topic (code, audience, topic, label, locked) values ('push_stopped', 'client', 'account', 'Push Stopped', true) on conflict do nothing;

create function app.client_native_push_put(p_client uuid, p_token text, p_platform text) returns void language plpgsql security definer set search_path = app, pg_temp as $$
begin
  if not exists (select 1 from app.client where id = p_client and closed_at is null) then raise exception 'You do not have access.' using errcode = '42501'; end if;
  if (select count(*) from app.native_push where client_id = p_client) >= 10 then delete from app.native_push where token = (select token from app.native_push where client_id = p_client order by created_at limit 1); end if;
  insert into app.native_push (token, client_id, platform) values (p_token, p_client, p_platform)
    on conflict (token) do update set client_id = excluded.client_id, platform = excluded.platform, created_at = now();
end $$;
create function app.client_native_push_remove(p_client uuid, p_token text) returns void language sql security definer set search_path = app, pg_temp as $$
  delete from app.native_push where client_id = p_client and (p_token is null or token = p_token) $$;

-- notices waiting to be pushed: allowed by the client's push preference, not inside their quiet hours (urgent ones always)
create function app.push_due(p_limit integer default 50) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_out jsonb;
begin
  -- notices nobody can push (no phone, or switched off) are closed so the list stays short
  update app.notice n set pushed_at = now() where n.audience = 'client' and n.pushed_at is null and n.created_at < now() - interval '10 minutes'
     and (not exists (select 1 from app.native_push p where p.client_id = n.client_id)
          or coalesce((select pf.enabled from app.notice_topic t join app.notify_pref pf on pf.owner_kind = 'client' and pf.owner_id = n.client_id and pf.topic = t.topic and pf.channel = 'push' where t.code = n.code and not t.locked), true) is false);
  select coalesce(jsonb_agg(x), '[]') into v_out from (
    select jsonb_build_object('notice_id', n.id, 'token', p.token, 'title', coalesce(t.label, initcap(replace(n.code, '_', ' '))), 'body', 'Open the TokenRocket app for details.', 'path', '/account/updates') x
      from app.notice n join app.native_push p on p.client_id = n.client_id left join app.notice_topic t on t.code = n.code
     where n.audience = 'client' and n.pushed_at is null and n.created_at > now() - interval '6 hours'
       and (n.urgent or coalesce(t.locked, false) or app._notify_route('client', n.client_id, n.code, false) ->> 'at' is null)
       and (coalesce(t.locked, false) or coalesce((select pf.enabled from app.notify_pref pf where pf.owner_kind = 'client' and pf.owner_id = n.client_id and pf.topic = t.topic and pf.channel = 'push'), true))
     order by n.created_at limit least(greatest(p_limit, 1), 200)) q;
  return v_out;
end $$;
-- results from the phone service: { sent: [notice ids], dead: [tokens] }
create function app.push_done(p jsonb) returns integer language plpgsql security definer set search_path = app, pg_temp as $$
declare v_t text; v_c uuid; v_n integer := 0;
begin
  update app.notice set pushed_at = now() where id in (select (x)::uuid from jsonb_array_elements_text(coalesce(p -> 'sent', '[]')) x);
  update app.native_push set last_ok_at = now() where token in (select jsonb_array_elements_text(coalesce(p -> 'ok', '[]')));
  for v_t in select jsonb_array_elements_text(coalesce(p -> 'dead', '[]')) loop
    select client_id into v_c from app.native_push where token = v_t;
    delete from app.native_push where token = v_t;
    if v_c is not null and not exists (select 1 from app.native_push where client_id = v_c) then
      perform app.notify('push_stopped', 'client', v_c, null, null, '{}', false, 'push_stopped|' || v_c || '|' || to_char(now() at time zone 'America/Toronto', 'YYYY-MM-DD'));
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;

do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'app'::regnamespace and p.proname in ('client_native_push_put', 'client_native_push_remove', 'push_due', 'push_done') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

update app.schema_marker set version = 34, applied_at = now();
