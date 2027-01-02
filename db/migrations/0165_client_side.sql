-- 0165 The client's side of the work: view as, email from the record, correct a step, files on a project, join two accounts.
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

-- ---------------------------------------------------------------- 3. a step put right, with a written reason
-- Undo or backdate a milestone or a project step; an Admin also passes a step that is blocked. The reason is in the log. The client is emailed only when
-- the person ticks it, and the page first says what the client was already sent. A paid deposit, a cancelled project and a refund are money: not here.
create function app._step_sent(pj app.project, m app.milestone) returns jsonb language sql stable set search_path = app, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', n.code, 'at', n.created_at, 'emailed', not n.quiet and exists (select 1 from app.email_job j where j.dedupe_key = 'notice|' || n.id)) order by n.created_at desc), '[]')
    from app.notice n where n.project_id = pj.id and n.audience = 'client' and case when m.id is not null
      then n.code in ('milestone_done', 'deliverable_ready', 'project_step_corrected') and n.vars ->> 'milestone' = m.title
      else n.code = any (case pj.status when 'live' then array['project_started', 'project_step_corrected'] when 'delivered' then array['project_delivered', 'review_request', 'project_step_corrected'] when 'closed' then array['project_step_corrected'] else '{}' end) and not n.vars ? 'milestone'
        or pj.status = 'delivered' and n.code = 'invoice_ready' and exists (select 1 from app.invoice i where i.id::text = n.vars ->> 'invoice_id' and i.kind = 'balance') end $$;

create function app._step_options(pj app.project, m app.milestone) returns jsonb language plpgsql stable set search_path = app, pg_temp as $$
declare o jsonb := '[]'; v_role text := app.my_role(); v_work boolean := v_role in ('admin', 'delivery'); v_money boolean := v_role in ('admin', 'finance'); v_today date := (now() at time zone 'America/Toronto')::date;
  v_from date := coalesce(pj.signed_at, pj.created_at) at time zone 'America/Toronto'; v_open integer; v_paid boolean;
begin
  if pj.status in ('accepted', 'cancelled') then return o; end if;
  if m.id is not null then
    if not v_work or pj.status not in ('deposit_paid', 'live') then return o; end if;
    if m.status <> 'open' then o := o || jsonb_build_object('key', 'ms_undo', 'label', 'Undo: it is not delivered', 'note', 'The milestone is open again. The note and link you sent stay in the log of the client''s updates.'); end if;
    if m.status = 'done' then o := o || jsonb_build_object('key', 'ms_date', 'label', 'Change the day it was done', 'day', (m.done_at at time zone 'America/Toronto')::date, 'min', v_from, 'max', v_today); end if;
    if m.status = 'review' and v_role = 'admin' then o := o || jsonb_build_object('key', 'ms_done', 'label', 'Mark it done without the client''s answer', 'note', 'The client has not approved it. Write how you know that they agree.', 'tells', 'milestone_done'); end if;
    return o;
  end if;
  select count(*) filter (where status <> 'open'), count(*) filter (where status <> 'done') into v_open from app.milestone where project_id = pj.id;
  v_paid := not exists (select 1 from app.invoice where project_id = pj.id and kind = 'deposit' and status = 'open');
  if pj.status = 'signed' and v_role = 'admin' and not v_paid then
    o := o || jsonb_build_object('key', 'start_anyway', 'label', 'Start the work before the deposit is paid', 'note', 'The deposit invoice stays open and its reminders go on.', 'tells', 'project_started');
  elsif pj.status = 'live' and v_work then
    if v_open = 0 then o := o || jsonb_build_object('key', 'start_undo', 'label', 'Undo: the work has not started', 'note', 'The payments stay as they are.'); end if;
    o := o || jsonb_build_object('key', 'start_date', 'label', 'Change the day the work started', 'day', (pj.started_at at time zone 'America/Toronto')::date, 'min', v_from, 'max', v_today);
    if v_role = 'admin' and exists (select 1 from app.milestone where project_id = pj.id and status <> 'done') then
      o := o || jsonb_build_object('key', 'deliver_anyway', 'label', 'Mark it delivered with milestones still open', 'note', 'The balance invoice is issued now, as at every delivery. The open milestones stay open.', 'tells', 'project_delivered');
    end if;
  elsif pj.status = 'delivered' and v_work then
    o := o || jsonb_build_object('key', 'deliver_undo', 'label', 'Undo: back to live', 'note', 'The balance invoice stays as it is. Finance voids it on the project page when it should not be paid yet.')
           || jsonb_build_object('key', 'deliver_date', 'label', 'Change the day it was delivered', 'day', (pj.delivered_at at time zone 'America/Toronto')::date, 'min', coalesce((pj.started_at at time zone 'America/Toronto')::date, v_from), 'max', v_today, 'note', 'The due date of the balance invoice does not move.');
  elsif pj.status = 'closed' and v_money then
    o := o || jsonb_build_object('key', 'close_undo', 'label', 'Undo: open the project again', 'note', 'It is delivered again. Changes that were withdrawn when it closed stay withdrawn.')
           || jsonb_build_object('key', 'close_date', 'label', 'Change the day it was closed', 'day', (pj.closed_at at time zone 'America/Toronto')::date, 'min', coalesce((pj.delivered_at at time zone 'America/Toronto')::date, v_from), 'max', v_today);
  end if;
  return o;
end $$;

create function app._step_of(p jsonb, out pj app.project, out m app.milestone) language plpgsql set search_path = app, pg_temp as $$
begin
  select * into pj from app.project where id = app._inbox_uuid(p ->> 'id');
  if p ->> 'step' is not null and p ->> 'step' <> 'project' then select * into m from app.milestone where id = app._inbox_uuid(p ->> 'step') and project_id = pj.id; end if;
  if pj.id is null or (m.id is null and coalesce(p ->> 'step', 'project') <> 'project') then raise exception 'That step was not found.' using errcode = 'P0001'; end if;
end $$;

-- the page: the step, what the client was already sent about it, and what this person may put right
create function app.step_fix_get(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare r record; pj app.project; m app.milestone;
begin
  perform app.need_role('admin', 'delivery', 'finance', 'sales');
  select * into r from app._step_of(p); pj := r.pj; m := r.m;
  return jsonb_build_object('id', pj.id, 'number', pj.number, 'project_name', pj.project_name, 'status', pj.status, 'client', (select jsonb_build_object('name', c.name, 'email_ok', app.email_may_send(c.email, 'transactional')) from app.client c where c.id = pj.client_id),
    'milestone', case when m.id is not null then jsonb_build_object('id', m.id, 'title', m.title, 'status', m.status, 'done_at', m.done_at) end,
    'sent', app._step_sent(pj, m), 'options', app._step_options(pj, m));
end $$;

create function app.step_fix(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare r record; pj app.project; m app.milestone; o jsonb; v_key text := p ->> 'do'; v_why text := btrim(coalesce(p ->> 'reason', '')); v_say text := btrim(coalesce(p ->> 'say', '')); v_tell boolean := coalesce((p ->> 'tell')::boolean, false);
  v_day date; v_at timestamptz; v_was text; v_to text; v_step text;
begin
  if app._agent_is(app.me()) then raise exception 'A person puts a step right.' using errcode = '42501'; end if;
  perform app.need_role('admin', 'delivery', 'finance');
  perform 1 from app.project where id = app._inbox_uuid(p ->> 'id') for update;
  select * into r from app._step_of(p); pj := r.pj; m := r.m;
  if m.id is null and v_key like '%\_undo' and pj.status in ('accepted', 'signed', 'deposit_paid', 'cancelled') then
    raise exception 'A paid deposit, a signature and a cancelled project are not undone here. Money goes back with a refund, beside the payment.' using errcode = 'P0001';
  end if;
  select x into o from jsonb_array_elements(app._step_options(pj, m)) x where x ->> 'key' = v_key;
  if o is null then raise exception 'That cannot be changed on this step, or not by you. Open the page again to see what can.' using errcode = '42501'; end if;
  if length(v_why) not between 5 and 300 then raise exception 'Write why, in 5 to 300 characters. It stays in the log.' using errcode = 'P0001'; end if;
  if coalesce(p ->> 'sent', '') <> jsonb_array_length(app._step_sent(pj, m))::text then raise exception 'The client was sent something about this step since you opened the page. Read it, then confirm again.' using errcode = 'P0001'; end if;
  if v_tell and not o ? 'tells' and length(v_say) not between 3 and 500 then raise exception 'Write what the client reads, in 3 to 500 characters, or switch off Tell the client.' using errcode = 'P0001'; end if;
  if o ? 'max' then
    begin v_day := (p ->> 'day')::date; exception when others then v_day := null; end;
    if v_day is null or v_day not between (o ->> 'min')::date and (o ->> 'max')::date then
      raise exception 'Pick a day from % to %.', to_char((o ->> 'min')::date, 'FMMonth FMDD, YYYY'), to_char((o ->> 'max')::date, 'FMMonth FMDD, YYYY') using errcode = 'P0001';
    end if;
    if v_day = (o ->> 'day')::date then raise exception 'That is the day it already has.' using errcode = 'P0001'; end if;
    v_at := (v_day + time '12:00') at time zone 'America/Toronto'; v_was := o ->> 'day';
  end if;
  v_step := coalesce(m.title, 'Project ' || pj.number);
  perform set_config('app.status_reason', v_why, true);
  if not v_tell then perform set_config('app.quiet', 'on', true); end if;
  case v_key
    when 'ms_undo' then update app.milestone set status = 'open', done_at = null, sent_at = null, client_note = null where id = m.id;
    when 'ms_date' then update app.milestone set done_at = v_at where id = m.id;
    when 'ms_done' then
      update app.milestone set status = 'done', done_at = now() where id = m.id;
      if v_tell then perform app.notify('milestone_done', 'client', pj.client_id, pj.id, null, jsonb_build_object('milestone', m.title), false, 'milestone|' || m.id || '|' || floor(extract(epoch from clock_timestamp()))); end if;
    when 'start_date' then update app.project set started_at = v_at, updated_at = now() where id = pj.id;
    when 'deliver_date' then update app.project set delivered_at = v_at, updated_at = now() where id = pj.id;
    when 'close_date' then update app.project set closed_at = v_at, updated_at = now() where id = pj.id;
    when 'deliver_anyway' then
      perform set_config('app.step_fix', pj.id || ':delivered', true);
      perform app.project_set_status(jsonb_build_object('id', pj.id, 'status', 'delivered', 'reason', v_why));
      v_to := 'delivered';
    else
      v_to := case v_key when 'start_anyway' then 'live' when 'deliver_undo' then 'live' when 'close_undo' then 'delivered'
        when 'start_undo' then case when exists (select 1 from app.invoice where project_id = pj.id and kind = 'deposit' and status = 'open') then 'signed' else 'deposit_paid' end end;
      perform set_config('app.step_fix', pj.id || ':' || v_to, true);
      update app.project set status = v_to, started_at = case v_key when 'start_anyway' then now() when 'start_undo' then null else started_at end, starts_on = case v_key when 'start_anyway' then coalesce(starts_on, (now() at time zone 'America/Toronto')::date) else starts_on end,
        delivered_at = case v_key when 'deliver_undo' then null else delivered_at end, closed_at = case v_key when 'close_undo' then null else closed_at end where id = pj.id;
      if v_key = 'start_anyway' then
        update app.milestone x set due_on = (now() at time zone 'America/Toronto')::date + 7 * pm.week from app.proposal_milestone pm where x.project_id = pj.id and pm.proposal_id = pj.proposal_id and pm.title = x.title and x.due_on is null;
        if v_tell then perform app.notify('project_started', 'client', pj.client_id, pj.id, null, '{}'::jsonb, false, 'project_started|' || pj.id); end if;
      end if;
  end case;
  if v_tell and not o ? 'tells' then
    perform app.notify('project_step_corrected', 'client', pj.client_id, pj.id, null, jsonb_strip_nulls(jsonb_build_object('say', v_say, 'step', v_step, 'milestone', m.title)), false, 'step_fix|' || pj.id || '|' || floor(extract(epoch from clock_timestamp())));
  end if;
  perform set_config('app.step_fix', '', true), set_config('app.quiet', '', true), set_config('app.status_reason', '', true);
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'step_fix', 'project:' || pj.id, jsonb_strip_nulls(jsonb_build_object('do', v_key, 'what', o ->> 'label', 'step', v_step, 'milestone', m.id, 'from', coalesce(m.status, pj.status), 'to', v_to, 'day_was', v_was, 'day', v_day, 'reason', v_why, 'told', v_tell)));
  perform app.note_activity('step_fix', v_step || ': ' || (o ->> 'label'), '/staff/projects/' || pj.id, app.me()::text, 'project', pj.id::text);
  perform app.live_bump(array['projects', 'activity']);
  return jsonb_build_object('ok', true, 'note', case when v_tell then 'Saved, with your reason in the log. The client is told.' else 'Saved, with your reason in the log. The client was not emailed.' end);
end $$;
revoke all on function app._step_sent(app.project, app.milestone), app._step_options(app.project, app.milestone), app._step_of(jsonb), app.step_fix_get(jsonb), app.step_fix(jsonb) from public, anon, authenticated, service_role;

select pg_temp.patch_fn('app.project_status_guard()'::regprocedure, $o$    if not exists (select 1 from app.status_flow where entity = 'project' and from_status = old.status and to_status = new.status) then$o$,
  $n$    if not exists (select 1 from app.status_flow where entity = 'project' and from_status = old.status and to_status = new.status) and coalesce(current_setting('app.step_fix', true), '') <> new.id || ':' || new.status then$n$);
select pg_temp.patch_fn('app.project_set_status(jsonb)'::regprocedure, $o$  if v_to = 'delivered' and exists (select 1$o$, $n$  if v_to = 'live' and pj.status = 'delivered' and length(btrim(coalesce(p ->> 'reason', ''))) < 5 then raise exception 'Write why the project goes back to live. It stays in the log.' using errcode = 'P0001'; end if;
  if v_to = 'delivered' and coalesce(current_setting('app.step_fix', true), '') <> pj.id || ':delivered' and exists (select 1$n$);
select pg_temp.patch_fn('app.project_get(jsonb)'::regprocedure, $o$    'notices', (select$o$, $n$    'fixes', (select coalesce(jsonb_agg(jsonb_build_object('at', l.at, 'by', (select name from app.staff where id::text = l.actor), 'step', l.detail ->> 'step', 'what', l.detail ->> 'what', 'day_was', l.detail ->> 'day_was', 'day', l.detail ->> 'day', 'reason', l.detail ->> 'reason', 'told', (l.detail ->> 'told')::boolean) order by l.at desc), '[]')
      from app.audit_log l where l.action = 'step_fix' and l.subject = 'project:' || pj.id),
    'notices', (select$n$);
create index audit_log_step_fix on app.audit_log (subject) where action = 'step_fix';
insert into app.notice_topic (code, audience, topic, label, locked) values ('project_step_corrected', 'client', 'projects', 'A correction on your project', false);
do $$ declare f record; begin
  for f in select oid::regprocedure sig from pg_proc where pronamespace = 'app'::regnamespace and proname = 'door_route' loop
    perform pg_temp.patch_fn(f.sig, $o$    when 'staff_do:project_status' then$o$, $n$    when 'staff_read:step_fix' then return app.step_fix_get(p);
    when 'staff_do:step_fix' then return app.step_fix(p);
    when 'staff_do:project_status' then$n$);
  end loop;
end $$;

-- ---------------------------------------------------------------- 4. files a client puts on their project
-- Private: the client, the seller and the delivery lead of that project and an Admin open them, nobody else. Apart from app.document, so no clean-up here
-- can ever reach a signed copy or an invoice. Kept until an Admin switches the clean-up on; then a To do comes 14 days before the files of an ended project go.
create table app.project_file (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references app.project (id) on delete restrict,
  n            integer not null check (n > 0),
  content_type text not null check (content_type in ('application/pdf', 'image/png', 'image/jpeg')),
  bytes        bigint not null check (bytes between 1 and 20971520),
  sha256       text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  storage_key  text not null unique,
  created_at   timestamptz not null default now(),
  delete_at    timestamptz,
  removed_at   timestamptz,
  removed_why  text check (removed_why in ('retention', 'account_deleted')),
  unique (project_id, n)
);
create index project_file_on_disk on app.project_file (project_id) where removed_at is null;
alter table app.project_file enable row level security;
revoke all on app.project_file from public, anon, authenticated;
alter table app.project add column files_warned_at timestamptz;
insert into app.setting (key, value, grp, label) values ('files.retention_on', 'false', 'files', 'Delete the files of a client some months after their project ends'),
  ('files.retention_months', '24', 'files', 'Months after the end of a project until its files are deleted');
select pg_temp.patch_fn('app.admin_setting_set(jsonb)'::regprocedure, $o$  update app.setting set value = p -> 'value', updated_at$o$, $n$  if p ->> 'key' = 'files.retention_months' and (p ->> 'value')::numeric not between 1 and 120 then raise exception 'Write a number of months from 1 to 120.'; end if;
  update app.setting set value = p -> 'value', updated_at$n$);
insert into app.alert_rule (rule, label, grp, who, tier, topic, enabled, fixed, hint) values ('client_file', 'A client put a file on a project', 'projects', '{admin,sales,delivery}', 'normal', 'projects', true, false, 'To the seller and the delivery lead of the project and the Admins. Several files in a short time are one alert.');
insert into app.todo_rule (src, role, admin_only) values ('files_go', 'delivery', 'Nobody has this project any more, so an Admin looks.');

create function app._file_name(pj app.project, f app.project_file) returns text language sql immutable set search_path = pg_catalog as $$
  select pj.number || '-file-' || f.n || case f.content_type when 'application/pdf' then '.pdf' when 'image/png' then '.png' else '.jpg' end $$;
create function app._project_files(pj app.project) returns jsonb language sql stable set search_path = app, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'name', app._file_name(pj, f), 'type', f.content_type, 'bytes', f.bytes, 'created_at', f.created_at) order by f.n desc), '[]') from app.project_file f where f.project_id = pj.id and f.removed_at is null and f.delete_at is null $$;
-- what both sides read about it: how long the files stay, and what was deleted
create function app._files_note(pj app.project) returns jsonb language sql stable set search_path = app, pg_temp as $$
  select jsonb_build_object('months', case when app.setting('files.retention_on') = 'true'::jsonb then app.setting_int('files.retention_months', 24) end,
    'gone', (select count(*) from app.project_file f where f.project_id = pj.id and f.removed_at is not null), 'gone_at', (select max(f.removed_at) from app.project_file f where f.project_id = pj.id)) $$;

create function app.client_file_add(p_client uuid, p_project uuid, p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare pj app.project; f app.project_file; a app.alert; t record; v_bytes bigint := (p ->> 'bytes')::bigint; v_what text;
begin
  perform app.view_as_refuse(p_client);
  if not exists (select 1 from app.client where id = p_client and closed_at is null) then raise exception 'Sign in again to continue.' using errcode = '42501'; end if;
  select * into pj from app.project where id = p_project and client_id = p_client for update;
  if pj.id is null then raise exception 'That project was not found.' using errcode = 'P0001'; end if;
  -- the same file again after a lost answer: nothing twice
  select * into f from app.project_file where storage_key = p ->> 'storage_key' and project_id = pj.id;
  if f.id is not null then return jsonb_build_object('ok', true, 'id', f.id, 'name', app._file_name(pj, f)); end if;
  if pj.status in ('closed', 'cancelled') then raise exception 'This project is closed, so no file can be added. Write to us on this page.' using errcode = 'P0001'; end if;
  if p ->> 'type' is null or p ->> 'type' not in ('application/pdf', 'image/png', 'image/jpeg') then raise exception 'Only a PDF, JPG or PNG file can be used.' using errcode = 'P0001'; end if;
  if v_bytes is null or v_bytes < 1 then raise exception 'That file is empty. Choose another one.' using errcode = 'P0001'; end if;
  if v_bytes > 20971520 then raise exception 'The file is over 20 MB. Choose a smaller one.' using errcode = 'P0001'; end if;
  if (select count(*) from app.project_file where project_id = pj.id and removed_at is null) >= 100 then raise exception 'This project has 100 files, the most it can hold. Send a link in a message.' using errcode = 'P0001'; end if;
  if not app.rate_check('client_file:' || p_client, 60, '1 hour') then raise exception 'That is a lot of files in a short time. Wait a little and try again.' using errcode = 'P0001'; end if;
  insert into app.project_file (project_id, n, content_type, bytes, sha256, storage_key)
    values (pj.id, (select coalesce(max(n), 0) + 1 from app.project_file where project_id = pj.id), p ->> 'type', v_bytes, p ->> 'sha256', p ->> 'storage_key') returning * into f;
  v_what := (select name from app.client where id = p_client) || ': ' || app._file_name(pj, f);
  -- who works on it is told, also while they work in their other role
  for t in select id from app.staff s where s.active and not app._agent_is(s.id) and (s.role = 'admin' or s.owner or s.id in (pj.sales_id, pj.delivery_id)) loop
    -- several at once are one alert: it opens the first of them, with the others above it in the list
    select * into a from app.alert where staff_id = t.id and code = 'client_file' and read_at is null and url like '/staff/projects/' || pj.id || '#file-%' and created_at > now() - interval '30 minutes' order by created_at desc limit 1;
    if a.id is null then perform app.alert_raise('client_file', 'A file on ' || pj.number, v_what, '/staff/projects/' || pj.id || '#file-' || f.id, t.id);
    else update app.alert set title = (select count(*) from app.project_file x where x.project_id = pj.id and x.n >= (select y.n from app.project_file y where y.id = app._inbox_uuid(split_part(a.url, '#file-', 2)))) || ' files on ' || pj.number where id = a.id; end if;
  end loop;
  insert into app.audit_log (actor, action, subject, detail) values ('client:' || p_client, 'client_file', 'project:' || pj.id, jsonb_build_object('file', f.id, 'bytes', f.bytes, 'type', f.content_type));
  perform app.live_bump(array['projects']);
  return jsonb_build_object('ok', true, 'id', f.id, 'name', app._file_name(pj, f));
end $$;
create function app.client_file(p_client uuid, p_file uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('storage_key', f.storage_key, 'content_type', f.content_type, 'filename', app._file_name(pj, f))
    from app.project_file f join app.project pj on pj.id = f.project_id join app.client c on c.id = pj.client_id where f.id = p_file and pj.client_id = p_client and c.closed_at is null and f.removed_at is null and f.delete_at is null $$;
create function app.staff_file(p_staff uuid, p_file uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('storage_key', f.storage_key, 'content_type', f.content_type, 'filename', app._file_name(pj, f))
    from app.project_file f join app.project pj on pj.id = f.project_id where f.id = p_file and f.removed_at is null and f.delete_at is null and app._client_staff(p_staff, pj.client_id, pj.id) $$;

-- a signed document: an Admin, Finance, and the seller and the delivery lead of that project. Before, any staff member could open any of them.
create function app._document_staff(p_staff uuid, p_subject text) returns boolean language sql stable set search_path = app, pg_temp as $$
  select exists (select 1 from app.staff s where s.id = p_staff and s.active and (s.owner or s.role in ('admin', 'finance')
    or exists (select 1 from app.project x where p_subject = 'project:' || x.id and s.id in (x.sales_id, x.delivery_id)))) $$;
revoke all on function app._document_staff(uuid, text) from public, anon, authenticated, service_role;
select pg_temp.patch_fn('app.staff_document(uuid, uuid)'::regprocedure, 'exists (select 1 from app.staff where id = p_staff and active)', 'app._document_staff(p_staff, d.subject)');
select pg_temp.patch_fn('app.project_get(jsonb)'::regprocedure, $o$from app.document d where d.subject = 'project:' || pj.id)$o$, $n$from app.document d where d.subject = 'project:' || pj.id and app._document_staff(app.me(), d.subject))$n$);   -- the page lists what the reader can open

-- the day a project ended: the close, or the day it was cancelled
create function app._project_end(pj app.project) returns timestamptz language sql stable set search_path = app, pg_temp as $$
  select case when pj.status = 'closed' and pj.closed_at is not null then pj.closed_at when pj.status in ('closed', 'cancelled') then coalesce((select max(l.at) from app.status_log l where l.entity = 'project' and l.entity_id = pj.id and l.to_status = pj.status), pj.updated_at) end $$;
-- the hourly job: warns 14 days before, and answers the files to delete now. The app deletes each file first, then says so
create function app.project_files_due() returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare pj app.project; v_on boolean := app.setting('files.retention_on') = 'true'::jsonb; v_due timestamptz; v_who app.staff; v_day timestamptz; v_ids uuid[] := '{}';
begin
  for pj in select j.* from app.project j where j.files_warned_at is not null or v_on and j.status in ('closed', 'cancelled') and exists (select 1 from app.project_file f where f.project_id = j.id and f.removed_at is null) for update skip locked loop
    v_due := case when v_on then app._project_end(pj) + make_interval(months => app.setting_int('files.retention_months', 24)) end;
    if v_due is null or now() < v_due - interval '14 days' then
      -- switched off, more months, or the project is open again: no file goes, and a later warning gives 14 days again
      if pj.files_warned_at is not null then update app.project set files_warned_at = null where id = pj.id; perform app.todo_done('files_go:' || pj.id); end if;
    elsif pj.files_warned_at is null then
      v_day := greatest(v_due, now() + interval '14 days');
      update app.project set files_warned_at = now() where id = pj.id;
      select s.* into v_who from app.staff s where s.id in (pj.delivery_id, pj.sales_id) and s.active and not app._agent_is(s.id) order by s.id = pj.delivery_id desc limit 1;
      insert into app.todo (subject, kind, title, role, assignee_id, url, priority, detail, source) values ('files_go:' || pj.id, 'files_go', 'The client''s files on ' || pj.number || ' are deleted on ' || to_char(v_day at time zone 'America/Toronto', 'FMMonth FMDD, YYYY'), coalesce(v_who.role, 'admin'), v_who.id, '/staff/projects/' || pj.id || '#files', 2,
        'Save what we still need before that day. Signed documents and invoices stay.', 'system') on conflict (subject) where done_at is null and subject is not null do nothing;
    elsif now() >= greatest(v_due, pj.files_warned_at + interval '14 days') then v_ids := v_ids || pj.id; end if;
  end loop;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'storage_key', x.storage_key)), '[]') from (select f.id, f.storage_key from app.project_file f where f.removed_at is null and (f.project_id = any (v_ids) or f.delete_at <= now()) order by f.created_at limit 200) x);
end $$;
create function app.project_files_gone(p jsonb) returns integer language plpgsql security definer set search_path = app, pg_temp as $$
declare r record; v_n integer := 0;
begin
  for r in with d as (update app.project_file f set removed_at = now(), removed_why = case when f.delete_at is not null then 'account_deleted' else 'retention' end from jsonb_to_recordset(p) as x(id uuid, storage_key text)
      where f.id = x.id and f.storage_key = x.storage_key and f.removed_at is null returning f.project_id, f.removed_why) select d.project_id, d.removed_why, count(*)::integer as c from d group by 1, 2 loop
    v_n := v_n + r.c;
    insert into app.audit_log (actor, action, subject, detail) values ('system', 'client_files_deleted', 'project:' || r.project_id, jsonb_build_object('files', r.c, 'why', r.removed_why));
    if not exists (select 1 from app.project_file where project_id = r.project_id and removed_at is null) then
      update app.project set files_warned_at = null where id = r.project_id; perform app.todo_done('files_go:' || r.project_id);
    end if;
  end loop;
  if v_n > 0 then perform app.live_bump(array['projects', 'todos']); end if;
  return v_n;
end $$;
revoke all on function app._file_name(app.project, app.project_file), app._project_files(app.project), app._files_note(app.project), app.client_file_add(uuid, uuid, jsonb), app.client_file(uuid, uuid), app.staff_file(uuid, uuid), app._project_end(app.project), app.project_files_due(), app.project_files_gone(jsonb) from public, anon, authenticated, service_role;
grant execute on function app.client_file_add(uuid, uuid, jsonb), app.client_file(uuid, uuid), app.staff_file(uuid, uuid), app.project_files_due(), app.project_files_gone(jsonb) to service_role;
select pg_temp.patch_fn('app.client_project(uuid, uuid)'::regprocedure, $o$    'documents', (select$o$, $n$    'files', app._project_files(pj), 'files_note', app._files_note(pj),
    'documents', (select$n$);
select pg_temp.patch_fn('app.project_get(jsonb)'::regprocedure, $o$    'history', (select$o$, $n$    'files', case when app._client_staff(app.me(), pj.client_id, pj.id) then app._project_files(pj) end, 'files_note', app._files_note(pj),
    'history', (select$n$);
select pg_temp.patch_fn('app.view_as_read(uuid, uuid, text, jsonb)'::regprocedure, $o$        when 'invoice' then app.invoice_doc$o$, $n$        when 'file' then app.client_file(c, v_id)
        when 'invoice' then app.invoice_doc$n$);
-- a deleted account takes its private files with it, whatever the setting says
select pg_temp.patch_fn('app.client_delete_finish(text)'::regprocedure, $o$  update app.referral_partner set name = 'Deleted client'$o$, $n$  update app.project_file f set delete_at = now() from app.project pj where pj.id = f.project_id and pj.client_id = c.id and f.removed_at is null;
  update app.referral_partner set name = 'Deleted client'$n$);

-- ---------------------------------------------------------------- 5. two accounts of one person, joined
-- An Admin joins them after reading what moves. The joined account stays as a closed row that points to the one that is kept. Its email address opens the
-- kept account only after that address confirms by link. The books are never rewritten: a line keeps the account it was booked on, and the report adds both up.
alter table app.client add column merged_into uuid references app.client (id) on delete restrict, add column merged_at timestamptz,
  add column alias_confirmed_at timestamptz, add column alias_token_sha256 text check (alias_token_sha256 ~ '^[0-9a-f]{64}$'), add column alias_expires_at timestamptz,
  add constraint client_merged_closed check (merged_into is null or (merged_into <> id and closed_at is not null));
create index client_merged_into on app.client (merged_into) where merged_into is not null;
create unique index client_alias_token on app.client (alias_token_sha256) where alias_token_sha256 is not null;

create function app._plain_name(v text) returns text language sql immutable set search_path = pg_catalog as $$ select nullif(lower(regexp_replace(btrim(v), '\s+', ' ', 'g')), '') $$;
-- a suggestion, never more: another open account with the same name and the same company
create function app._client_twin(c app.client) returns app.client language sql stable set search_path = app, pg_temp as $$
  select o.* from app.client o where c.closed_at is null and o.closed_at is null and o.id <> c.id and app._plain_name(o.name) = app._plain_name(c.name) and app._plain_name(o.company) = app._plain_name(c.company) order by o.created_at limit 1 $$;

create function app._client_join_block(k app.client, d app.client) returns text language sql stable set search_path = app, pg_temp as $$
  select case when k.id is null or d.id is null then 'There is no open account with that email address.'
    when k.id = d.id then 'That is the same account. Pick another one.'
    when k.closed_at is not null or d.closed_at is not null then 'One of these accounts is closed. Only two open accounts can be joined.'
    when k.delete_asked_at is not null or d.delete_asked_at is not null or exists (select 1 from app.client_delete_ask a where a.client_id in (k.id, d.id) and a.used_at is null and a.expires_at > now()) then 'The client asked to delete one of these accounts. Answer that first.'
    -- an open link in the other mailbox would open the account that is kept, before that address is confirmed
    when exists (select 1 from app.proposal x where x.client_id = d.id and x.status = 'sent') or exists (select 1 from app.project x where x.client_id = d.id and x.signed_at is null and x.status <> 'cancelled') then 'The account you want to join has a proposal that is open or not signed yet. Let the client sign it, or withdraw it, then join the accounts.'
    when d.activated_at is not null and k.activated_at is null then 'The client uses the other account. Keep that one and join this one to it.' end $$;
create function app._client_join_moves(d uuid) returns jsonb language sql stable set search_path = app, pg_temp as $$
  select jsonb_build_object('projects', (select count(*) from app.project where client_id = d), 'proposals', (select count(*) from app.proposal where client_id = d), 'invoices', (select count(*) from app.invoice where client_id = d),
    'payments', (select count(*) from app.payment where party_id = d), 'documents', (select count(*) from app.document x where x.party_id = d or x.subject in (select 'project:' || id from app.project where client_id = d)),
    'files', (select count(*) from app.project_file f join app.project j on j.id = f.project_id where j.client_id = d and f.removed_at is null), 'messages', (select count(*) from app.project_message m join app.project j on j.id = m.project_id where j.client_id = d),
    'updates', (select count(*) from app.notice where client_id = d and audience = 'client'), 'reviews', (select count(*) from app.review where client_id = d),
    'rewards', (select count(*) from app.referral_reward r join app.referral_partner p on p.id = r.partner_id where p.client_id = d)) $$;
create function app._email_consent(p_email text) returns text language sql stable set search_path = app, pg_temp as $$
  select c.status from app.contact_consent c where lower(btrim(c.email)) = lower(p_email) and c.channel = 'email' and c.brand_id = 'tokenrocket' order by c.at desc, c.id desc limit 1 $$;

create function app.client_join_get(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare k app.client; d app.client; v jsonb; v_find text := lower(btrim(coalesce(p ->> 'email', '')));
begin
  perform app.need_role('admin');
  select * into k from app.client where id = app._inbox_uuid(p ->> 'keep');
  if k.id is null then raise exception 'That client was not found.' using errcode = 'P0001'; end if;
  if nullif(p ->> 'drop', '') is not null then select * into d from app.client where id = app._inbox_uuid(p ->> 'drop');
  elsif v_find <> '' then select * into d from app.client where email = v_find; end if;
  v := (select jsonb_object_agg(x.what, jsonb_build_object('id', x.id, 'name', x.name, 'email', x.email, 'company', x.company, 'country', x.country, 'created_at', x.created_at, 'activated_at', x.activated_at, 'last_sign_in_at', x.last_sign_in_at, 'projects', (select count(*) from app.project where client_id = x.id)))
    from (select 'keep' as what, k.* union all select 'drop', d.* where d.id is not null) x);
  v := v || jsonb_build_object('twin', (select jsonb_build_object('id', t.id, 'name', t.name, 'email', t.email) from app._client_twin(k) t where t.id is not null));
  if d.id is null and v_find = '' and nullif(p ->> 'drop', '') is null then return v; end if;
  v := v || jsonb_build_object('block', app._client_join_block(k, d));
  if v ->> 'block' is not null then return v; end if;
  v := v || jsonb_build_object('moves', app._client_join_moves(d.id), 'same_name', app._plain_name(k.name) = app._plain_name(d.name),
    'no_marketing', coalesce(app._email_consent(k.email) in ('withdrawn', 'none'), false) or coalesce(app._email_consent(d.email) in ('withdrawn', 'none'), false));
  return v || jsonb_build_object('seen', encode(sha256(convert_to((v -> 'keep' ->> 'id') || (v -> 'drop' ->> 'id') || (v ->> 'moves') || (v ->> 'no_marketing'), 'UTF8')), 'hex'));
end $$;

create function app.client_join(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare k app.client; d app.client; s jsonb; v_why text; rk app.referral_partner; rd app.referral_partner; v_stop text;
begin
  perform app.need_role('admin');
  if app._agent_is(app.me()) then raise exception 'Accounts are joined by people.' using errcode = '42501'; end if;
  perform 1 from app.client where id in (app._inbox_uuid(p ->> 'keep'), app._inbox_uuid(p ->> 'drop')) order by id for update;
  select * into k from app.client where id = app._inbox_uuid(p ->> 'keep');
  select * into d from app.client where id = app._inbox_uuid(p ->> 'drop');
  v_why := app._client_join_block(k, d);
  if v_why is not null then raise exception '%', v_why using errcode = 'P0001'; end if;
  s := app.client_join_get(jsonb_build_object('keep', k.id, 'drop', d.id));
  if p ->> 'seen' is distinct from s ->> 'seen' then raise exception 'Something changed since you opened the page. Read what moves and press the button again.' using errcode = 'P0001'; end if;
  if coalesce(p ->> 'sure', '') <> 'true' then raise exception 'Tick that both accounts are of the same person.' using errcode = 'P0001'; end if;
  if coalesce(p ->> 'token', '') !~ '^[A-Za-z0-9_-]{20,64}$' or coalesce(p ->> 'token_sha256', '') !~ '^[0-9a-f]{64}$' then raise exception 'That did not work. Try again.' using errcode = 'P0001'; end if;

  -- the conversation first, while it still knows whose records are whose
  perform app.inbox_moved(d.id::text, k.id::text);
  update app.project set client_id = k.id where client_id = d.id;
  update app.proposal set client_id = k.id where client_id = d.id;
  update app.invoice set client_id = k.id where client_id = d.id;
  update app.pay_link set client_id = k.id where client_id = d.id;
  update app.crypto_quote set client_id = k.id where client_id = d.id;
  update app.review set client_id = k.id where client_id = d.id;
  update app.notice set client_id = k.id where client_id = d.id;
  update app.payment set party_id = k.id where party_id = d.id;
  update app.document set party_id = k.id where party_id = d.id;
  update app.sign_request set party_id = k.id where party_id = d.id;
  perform app.sign_doc_party_moved('client', d.id, k.id);
  update app.data_check_answer a set subject_id = k.id where a.subject_id = d.id and not exists (select 1 from app.data_check_answer b where b.key = a.key and b.subject_id = k.id);
  update app.data_check_reminder a set subject_id = k.id where a.subject_id = d.id and not exists (select 1 from app.data_check_reminder b where b.subject = a.subject and b.subject_id = k.id);
  update app.notify_held set owner_key = k.id::text, to_address = k.email where owner_kind = 'client' and owner_key = d.id::text and digested_at is null;
  -- To dos and alerts open the account that is kept
  update app.todo t set done_at = now() where t.done_at is null and position(d.id::text in t.subject) > 0 and exists (select 1 from app.todo o where o.done_at is null and o.subject = replace(t.subject, d.id::text, k.id::text));
  update app.todo set subject = replace(subject, d.id::text, k.id::text), url = replace(url, d.id::text, k.id::text) where done_at is null and (position(d.id::text in coalesce(subject, '')) > 0 or position(d.id::text in coalesce(url, '')) > 0);
  update app.alert set url = replace(url, d.id::text, k.id::text) where read_at is null and position(d.id::text in url) > 0;
  -- the referral link: one reward list. Both links stay good
  select * into rk from app.referral_partner where client_id = k.id; select * into rd from app.referral_partner where client_id = d.id;
  if rd.id is not null and rk.id is null then update app.referral_partner set client_id = k.id, email = k.email where id = rd.id;
  elsif rd.id is not null then
    update app.referral_reward set partner_id = rk.id where partner_id = rd.id;
    update app.lead set ref_code = rk.code where ref_code = rd.code;
  end if;
  -- the stricter choice wins: a no to marketing on one address is a no on both, a yes is never carried over, and an email topic that was off stays off
  v_stop := case when 'withdrawn' in (app._email_consent(k.email), app._email_consent(d.email)) then 'withdrawn' when 'none' in (app._email_consent(k.email), app._email_consent(d.email)) then 'none' end;
  if v_stop is not null then insert into app.contact_consent (email, brand_id, channel, status, basis) select x, 'tokenrocket', 'email', v_stop, 'express' from unnest(array[k.email, d.email]) x where app._email_consent(x) is distinct from v_stop; end if;
  insert into app.notify_pref (owner_kind, owner_id, topic, channel, enabled) select 'client', k.id, n.topic, n.channel, false from app.notify_pref n where n.owner_kind = 'client' and n.owner_id = d.id and not n.enabled
    on conflict (owner_kind, owner_id, topic, channel) do update set enabled = false, updated_at = now();
  delete from app.notify_pref where owner_kind = 'client' and owner_id = d.id;
  delete from app.notify_setting where owner_kind = 'client' and owner_id = d.id;
  -- its sessions end, on the web and in the app, and any link that was on its way
  perform app.client_session_end_all(d.id);
  update app.view_as set ended_at = now() where client_id = d.id and ended_at is null;
  update app.client set merged_into = k.id, alias_confirmed_at = null where merged_into = d.id;   -- a third address confirms again for the account that is kept now
  update app.client set merged_into = k.id, merged_at = now(), closed_at = now(), alias_token_sha256 = p ->> 'token_sha256', alias_expires_at = now() + interval '7 days' where id = d.id;
  update app.client set company = coalesce(company, d.company), country = coalesce(country, d.country), phone = coalesce(phone, d.phone), lead_id = coalesce(lead_id, d.lead_id), second_name = coalesce(second_name, d.second_name), second_email = coalesce(second_email, d.second_email),
    last_sign_in_at = greatest(last_sign_in_at, d.last_sign_in_at) where id = k.id;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'client_join', k.id::text, jsonb_build_object('joined', d.id, 'moved', s -> 'moves', 'marketing', coalesce(v_stop, 'as it was')));
  perform app.note_activity('client_join', 'Joined two accounts of ' || k.name, '/admin/clients?history=' || k.id, app.me()::text, 'client', k.id::text);
  perform app.notify('client_joined', 'client', k.id, null, null, jsonb_build_object('name', k.name, 'email', k.email, 'other', app.mask(d.email)), true, 'client_joined|' || d.id);
  insert into app.email_job (code, to_address, category, data) values ('client_join_confirm', d.email, 'transactional', jsonb_build_object('name', d.name, 'other', app.mask(k.email), 'token', p ->> 'token', 'days', 7, 'first', true));
  perform app.live_bump(array['projects', 'todos', 'activity']);
  return jsonb_build_object('ok', true, 'id', k.id, 'note', 'The accounts are joined. Both addresses got an email.');
end $$;

-- the address of a joined account: confirmed, it stands for the kept account; not yet, it gets the confirm link again, and the page says the same either way
create function app._client_alias(p_email text, p_token text, p_token_sha256 text) returns app.client language plpgsql set search_path = app, pg_temp as $$
declare m app.client; k app.client;
begin
  select * into m from app.client where email = p_email and merged_into is not null for update;
  select * into k from app.client where id = m.merged_into and closed_at is null and activated_at is not null;
  if k.id is null then return null; end if;
  if m.alias_confirmed_at is null then
    update app.client set alias_token_sha256 = p_token_sha256, alias_expires_at = now() + interval '7 days' where id = m.id;
    insert into app.email_job (code, to_address, category, data) values ('client_join_confirm', m.email, 'transactional', jsonb_build_object('name', m.name, 'other', app.mask(k.email), 'token', p_token, 'days', 7, 'first', false));
    return null;
  end if;
  k.email := m.email;
  return k;
end $$;
create function app.client_join_confirm(p_token_sha256 text) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare m app.client;
begin
  update app.client set alias_confirmed_at = now(), alias_token_sha256 = null, alias_expires_at = null where alias_token_sha256 = coalesce(p_token_sha256, '') and alias_expires_at > now() and merged_into is not null returning * into m;
  if m.id is null then raise exception 'That link was used already or ran out. Ask for a sign-in link with this address and we send a new one.' using errcode = 'P0001'; end if;
  insert into app.audit_log (actor, action, subject, detail) values ('client:' || m.merged_into, 'client_join_confirmed', m.merged_into::text, jsonb_build_object('joined', m.id));
  return jsonb_build_object('ok', true);
end $$;
select pg_temp.patch_fn('app.client_link_begin(text, text, text, text)'::regprocedure, $o$  if c.id is null then return jsonb_build_object('ok', true); end if;$o$, $n$  if c.id is null then c := app._client_alias(app.email_norm(p_email), p_token, p_token_sha256); end if;
  if c.id is null then return jsonb_build_object('ok', true); end if;$n$);
-- the company sign-in proves an address to the hub, not to us: an address that did not confirm by our link opens nothing
select pg_temp.patch_fn('app.client_for_almash(text)'::regprocedure, $o$   where email = lower(btrim(p_email)) and$o$, $n$   where id = coalesce((select m.merged_into from app.client m where m.email = lower(btrim(p_email)) and m.alias_confirmed_at is not null), (select m.id from app.client m where m.email = lower(btrim(p_email)))) and$n$);
-- a new proposal to that address goes to the kept account, never to a second life of the joined one
select pg_temp.patch_fn('app.proposal_send(jsonb)'::regprocedure, $o$  returning id into v_client;$o$, $n$  returning coalesce(merged_into, id) into v_client;$n$);
select pg_temp.patch_fn('app._inbox_people()'::regprocedure, 'unnest(array[k.email, k.second_email]) x', 'lateral unnest(array[k.email, k.second_email] || array(select m.email from app.client m where m.merged_into = k.id)) x');
select pg_temp.patch_fn('app.int_customer_lookup(text, text)'::regprocedure, 'c.lead_id = h.id', '(c.lead_id = h.id or exists (select 1 from app.client m where m.merged_into = c.id and m.lead_id = h.id))');
select pg_temp.patch_fn(f.oid::regprocedure, $o$from (select party_id, sum(credit_cents - debit_cents) owed from app.journal_line$o$, $n$from (select coalesce((select m.merged_into from app.client m where m.id = party_id), party_id) as party_id, sum(credit_cents - debit_cents) owed from app.journal_line$n$) from pg_proc f where f.pronamespace = 'app'::regnamespace and f.proname = 'ledger_report';
-- a link of the joined account that somebody still shares counts for the kept one
create function app.lead_ref_joined() returns trigger language plpgsql security definer set search_path = app, pg_temp as $$
begin
  new.ref_code := coalesce((select rk.code from app.referral_partner rd join app.client m on m.id = rd.client_id and m.merged_into is not null join app.referral_partner rk on rk.client_id = m.merged_into where rd.code = new.ref_code), new.ref_code);
  return new;
end $$;
create trigger lead_ref_joined before insert on app.lead for each row when (new.ref_code is not null) execute function app.lead_ref_joined();
-- a deleted account takes the details of the accounts joined to it along
do $$ declare d text := pg_get_functiondef('app.client_delete_finish(text)'::regprocedure); v_top text := E'  v_anon := \'deleted-\''; v_end text := E'  perform app.todo_done(\'client_delete:\' || c.id);';
begin
  if position(v_top in d) = 0 or position(v_end in d) = 0 then raise exception 'the text to change was not found in client_delete_finish'; end if;
  execute replace(replace(d, v_top, E'  for c in select x.* from app.client x where x.id = a.client_id or x.merged_into = a.client_id order by x.merged_into is null loop\n' || v_top), v_end, E'  end loop;\n' || v_end);
end $$;
select pg_temp.patch_fn('app.admin_clients(jsonb)'::regprocedure, $o$'projects', (select count(*)$o$, $n$'merged_into', c.merged_into, 'merged_name', (select m.name || ', ' || m.email from app.client m where m.id = c.merged_into), 'alias_confirmed_at', c.alias_confirmed_at,
    'joined', (select coalesce(jsonb_agg(jsonb_build_object('email', m.email, 'confirmed', m.alias_confirmed_at is not null) order by m.merged_at), '[]') from app.client m where m.merged_into = c.id), 'twin', (select t.id from app._client_twin(c) t), 'projects', (select count(*)$n$);
select pg_temp.patch_fn('app.project_get(jsonb)'::regprocedure, $o$'client_id', pj.client_id, 'may_email'$o$, $n$'client_id', pj.client_id, 'twin', (select jsonb_build_object('id', case when app.my_role() = 'admin' then t.id end, 'email', case when app.my_role() = 'admin' then t.email else app.mask(t.email) end) from app._client_twin(c) t where t.id is not null), 'may_email'$n$);
insert into app.notice_topic (code, audience, topic, label, locked) values ('client_joined', 'client', 'account', 'Two of your accounts were joined', true);
revoke all on function app._plain_name(text), app._client_twin(app.client), app._client_join_block(app.client, app.client), app._client_join_moves(uuid), app._email_consent(text), app.client_join_get(jsonb), app.client_join(jsonb), app._client_alias(text, text, text), app.client_join_confirm(text), app.lead_ref_joined() from public, anon, authenticated, service_role;
grant execute on function app.client_join_confirm(text) to service_role;
do $$ declare f record; begin
  for f in select oid::regprocedure sig from pg_proc where pronamespace = 'app'::regnamespace and proname = 'door_route' loop
    perform pg_temp.patch_fn(f.sig, $o$    when 'admin_do:client_close' then$o$, $n$    when 'admin_read:client_join' then return app.client_join_get(p);
    when 'admin_do:client_join' then return app.client_join(p);
    when 'admin_do:client_close' then$n$);
  end loop;
end $$;

update app.schema_marker set version = 165, applied_at = now();
