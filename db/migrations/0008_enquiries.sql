-- Leads, enquiries, capture, intent, claims, to-dos, site alerts, visitor sessions, client errors, bug reports.
-- ported from carmacars 0090_contact_capture, 0016_request_to_book (request part), 0950_r35y_sales_leads,
-- 1153_r35g_unassigned_lead_alerts, 1506_r35c_lead_intent (rules), 0086_live_visitor_signals, 0118_visitor_history,
-- 0235_tasks_close_themselves, 0433 client errors, 2320_r37_cs_lead_hold: rewritten for project enquiries.

insert into app.brand (id, name, hours_line) values ('tokenrocket', 'TokenRocket', 'Monday to Friday, 9 to 6 Eastern');

-- ---------------------------------------------------------------- leads
alter table app.lead drop constraint lead_status_check;
alter table app.lead add constraint lead_status_check check (status in ('new', 'contacted', 'qualified', 'quoted', 'won', 'lost', 'spam'));
alter table app.lead alter column brand_id set default 'tokenrocket';
alter table app.lead
  add column form text not null default 'contact',
  add column project_name text,
  add column telegram text,
  add column stage text,
  add column budget_band text,
  add column timeline text,
  add column launch_date date,
  add column chain text,
  add column services text[] not null default '{}',
  add column links text,
  add column country text,
  add column heard_from text,
  add column referrer text,
  add column utm jsonb not null default '{}'::jsonb,
  add column intent_score integer not null default 0,
  add column intent_level text not null default 'cold' check (intent_level in ('cold', 'warm', 'hot')),
  add column claimed_at timestamptz,
  add column first_reply_at timestamptz,
  add column last_contact_at timestamptz,
  add column hold_until timestamptz,
  add column next_step text,
  add column outcome_reason text,
  add column closed_at timestamptz,
  add column unassigned_alerted_at timestamptz,
  add column dedupe_key text unique,
  add column updated_at timestamptz not null default now();
create index lead_owner on app.lead (owner_id, status);
create index lead_email on app.lead (lower(email));
create index lead_phone on app.lead (phone);
create index lead_updated on app.lead (updated_at desc);

create table app.lead_note (
  id         uuid primary key default gen_random_uuid(),
  lead_id    uuid not null references app.lead (id) on delete cascade,
  author     uuid references app.staff (id) on delete set null,
  body       text not null check (length(body) between 1 and 2000),
  at         timestamptz not null default now()
);
create index lead_note_lead on app.lead_note (lead_id, at desc);

-- ---------------------------------------------------------------- enquiries (the hub's orders, kind enquiry)
create sequence app.enquiry_number_seq start 1001;
create table app.enquiry (
  id           uuid primary key default gen_random_uuid(),
  number       text not null unique,
  lead_id      uuid not null references app.lead (id) on delete cascade,
  status       text not null default 'new' check (status in ('new', 'reviewing', 'proposal', 'won', 'lost', 'cancelled')),
  project_name text not null,
  stage        text,
  budget_band  text,
  timeline     text,
  launch_date  date,
  chain        text,
  services     text[] not null default '{}',
  message      text,
  links        text,
  service_slug text references app.service (slug) on delete set null,
  token_hash   text not null unique,
  assignee_id  uuid references app.staff (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index enquiry_lead on app.enquiry (lead_id);
create index enquiry_created on app.enquiry (created_at desc);
create index enquiry_assignee on app.enquiry (assignee_id);

-- Emails wait here as a code and its data; the tick renders them in the brand theme and moves them to the outbox.
create table app.email_job (
  id         uuid primary key default gen_random_uuid(),
  code       text not null,
  to_address text not null,
  category   text not null check (category in ('transactional', 'marketing', 'staff')),
  data       jsonb not null default '{}'::jsonb,
  dedupe_key text unique,
  status     text not null default 'pending' check (status in ('pending', 'queued', 'skipped')),
  created_at timestamptz not null default now()
);
create index email_job_pending on app.email_job (created_at) where status = 'pending';

-- ---------------------------------------------------------------- to-dos, site alerts, activity (hub shapes)
alter table app.todo
  add column kind text not null default 'task',
  add column detail text,
  add column role text,
  add column assignee_id uuid references app.staff (id) on delete set null,
  add column url text,
  add column subject text;
create unique index todo_open_subject on app.todo (subject) where done_at is null and subject is not null;
create index todo_open on app.todo (created_at desc) where done_at is null;
create index todo_assignee on app.todo (assignee_id);

create table app.site_alert (
  id         uuid primary key default gen_random_uuid(),
  code       text not null,
  severity   text not null check (severity in ('info', 'warning', 'critical')),
  title      text not null,
  detail     text,
  role       text,
  url        text,
  raised_at  timestamptz not null default now(),
  cleared_at timestamptz
);
create unique index site_alert_open on app.site_alert (code) where cleared_at is null;

alter table app.activity add column object_kind text not null default 'site', add column object_id text not null default '';

-- ---------------------------------------------------------------- visitors
create table app.visitor_session (
  sid         uuid primary key,
  visitor     uuid not null,
  first_at    timestamptz not null default now(),
  last_at     timestamptz not null default now(),
  ended       boolean not null default false,
  landing     text,
  last_path   text,
  referrer    text,
  utm         jsonb not null default '{}'::jsonb,
  device      text,
  country     text,
  pages       integer not null default 0,
  score       integer not null default 0,
  level       text not null default 'cold' check (level in ('cold', 'warm', 'hot')),
  hot_alerted boolean not null default false,
  lead_id     uuid references app.lead (id) on delete set null
);
create index visitor_session_last on app.visitor_session (last_at desc);
create index visitor_session_visitor on app.visitor_session (visitor, first_at desc);
create index visitor_session_lead on app.visitor_session (lead_id);
alter table app.visitor_signal add column sid uuid;
create index visitor_signal_sid on app.visitor_signal (sid, at);

create table app.client_error (
  id       bigint generated always as identity primary key,
  day      date not null default current_date,
  path     text not null,
  message  text not null,
  hits     integer not null default 1,
  last_at  timestamptz not null default now(),
  unique (day, path, message)
);
create table app.bug_report (
  id       uuid primary key default gen_random_uuid(),
  staff_id uuid references app.staff (id) on delete set null,
  path     text,
  body     text not null check (length(body) between 3 and 4000),
  status   text not null default 'open' check (status in ('open', 'done')),
  at       timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['lead_note', 'enquiry', 'email_job', 'site_alert', 'visitor_session', 'client_error', 'bug_report'] loop
    execute format('alter table app.%I enable row level security', t);
    execute format('revoke all on app.%I from public, anon, authenticated', t);
  end loop;
end $$;
revoke all on sequence app.enquiry_number_seq from public, anon, authenticated;

-- ---------------------------------------------------------------- helpers
create function app.sha(p text) returns text language sql immutable as $$ select encode(sha256(convert_to(p, 'utf8')), 'hex') $$;
create function app.note_activity(p_kind text, p_summary text, p_url text, p_actor text, p_object_kind text, p_object_id text) returns void
language sql security definer set search_path = app as $$
  insert into app.activity (kind, summary, url, actor, object_kind, object_id) values (p_kind, p_summary, p_url, p_actor, p_object_kind, p_object_id) $$;
create function app.todo_open(p_subject text, p_kind text, p_title text, p_role text, p_url text, p_priority integer default 2, p_detail text default null) returns void
language sql security definer set search_path = app as $$
  insert into app.todo (subject, kind, title, role, url, priority, detail, source) values (p_subject, p_kind, p_title, p_role, p_url, p_priority, p_detail, 'system')
  on conflict (subject) where done_at is null and subject is not null do nothing $$;
create function app.todo_done(p_subject text) returns void language sql security definer set search_path = app as $$
  update app.todo set done_at = now() where subject = p_subject and done_at is null $$;

-- Lead intent (rules only): budget band, launch date closeness, services count, return visits. Weights are settings.
create function app.lead_intent(p_budget text, p_launch date, p_services text[], p_visitor text) returns integer
language plpgsql stable security definer set search_path = app as $$
declare v integer := 0; v_days integer;
begin
  v := v + coalesce((select (b ->> 'score')::integer from jsonb_array_elements(app.setting('form.budget_bands')) b where b ->> 'id' = p_budget), 0);
  if p_launch is not null then
    v_days := p_launch - current_date;
    if v_days between 0 and app.setting_int('intent.launch_soon_days', 60) then v := v + app.setting_int('intent.launch_soon_score', 20); end if;
  end if;
  v := v + least(coalesce(array_length(p_services, 1), 0), 4) * app.setting_int('intent.per_service_score', 5);
  if p_visitor is not null and (select count(distinct first_at::date) from app.visitor_session where visitor::text = p_visitor) > 1 then
    v := v + app.setting_int('intent.return_visit_score', 10);
  end if;
  return least(v, 100);
end $$;
create function app.intent_level(p_score integer) returns text language sql stable security definer set search_path = app as $$
  select case when p_score >= app.setting_int('intent.hot_at', 60) then 'hot' when p_score >= app.setting_int('intent.warm_at', 30) then 'warm' else 'cold' end $$;

-- ---------------------------------------------------------------- capture: the one visitor write for enquiries
-- Answers {ok, code, message} in plain words; never raises for bad input, so a form can show what to fix.
create function app.capture_enquiry(p jsonb, p_rate_key text, p_country text default null) returns jsonb
language plpgsql security definer set search_path = app as $$
declare
  t   text := btrim(coalesce(p ->> 'name', ''));
  v_name text := nullif(left(regexp_replace(t, '\s+', ' ', 'g'), 120), '');
  v_email text := lower(btrim(coalesce(p ->> 'email', '')));
  v_project text := nullif(left(regexp_replace(btrim(coalesce(p ->> 'project_name', '')), '[\r\n\t]+', ' ', 'g'), 120), '');
  v_stage text := nullif(p ->> 'stage', '');
  v_budget text := nullif(p ->> 'budget_band', '');
  v_timeline text := nullif(left(btrim(coalesce(p ->> 'timeline', '')), 200), '');
  v_chain text := nullif(left(btrim(coalesce(p ->> 'chain', '')), 60), '');
  v_message text := nullif(left(btrim(coalesce(p ->> 'message', '')), 4000), '');
  v_links text := nullif(left(btrim(coalesce(p ->> 'links', '')), 500), '');
  v_telegram text := nullif(left(regexp_replace(btrim(coalesce(p ->> 'telegram', '')), '^@', ''), 64), '');
  v_heard text := nullif(left(btrim(coalesce(p ->> 'heard_from', '')), 60), '');
  v_form text := case when p ->> 'form' in ('contact', 'service', 'home') then p ->> 'form' else 'contact' end;
  v_slug text := (select slug from app.service where slug = p ->> 'service_slug' and active);
  v_visitor text := case when p ->> 'visitor' ~ '^[0-9a-f-]{36}$' then p ->> 'visitor' end;
  v_sid text := case when p ->> 'sid' ~ '^[0-9a-f-]{36}$' then p ->> 'sid' end;
  v_country text := upper(nullif(left(coalesce(p_country, ''), 2), ''));
  v_launch date;
  v_services text[];
  v_score integer; v_key text; v_lead uuid; v_enq uuid; v_number text; v_token text; v_dup boolean := false; v_addr text;
  missing text[] := '{}';
begin
  if p_rate_key is null or not app.rate_limit('capture:' || p_rate_key, 10, interval '1 hour') then
    return jsonb_build_object('ok', false, 'code', 'rate', 'message', 'Too many requests from this connection. Try again in an hour, or write to us on Telegram.');
  end if;
  if v_country is not null and app.setting('compliance.refused_countries') ? v_country then
    return jsonb_build_object('ok', false, 'code', 'region', 'message', app.setting_text('compliance.refusal_message'));
  end if;
  if v_name is null then missing := array_append(missing, 'your name'::text); end if;
  if v_email = '' then missing := array_append(missing, 'your email address'::text);
  elsif v_email !~ '^[^@\s,;<>()]+@[^@\s,;<>()]+\.[^@\s,;<>()]{2,}$' or length(v_email) > 254 then
    return jsonb_build_object('ok', false, 'code', 'email', 'message', 'That email address does not look right. Check it and try again.');
  end if;
  if v_project is null then missing := array_append(missing, 'the project name'::text); end if;
  if v_stage is null or not exists (select 1 from jsonb_array_elements(app.setting('form.stages')) s where s ->> 'id' = v_stage) then missing := array_append(missing, 'the project stage'::text); end if;
  if v_budget is null or not exists (select 1 from jsonb_array_elements(app.setting('form.budget_bands')) s where s ->> 'id' = v_budget) then missing := array_append(missing, 'the budget range'::text); end if;
  if array_length(missing, 1) > 0 then
    return jsonb_build_object('ok', false, 'code', 'missing', 'message', 'Still needed: ' || array_to_string(missing, ', ') || '.', 'missing', to_jsonb(missing));
  end if;
  if v_chain is not null and not (app.setting('form.chains') ? v_chain) then v_chain := null; end if;
  if v_heard is not null and not (app.setting('form.heard_from') ? v_heard) then v_heard := null; end if;
  begin v_launch := (p ->> 'launch_date')::date; exception when others then v_launch := null; end;
  if v_launch is not null and (v_launch < current_date - 30 or v_launch > current_date + 1500) then v_launch := null; end if;
  select coalesce(array_agg(s.slug), '{}') into v_services from app.service s
   where s.active and jsonb_typeof(p -> 'services') = 'array' and (p -> 'services') ? s.slug;
  if v_slug is not null and not (v_slug = any (v_services)) then v_services := v_services || v_slug; end if;

  v_score := app.lead_intent(v_budget, v_launch, v_services, v_visitor);
  v_key := 'tokenrocket|' || v_email || '|' || v_project || '|' || current_date;
  select id into v_lead from app.lead where dedupe_key = v_key;
  if v_lead is not null then
    v_dup := true;
    select id, number into v_enq, v_number from app.enquiry where lead_id = v_lead order by created_at desc limit 1;
    return jsonb_build_object('ok', true, 'duplicate', true, 'lead_id', v_lead, 'enquiry_id', v_enq, 'number', v_number);
  end if;

  insert into app.lead (name, email, message, source, path, visitor, form, project_name, telegram, stage, budget_band, timeline, launch_date, chain,
                        services, links, country, heard_from, referrer, utm, intent_score, intent_level, dedupe_key, brand_id)
  values (v_name, v_email, v_message, 'website', left(p ->> 'path', 300), v_visitor, v_form, v_project, v_telegram, v_stage, v_budget, v_timeline, v_launch, v_chain,
          v_services, v_links, v_country, v_heard, left(p ->> 'referrer', 300),
          case when jsonb_typeof(p -> 'utm') = 'object' then p -> 'utm' else '{}'::jsonb end, v_score, app.intent_level(v_score), v_key, 'tokenrocket')
  returning id into v_lead;
  v_number := 'TR-' || nextval('app.enquiry_number_seq');
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into app.enquiry (number, lead_id, project_name, stage, budget_band, timeline, launch_date, chain, services, message, links, service_slug, token_hash)
  values (v_number, v_lead, v_project, v_stage, v_budget, v_timeline, v_launch, v_chain, v_services, v_message, v_links, v_slug, app.sha(v_token))
  returning id into v_enq;
  if v_sid is not null then update app.visitor_session set lead_id = v_lead where sid = v_sid::uuid; end if;

  -- consent: TokenRocket only. Express when the box was ticked; otherwise implied by the enquiry (CASL, six months).
  insert into app.contact_consent (email, brand_id, channel, status, basis)
  values (v_email, 'tokenrocket', 'email', 'granted', case when (p ->> 'consent_marketing')::boolean is true then 'express' else 'implied' end);

  insert into app.email_job (code, to_address, category, data, dedupe_key)
  values ('enquiry_received', v_email, 'transactional',
          jsonb_build_object('name', v_name, 'number', v_number, 'project_name', v_project, 'token', v_token), 'enquiry_received|' || v_enq);
  for v_addr in select lower(a) from jsonb_array_elements_text(app.setting('email.staff_notify')) a loop
    insert into app.email_job (code, to_address, category, data, dedupe_key)
    values ('staff_enquiry_new', v_addr, 'staff',
            jsonb_build_object('number', v_number, 'project_name', v_project, 'stage', v_stage, 'budget_band', v_budget, 'chain', v_chain,
                               'services', to_jsonb(v_services), 'intent_level', app.intent_level(v_score), 'lead_id', v_lead),
            'staff_enquiry_new|' || v_enq || '|' || v_addr)
    on conflict (dedupe_key) do nothing;
  end loop;

  perform app.todo_open('lead_reply:' || v_lead, 'lead_reply', 'Reply to enquiry ' || v_number, 'sales', '/staff/leads/' || v_lead,
                        case when v_score >= app.setting_int('intent.hot_at', 60) then 1 else 2 end, 'New project enquiry from the ' || v_form || ' form.');
  perform app.note_activity('enquiry_new', 'New enquiry ' || v_number || ' from the ' || v_form || ' form', '/staff/leads/' || v_lead, 'visitor', 'enquiry', v_enq::text);
  perform app.live_bump(array['leads', 'todos', 'activity']);
  return jsonb_build_object('ok', true, 'duplicate', false, 'lead_id', v_lead, 'enquiry_id', v_enq, 'number', v_number, 'token', v_token);
end $$;

-- My request page: the visitor's own enquiry by the token in their email. Nothing but their own row.
create function app.my_request(p_token text) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('number', e.number, 'status', e.status, 'project_name', e.project_name, 'stage', e.stage, 'budget_band', e.budget_band,
    'timeline', e.timeline, 'chain', e.chain, 'services', (select coalesce(jsonb_agg(s.title order by s.sort), '[]') from app.service s where s.slug = any (e.services)),
    'created_at', e.created_at, 'updated_at', e.updated_at)
  from app.enquiry e where p_token ~ '^[0-9a-f]{64}$' and e.token_hash = app.sha(p_token) $$;

-- ---------------------------------------------------------------- visitor beacon
create function app.track(p jsonb, p_rate_key text, p_country text default null) returns jsonb
language plpgsql security definer set search_path = app as $$
declare
  v_sid uuid := (p ->> 'sid')::uuid; v_vid uuid := (p ->> 'vid')::uuid; e jsonb; v_score integer; v_level text; v_prev text; v_alerted boolean; v_pages integer := 0; s record;
  w constant jsonb := '{"page_view":1,"browse":2,"search":3,"quote_seen":12,"step":8,"form_started":15,"form_abandoned":10,"contact_click":25,"cta_click":6,"help_open":4,"friction":-3}';
begin
  if p_rate_key is null or not app.rate_limit('track:' || p_rate_key, 600, interval '1 hour') then return jsonb_build_object('ok', false); end if;
  insert into app.visitor_session (sid, visitor, landing, referrer, utm, device, country)
  values (v_sid, v_vid, left(p ->> 'landing', 300), left(p ->> 'ref', 120), coalesce(p -> 'utm', '{}'::jsonb), left(p ->> 'device', 12), upper(left(p_country, 2)))
  on conflict (sid) do update set last_at = now(), ended = coalesce(p ->> 'end', '') = '1';
  if p ->> 'consent' = 'analytics' then
    for e in select * from jsonb_array_elements(coalesce(p -> 'events', '[]'::jsonb)) limit 30 loop
      if e ->> 'path' ~ '^/[^ ]*$' then
        insert into app.visitor_signal (visitor, sid, kind, path, referrer, utm, detail, brand_id)
        values (v_vid::text, v_sid, e ->> 'k', left(split_part(e ->> 'path', '?', 1), 300), left(p ->> 'ref', 120), coalesce(p -> 'utm', '{}'::jsonb), coalesce(e -> 'd', '{}'::jsonb), 'tokenrocket');
        if e ->> 'k' = 'page_view' then v_pages := v_pages + 1; end if;
      end if;
    end loop;
  end if;
  select coalesce(sum(least(n, 3) * (w ->> kind)::integer), 0) into v_score
    from (select kind, count(*) n from app.visitor_signal where visitor = v_vid::text and at > now() - interval '7 days' and w ? kind group by kind) k;
  v_score := greatest(0, least(100, v_score));
  v_level := app.intent_level(v_score);
  select level, hot_alerted into v_prev, v_alerted from app.visitor_session where sid = v_sid;
  update app.visitor_session set score = v_score, level = v_level, pages = pages + v_pages,
         last_path = coalesce((select left(split_part(x ->> 'path', '?', 1), 300) from jsonb_array_elements(coalesce(p -> 'events', '[]'::jsonb)) x where x ->> 'path' ~ '^/' order by 1 desc limit 1), last_path),
         hot_alerted = hot_alerted or v_level = 'hot'
   where sid = v_sid;
  if v_level = 'hot' and v_prev <> 'hot' and not v_alerted then
    for s in select id from app.staff where active and role in ('admin', 'sales') loop
      insert into app.alert (staff_id, code, tier, title, body, url, grp) values (s.id, 'visitor_hot', 'normal', 'A visitor is showing strong interest', 'Open Visitors to see the pages viewed.', '/staff/visitors', 'visitors');
    end loop;
    perform app.live_bump(array['alerts']);
  end if;
  perform app.live_bump(array['visitors']);
  return jsonb_build_object('ok', true);
end $$;

create function app.client_error_add(p_path text, p_message text, p_rate_key text) returns void
language plpgsql security definer set search_path = app as $$
begin
  if p_rate_key is null or not app.rate_limit('cerr:' || p_rate_key, 20, interval '1 hour') then return; end if;
  insert into app.client_error (path, message) values (left(split_part(coalesce(p_path, '/'), '?', 1), 300), left(regexp_replace(coalesce(p_message, ''), '[^\x20-\x7e]', '', 'g'), 300))
  on conflict (day, path, message) do update set hits = app.client_error.hits + 1, last_at = now();
end $$;

revoke all on function app.sha(text), app.note_activity(text, text, text, text, text, text), app.todo_open(text, text, text, text, text, integer, text), app.todo_done(text),
  app.lead_intent(text, date, text[], text), app.intent_level(integer), app.capture_enquiry(jsonb, text, text), app.my_request(text), app.track(jsonb, text, text),
  app.client_error_add(text, text, text) from public, anon, authenticated;

update app.schema_marker set version = 8, applied_at = now();
