-- 0105 (almash REQ-112, reference platform REQ-1084, 1274, 1275): a proposal nobody signed near the day the work must start.
-- The day comes from the client's own launch day and the weeks in the proposal. The client is reminded once when the day comes
-- near and once on the day. Sales get one To do and an alert that comes back until somebody takes it. Email and account only.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

-- ---------------------------------------------------------------- @almash/kit 0.80.0 sql/start-watch.sql.tmpl, the watch part
-- (the server's role gets no table here: it reaches tables only through functions)
create table app.watch_open (
  kind       text not null,
  key        text not null check (char_length(key) between 1 and 200),
  todo_id    uuid references app.todo (id) on delete set null,
  opened_at  timestamptz not null default now(),
  alerted_at timestamptz,
  alerts     integer not null default 0,
  alert_ids  uuid[] not null default '{}',
  primary key (kind, key)
);
create index watch_open_todo on app.watch_open (todo_id);
alter table app.watch_open enable row level security;
revoke all on app.watch_open from public, anon, authenticated, service_role;

-- p_rows, an array of: key (this one thing), code (its rule in app.alert_rule), title, detail, url, role (who does the To do),
-- priority (1), every (minutes between two alerts, none: said once), max (alerts in all, 12), quiet (true: no alert now, the
-- To do stands). Answers {opened: [keys], alerted: [keys], closed: n}. A To do a person closed means somebody took it: it is
-- not opened again and nothing more is said while the thing lasts.
create function app.watch_sync(p_kind text, p_rows jsonb, p_now timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = app, pg_temp as $$
declare
  x jsonb; w app.watch_open; r app.alert_rule; v_todo uuid; v_n integer; v_closed integer := 0;
  v_opened jsonb := '[]'; v_alerted jsonb := '[]'; v_url text; c record;
begin
  perform pg_advisory_xact_lock(hashtext('watch:' || p_kind));
  -- gone: the To do closes by itself
  for w in delete from app.watch_open o where o.kind = p_kind
             and not exists (select 1 from jsonb_array_elements(coalesce(p_rows, '[]')) e where e ->> 'key' = o.key) returning * loop
    update app.todo set done_at = p_now where id = w.todo_id and done_at is null;
    get diagnostics v_n = row_count; v_closed := v_closed + v_n;
    update app.alert set read_at = p_now where id = any (w.alert_ids) and read_at is null;
  end loop;
  for x in select e from jsonb_array_elements(coalesce(p_rows, '[]')) e loop
    v_url := case when x ->> 'url' ~ '^/[^/\\]' then left(x ->> 'url', 300) else '/staff' end;
    select * into w from app.watch_open where kind = p_kind and key = x ->> 'key';
    if not found then
      insert into app.todo (title, priority, source, due) values (left(x ->> 'title', 300), coalesce((x ->> 'priority')::integer, 1), 'watch:' || p_kind || ':' || (x ->> 'key'), null) returning id into v_todo;
      -- a business whose To dos have an owner role, a link and words gets them filled
      for c in select attname from pg_attribute where attrelid = 'app.todo'::regclass and not attisdropped and attname in ('role', 'url', 'detail', 'kind') loop
        execute format('update app.todo set %I = coalesce($2, %1$I) where id = $1', c.attname) using v_todo,
          case c.attname when 'role' then x ->> 'role' when 'url' then v_url when 'detail' then left(x ->> 'detail', 1000) else p_kind end;
      end loop;
      insert into app.watch_open (key, kind, todo_id, opened_at) values (x ->> 'key', p_kind, v_todo, p_now) returning * into w;
      v_opened := v_opened || to_jsonb(w.key);
    elsif w.todo_id is null or exists (select 1 from app.todo t where t.id = w.todo_id and t.done_at is not null) then
      continue;   -- somebody took it
    else
      update app.todo set title = left(x ->> 'title', 300) where id = w.todo_id and title is distinct from left(x ->> 'title', 300);
      if x ->> 'detail' is not null and exists (select 1 from pg_attribute where attrelid = 'app.todo'::regclass and attname = 'detail' and not attisdropped) then
        execute 'update app.todo set detail = $2 where id = $1 and detail is distinct from $2' using w.todo_id, left(x ->> 'detail', 1000);
      end if;
    end if;
    continue when coalesce((x ->> 'quiet')::boolean, false) or w.alerts >= coalesce((x ->> 'max')::integer, 12)
      or exists (select 1 from app.todo t where t.id = w.todo_id and t.snoozed_until > p_now)
      or (w.alerted_at is not null and (x ->> 'every' is null or w.alerted_at > p_now - make_interval(mins => (x ->> 'every')::integer)));
    select * into r from app.alert_rule where rule = x ->> 'code' and enabled;
    continue when r.rule is null;
    -- the one before is read, so a person sees one line and not twelve
    update app.alert set read_at = p_now where id = any (w.alert_ids) and read_at is null;
    with a as (
      insert into app.alert (staff_id, code, tier, title, body, url, grp)
        select s.id, r.rule, r.tier, left(x ->> 'title', 200), left(x ->> 'detail', 400), v_url, r.grp
          from app.staff s where s.active and s.email not like '%@agents.invalid' and (s.role = any (r.who) or (s.owner and 'admin' = any (r.who))) returning id)
    update app.watch_open set alerted_at = p_now, alerts = alerts + 1, alert_ids = coalesce((select array_agg(id) from a), '{}') where kind = p_kind and key = w.key;
    perform app.live_bump(array['alerts', 'todos', r.topic]);
    v_alerted := v_alerted || to_jsonb(w.key);
  end loop;
  return jsonb_build_object('opened', v_opened, 'alerted', v_alerted, 'closed', v_closed);
end $$;

revoke all on function app.watch_sync(text, jsonb, timestamptz) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------- TokenRocket
insert into app.setting (key, value, grp, label, is_public) values
  ('proposals.start_warn_days', '3', 'proposals', 'Days before the work must start when an unsigned proposal is chased', false);
insert into app.notice_topic (code, audience, topic, label, locked) values ('proposal_start_near', 'client', 'proposals', 'Proposal start near', false);
insert into app.alert_rule (rule, label, grp, who, tier, topic, enabled, fixed, hint) values
  ('proposal_unsigned', 'A proposal is not signed and the work must start soon', 'projects', array['admin', 'sales'], 'normal', 'projects', true, false, 'Once a day, 9 am to 8 pm, until the To do is done or the client signs.'),
  ('proposal_unsigned_late', 'A proposal is not signed and the work should have started', 'projects', array['admin', 'sales'], 'urgent', 'projects', true, false, 'Every 4 hours, 9 am to 8 pm, until the To do is done or the client signs.');
alter table app.proposal add column start_reminded_at timestamptz;

-- The last day the work can start and still have its weeks before the client's launch day. A client always gets two days with
-- a new proposal. Without a launch day ahead: three days after the client accepted (the signature is all that is missing), and
-- no day at all for a proposal that is only sent (its closing date has its own reminder). Null once signed.
create function app.proposal_start_by(pr app.proposal) returns date
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select case when pr.status not in ('sent', 'accepted') or exists (select 1 from app.project pj where pj.proposal_id = pr.id and (pj.signed_at is not null or pj.status <> 'accepted')) then null
              when e.launch_date > d.sent then greatest(e.launch_date - 7 * coalesce(pr.weeks, (select max(m.week) from app.proposal_milestone m where m.proposal_id = pr.id), 0), d.sent + 2)
              when pr.status = 'accepted' then (pr.accepted_at at time zone 'America/Toronto')::date + 3 end
    from app.enquiry e, (select (pr.sent_at at time zone 'America/Toronto')::date as sent) d where e.id = pr.enquiry_id $$;

-- Every 5 minutes, from app.r2_jobs.
create function app.proposals_watch(p_now timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare
  x record; v_rows jsonb := '[]'; v_day date := (p_now at time zone 'America/Toronto')::date; v_hour integer := extract(hour from p_now at time zone 'America/Toronto');
  v_quiet boolean := v_hour not between 9 and 19; v_late boolean; n integer := 0; r jsonb;
begin
  for x in select pr.id, pr.enquiry_id, pr.client_id, pr.status, pr.created_by, coalesce(pr.accepted_at, pr.sent_at) as since, pr.reminded_at, pr.start_reminded_at, b.start_by, e.number, e.project_name,
                  case when e.launch_date > (pr.sent_at at time zone 'America/Toronto')::date then e.launch_date end as launch_on, (select pj.id from app.project pj where pj.proposal_id = pr.id) as project_id
             from app.proposal pr join app.enquiry e on e.id = pr.enquiry_id cross join lateral (select app.proposal_start_by(pr) as start_by) b
            where pr.status in ('sent', 'accepted') and (pr.status = 'accepted' or pr.expires_at > p_now)
              and b.start_by <= v_day + greatest(app.setting_int('proposals.start_warn_days', 3), 0)
              and b.start_by >= '2026-12-25'  -- a proposal from before this rule is not chased
            order by b.start_by limit 200 loop
    v_late := x.start_by <= v_day;
    v_rows := v_rows || jsonb_build_object('key', x.id, 'code', case when v_late then 'proposal_unsigned_late' else 'proposal_unsigned' end,
      'title', 'Get the proposal signed: ' || x.number || ', the work must start by ' || to_char(x.start_by, 'FMMonth FMDD'),
      'detail', case when x.status = 'accepted' then 'The client accepted on ' || to_char(x.since at time zone 'America/Toronto', 'FMMonth FMDD') || ' and did not sign the statement of work.'
          else 'Sent on ' || to_char(x.since at time zone 'America/Toronto', 'FMMonth FMDD') || ' and not accepted.' end
        || case when x.launch_on is not null then ' Launch is on ' || to_char(x.launch_on, 'FMMonth FMDD') || '.' else '' end || ' Write to the client, or agree new dates.',
      'url', '/staff/proposals/' || x.enquiry_id, 'role', 'sales', 'priority', 1, 'every', case when v_late then 240 else 1440 end, 'max', 20, 'quiet', v_quiet);
    -- the client: once when the day comes near, once on the day. Never within a day of the proposal or of another reminder.
    if not v_quiet and greatest(x.since, x.reminded_at, x.start_reminded_at) < p_now - interval '20 hours' then
      if app.notify('proposal_start_near', 'client', x.client_id, x.project_id, x.id, jsonb_strip_nulls(jsonb_build_object('start_by', x.start_by, 'launch_on', x.launch_on, 'late', v_late, 'accepted', x.status = 'accepted')),
          false, 'proposal_start|' || x.id || case when v_late then '|late' else '|soon' end) is not null then
        update app.proposal set start_reminded_at = p_now where id = x.id; n := n + 1;
      end if;
    end if;
  end loop;
  r := app.watch_sync('proposal_start', v_rows, p_now);
  -- the To do goes to the person who wrote the proposal; the rest of Sales still see it
  update app.todo t set assignee_id = pr.created_by from app.watch_open w join app.proposal pr on pr.id::text = w.key join app.staff s on s.id = pr.created_by and s.active
   where w.kind = 'proposal_start' and (r -> 'opened') ? w.key and t.id = w.todo_id and not app._agent_is(pr.created_by);
  return r || jsonb_build_object('reminded', n);
end $$;
revoke all on function app.proposal_start_by(app.proposal), app.proposals_watch(timestamptz) from public, anon, authenticated, service_role;

do $$ begin
  -- the reminder before a proposal closes waits a day after this one
  perform pg_temp.patch_fn('app.r2_jobs()'::regprocedure, $o$and reminded_at is null and expires_at > now()$o$, $n$and reminded_at is null and coalesce(start_reminded_at, '-infinity') < now() - interval '20 hours' and expires_at > now()$n$);
  perform pg_temp.patch_fn('app.r2_jobs()'::regprocedure, $o$'late', n_late, 'health'$o$, $n$'late', n_late, 'unsigned', app.proposals_watch(now()), 'health'$n$);
  -- the client's page and the staff page say the day
  perform pg_temp.patch_fn('app.proposal_row(app.proposal)'::regprocedure, $o$'created_by_name', $o$,
    $n$'start_by', app.proposal_start_by(pr), 'launch_on', (select e.launch_date from app.enquiry e where e.id = pr.enquiry_id and e.launch_date > (pr.sent_at at time zone 'America/Toronto')::date),
    'created_by_name', $n$);
end $$;

update app.schema_marker set version = 105, applied_at = now();
