-- Staff sign-in records and every staff read and write behind app.door.
-- ported from carmacars 0470_person_roles, 0950_r35y_sales_leads (claims, pool), 2320_r37_cs_lead_hold, 2321_r37_calls_first,
-- 0462_staff_alert_rules, 0800_r34n_caller_popup (notes part), 2720_r43_call_helper (script data): rewritten for this business.
alter table app.staff add constraint staff_role_check check (role in ('admin', 'sales', 'delivery', 'finance'));

create function app.staff_sign_in(p_id uuid, p_email text, p_name text, p_role text, p_owner boolean, p_sid text, p_via text default 'hub') returns void
language plpgsql security definer set search_path = app as $$
begin
  insert into app.staff (id, email, name, role, owner, last_sign_in_at) values (p_id, lower(p_email), coalesce(nullif(p_name, ''), 'Staff'), p_role, coalesce(p_owner, false), now())
  on conflict (id) do update set email = excluded.email, name = excluded.name, role = excluded.role, owner = excluded.owner, active = true, last_sign_in_at = now();
  insert into app.alert_prefs (staff_id) values (p_id) on conflict do nothing;
  insert into app.audit_log (actor, action, subject, detail) values (p_id::text, 'sign_in', p_sid, jsonb_build_object('via', p_via, 'role', p_role));
end $$;
create function app.session_ok(p_sid text, p_staff uuid) returns boolean language sql stable security definer set search_path = app as $$
  select not exists (select 1 from app.revoked_sessions where sid = p_sid) and exists (select 1 from app.staff where id = p_staff and active) $$;
create function app.session_revoke(p_sid text, p_reason text default null) returns void language sql security definer set search_path = app as $$
  insert into app.revoked_sessions (sid, reason) values (p_sid, left(p_reason, 200)) on conflict (sid) do nothing $$;
create function app.staff_sync(p jsonb) returns integer language plpgsql security definer set search_path = app as $$
declare s jsonb; n integer := 0;
begin
  for s in select * from jsonb_array_elements(coalesce(p -> 'staff', '[]'::jsonb)) loop
    if s ->> 'role' in ('admin', 'sales', 'delivery', 'finance') then
      insert into app.staff (id, email, name, role, owner, active) values ((s ->> 'staff_id')::uuid, lower(s ->> 'email'), coalesce(s ->> 'name', 'Staff'), s ->> 'role', coalesce((s ->> 'owner')::boolean, false), coalesce((s ->> 'active')::boolean, true))
      on conflict (id) do update set email = excluded.email, name = excluded.name, role = excluded.role, owner = excluded.owner, active = excluded.active;
    else
      update app.staff set active = false where id = (s ->> 'staff_id')::uuid;
    end if;
    n := n + 1;
  end loop;
  insert into app.audit_log (actor, action, detail) values ('hub', 'staff_sync', jsonb_build_object('count', n));
  return n;
end $$;

-- Break-glass (spec 6.6): the local admin signs in only when enabled; every use is audited.
create function app.local_admin_read() returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('enabled', enabled and password_hash is not null and totp_secret is not null, 'password_hash', password_hash, 'totp_secret', totp_secret) from app.local_admin $$;
create function app.local_admin_set(p_password_hash text, p_totp_secret text, p_enabled boolean) returns void language plpgsql security definer set search_path = app as $$
begin
  update app.local_admin set password_hash = coalesce(p_password_hash, password_hash), totp_secret = coalesce(p_totp_secret, totp_secret), enabled = p_enabled, updated_at = now();
  insert into app.audit_log (actor, action, detail) values ('system', 'local_admin_set', jsonb_build_object('enabled', p_enabled));
end $$;
create function app.local_admin_attempt(p_ok boolean, p_sid text) returns uuid language plpgsql security definer set search_path = app as $$
declare v constant uuid := '00000000-0000-4000-8000-00000000000a';
begin
  insert into app.audit_log (actor, action, subject, detail) values ('local_admin', case when p_ok then 'break_glass_sign_in' else 'break_glass_refused' end, p_sid, '{}');
  if not p_ok then return null; end if;
  perform app.staff_sign_in(v, 'local-admin@tokenrocket.invalid', 'Local admin', 'admin', true, p_sid, 'break_glass');
  insert into app.site_alert (code, severity, title, detail, role, url) values ('break_glass_used', 'critical', 'The local admin sign-in was used', 'Check the audit log.', 'admin', '/admin/audit')
  on conflict (code) where cleared_at is null do nothing;
  return v;
end $$;

-- ---------------------------------------------------------------- staff functions (reached only through app.door_route)
create function app.me() returns uuid language sql stable as $$ select nullif(current_setting('app.staff_id', true), '')::uuid $$;
create function app.my_role() returns text language sql stable as $$ select current_setting('app.staff_role', true) $$;
create function app.mask(p text) returns text language sql immutable as $$
  select case when p is null then null when p like '%@%' then left(p, 1) || '***@' || split_part(p, '@', 2) else left(p, 2) || ' *** *** ' || right(p, 2) end $$;
create function app.lim(p jsonb) returns integer language sql immutable as $$ select least(greatest(coalesce((p ->> 'limit')::integer, 50), 1), 200) $$;
create function app.off(p jsonb) returns integer language sql immutable as $$ select greatest(coalesce((p ->> 'offset')::integer, 0), 0) $$;

create function app.lead_row(l app.lead) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('id', l.id, 'created_at', l.created_at, 'status', l.status, 'name', l.name, 'project_name', l.project_name, 'form', l.form, 'source', l.source,
    'stage', l.stage, 'budget_band', l.budget_band, 'chain', l.chain, 'services', l.services, 'intent_score', l.intent_score, 'intent_level', l.intent_level,
    'owner_id', l.owner_id, 'owner_name', (select name from app.staff where id = l.owner_id), 'claimed_at', l.claimed_at, 'first_reply_at', l.first_reply_at,
    'hold_until', l.hold_until, 'next_step', l.next_step, 'country', l.country,
    'mine', l.owner_id = app.me(),
    -- contact details are masked for Sales until the lead is theirs (number masking)
    'email', case when app.my_role() = 'admin' or l.owner_id = app.me() then l.email else app.mask(l.email) end,
    'phone', case when app.my_role() = 'admin' or l.owner_id = app.me() then l.phone else app.mask(l.phone) end,
    'telegram', case when app.my_role() = 'admin' or l.owner_id = app.me() then l.telegram end,
    'reply_due_at', l.created_at + make_interval(mins => app.setting_int('leads.first_reply_target_minutes', 60))) $$;

create function app.leads_list(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(app.lead_row(l) order by l.created_at desc), '[]'),
    'pool', (select count(*) from app.lead where owner_id is null and status in ('new', 'contacted', 'qualified', 'quoted')))
  from (select * from app.lead l where (p ->> 'status' is null or l.status = p ->> 'status')
          and (coalesce((p ->> 'mine')::boolean, false) is false or l.owner_id = app.me())
          and (coalesce((p ->> 'pool')::boolean, false) is false or (l.owner_id is null and l.status in ('new', 'contacted', 'qualified', 'quoted')))
        order by l.created_at desc limit app.lim(p) offset app.off(p)) l $$;

create function app.lead_get(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select app.lead_row(l) || jsonb_build_object(
    'message', l.message, 'timeline', l.timeline, 'launch_date', l.launch_date, 'links', l.links, 'heard_from', l.heard_from, 'referrer', l.referrer, 'utm', l.utm,
    'outcome_reason', l.outcome_reason,
    'enquiries', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'number', e.number, 'status', e.status, 'created_at', e.created_at) order by e.created_at desc), '[]') from app.enquiry e where e.lead_id = l.id),
    'notes', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'body', n.body, 'at', n.at, 'author', (select name from app.staff where id = n.author)) order by n.at desc), '[]') from app.lead_note n where n.lead_id = l.id),
    'visits', (select coalesce(jsonb_agg(jsonb_build_object('at', s.at, 'kind', s.kind, 'path', s.path) order by s.at desc), '[]') from (select * from app.visitor_signal where visitor = l.visitor order by at desc limit 50) s))
  from app.lead l where l.id = (p ->> 'id')::uuid $$;

create function app.lead_claim(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare l app.lead;
begin
  select * into l from app.lead where id = (p ->> 'id')::uuid for update;
  if l.id is null then raise exception 'That lead was not found.'; end if;
  if l.owner_id is not null and l.owner_id <> app.me() then raise exception 'This lead is already claimed by a colleague.'; end if;
  if l.hold_until is not null and l.hold_until > now() and l.owner_id is distinct from app.me() then raise exception 'A colleague is on a call with this lead. Try again in a few minutes.'; end if;
  update app.lead set owner_id = app.me(), claimed_at = now(), updated_at = now() where id = l.id;
  update app.todo set assignee_id = app.me() where subject = 'lead_reply:' || l.id and done_at is null;
  update app.enquiry set assignee_id = app.me(), updated_at = now() where lead_id = l.id and assignee_id is null;
  perform app.note_activity('lead_claimed', 'Lead claimed', '/staff/leads/' || l.id, app.me()::text, 'lead', l.id::text);
  perform app.live_bump(array['leads', 'todos']);
  return jsonb_build_object('ok', true);
end $$;

create function app.lead_release(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
begin
  update app.lead set owner_id = null, claimed_at = null, unassigned_alerted_at = null, updated_at = now()
   where id = (p ->> 'id')::uuid and (owner_id = app.me() or app.my_role() = 'admin');
  if not found then raise exception 'Only the person who claimed this lead, or an Admin, can release it.'; end if;
  perform app.live_bump(array['leads']);
  return jsonb_build_object('ok', true);
end $$;

create function app.lead_set_status(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare l app.lead; v_status text := p ->> 'status';
begin
  select * into l from app.lead where id = (p ->> 'id')::uuid for update;
  if l.id is null then raise exception 'That lead was not found.'; end if;
  if v_status not in ('new', 'contacted', 'qualified', 'quoted', 'won', 'lost', 'spam') then raise exception 'Pick a status from the list.'; end if;
  if l.owner_id is distinct from app.me() and app.my_role() <> 'admin' then raise exception 'Claim this lead before you change it.'; end if;
  if v_status in ('lost', 'spam') and coalesce(btrim(p ->> 'reason'), '') = '' and v_status = 'lost' then raise exception 'Add the reason this lead was lost.'; end if;
  update app.lead set status = v_status, updated_at = now(), last_contact_at = case when v_status = 'contacted' then now() else last_contact_at end,
    first_reply_at = case when v_status <> 'new' and first_reply_at is null then now() else first_reply_at end,
    outcome_reason = case when v_status in ('won', 'lost', 'spam') then left(p ->> 'reason', 300) else outcome_reason end,
    closed_at = case when v_status in ('won', 'lost', 'spam') then now() else null end
   where id = l.id;
  if v_status <> 'new' then perform app.todo_done('lead_reply:' || l.id); perform app.todo_done('lead_unassigned:' || l.id); end if;
  if v_status in ('won', 'lost', 'spam') then update app.enquiry set status = case v_status when 'won' then 'won' when 'lost' then 'lost' else 'cancelled' end, updated_at = now() where lead_id = l.id and status in ('new', 'reviewing', 'proposal'); end if;
  perform app.note_activity('lead_status', 'Lead marked ' || v_status, '/staff/leads/' || l.id, app.me()::text, 'lead', l.id::text);
  perform app.live_bump(array['leads', 'todos', 'activity']);
  return jsonb_build_object('ok', true);
end $$;

create function app.lead_add_note(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
begin
  if length(btrim(coalesce(p ->> 'body', ''))) = 0 then raise exception 'Write the note first.'; end if;
  if length(p ->> 'body') > 2000 then raise exception 'Keep the note under 2,000 characters.'; end if;
  insert into app.lead_note (lead_id, author, body) values ((p ->> 'id')::uuid, app.me(), btrim(p ->> 'body'));
  update app.lead set updated_at = now(), next_step = coalesce(nullif(left(p ->> 'next_step', 200), ''), next_step) where id = (p ->> 'id')::uuid;
  perform app.live_bump(array['leads']);
  return jsonb_build_object('ok', true);
end $$;

-- Lead hold on a call: nobody else can claim it for a few minutes.
create function app.lead_hold(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
begin
  update app.lead set hold_until = now() + make_interval(mins => least(greatest(coalesce((p ->> 'minutes')::integer, 10), 1), 30)), updated_at = now() where id = (p ->> 'id')::uuid;
  return jsonb_build_object('ok', true);
end $$;

create function app.enquiries_list(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'number', e.number, 'status', e.status, 'project_name', e.project_name, 'stage', e.stage,
    'budget_band', e.budget_band, 'chain', e.chain, 'services', e.services, 'created_at', e.created_at, 'lead_id', e.lead_id,
    'assignee_name', (select name from app.staff where id = e.assignee_id)) order by e.created_at desc), '[]'))
  from (select * from app.enquiry e where (p ->> 'status' is null or e.status = p ->> 'status') order by created_at desc limit app.lim(p) offset app.off(p)) e $$;

create function app.enquiry_set_status(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
begin
  if p ->> 'status' not in ('new', 'reviewing', 'proposal', 'won', 'lost', 'cancelled') then raise exception 'Pick a status from the list.'; end if;
  update app.enquiry set status = p ->> 'status', updated_at = now() where id = (p ->> 'id')::uuid;
  if not found then raise exception 'That enquiry was not found.'; end if;
  perform app.note_activity('enquiry_status', 'Enquiry marked ' || (p ->> 'status'), '/staff/enquiries', app.me()::text, 'enquiry', p ->> 'id');
  perform app.live_bump(array['enquiries', 'activity']);
  return jsonb_build_object('ok', true);
end $$;

create function app.todos_list(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'detail', t.detail, 'priority', t.priority, 'due', t.due,
    'role', t.role, 'assignee_id', t.assignee_id, 'url', t.url, 'created_at', t.created_at, 'snoozed_until', t.snoozed_until) order by t.priority, t.created_at desc), '[]'))
  from (select * from app.todo t where t.done_at is null and (t.snoozed_until is null or t.snoozed_until <= now())
          and (app.my_role() = 'admin' or t.role is null or t.role = app.my_role() or t.assignee_id = app.me())
        order by priority, created_at desc limit app.lim(p)) t $$;
create function app.todo_close(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
begin
  update app.todo set done_at = now() where id = (p ->> 'id')::uuid and done_at is null;
  perform app.live_bump(array['todos']);
  return jsonb_build_object('ok', true);
end $$;
create function app.todo_snooze(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare d integer := coalesce((p ->> 'days')::integer, 1);
begin
  if d < 1 or d > 7 then raise exception 'A to-do can be snoozed for 1 to 7 days.'; end if;
  update app.todo set snoozed_until = now() + make_interval(days => d) where id = (p ->> 'id')::uuid and done_at is null;
  perform app.live_bump(array['todos']);
  return jsonb_build_object('ok', true);
end $$;
create function app.todo_assign(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
begin
  if not exists (select 1 from app.staff where id = (p ->> 'staff_id')::uuid and active) then raise exception 'That staff member is not active.'; end if;
  update app.todo set assignee_id = (p ->> 'staff_id')::uuid where id = (p ->> 'id')::uuid and done_at is null;
  perform app.live_bump(array['todos']);
  return jsonb_build_object('ok', true);
end $$;

create function app.alerts_list(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object(
    'rows', (select coalesce(jsonb_agg(to_jsonb(a) order by a.created_at desc), '[]') from (select id, code, tier, title, body, url, created_at, read_at from app.alert where staff_id = app.me() order by created_at desc limit app.lim(p)) a),
    'unread', (select count(*) from app.alert where staff_id = app.me() and read_at is null),
    'site', (select coalesce(jsonb_agg(to_jsonb(s) order by s.raised_at desc), '[]') from (select id, code, severity, title, detail, url, raised_at from app.site_alert where cleared_at is null and (role is null or role = app.my_role() or app.my_role() = 'admin')) s)) $$;
create function app.alert_read(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
begin
  update app.alert set read_at = now() where staff_id = app.me() and read_at is null and (p ->> 'id' is null or id = (p ->> 'id')::uuid);
  return jsonb_build_object('ok', true);
end $$;

create function app.visitors_live(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_object('sid', s.sid, 'visitor', s.visitor, 'first_at', s.first_at, 'last_at', s.last_at, 'landing', s.landing,
    'last_path', s.last_path, 'referrer', s.referrer, 'utm', s.utm, 'device', s.device, 'country', s.country, 'pages', s.pages, 'score', s.score, 'level', s.level,
    'lead_id', s.lead_id, 'live', s.last_at > now() - interval '5 minutes' and not s.ended) order by s.last_at desc), '[]'))
  from (select * from app.visitor_session order by last_at desc limit app.lim(p)) s $$;
create function app.visitor_history(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_object('at', s.at, 'kind', s.kind, 'path', s.path, 'detail', s.detail) order by s.at desc), '[]'))
  from (select * from app.visitor_signal where visitor = p ->> 'visitor' order by at desc limit 200) s $$;

create function app.activity_list(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'at', a.at, 'kind', a.kind, 'summary', a.summary, 'url', a.url,
    'actor', coalesce((select name from app.staff where id::text = a.actor), a.actor)) order by a.at desc), '[]'))
  from (select * from app.activity where (p ->> 'actor' is null or actor = p ->> 'actor') order by at desc limit app.lim(p) offset app.off(p)) a $$;

create function app.today(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object(
    'new_leads', (select count(*) from app.lead where status = 'new'),
    'pool', (select count(*) from app.lead where owner_id is null and status in ('new', 'contacted', 'qualified', 'quoted')),
    'my_leads', (select count(*) from app.lead where owner_id = app.me() and status in ('new', 'contacted', 'qualified', 'quoted')),
    'unanswered', (select coalesce(jsonb_agg(app.lead_row(l) order by l.created_at), '[]') from app.lead l where l.status = 'new' and l.first_reply_at is null),
    'open_enquiries', (select count(*) from app.enquiry where status in ('new', 'reviewing', 'proposal')),
    'live_visitors', (select count(*) from app.visitor_session where last_at > now() - interval '5 minutes' and not ended),
    'todos', app.todos_list('{"limit": 20}') -> 'rows',
    'alerts', app.alerts_list('{"limit": 10}')) $$;

create function app.call_scripts(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'code', code, 'title', title, 'body', body) order by kind desc, title), '[]')) from app.call_script where brand_id = 'tokenrocket' $$;

create function app.bug_report_add(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
begin
  if length(btrim(coalesce(p ->> 'body', ''))) < 3 then raise exception 'Describe what went wrong.'; end if;
  insert into app.bug_report (staff_id, path, body) values (app.me(), left(p ->> 'path', 300), left(btrim(p ->> 'body'), 4000));
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- admin
create function app.admin_settings(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_object('key', key, 'value', value, 'grp', grp, 'label', label, 'is_public', is_public, 'updated_at', updated_at) order by grp, key), '[]')) from app.setting $$;
create function app.admin_setting_set(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare old jsonb;
begin
  select value into old from app.setting where key = p ->> 'key';
  if old is null then raise exception 'That setting does not exist.'; end if;
  if jsonb_typeof(old) <> jsonb_typeof(p -> 'value') then raise exception 'That value is the wrong kind for this setting. It needs a %.', jsonb_typeof(old); end if;
  if p ->> 'key' = 'compliance.refused_countries' and exists (select 1 from jsonb_array_elements_text(p -> 'value') c where c !~ '^[A-Z]{2}$') then raise exception 'Use two-letter country codes in capitals.'; end if;
  update app.setting set value = p -> 'value', updated_at = now(), updated_by = app.me() where key = p ->> 'key';
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'setting_set', p ->> 'key', jsonb_build_object('old', old, 'new', p -> 'value'));
  return jsonb_build_object('ok', true);
end $$;
create function app.admin_stats(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(to_jsonb(s) order by s.sort), '[]')) from app.site_stat s $$;
create function app.admin_stat_save(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
begin
  update app.site_stat set value = coalesce((p ->> 'value')::bigint, value), source_note = nullif(btrim(p ->> 'source_note'), ''), updated_at = now() where code = p ->> 'code';
  if not found then raise exception 'That stat does not exist.'; end if;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'stat_save', p ->> 'code', jsonb_build_object('has_source', nullif(btrim(p ->> 'source_note'), '') is not null));
  return jsonb_build_object('ok', true);
end $$;
create function app.admin_service_save(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
begin
  update app.service set title = coalesce(nullif(p ->> 'title', ''), title), summary = coalesce(nullif(p ->> 'summary', ''), summary), intro = coalesce(nullif(p ->> 'intro', ''), intro),
    seo_title = coalesce(nullif(p ->> 'seo_title', ''), seo_title), seo_description = coalesce(nullif(p ->> 'seo_description', ''), seo_description),
    active = coalesce((p ->> 'active')::boolean, active), updated_at = now() where slug = p ->> 'slug';
  if not found then raise exception 'That service does not exist.'; end if;
  insert into app.audit_log (actor, action, subject) values (app.me()::text, 'service_save', p ->> 'slug');
  return jsonb_build_object('ok', true);
end $$;
create function app.admin_outbox(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'code', o.code, 'to', app.mask(o.to_address), 'subject', o.subject, 'category', o.category, 'status', o.status,
    'attempts', o.attempts, 'provider', o.provider, 'last_error', o.last_error, 'created_at', o.created_at, 'sent_at', o.sent_at) order by o.created_at desc), '[]'),
    'suppressed', (select count(*) from app.email_suppression))
  from (select * from app.notification_outbox order by created_at desc limit app.lim(p) offset app.off(p)) o $$;
create function app.admin_audit(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'at', a.at, 'actor', coalesce((select name from app.staff where id::text = a.actor), a.actor), 'action', a.action, 'subject', a.subject) order by a.at desc), '[]'))
  from (select * from app.audit_log where (p ->> 'actor' is null or actor = p ->> 'actor') order by at desc limit app.lim(p) offset app.off(p)) a $$;
create function app.admin_staff(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'role', role, 'owner', owner, 'active', active, 'last_sign_in_at', last_sign_in_at) order by name), '[]')) from app.staff $$;
create function app.admin_health(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object(
    'client_errors', (select coalesce(jsonb_agg(to_jsonb(c) order by c.last_at desc), '[]') from (select path, message, hits, last_at from app.client_error order by last_at desc limit 50) c),
    'bug_reports', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'path', b.path, 'body', b.body, 'status', b.status, 'at', b.at, 'by', (select name from app.staff where id = b.staff_id)) order by b.at desc), '[]') from (select * from app.bug_report order by at desc limit 50) b),
    'outbox_queued', (select count(*) from app.notification_outbox where status = 'queued'),
    'outbox_failed', (select count(*) from app.notification_outbox where status = 'failed'),
    'email_jobs_pending', (select count(*) from app.email_job where status = 'pending'),
    'gsc', (select to_jsonb(g) - 'refresh_token' from (select * from app.gsc_link limit 1) g),
    'schema', (select version from app.schema_marker)) $$;
create function app.admin_bug_done(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
begin update app.bug_report set status = 'done' where id = (p ->> 'id')::uuid; return jsonb_build_object('ok', true); end $$;

-- The allow-list. One case per name.
create or replace function app.door_route(p_staff uuid, p_role text, p_owner boolean, p_call text, p_name text, p jsonb) returns jsonb
language plpgsql security definer set search_path = app, public as $$
begin
  case p_call || ':' || p_name
    when 'staff_read:whoami' then return jsonb_build_object('id', p_staff, 'role', p_role, 'owner', p_owner, 'name', (select name from app.staff where id = p_staff));
    when 'staff_read:today' then return app.today(p);
    when 'staff_read:leads' then return app.leads_list(p);
    when 'staff_read:lead' then return app.lead_get(p);
    when 'staff_read:enquiries' then return app.enquiries_list(p);
    when 'staff_read:todos' then return app.todos_list(p);
    when 'staff_read:alerts' then return app.alerts_list(p);
    when 'staff_read:visitors' then return app.visitors_live(p);
    when 'staff_read:visitor_history' then return app.visitor_history(p);
    when 'staff_read:activity' then return app.activity_list(p);
    when 'staff_read:call_scripts' then return app.call_scripts(p);
    when 'staff_do:lead_claim' then return app.lead_claim(p);
    when 'staff_do:lead_release' then return app.lead_release(p);
    when 'staff_do:lead_status' then return app.lead_set_status(p);
    when 'staff_do:lead_note' then return app.lead_add_note(p);
    when 'staff_do:lead_hold' then return app.lead_hold(p);
    when 'staff_do:enquiry_status' then return app.enquiry_set_status(p);
    when 'staff_do:todo_close' then return app.todo_close(p);
    when 'staff_do:todo_snooze' then return app.todo_snooze(p);
    when 'staff_do:todo_assign' then return app.todo_assign(p);
    when 'staff_do:alert_read' then return app.alert_read(p);
    when 'staff_do:bug_report' then return app.bug_report_add(p);
    when 'admin_read:settings' then return app.admin_settings(p);
    when 'admin_read:stats' then return app.admin_stats(p);
    when 'admin_read:outbox' then return app.admin_outbox(p);
    when 'admin_read:audit' then return app.admin_audit(p);
    when 'admin_read:staff' then return app.admin_staff(p);
    when 'admin_read:health' then return app.admin_health(p);
    when 'admin_do:setting_set' then return app.admin_setting_set(p);
    when 'admin_do:stat_save' then return app.admin_stat_save(p);
    when 'admin_do:service_save' then return app.admin_service_save(p);
    when 'admin_do:bug_done' then return app.admin_bug_done(p);
    else raise exception 'That action is not available.' using errcode = '42883';
  end case;
end $$;

-- Nothing above is callable by a browser role; the staff functions are not callable by service_role either (door only).
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;

-- Call helper scripts for the TokenRocket tab. Greetings never name the business; prices and timelines are settings tokens.
insert into app.call_script (brand_id, kind, code, title, body) values
('tokenrocket', 'situation', 'new_enquiry', 'New project enquiry', '{"steps":["Greet with your own name.","Ask what the project is, which chain, and where it stands: idea, pre-launch or live.","Ask the launch date and the budget range.","Ask which services they want help with.","Take their email and Telegram handle, then make the lead.","Say a proposal request will be confirmed by email {{contact.reply_promise}}."]}'),
('tokenrocket', 'situation', 'pricing', 'Pricing and packages', '{"steps":["Explain that every engagement is scoped to the project.","Read the budget ranges from the enquiry form.","Offer to send a proposal after a short discovery call.","Never quote token prices, listings or returns."]}'),
('tokenrocket', 'situation', 'proposal_follow_up', 'Proposal follow-up', '{"steps":["Find the lead by phone or email.","Confirm the proposal reached them.","Ask what is unclear and note it on the lead.","Agree the next step and a date."]}'),
('tokenrocket', 'situation', 'live_project', 'Live project update', '{"steps":["Find the client record.","Delivery takes calls about milestones and deliverables.","Note the question on the record and say who will reply and when."]}'),
('tokenrocket', 'situation', 'invoice', 'Invoice or payment', '{"steps":["Find the client record.","Note the invoice question on the record.","Finance replies by email; never take card details by phone."]}'),
('tokenrocket', 'situation', 'partner', 'Partner or KOL enquiry', '{"steps":["Ask for their channels and audience.","Take an email and Telegram handle.","Make a lead with the form set to partner and say the team reviews partner requests weekly."]}'),
('tokenrocket', 'faq', 'do_you_sell_tokens', 'Do you sell tokens?', '{"a":"No. We provide marketing, community and launch planning services to project teams. We do not sell tokens or give investment advice.","keywords":["token","buy","invest"]}'),
('tokenrocket', 'faq', 'how_fast', 'How fast do you reply?', '{"a":"We reply to enquiries {{contact.reply_promise}}.","keywords":["reply","when","how long"]}'),
('tokenrocket', 'faq', 'regions', 'Do you work with every country?', '{"a":"We work with teams worldwide, except regions on the sanctions lists we follow.","keywords":["country","region","where"]}');

update app.schema_marker set version = 10, applied_at = now();
