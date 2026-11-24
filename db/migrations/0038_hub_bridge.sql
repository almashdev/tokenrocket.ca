-- 0038 the hub's admin bridge (kit internal/bridge.ts and sql/hub-bridge.sql.tmpl): approvals, the door catalogue and
-- door calls for the Almash hub, as the signed-in staff member through this business's own door and role rules.
-- TokenRocket feeds: social posts (decided in the hub); scope changes to price and refund asks (listed; decided here).


create table app.hub_door_allow (
  call  text not null check (call in ('staff_read', 'staff_do', 'ops_read', 'ops_do', 'admin_read', 'admin_do')),
  name  text not null check (name ~ '^[a-z][a-z0-9_]{1,59}$'),
  area  text not null check (area ~ '^[a-z][a-z_]{1,30}$'),
  label text not null check (length(label) between 2 and 80),
  path  text check (path ~ '^/[a-z0-9/_-]*$'),
  primary key (call, name)
);
alter table app.hub_door_allow enable row level security;
revoke all on app.hub_door_allow from public, anon, authenticated;

-- one door call for the hub: on the list, as the staff member, second step passed at the hub (the actor token is only
-- issued to a session with it)
create function app._hub_door(p_staff uuid, p_call text, p_name text, p jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  if not exists (select 1 from app.hub_door_allow a where a.call = p_call and a.name = p_name) then
    raise exception 'The hub cannot do that here. Open it in this business''s portal.' using errcode = '42883';
  end if;
  return coalesce(app.door(p_staff, 'aal2', p_call, p_name, (coalesce(p, '{}'::jsonb) - '_via') || jsonb_build_object('_via', 'hub')), 'null'::jsonb);
end $$;

create function app.hub_door(p_staff uuid, p_call text, p_name text, p jsonb, p_request text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare v jsonb; v_audit bigint;
begin
  v := app._hub_door(p_staff, p_call, p_name, p);
  if p_call like '%\_do' then
    insert into app.audit_log (actor, action, subject, detail)
    values (p_staff::text, 'hub_door', p_name, jsonb_build_object('via', 'hub', 'call', p_call, 'request_id', left(p_request, 80), 'target', left(p ->> 'id', 80)))
    returning id into v_audit;
  end if;
  return jsonb_build_object('result', v, 'audit_id', v_audit);
end $$;

create function app.hub_catalog() returns jsonb language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('call', a.call, 'name', a.name, 'area', a.area, 'label', a.label, 'path', a.path) order by a.area, a.label), '[]'::jsonb)
    from app.hub_door_allow a $$;

-- The audit row of a decision made from the hub, and its id for the hub's own audit row.
create function app._hub_decided(p_staff uuid, p_id text, p_approve boolean, p_reason text, p_request text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare v bigint;
begin
  insert into app.audit_log (actor, action, subject, detail)
  values (p_staff::text, case when p_approve then 'hub_approve' else 'hub_decline' end, left(p_id, 90),
          jsonb_build_object('via', 'hub', 'request_id', left(p_request, 80), 'reason', left(p_reason, 500)))
  returning id into v;
  return jsonb_build_object('ok', true, 'audit_id', v::text);
end $$;

-- An approval that moves money: listed in the hub, decided in the portal.
create function app._hub_money() returns void language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  raise exception 'This moves money, so it is decided in this business''s portal.' using errcode = 'P0001';
end $$;

insert into app.hub_door_allow (call, name, area, label, path) values
  ('admin_read', 'alert_rules', 'running', 'Alert rules', '/admin/alerts'),
  ('admin_read', 'audit', 'running', 'Audit', '/admin/audit'),
  ('admin_read', 'clients', 'customers', 'Clients', '/admin/clients'),
  ('admin_read', 'health', 'running', 'Health', '/admin/health'),
  ('admin_read', 'outbox', 'running', 'Outbox', '/admin'),
  ('admin_read', 'prices', 'running', 'Prices', '/admin/prices'),
  ('admin_read', 'redirects', 'running', 'Redirects', '/admin/redirects'),
  ('admin_read', 'seo', 'content', 'Seo', '/admin/seo'),
  ('admin_read', 'seo_pages', 'content', 'Seo pages', '/admin/seo'),
  ('admin_read', 'settings', 'running', 'Settings', '/admin/settings'),
  ('admin_read', 'sow', 'running', 'Sow', '/admin/sow'),
  ('admin_read', 'staff', 'people', 'Staff', '/admin'),
  ('admin_read', 'stats', 'running', 'Stats', '/admin/stats'),
  ('admin_read', 'wallets', 'money', 'Wallets', '/admin/wallets'),
  ('staff_do', 'social_decide', 'content', 'Social decide', '/staff/social'),
  ('staff_read', 'accounting', 'money', 'Accounting', '/staff/accounting'),
  ('staff_read', 'activity', 'running', 'Activity', '/staff/activity'),
  ('staff_read', 'alert_prefs', 'running', 'Alert prefs', '/staff/alerts'),
  ('staff_read', 'alerts', 'running', 'Alerts', '/staff/alerts'),
  ('staff_read', 'approvals', 'approvals', 'Approvals', '/staff/approvals'),
  ('staff_read', 'enquiries', 'leads', 'Enquiries', '/staff/enquiries'),
  ('staff_read', 'lead', 'leads', 'Lead', '/staff/leads'),
  ('staff_read', 'lead_dupes', 'leads', 'Lead dupes', '/staff/leads'),
  ('staff_read', 'lead_origins', 'leads', 'Lead origins', '/staff/leads'),
  ('staff_read', 'leads', 'leads', 'Leads', '/staff/leads'),
  ('staff_read', 'notify_prefs', 'running', 'Notify prefs', '/staff'),
  ('staff_read', 'payments', 'money', 'Payments', '/staff/payments'),
  ('staff_read', 'project', 'work', 'Project', '/staff/projects'),
  ('staff_read', 'projects', 'work', 'Projects', '/staff/projects'),
  ('staff_read', 'proposal_editor', 'work', 'Proposal editor', '/staff'),
  ('staff_read', 'social', 'content', 'Social', '/staff/social'),
  ('staff_read', 'today', 'running', 'Today', '/staff'),
  ('staff_read', 'todos', 'running', 'Todos', '/staff'),
  ('staff_read', 'visitor_history', 'visitors', 'Visitor history', '/staff/visitors'),
  ('staff_read', 'visitors', 'visitors', 'Visitors', '/staff/visitors'),
  ('staff_read', 'visitors_map', 'visitors', 'Visitors map', '/staff/visitors');

-- Everything waiting for an Admin decision, newest first, in the bridge shape (at most 200).
create function app.internal_approvals() returns jsonb language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select coalesce(jsonb_agg(x order by x ->> 'raised_at' desc), '[]'::jsonb) from (
    select jsonb_build_object('id', 'social_post:' || s.id, 'kind', 'social_post', 'title', initcap(s.channel) || ': ' || s.title,
             'detail', left(s.body, 280), 'amount_cents', null, 'currency', null, 'money', false, 'decide', 'hub', 'role', 'sales', 'requested_by', 'Content plan',
             'url', '/staff/social', 'raised_at', s.created_at, 'due_at', (s.planned_on::timestamp at time zone 'America/Toronto'))
      from app.social_post s where s.status = 'draft'
    union all
    select jsonb_build_object('id', 'change:' || c.id, 'kind', 'change', 'title', 'Scope change to price on ' || p.number, 'detail', null,
             'amount_cents', null, 'currency', null, 'money', true, 'decide', 'portal', 'role', 'admin', 'requested_by', 'Client',
             'url', '/staff/projects/' || p.id, 'raised_at', c.created_at, 'due_at', null)
      from app.scope_change c join app.project p on p.id = c.project_id where c.status = 'asked'
    union all
    select jsonb_build_object('id', 'refund:' || r.id, 'kind', 'refund', 'title', 'Refund on ' || p.number, 'detail', left(r.reason, 280),
             'amount_cents', r.amount_cents, 'currency', 'CAD', 'money', true, 'decide', 'portal', 'role', 'admin', 'requested_by', st.name,
             'url', '/staff/approvals', 'raised_at', r.created_at, 'due_at', null)
      from app.refund_ask r join app.project p on p.id = r.project_id left join app.staff st on st.id = r.asked_by where r.status = 'waiting'
    limit 200) q(x) $$;

create function app.internal_approval_decide(p_staff uuid, p_id text, p_approve boolean, p_reason text, p_request text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare v_kind text := split_part(p_id, ':', 1); v_ref uuid;
begin
  if not p_approve and length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'Say why it is declined.' using errcode = 'P0001'; end if;
  begin v_ref := split_part(p_id, ':', 2)::uuid; exception when others then raise exception 'That item was not found.' using errcode = 'P0001'; end;
  case v_kind
    when 'social_post' then
      perform app._hub_door(p_staff, 'staff_do', 'social_decide', jsonb_build_object('id', v_ref, 'action', case when p_approve then 'approve' else 'skip' end));
    when 'change', 'refund' then perform app._hub_money();
    else raise exception 'That item was not found.' using errcode = 'P0001';
  end case;
  return app._hub_decided(p_staff, p_id, p_approve, p_reason, p_request);
end $$;

do $$
declare f text;
begin
  foreach f in array array['app._hub_door(uuid, text, text, jsonb)', 'app._hub_decided(uuid, text, boolean, text, text)', 'app._hub_money()'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f);
  end loop;
  foreach f in array array['app.hub_door(uuid, text, text, jsonb, text)', 'app.hub_catalog()', 'app.internal_approvals()', 'app.internal_approval_decide(uuid, text, boolean, text, text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

update app.schema_marker set version = 38, applied_at = now();
