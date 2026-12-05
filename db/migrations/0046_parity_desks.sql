-- 0046 REQ-068 parity desks: Tasks, Unanswered, Messages, Live now, Reports, KPIs and Money (staff and Admin portals).
-- ported from carmacars web/src/app/admin/{tasks,unanswered,messages,live,reports,kpis,money} (supabase migrations 1061, 1504, 2321),
-- re-written over this business's tables (lead, enquiry, project_message, todo, visitor_session, invoice, payment, refund_ask).
-- Read functions run only through app.door. docs/changes/0046_parity_desks.md.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

insert into app.setting (key, value, grp, label, is_public) values
  ('unanswered.message_target_minutes', '240', 'leads', 'A client message waits no longer than this many minutes for a reply', false),
  ('kpi.reply_rate_target_pct', '90', 'leads', 'KPI: share of first replies inside the target, percent', false)
on conflict (key) do nothing;

-- Tasks: every open To do the person may see, then the last 30 done. An Admin also gets the active staff list to assign to.
create function app.d_tasks(p jsonb) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object(
    'open', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'detail', t.detail, 'priority', t.priority, 'due', t.due, 'role', t.role,
        'assignee_id', t.assignee_id, 'assignee', (select name from app.staff where id = t.assignee_id), 'url', t.url, 'created_at', t.created_at,
        'snoozed', t.snoozed_until is not null and t.snoozed_until > now(), 'snoozed_until', t.snoozed_until, 'mine', t.assignee_id = app.me())
        order by t.priority, t.due nulls last, t.created_at desc)
      from (select * from app.todo t where t.done_at is null
              and (app.my_role() = 'admin' or t.role is null or t.role = app.my_role() or t.assignee_id = app.me())
              and (not coalesce((p ->> 'mine')::boolean, false) or t.assignee_id = app.me())
            order by t.priority, t.due nulls last, t.created_at desc limit app.lim(p)) t), '[]'),
    'done', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'title', d.title, 'done_at', d.done_at, 'url', d.url) order by d.done_at desc)
      from (select * from app.todo d where d.done_at is not null and d.done_at > now() - interval '30 days'
              and (app.my_role() = 'admin' or d.role is null or d.role = app.my_role() or d.assignee_id = app.me()) order by d.done_at desc limit 30) d), '[]'),
    'staff', case when app.my_role() = 'admin' then coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'role', s.role) order by s.name) from app.staff s where s.active), '[]') else '[]'::jsonb end) $$;

create function app.d_task_add(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_title text := btrim(coalesce(p ->> 'title', '')); v_role text := nullif(p ->> 'role', ''); v_assignee uuid := nullif(p ->> 'assignee_id', '')::uuid; v_id uuid;
begin
  if char_length(v_title) < 3 then raise exception 'Write what needs doing, at least 3 letters.'; end if;
  if char_length(v_title) > 200 then raise exception 'Keep the task under 200 letters. Put the rest in the details.'; end if;
  if v_role is not null and v_role not in ('admin', 'sales', 'delivery', 'finance') then raise exception 'Choose a role from the list.'; end if;
  if v_assignee is not null and not exists (select 1 from app.staff where id = v_assignee and active) then raise exception 'That staff member is not active.'; end if;
  if app.my_role() <> 'admin' and (v_assignee is not null and v_assignee <> app.me()) then raise exception 'Only an Admin gives a task to someone else.'; end if;
  insert into app.todo (title, detail, due, priority, role, assignee_id, kind, source)
  values (v_title, nullif(left(btrim(coalesce(p ->> 'detail', '')), 1000), ''), nullif(p ->> 'due', '')::date, coalesce(nullif(p ->> 'priority', '')::int, 2),
          v_role, coalesce(v_assignee, case when v_role is null then app.me() end), 'task', 'staff:' || app.me()::text) returning id into v_id;
  insert into app.audit_log (actor, action, subject) values (app.me()::text, 'task_add', v_id::text);
  perform app.live_bump(array['todos']);
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- Unanswered: a lead nobody has replied to, and a client message nobody has answered, the longest wait first.
create function app.d_unanswered(p jsonb) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object(
    'leads', case when app.my_role() in ('admin', 'sales') then coalesce((select jsonb_agg(jsonb_build_object('kind', 'lead', 'id', l.id, 'title', coalesce(l.project_name, l.name, 'Lead'), 'who', l.name,
        'waiting_since', l.created_at, 'waiting_min', floor(extract(epoch from now() - l.created_at) / 60), 'owner', (select name from app.staff where id = l.owner_id),
        'late', now() - l.created_at > make_interval(mins => app.setting_int('leads.first_reply_target_minutes', 60)), 'url', '/staff/leads/' || l.id) order by l.created_at)
      from (select * from app.lead l where l.status = 'new' and l.first_reply_at is null and l.merged_into is null order by l.created_at limit 100) l), '[]') else '[]'::jsonb end,
    'messages', coalesce((select jsonb_agg(jsonb_build_object('kind', 'message', 'id', m.id, 'title', pj.project_name, 'who', c.name, 'excerpt', left(m.body, 160),
        'waiting_since', m.at, 'waiting_min', floor(extract(epoch from now() - m.at) / 60), 'owner', (select name from app.staff where id = coalesce(pj.delivery_id, pj.sales_id)),
        'late', now() - m.at > make_interval(mins => app.setting_int('unanswered.message_target_minutes', 240)), 'url', '/staff/projects/' || pj.id) order by m.at)
      from app.project pj join app.client c on c.id = pj.client_id
      join lateral (select * from app.project_message x where x.project_id = pj.id order by x.at desc limit 1) m on m.author = 'client'
      where pj.status not in ('closed', 'cancelled')
        and (app.my_role() = 'admin' or pj.delivery_id = app.me() or pj.sales_id = app.me() or (app.my_role() = 'finance' and false))), '[]'),
    'target_min', app.setting_int('leads.first_reply_target_minutes', 60),
    'message_target_min', app.setting_int('unanswered.message_target_minutes', 240)) $$;

-- Messages: one line per project conversation, newest first, with who spoke last.
create function app.d_messages(p jsonb) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_object('project_id', q.id, 'number', q.number, 'project', q.project_name, 'client', q.client_name, 'last_author', q.author,
      'excerpt', left(q.body, 180), 'at', q.at, 'count', q.n, 'waiting', q.author = 'client', 'owner', q.owner) order by q.at desc), '[]'))
  from (select pj.id, pj.number, pj.project_name, c.name as client_name, m.author, m.body, m.at, (select count(*) from app.project_message x where x.project_id = pj.id) as n,
               (select name from app.staff where id = coalesce(pj.delivery_id, pj.sales_id)) as owner
          from app.project pj join app.client c on c.id = pj.client_id
          join lateral (select * from app.project_message x where x.project_id = pj.id order by x.at desc limit 1) m on true
         where app.my_role() = 'admin' or pj.delivery_id = app.me() or pj.sales_id = app.me()
         order by m.at desc limit app.lim(p) offset app.off(p)) q $$;

-- Live now: what is happening this minute.
create function app.d_live(p jsonb) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object(
    'visitors', case when app.my_role() in ('admin', 'sales') then coalesce((select jsonb_agg(jsonb_build_object('sid', v.sid, 'country', v.country, 'device', v.device, 'path', v.last_path, 'pages', v.pages,
        'level', v.level, 'since', v.first_at, 'last_at', v.last_at) order by v.last_at desc)
      from (select * from app.visitor_session where last_at > now() - interval '5 minutes' and not ended order by last_at desc limit 50) v), '[]') else '[]'::jsonb end,
    'leads_today', case when app.my_role() in ('admin', 'sales') then (select count(*) from app.lead where created_at > now() - interval '24 hours') end,
    'unanswered', case when app.my_role() in ('admin', 'sales') then (select count(*) from app.lead where status = 'new' and first_reply_at is null and merged_into is null) end,
    'proposals_out', case when app.my_role() in ('admin', 'sales') then (select count(*) from app.proposal where status = 'sent') end,
    'projects_live', (select count(*) from app.project where status in ('deposit_paid', 'live')),
    'milestones_late', (select count(*) from app.milestone m join app.project pj on pj.id = m.project_id where m.done_at is null and m.due_on < current_date and pj.status in ('deposit_paid', 'live')),
    'invoices_overdue', case when app.my_role() in ('admin', 'finance') then (select count(*) from app.invoice where status = 'open' and due_on < current_date) end,
    'urgent_todos', (select count(*) from app.todo t where t.done_at is null and t.priority = 1 and (app.my_role() = 'admin' or t.role is null or t.role = app.my_role() or t.assignee_id = app.me())),
    'unread_alerts', (select count(*) from app.alert a where a.staff_id = app.me() and a.read_at is null),
    'at', now()) $$;

-- Reports: twelve weeks of the funnel, and the months of money received. Admin, Sales and Finance only.
create function app.d_reports(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
begin
  if app.my_role() not in ('admin', 'sales', 'finance') then raise exception 'Reports are for Admin, Sales and Finance.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'weeks', coalesce((select jsonb_agg(jsonb_build_object('week', w.d, 'leads', (select count(*) from app.lead l where l.merged_into is null and l.created_at >= w.d and l.created_at < w.d + 7),
        'won', (select count(*) from app.lead l where l.status = 'won' and l.closed_at >= w.d and l.closed_at < w.d + 7),
        'proposals_sent', (select count(*) from app.proposal x where x.sent_at >= w.d and x.sent_at < w.d + 7),
        'proposals_accepted', (select count(*) from app.proposal x where x.accepted_at >= w.d and x.accepted_at < w.d + 7),
        'median_reply_min', (select round((percentile_cont(0.5) within group (order by extract(epoch from l.first_reply_at - l.created_at) / 60))::numeric) from app.lead l
                              where l.first_reply_at >= w.d and l.first_reply_at < w.d + 7)) order by w.d desc)
      from (select (date_trunc('week', now())::date - 7 * g) as d from generate_series(0, 11) g) w), '[]'),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('source', s.source, 'leads', s.n, 'won', s.won) order by s.n desc)
      from (select coalesce(nullif(l.heard_from, ''), l.source) as source, count(*) as n, count(*) filter (where l.status = 'won') as won
              from app.lead l where l.merged_into is null and l.created_at > now() - interval '90 days' group by 1 order by n desc limit 12) s), '[]'),
    'money', case when app.my_role() in ('admin', 'finance') then coalesce((select jsonb_agg(jsonb_build_object('month', m.mon, 'currency', m.currency, 'cents', m.cents) order by m.mon desc, m.currency)
      from (select to_char(date_trunc('month', pm.created_at), 'YYYY-MM') as mon, pm.currency, sum(case when pm.kind = 'refund' then -pm.amount_cents else pm.amount_cents end) as cents
              from app.payment pm where pm.created_at > date_trunc('month', now()) - interval '5 months' group by 1, 2) m), '[]') else '[]'::jsonb end);
end $$;

-- KPIs: each salesperson and delivery lead for one week against the targets in Settings (leads.first_reply_target_minutes, kpi.reply_rate_target_pct).
create function app.d_kpis(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare v_week date := coalesce(nullif(p ->> 'week', '')::date, date_trunc('week', now())::date); v_target int := app.setting_int('leads.first_reply_target_minutes', 60);
begin
  v_week := date_trunc('week', v_week)::date;
  return jsonb_build_object('week', v_week, 'prev', v_week - 7, 'next', case when v_week + 7 <= current_date then v_week + 7 end,
    'target_min', v_target, 'rate_target_pct', app.setting_int('kpi.reply_rate_target_pct', 90),
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'role', s.role,
        'claimed', (select count(*) from app.lead l where l.owner_id = s.id and l.claimed_at >= v_week and l.claimed_at < v_week + 7),
        'replied', (select count(*) from app.lead l where l.owner_id = s.id and l.first_reply_at >= v_week and l.first_reply_at < v_week + 7),
        'replied_on_time', (select count(*) from app.lead l where l.owner_id = s.id and l.first_reply_at >= v_week and l.first_reply_at < v_week + 7
                              and l.first_reply_at - l.created_at <= make_interval(mins => v_target)),
        'won', (select count(*) from app.lead l where l.owner_id = s.id and l.status = 'won' and l.closed_at >= v_week and l.closed_at < v_week + 7),
        'messages_sent', (select count(*) from app.project_message m where m.staff_id = s.id and m.at >= v_week and m.at < v_week + 7),
        'milestones_delivered', (select count(*) from app.milestone m join app.project pj on pj.id = m.project_id where pj.delivery_id = s.id and m.done_at >= v_week and m.done_at < v_week + 7))
        order by s.name) from app.staff s where s.active and s.role in ('sales', 'delivery', 'admin')), '[]'));
end $$;

-- Money: what is owed and how old, what came in, what waits on a decision.
create function app.d_money(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
begin
  if app.my_role() not in ('admin', 'finance') then raise exception 'Money is for Admin and Finance.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'aging', coalesce((select jsonb_agg(jsonb_build_object('currency', a.currency, 'bucket', a.bucket, 'count', a.n, 'cents', a.cents) order by a.currency, a.ord)
      from (select i.currency, count(*) as n, sum(i.total_cents - i.paid_cents) as cents,
                   case when i.due_on >= current_date then 'Not due' when i.due_on >= current_date - 30 then '1 to 30 days late' when i.due_on >= current_date - 60 then '31 to 60 days late' else 'Over 60 days late' end as bucket,
                   case when i.due_on >= current_date then 1 when i.due_on >= current_date - 30 then 2 when i.due_on >= current_date - 60 then 3 else 4 end as ord
              from app.invoice i where i.status = 'open' group by 1, 4, 5) a), '[]'),
    'received', coalesce((select jsonb_agg(jsonb_build_object('currency', r.currency, 'month_cents', r.m, 'year_cents', r.y))
      from (select pm.currency, sum(pm.amount_cents) filter (where pm.created_at >= date_trunc('month', now())) as m, sum(pm.amount_cents) filter (where pm.created_at >= date_trunc('year', now())) as y
              from app.payment pm where pm.kind in ('crypto', 'manual') group by 1) r), '[]'),
    'refunds_waiting', (select count(*) from app.refund_ask where status = 'waiting'),
    'refunds_approved', (select count(*) from app.refund_ask where status = 'approved'),
    'transfers_to_match', (select count(*) from app.crypto_transfer where status = 'seen' and payment_id is null),
    'open_invoices', (select count(*) from app.invoice where status = 'open'),
    'overdue_invoices', (select count(*) from app.invoice where status = 'open' and due_on < current_date),
    'last_close', (select to_char(max(month), 'YYYY-MM') from app.ledger_period where closed_at is not null));
end $$;

select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure,
  $o$    when 'staff_do:todo_close' then return app.todo_close(p);$o$,
  $n$    when 'staff_do:todo_close' then return app.todo_close(p);
    when 'staff_read:tasks' then return app.d_tasks(p);
    when 'staff_do:task_add' then return app.d_task_add(p);
    when 'staff_read:unanswered' then return app.d_unanswered(p);
    when 'staff_read:messages' then return app.d_messages(p);
    when 'staff_read:live' then return app.d_live(p);
    when 'staff_read:reports' then return app.d_reports(p);
    when 'staff_read:money' then return app.d_money(p);
    when 'admin_read:kpis' then return app.d_kpis(p);$n$);

do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app'
           and p.proname in ('d_tasks', 'd_task_add', 'd_unanswered', 'd_messages', 'd_live', 'd_reports', 'd_kpis', 'd_money') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
  end loop;
end $$;

update app.schema_marker set version = 46, applied_at = now();
