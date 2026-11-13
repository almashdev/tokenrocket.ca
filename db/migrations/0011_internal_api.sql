-- Read models and actions for the hub contract (internal API v1), the shared phone line lookup, missed calls,
-- the minute tick jobs, IndexNow queue, and the pinned service_role grants.
-- ported from carmacars 1153_r35g_unassigned_lead_alerts, 0235_tasks_close_themselves, 0097 (indexnow queue): rewritten.

create table app.idempotency (key text primary key, answer jsonb not null, at timestamptz not null default now());
create table app.indexnow_queue (
  path      text primary key check (path ~ '^/'),
  queued_at timestamptz not null default now(),
  sent_at   timestamptz,
  attempts  integer not null default 0,
  last_status integer
);
alter table app.idempotency enable row level security; revoke all on app.idempotency from public, anon, authenticated;
alter table app.indexnow_queue enable row level security; revoke all on app.indexnow_queue from public, anon, authenticated;

create function app.health() returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('db_schema', (select version from app.schema_marker), 'now', now()) $$;

create function app.int_todos(p_status text, p_limit integer, p_offset integer) returns jsonb language sql stable security definer set search_path = app as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'detail', t.detail,
    'priority', case t.priority when 1 then 'high' when 3 then 'low' else 'normal' end, 'due_at', t.due::timestamptz, 'role', t.role, 'assignee_staff_id', t.assignee_id,
    'status', case when t.done_at is not null then 'closed' when t.snoozed_until > now() then 'snoozed' else 'open' end, 'url', t.url, 'opened_at', t.created_at, 'closed_at', t.done_at)
    order by t.created_at desc, t.id), '[]')
  from (select * from app.todo where case p_status when 'open' then done_at is null when 'closed' then done_at is not null else true end
        order by created_at desc, id limit p_limit offset p_offset) t $$;
create function app.int_alerts(p_open boolean, p_limit integer, p_offset integer) returns jsonb language sql stable security definer set search_path = app as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'severity', a.severity, 'title', a.title, 'detail', a.detail, 'role', a.role, 'url', a.url, 'raised_at', a.raised_at, 'cleared_at', a.cleared_at)
    order by a.raised_at desc, a.id), '[]')
  from (select * from app.site_alert where (not coalesce(p_open, false)) or cleared_at is null order by raised_at desc, id limit p_limit offset p_offset) a $$;
create function app.int_activity(p_limit integer, p_offset integer) returns jsonb language sql stable security definer set search_path = app as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id::text, 'at', a.at, 'actor_staff_id', case when a.actor ~ '^[0-9a-f-]{36}$' then a.actor end,
    'actor_label', case when a.actor ~ '^[0-9a-f-]{36}$' then coalesce((select name from app.staff where id::text = a.actor), 'Staff') else coalesce(a.actor, 'system') end,
    'verb', a.kind, 'object_kind', a.object_kind, 'object_id', a.object_id, 'summary', a.summary, 'url', a.url) order by a.at desc, a.id desc), '[]')
  from (select * from app.activity order by at desc, id desc limit p_limit offset p_offset) a $$;
create function app.int_leads(p_limit integer, p_offset integer, p_status text default null) returns jsonb language sql stable security definer set search_path = app as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'created_at', l.created_at, 'status', l.status, 'source', l.source, 'name', l.name, 'has_email', l.email is not null,
    'has_phone', l.phone is not null, 'assignee_staff_id', l.owner_id, 'last_contact_at', l.last_contact_at, 'next_step', l.next_step, 'value_cents', null, 'currency', null,
    'customer_id', l.id, 'url', '/staff/leads/' || l.id) order by l.created_at desc, l.id), '[]')
  from (select * from app.lead where p_status is null or status = p_status order by created_at desc, id limit p_limit offset p_offset) l $$;
create function app.int_orders(p_limit integer, p_offset integer) returns jsonb language sql stable security definer set search_path = app as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'kind', 'enquiry', 'number', e.number, 'status', e.status,
    'status_group', case e.status when 'new' then 'new' when 'reviewing' then 'active' when 'proposal' then 'waiting' when 'won' then 'done' else 'cancelled' end,
    'placed_at', e.created_at, 'starts_at', e.launch_date::timestamptz, 'ends_at', null, 'customer_id', e.lead_id, 'customer_name', (select name from app.lead where id = e.lead_id),
    'total_cents', 0, 'paid_cents', 0, 'balance_cents', 0, 'currency', 'USD', 'assignee_staff_id', e.assignee_id, 'url', '/staff/leads/' || e.lead_id) order by e.created_at desc, e.id), '[]')
  from (select * from app.enquiry order by created_at desc, id limit p_limit offset p_offset) e $$;
create function app.int_staff(p_limit integer, p_offset integer) returns jsonb language sql stable security definer set search_path = app as $$
  select coalesce(jsonb_agg(jsonb_build_object('staff_id', s.id, 'role', s.role, 'functions', '[]'::jsonb, 'last_active_at', s.last_sign_in_at,
    'open_todos', (select count(*) from app.todo t where t.assignee_id = s.id and t.done_at is null), 'on_shift', coalesce(s.last_sign_in_at > now() - interval '12 hours', false)) order by s.id), '[]')
  from (select * from app.staff where active order by id limit p_limit offset p_offset) s $$;
create function app.int_customer_changes(p_limit integer, p_offset integer, p_since timestamptz default null) returns jsonb language sql stable security definer set search_path = app as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'kind', 'prospect', 'name', l.name, 'email', l.email, 'email_verified', false, 'phone', l.phone, 'phone_verified', false,
    'updated_at', l.updated_at, 'deleted', false) order by l.updated_at, l.id), '[]')
  from (select * from app.lead where status <> 'spam' and (p_since is null or updated_at > p_since) order by updated_at, id limit p_limit offset p_offset) l $$;
create function app.customer_card(l app.lead) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('id', l.id, 'kind', 'prospect', 'name', l.name, 'since', l.created_at, 'orders_count', (select count(*) from app.enquiry where lead_id = l.id),
    'lifetime_cents', 0, 'currency', 'USD', 'last_order_at', (select max(created_at) from app.enquiry where lead_id = l.id),
    'open_orders', (select count(*) from app.enquiry where lead_id = l.id and status in ('new', 'reviewing', 'proposal')),
    'consent', jsonb_build_object('email', coalesce((select status from app.contact_consent c where c.email = l.email and c.brand_id = 'tokenrocket' and c.channel = 'email' order by at desc limit 1), 'none'),
                                  'text', coalesce((select status from app.contact_consent c where c.phone = l.phone and c.brand_id = 'tokenrocket' and c.channel = 'text' order by at desc limit 1), 'none')),
    'flags', to_jsonb(array_remove(array[case when l.intent_level = 'hot' then 'hot_lead' end, case when l.hold_until > now() then 'on_hold' end], null)),
    'url', '/staff/leads/' || l.id) $$;
create function app.int_customer(p_id uuid) returns jsonb language sql stable security definer set search_path = app as $$
  select app.customer_card(l) from app.lead l where l.id = p_id $$;
-- The shared phone line: one indexed read by E.164 phone (or email). The hub does the cross-business match.
create function app.int_customer_lookup(p_phone text default null, p_email text default null) returns jsonb language sql stable security definer set search_path = app as $$
  with hit as (select * from app.lead l where status <> 'spam' and ((p_phone is not null and l.phone = p_phone) or (p_email is not null and lower(l.email) = lower(p_email))) order by created_at desc limit 5)
  select jsonb_build_object('found', exists (select 1 from hit), 'biz', 'tokenrocket',
    'customers', (select coalesce(jsonb_agg(app.customer_card(h) || jsonb_build_object('balance_cents', 0,
      'open_items', (select coalesce(jsonb_agg(jsonb_build_object('kind', 'enquiry', 'id', e.id, 'number', e.number, 'status', e.status, 'title', e.project_name, 'updated_at', e.updated_at, 'url', '/staff/leads/' || e.lead_id)), '[]')
                     from app.enquiry e where e.lead_id = h.id and e.status in ('new', 'reviewing', 'proposal')),
      'lead_status', h.status)), '[]') from hit h)) $$;

create function app.int_changes() returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('todos', app.int_todos('open', 50, 0), 'alerts', app.int_alerts(true, 50, 0), 'activity', app.int_activity(20, 0),
    'counts', jsonb_build_object('open_todos', (select count(*) from app.todo where done_at is null), 'open_alerts', (select count(*) from app.site_alert where cleared_at is null),
      'new_leads', (select count(*) from app.lead where status = 'new'), 'unassigned_leads', (select count(*) from app.lead where owner_id is null and status in ('new', 'contacted', 'qualified', 'quoted')),
      'open_orders', (select count(*) from app.enquiry where status in ('new', 'reviewing', 'proposal')))) $$;

-- Staff actions from the hub (spec 7.5). The actor is the hub's verified staff member; the same rules as the portal apply.
create function app.int_action(p_key text, p_staff uuid, p_action text, p_target jsonb, p_params jsonb) returns jsonb
language plpgsql security definer set search_path = app as $$
declare v_role text; v_prior jsonb; v jsonb; v_id text := p_target ->> 'id';
begin
  select answer into v_prior from app.idempotency where key = p_key and at > now() - interval '24 hours';
  if v_prior is not null then return v_prior; end if;
  select role into v_role from app.staff where id = p_staff and active;
  if v_role is null then raise exception 'You do not have access.' using errcode = '42501'; end if;
  if v_id !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then raise exception 'That item was not found.'; end if;
  perform set_config('app.staff_id', p_staff::text, true);
  perform set_config('app.staff_role', v_role, true);
  insert into app.audit_log (actor, action, subject, detail) values (p_staff::text, 'hub_action', p_action, jsonb_build_object('target', v_id));
  case p_action
    when 'todo.close' then v := app.todo_close(jsonb_build_object('id', v_id));
    when 'todo.snooze' then v := app.todo_snooze(jsonb_build_object('id', v_id, 'days', p_params -> 'days'));
    when 'todo.assign' then v := app.todo_assign(jsonb_build_object('id', v_id, 'staff_id', p_params -> 'staff_id'));
    when 'lead.assign' then
      if v_role <> 'admin' and (p_params ->> 'staff_id')::uuid <> p_staff then raise exception 'Only an Admin assigns a lead to someone else.' using errcode = '42501'; end if;
      update app.lead set owner_id = (p_params ->> 'staff_id')::uuid, claimed_at = now(), updated_at = now() where id = v_id::uuid;
      v := jsonb_build_object('ok', true);
    when 'lead.note' then v := app.lead_add_note(jsonb_build_object('id', v_id, 'body', p_params -> 'body'));
    when 'lead.status' then v := app.lead_set_status(jsonb_build_object('id', v_id, 'status', p_params -> 'status', 'reason', p_params -> 'reason'));
    when 'order.note' then v := app.lead_add_note(jsonb_build_object('id', (select lead_id from app.enquiry where id = v_id::uuid), 'body', p_params -> 'body'));
    else raise exception 'That action is not available.' using errcode = '42883';
  end case;
  insert into app.idempotency (key, answer) values (p_key, v) on conflict (key) do update set answer = excluded.answer, at = now();
  return v;
end $$;

-- A missed call the hub reports: a known number gets a call-back to-do on its lead, an unknown one becomes a lead first.
create function app.missed_call(p_phone text, p_call_id text default null) returns jsonb language plpgsql security definer set search_path = app as $$
declare v_lead uuid; v_new boolean := false;
begin
  if p_phone !~ '^\+[0-9]{8,15}$' then raise exception 'The phone number must be in E.164 form.'; end if;
  select id into v_lead from app.lead where phone = p_phone and status <> 'spam' order by created_at desc limit 1;
  if v_lead is null then
    insert into app.lead (phone, source, form, brand_id, dedupe_key) values (p_phone, 'missed_call', 'phone', 'tokenrocket', 'tokenrocket|call|' || p_phone || '|' || current_date)
    on conflict (dedupe_key) do update set updated_at = now() returning id into v_lead;
    v_new := true;
  end if;
  perform app.todo_open('call_back:' || v_lead, 'call_back', 'Call back a missed call', 'sales', '/staff/leads/' || v_lead, 1, 'A caller could not be answered. Call back from the shared line.');
  perform app.note_activity('missed_call', 'Missed call logged', '/staff/leads/' || v_lead, 'system', 'lead', v_lead::text);
  perform app.live_bump(array['leads', 'todos']);
  return jsonb_build_object('lead_id', v_lead, 'new_lead', v_new);
end $$;

-- The minute tick: unassigned lead alerts, stale claims back to the pool, to-dos that close themselves, the outbox watch, purges.
create function app.tick_minute() returns jsonb language plpgsql security definer set search_path = app as $$
declare l record; s record; a text; n_alert integer := 0; n_release integer := 0;
begin
  for l in select ld.id, e.number from app.lead ld left join lateral (select number from app.enquiry where lead_id = ld.id order by created_at desc limit 1) e on true
            where ld.owner_id is null and ld.status in ('new', 'contacted', 'qualified', 'quoted') and ld.unassigned_alerted_at is null
              and (ld.hold_until is null or ld.hold_until <= now())
              and ld.created_at <= now() - make_interval(mins => app.setting_int('leads.unassigned_alert_minutes', 10)) loop
    for s in select id from app.staff where active and role in ('admin', 'sales') loop
      insert into app.alert (staff_id, code, tier, title, body, url, grp) values (s.id, 'lead_unassigned', 'urgent', 'A lead is waiting for an owner', coalesce('Enquiry ' || l.number, 'A new lead') || ' has nobody on it yet.', '/staff/leads/' || l.id, 'leads');
    end loop;
    perform app.todo_open('lead_unassigned:' || l.id, 'lead_unassigned', 'Claim the waiting lead' || coalesce(' ' || l.number, ''), 'sales', '/staff/leads/' || l.id, 1);
    for a in select lower(x) from jsonb_array_elements_text(app.setting('email.staff_notify')) x loop
      insert into app.email_job (code, to_address, category, data, dedupe_key) values ('staff_enquiry_waiting', a, 'staff', jsonb_build_object('number', l.number, 'lead_id', l.id,
        'minutes', app.setting_int('leads.unassigned_alert_minutes', 10)), 'staff_enquiry_waiting|' || l.id || '|' || a) on conflict (dedupe_key) do nothing;
    end loop;
    update app.lead set unassigned_alerted_at = now() where id = l.id;
    n_alert := n_alert + 1;
  end loop;
  for l in select id from app.lead where owner_id is not null and first_reply_at is null and status = 'new'
            and claimed_at <= now() - make_interval(mins => app.setting_int('leads.claim_minutes', 60)) loop
    update app.lead set owner_id = null, claimed_at = null, unassigned_alerted_at = null, updated_at = now() where id = l.id;
    perform app.note_activity('lead_released', 'A claim ran out and the lead went back to the pool', '/staff/leads/' || l.id, 'system', 'lead', l.id::text);
    n_release := n_release + 1;
  end loop;
  update app.todo t set done_at = now() where t.done_at is null and t.kind in ('lead_reply', 'lead_unassigned')
    and exists (select 1 from app.lead ld where t.subject in ('lead_reply:' || ld.id, 'lead_unassigned:' || ld.id) and (ld.status <> 'new' or (t.kind = 'lead_unassigned' and ld.owner_id is not null)));
  perform app.outbox_watch();
  perform app.rate_limit_purge();
  delete from app.sso_jti where expires_at < now();
  delete from app.idempotency where at < now() - interval '2 days';
  if n_alert + n_release > 0 then perform app.live_bump(array['leads', 'todos', 'alerts']); end if;
  return jsonb_build_object('unassigned_alerts', n_alert, 'claims_released', n_release);
end $$;

create function app.indexnow_take(p_limit integer default 100) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('key', app.setting_text('seo.indexnow_key'), 'paths', (select coalesce(jsonb_agg(path), '[]') from (select path from app.indexnow_queue where sent_at is null and attempts < 5 order by queued_at limit p_limit) q)) $$;
create function app.indexnow_done(p_paths jsonb, p_status integer) returns void language sql security definer set search_path = app as $$
  update app.indexnow_queue set attempts = attempts + 1, last_status = p_status, sent_at = case when p_status between 200 and 299 then now() end where path in (select jsonb_array_elements_text(p_paths)) $$;
create function app.indexnow_queue_service() returns trigger language plpgsql security definer set search_path = app as $$
begin
  insert into app.indexnow_queue (path) values ('/services/' || new.slug), ('/services'), ('/') on conflict (path) do update set queued_at = now(), sent_at = null, attempts = 0;
  return new;
end $$;
create trigger service_indexnow after insert or update on app.service for each row execute function app.indexnow_queue_service();

create function app.live_versions() returns jsonb language sql stable security definer set search_path = app as $$
  select coalesce(jsonb_object_agg(topic, version), '{}') from app.live_topic $$;

-- Grants. service_role (the server) may call exactly these; staff functions stay behind app.door. Pinned by db/tests/02_security.sql.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
  end loop;
end $$;
grant usage on schema app to service_role;
grant execute on function
  app.door(uuid, text, text, text, jsonb), app.site_public(), app.capture_enquiry(jsonb, text, text), app.my_request(text), app.track(jsonb, text, text),
  app.client_error_add(text, text, text), app.rate_check(text, integer, text), app.sso_jti_remember(text, timestamptz),
  app.staff_sign_in(uuid, text, text, text, boolean, text, text), app.session_ok(text, uuid), app.session_revoke(text, text), app.staff_sync(jsonb),
  app.local_admin_read(), app.local_admin_attempt(boolean, text),
  app.email_jobs_pending(integer), app.email_enqueue(uuid, text, text, text, text, text), app.email_job_skip(uuid), app.outbox_due(integer), app.outbox_result(jsonb),
  app.email_suppress(text, text), app.unsubscribe(text),
  app.health(), app.int_todos(text, integer, integer), app.int_alerts(boolean, integer, integer), app.int_activity(integer, integer), app.int_leads(integer, integer, text),
  app.int_orders(integer, integer), app.int_staff(integer, integer), app.int_customer_changes(integer, integer, timestamptz), app.int_customer(uuid),
  app.int_customer_lookup(text, text), app.int_changes(), app.int_action(text, uuid, text, jsonb, jsonb), app.missed_call(text, text),
  app.tick_minute(), app.indexnow_take(integer), app.indexnow_done(jsonb, integer), app.live_versions()
to service_role;

update app.schema_marker set version = 11, applied_at = now();
