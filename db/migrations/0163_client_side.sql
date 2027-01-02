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

-- ---------------------------------------------------------------- 2. an email from the project and from the client page
-- The same email as the one on a lead, sent as "inbox:<client>", so it is in the client's one conversation. Who may: an Admin, and the seller and the
-- delivery lead of a project of that client. An answer to it, or to an email on a lead, opens a To do for the person who wrote.
create function app._client_staff(p_staff uuid, p_client uuid, p_project uuid default null) returns boolean language sql stable set search_path = app, pg_temp as $$
  select exists (select 1 from app.staff s where s.id = p_staff and s.active and not app._agent_is(s.id) and (s.role = 'admin' or s.owner
    or s.role in ('sales', 'delivery') and exists (select 1 from app.project x where x.client_id = p_client and (p_project is null or x.id = p_project) and s.id in (x.sales_id, x.delivery_id)))) $$;
revoke all on function app._client_staff(uuid, uuid, uuid) from public, anon, authenticated, service_role;

create function app.client_email_send(p_staff uuid, p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_client uuid := app._inbox_uuid(p ->> 'id');
begin
  if not exists (select 1 from app.client where id = v_client and closed_at is null) then raise exception 'That client was not found.' using errcode = 'P0001'; end if;
  if not app._client_staff(p_staff, v_client) then raise exception 'The seller or the delivery lead of this client writes to them, or an Admin.' using errcode = '42501'; end if;
  return app.lead_email_send(p_staff, p || jsonb_build_object('id', 'inbox:' || v_client));
end $$;
revoke all on function app.client_email_send(uuid, jsonb) from public, anon, authenticated, service_role;

create function app._mail_answer_open(m app.inbound_mail) returns void language plpgsql set search_path = app, pg_temp as $$
declare r record; v_conv text;
begin
  for r in select distinct on (x.staff_id) x.staff_id, x.lead_id, x.subject from app.lead_email_sent x join app.staff s on s.id = x.staff_id and s.active and not app._agent_is(s.id)
      join app.notification_outbox o on o.id = x.outbox_id and lower(btrim(o.to_address)) = m.from_address where x.outbox_id = m.answers order by x.staff_id, x.id desc loop
    v_conv := app._inbox_sent_conv(r.lead_id);
    insert into app.todo (subject, kind, title, role, assignee_id, url, priority, detail, source)
      values ('mail_answer:' || r.staff_id || ':' || v_conv, 'mail_answer', left(coalesce(case when app._inbox_is_person(v_conv) then app._inbox_card(v_conv) ->> 'label' end, nullif(btrim(m.from_name), ''), 'Somebody') || ' answered your email', 200), (select role from app.staff where id = r.staff_id), r.staff_id, '/staff/inbox?c=' || v_conv, 1, left(r.subject, 200), 'system')
      on conflict (subject) where done_at is null and subject is not null do nothing;
  end loop;
end $$;
create function app._mail_answer_done(p_convs text[]) returns void language sql set search_path = app, pg_temp as $$
  update app.todo set done_at = now() where kind = 'mail_answer' and done_at is null and substr(subject, 50) = any (p_convs) $$;
revoke all on function app._mail_answer_open(app.inbound_mail), app._mail_answer_done(text[]) from public, anon, authenticated, service_role;
create index todo_mail_answer on app.todo (kind) where kind = 'mail_answer' and done_at is null;
insert into app.todo_rule (src, role, admin_only) values ('mail_answer', null, 'The Admin wrote the email that was answered.');

select pg_temp.patch_fn('app.inbox_mail_in(jsonb)'::regprocedure, $o$    perform app.reply_in(jsonb_build_object('channel', 'email', 'ref', (select x.home from app._inbox_mails() x where x.id = m.id), 'at', m.received_at));
  end if;$o$, $n$    perform app.reply_in(jsonb_build_object('channel', 'email', 'ref', (select x.home from app._inbox_mails() x where x.id = m.id), 'at', m.received_at));
  end if;
  if m.answers is not null and m.status in ('waiting', 'filed') and not v_machine and not app.message_is_closing(coalesce(m.words, m.body)) then perform app._mail_answer_open(m); end if;$n$);
select pg_temp.patch_fn('app._inbox_after(uuid,text,text)'::regprocedure, $o$  delete from app.inbox_wait where key = v_key;$o$, $n$  delete from app.inbox_wait where key = v_key;
  perform app._mail_answer_done(v_convs);$n$);
select pg_temp.patch_fn('app.inbox_do(uuid,jsonb)'::regprocedure, $o$      update app.inbox_state set done_at = v_seen where conv = any (v_convs);$o$, $n$      update app.inbox_state set done_at = v_seen where conv = any (v_convs);
      perform app._mail_answer_done(v_convs);$n$);
do $$ declare f record; begin
  for f in select oid::regprocedure sig from pg_proc where pronamespace = 'app'::regnamespace and proname = 'door_route' loop
    perform pg_temp.patch_fn(f.sig, $o$    when 'staff_do:lead_email' then$o$, $n$    when 'staff_do:client_email' then return app.client_email_send(p_staff, p);
    when 'staff_do:lead_email' then$n$);
  end loop;
end $$;
select pg_temp.patch_fn('app.project_get(jsonb)'::regprocedure, $o$'client_id', pj.client_id,$o$, $n$'client_id', pj.client_id, 'may_email', c.closed_at is null and app._client_staff(app.me(), c.id, pj.id),$n$);

-- @part3

update app.schema_marker set version = 163, applied_at = now();
