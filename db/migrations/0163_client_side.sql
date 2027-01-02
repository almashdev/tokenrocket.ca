-- 0163 The client's side of the work: view as, email from the record, correct a step, files on a project, join two accounts.
-- Part 1, view as (REQ-150). An Admin opens a client or investor account as that person sees it, for 30 minutes, and can change nothing. The server never
-- holds the account's own id while it is open: every read goes through app.view_as_read with the id of the view, in a read-only
-- step that is undone at its end, and every write function gets the id of the view, which is nobody's account. Nothing is marked as read and no
-- session of the client is used or made.
-- Test: db/tests/66_client_side.sql
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void
language plpgsql as $$
declare
  d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then
    raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120);
  end if;
  execute replace(d, p_old, p_new);
end $$;

-- ---------------------------------------------------------------- 1. view as
create table app.view_as (
  id          uuid primary key default gen_random_uuid(),
  staff_id    uuid not null references app.staff (id) on delete cascade,
  client_id   uuid references app.client (id) on delete cascade,
  investor_id uuid references app.investor (id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '30 minutes',
  ended_at    timestamptz,
  check (num_nonnulls(client_id, investor_id) = 1),
  check (expires_at <= created_at + interval '30 minutes')
);
create index view_as_staff on app.view_as (staff_id, created_at desc);
create index view_as_client on app.view_as (client_id) where client_id is not null;
create index view_as_investor on app.view_as (investor_id) where investor_id is not null;
alter table app.view_as enable row level security;
revoke all on app.view_as from public, anon, authenticated;

create function app.view_as_start(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_id uuid := (p ->> 'id')::uuid; v_kind text := coalesce(p ->> 'kind', 'client'); v_email text; v app.view_as;
begin
  perform app.need_role('admin');
  if app._agent_is(app.me()) then raise exception 'View as is for people.' using errcode = '42501'; end if;
  if v_kind = 'client' then
    select c.email into v_email from app.client c where c.id = v_id and c.closed_at is null and c.activated_at is not null;
    if v_email is null then raise exception 'There is no open account to view: it was not opened yet, or it is closed.' using errcode = 'P0001'; end if;
  elsif v_kind = 'investor' then
    select lower(i.email) into v_email from app.investor i where i.id = v_id and i.status = 'active';
    if v_email is null then raise exception 'Only an active investor can be viewed.' using errcode = 'P0001'; end if;
  else
    raise exception 'Only the account of a client or an investor can be viewed.' using errcode = 'P0001';
  end if;
  if exists (select 1 from app.staff s where s.active and s.id <> app.me() and lower(btrim(s.email)) = v_email) then raise exception 'This account belongs to a colleague. Ask them to show it to you.' using errcode = '42501'; end if;
  update app.view_as set ended_at = now() where staff_id = app.me() and ended_at is null;
  insert into app.view_as (staff_id, client_id, investor_id) values (app.me(), case when v_kind = 'client' then v_id end, case when v_kind = 'investor' then v_id end) returning * into v;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'view_as_start', v_id::text, jsonb_build_object('kind', v_kind, 'view', v.id, 'until', v.expires_at));
  return jsonb_build_object('id', v.id, 'kind', v_kind, 'until', v.expires_at);
end $$;
create function app.view_as_end(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v app.view_as;
begin
  update app.view_as set ended_at = now() where id = (p ->> 'id')::uuid and staff_id = app.me() and ended_at is null returning * into v;
  if v.id is not null then insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'view_as_end', coalesce(v.client_id, v.investor_id)::text, jsonb_build_object('view', v.id)); end if;
  return jsonb_build_object('ok', true);
end $$;

-- no key leaves the database in a view: the private link of a proposal, a payment or a case study signs, pays or answers for the client
create function app._view_hide(p jsonb) returns jsonb language plpgsql immutable set search_path = pg_catalog as $$
begin
  return case jsonb_typeof(p)
    when 'object' then (select coalesce(jsonb_object_agg(k, case when k ~ 'token$' and jsonb_typeof(v) = 'string' then '"view-only"'::jsonb else app._view_hide(v) end), '{}') from jsonb_each(p) e(k, v))
    when 'array' then (select coalesce(jsonb_agg(app._view_hide(v) order by n), '[]') from jsonb_array_elements(p) with ordinality e(v, n))
    else p end;
end $$;

-- the one way to read in a view. The list is closed: a name that is not here is refused. The read runs read only, and what it did is undone
create function app.view_as_read(p_view uuid, p_staff uuid, p_name text, p jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v app.view_as; c uuid; i app.investor; x app.investor_library_version; r jsonb; v_id uuid := nullif(p ->> 'id', '')::uuid;
begin
  select w.* into v from app.view_as w join app.staff s on s.id = w.staff_id
   where w.id = p_view and w.staff_id = p_staff and w.ended_at is null and w.expires_at > now() and s.active and (s.owner or s.role = 'admin');
  c := (select k.id from app.client k where k.id = v.client_id and k.closed_at is null);
  select * into i from app.investor where id = v.investor_id and status = 'active';
  if c is null and i.id is null then raise exception 'This view has ended. Open it again from Clients.' using errcode = '42501'; end if;
  begin
    perform set_config('transaction_read_only', 'on', true);
    if p_name = 'who' then
      r := jsonb_build_object('kind', case when c is null then 'investor' else 'client' end, 'until', v.expires_at, 'name', coalesce(i.name, (select k.name from app.client k where k.id = c)), 'email', coalesce(i.email, (select k.email from app.client k where k.id = c)));
    elsif c is not null then
      r := case p_name
        when 'me' then app.client_me(c) || jsonb_build_object('id', v.id)
        when 'home' then app.client_home(c)
        when 'checks' then app.client_checks(c)
        when 'project' then app.client_project(c, v_id)
        when 'reports' then app.client_reports(c, v_id)
        when 'notify' then app.client_notify_get(c)
        when 'delete_state' then app.client_delete_state(c)
        when 'statement' then app.client_statement(c)
        when 'document' then app.client_document(c, v_id)
        when 'invoice' then app.invoice_doc(c, null, v_id)
        when 'referral' then case when exists (select 1 from app.referral_partner where client_id = c) then app.client_referral(c)
          -- the client's link is made when they open the page for the first time. We do not make it for them
          else jsonb_build_object('code', null, 'active', true, 'reward_bp', app.setting_int('referral.client_reward_bp', 0), 'sent', 0, 'won', 0, 'rewards', '[]'::jsonb) end
        else '{"_refused": true}'::jsonb end;
    else
      if p_name = 'investor_me' then
        r := jsonb_build_object('id', v.id, 'name', i.name, 'email', i.email, 'unread', (select count(*) from app.investor_notice n where n.investor_id = i.id and n.read_at is null),
          'notices', (select coalesce(jsonb_agg(jsonb_build_object('item', n.item_id, 'version', n.version, 'title', n.title, 'at', n.created_at, 'read', n.read_at is not null) order by n.created_at desc), '[]'::jsonb) from (select * from app.investor_notice n where n.investor_id = i.id order by n.created_at desc limit 20) n));
      elsif p_name = 'investor_library' then r := app.investor_library_json(false);
      elsif p_name = 'investor_file' then
        select y.* into x from app.investor_library_version y join app.investor_library_item t on t.id = y.item_id and y.version = t.current_version where t.id = v_id and t.archived_at is null;
        r := case when x.id is not null then jsonb_build_object('version_id', x.id, 'version', x.version, 'file_kind', x.file_kind, 'link_url', x.link_url, 'title', (select t.title from app.investor_library_item t where t.id = x.item_id)) end;
      else r := '{"_refused": true}'; end if;
    end if;
    raise exception 'undone' using errcode = 'ZV001';
  exception when sqlstate 'ZV001' then null;
  end;
  if r ? '_refused' then raise exception 'You are viewing this account as the client sees it. Nothing can be changed here.' using errcode = '42501'; end if;
  return app._view_hide(r);
end $$;

-- every write of a client says why it is refused, whatever page or app it comes from. Without this they refuse too: no account has the id of a view
create function app.view_as_refuse(p_client uuid) returns void language plpgsql stable security definer set search_path = app, pg_temp as $$
begin
  if exists (select 1 from app.view_as where id = p_client) then raise exception 'You are viewing this account as the client sees it. Nothing can be changed here.' using errcode = '42501'; end if;
end $$;
select pg_temp.patch_fn(f::regprocedure, E'\nbegin\n', E'\nbegin\n  perform app.view_as_refuse(p_client);\n')
  from unnest(array['app.client_post(uuid, jsonb)', 'app.client_notify_set(uuid, jsonb)', 'app.client_delete_begin(uuid, text, text, text)', 'app.client_native_push_put(uuid, text, text)', 'app.client_session_start(uuid)', 'app.client_session_end_all(uuid)', 'app.client_referral(uuid)']) f;
select pg_temp.patch_fn('app.crypto_pay_begin(jsonb)'::regprocedure, E'\nbegin\n', E'\nbegin\n  perform app.view_as_refuse(v_client);\n');
select pg_temp.patch_fn('app.client_native_push_remove(uuid, text)'::regprocedure, '  delete from app.native_push where', E'  select app.view_as_refuse(p_client);\n  delete from app.native_push where');

revoke all on function app.view_as_start(jsonb), app.view_as_end(jsonb), app._view_hide(jsonb), app.view_as_read(uuid, uuid, text, jsonb), app.view_as_refuse(uuid) from public, anon, authenticated, service_role;
grant execute on function app.view_as_read(uuid, uuid, text, jsonb) to service_role;
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$    when 'admin_do:client_close' then$o$, $n$    when 'admin_do:view_as_start' then return app.view_as_start(p);
    when 'admin_do:view_as_end' then return app.view_as_end(p);
    when 'admin_do:client_close' then$n$);

-- @part2

update app.schema_marker set version = 163, applied_at = now();
