-- 0075 REQ-031 results reports, REQ-030 case studies and published reviews, and the client's payment page and account.
-- Reports: one per project per week. Every figure names where it comes from (a link or a note): the table refuses one without.
-- Only the project's delivery lead or an Admin writes. A published report changes only with a correction note the client sees.
-- Case studies: written from a delivered project with figures from its published reports. The client approves the exact text by a
-- private link (app.case_sha); a trigger refuses to publish anything else, and the site reads only text that still matches it.
-- Reviews: shown on the site once reviews.minimum_to_show are published, with the first name or company only as the client allowed.
-- Payments: how a payment is credited does not change. The payment page now shows the amount a client already sent for first, coin
-- amounts print with every decimal, and a client can report a transfer that does not show. New code: no inventory row covers it.
-- docs/changes/0075_reports_case_studies.md. Tests: db/tests/51_reports_case_studies.sql.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

insert into app.setting (key, value, grp, label, is_public) values
  ('reports.remind_days', '8', 'reports', 'Days a live project may go without a published results report before its delivery lead gets a to-do', false)
on conflict (key) do nothing;
insert into app.notice_topic (code, audience, topic, label, locked) values
  ('report_ready', 'client', 'reports', 'Weekly results report', false),
  ('case_study_ready', 'client', 'reviews', 'Case study to approve', false),
  ('staff_case_study_answered', 'staff', 'projects', 'Case study answered', false);
select pg_temp.patch_fn('app._notify_get(text, uuid)'::regprocedure, $o$when 'messages' then 'Messages from our team'$o$,
  $n$when 'messages' then 'Messages from our team' when 'reports' then 'Weekly results reports' when 'reviews' then 'Reviews and case studies' when 'rewards' then 'Referral rewards'$n$);

-- ---------------------------------------------------------------- results reports
create table app.project_report (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references app.project (id),
  week_start   date not null check (extract(isodow from week_start) = 1),
  summary      text not null default '' check (length(summary) <= 2000),
  next_steps   text not null default '' check (length(next_steps) <= 2000),
  status       text not null default 'draft' check (status in ('draft', 'published')),
  created_by   uuid references app.staff (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  published_by uuid references app.staff (id) on delete set null,
  published_at timestamptz,
  unique (project_id, week_start),
  check ((status = 'published') = (published_at is not null))
);
create index project_report_created_by on app.project_report (created_by);
create index project_report_published_by on app.project_report (published_by);
create table app.report_figure (
  id          uuid primary key default gen_random_uuid(),
  report_id   uuid not null references app.project_report (id) on delete cascade,
  sort        integer not null default 0,
  label       text not null check (length(btrim(label)) between 2 and 80),
  value       numeric(24, 6) not null,
  unit        text not null check (length(btrim(unit)) between 1 and 24),
  source_url  text check (source_url is null or (source_url ~ '^https://[^[:space:]<>"]+$' and length(source_url) <= 500)),
  source_note text check (source_note is null or length(btrim(source_note)) between 5 and 300),
  constraint report_figure_has_source check (source_url is not null or source_note is not null)
);
create index report_figure_report on app.report_figure (report_id, sort);
create table app.report_correction (
  id        uuid primary key default gen_random_uuid(),
  report_id uuid not null references app.project_report (id) on delete cascade,
  note      text not null check (length(btrim(note)) between 5 and 500),
  before    jsonb not null,
  by_staff  uuid references app.staff (id) on delete set null,
  at        timestamptz not null default now()
);
create index report_correction_report on app.report_correction (report_id, at desc);
create index report_correction_by on app.report_correction (by_staff);

-- A published report is never changed in silence: only app.report_save opens it, after it wrote the correction.
create function app.report_guard() returns trigger language plpgsql security definer set search_path = app, pg_temp as $$
declare v_id uuid; v_status text;
begin
  if tg_table_name = 'project_report' then v_id := old.id; v_status := old.status;
  else
    v_id := case when tg_op = 'INSERT' then new.report_id else old.report_id end;
    select status into v_status from app.project_report where id = v_id;
  end if;
  if v_status = 'published' and (coalesce(current_setting('app.report_correction', true), '') <> v_id::text or (tg_table_name = 'project_report' and tg_op = 'DELETE')) then
    raise exception 'A published report changes only with a correction note.' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if tg_table_name = 'project_report' then
    if v_status = 'published' and (new.status <> 'published' or new.project_id <> old.project_id or new.week_start <> old.week_start) then
      raise exception 'A published report keeps its week and stays published.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
create trigger project_report_guard before update or delete on app.project_report for each row execute function app.report_guard();
create trigger report_figure_guard before insert or update or delete on app.report_figure for each row execute function app.report_guard();

create function app.report_may_write(pj app.project) returns boolean language sql stable security definer set search_path = app, pg_temp as $$
  select app.my_role() = 'admin' or (app.my_role() = 'delivery' and pj.delivery_id = app.me()) $$;
create function app.report_figures(p_report uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'label', f.label, 'value', trim_scale(f.value)::text, 'unit', f.unit, 'source_url', f.source_url, 'source_note', f.source_note) order by f.sort), '[]')
  from app.report_figure f where f.report_id = p_report $$;
create function app.report_row(r app.project_report) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('id', r.id, 'week_start', r.week_start, 'status', r.status, 'summary', r.summary, 'next_steps', r.next_steps, 'published_at', r.published_at, 'figures', app.report_figures(r.id),
    'corrections', (select coalesce(jsonb_agg(jsonb_build_object('note', c.note, 'at', c.at) order by c.at desc), '[]') from app.report_correction c where c.report_id = r.id)) $$;

-- The desk: every project under way, when its last report went out, and whether one is due.
create function app.d_client_reports(p jsonb) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('remind_days', app.setting_int('reports.remind_days', 8),
    'rows', coalesce(jsonb_agg(jsonb_build_object('project_id', x.id, 'number', x.number, 'project', x.project_name, 'status', x.status, 'lead', x.lead, 'mine', x.delivery_id = app.me(), 'last_week', x.last_week, 'last_at', x.last_at,
      'reports', x.n, 'draft', x.draft, 'due', x.status = 'live' and greatest(x.last_at, x.started_at) < now() - make_interval(days => app.setting_int('reports.remind_days', 8))) order by (x.delivery_id = app.me()) desc nulls last, x.last_at asc nulls first), '[]'))
  from (select pj.id, pj.number, pj.project_name, pj.status, pj.started_at, pj.delivery_id, (select name from app.staff where id = pj.delivery_id) lead,
          (select max(week_start) from app.project_report where project_id = pj.id and status = 'published') last_week, (select max(published_at) from app.project_report where project_id = pj.id and status = 'published') last_at,
          (select count(*) from app.project_report where project_id = pj.id and status = 'published') n, exists (select 1 from app.project_report where project_id = pj.id and status = 'draft') draft
        from app.project pj where pj.status in ('deposit_paid', 'live', 'delivered') order by pj.created_at desc limit 200) x $$;

create function app.d_project_reports(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare pj app.project;
begin
  select * into pj from app.project where id = (p ->> 'project_id')::uuid;
  if pj.id is null then raise exception 'That project was not found.' using errcode = 'P0001'; end if;
  return jsonb_build_object('project', jsonb_build_object('id', pj.id, 'number', pj.number, 'project_name', pj.project_name, 'status', pj.status, 'lead', (select name from app.staff where id = pj.delivery_id)),
    'may_write', app.report_may_write(pj), 'this_week', date_trunc('week', now() at time zone 'America/Toronto')::date,
    'reports', (select coalesce(jsonb_agg(app.report_row(r) order by r.week_start desc), '[]') from (select * from app.project_report where project_id = pj.id order by week_start desc limit 104) r));
end $$;

-- p: project_id, id?, week, summary, next_steps, figures [{id?, label, value, unit, source}], note (a correction, on a published report).
-- `source` is one box: an https link, or a short note.
create function app.report_save(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare pj app.project; r app.project_report; x jsonb; v_week date; v_before jsonb; v_note text := btrim(left(coalesce(p ->> 'note', ''), 500)); v_label text; v_unit text; v_src text; v_num text; v_i integer := 0; v_fix uuid;
  v_keep uuid[] := '{}'; v_id uuid; v_names text[] := '{}'; v_figs jsonb := coalesce(p -> 'figures', '[]'::jsonb);
begin
  select * into pj from app.project where id = (p ->> 'project_id')::uuid;
  if pj.id is null then raise exception 'That project was not found.' using errcode = 'P0001'; end if;
  if not app.report_may_write(pj) then raise exception 'The delivery lead of this project or an Admin writes its reports.' using errcode = '42501'; end if;
  if nullif(p ->> 'id', '') is not null then
    select * into r from app.project_report where id = (p ->> 'id')::uuid and project_id = pj.id for update;
    if r.id is null then raise exception 'That report was not found.' using errcode = 'P0001'; end if;
  else
    if pj.status not in ('deposit_paid', 'live', 'delivered') then raise exception 'A report is written while the work is under way.' using errcode = 'P0001'; end if;
    begin v_week := date_trunc('week', (p ->> 'week')::date)::date; exception when others then v_week := null; end;
    if v_week is null then raise exception 'Choose the week the figures are for.' using errcode = 'P0001'; end if;
    if v_week > (now() at time zone 'America/Toronto')::date then raise exception 'That week has not started yet.' using errcode = 'P0001'; end if;
    if exists (select 1 from app.project_report where project_id = pj.id and week_start = v_week) then raise exception 'There is already a report for that week. Open it below.' using errcode = 'P0001'; end if;
  end if;
  if jsonb_typeof(v_figs) <> 'array' or jsonb_array_length(v_figs) > 12 then raise exception 'A report holds up to 12 figures.' using errcode = 'P0001'; end if;
  if r.status = 'published' then
    if length(v_note) < 5 then raise exception 'Say what you corrected and why. The client sees the note.' using errcode = 'P0001'; end if;
    if jsonb_array_length(v_figs) = 0 or length(btrim(coalesce(p ->> 'summary', ''))) < 3 or length(btrim(coalesce(p ->> 'next_steps', ''))) < 3 then raise exception 'A published report keeps at least one figure, its summary and what is next.' using errcode = 'P0001'; end if;
    v_before := app.report_row(r) - 'corrections';
    perform set_config('app.report_correction', r.id::text, true);
  end if;
  if r.id is null then insert into app.project_report (project_id, week_start, created_by) values (pj.id, v_week, app.me()) returning * into r; end if;
  update app.project_report set summary = btrim(left(coalesce(p ->> 'summary', ''), 2000)), next_steps = btrim(left(coalesce(p ->> 'next_steps', ''), 2000)), updated_at = now() where id = r.id;
  for x in select * from jsonb_array_elements(v_figs) loop
    v_label := btrim(left(coalesce(x ->> 'label', ''), 80)); v_unit := btrim(left(coalesce(x ->> 'unit', ''), 24)); v_src := btrim(coalesce(x ->> 'source', '')); v_num := regexp_replace(coalesce(x ->> 'value', ''), '[, ]', '', 'g');
    if length(v_label) < 2 then raise exception 'Give every figure a name.' using errcode = 'P0001'; end if;
    if v_num !~ '^-?[0-9]{1,15}([.][0-9]{1,6})?$' then raise exception 'Write the number for % in digits, for example 1250 or 3.5.', v_label using errcode = 'P0001'; end if;
    if v_unit = '' then raise exception 'Write the unit for %, for example members or percent.', v_label using errcode = 'P0001'; end if;
    if length(v_src) < 5 or length(v_src) > (case when v_src ~* '^https?://' then 500 else 300 end) then raise exception 'Say where % comes from: a link, or a short note of 5 to 300 characters.', v_label using errcode = 'P0001'; end if;
    if v_src ~* '^https?://' and v_src !~ '^https://[^[:space:]<>"]+$' then raise exception 'The source link for % must start with https:// and have no spaces.', v_label using errcode = 'P0001'; end if;
    if lower(v_label || '|' || v_unit) = any (v_names) then raise exception '% is in the report twice.', v_label using errcode = 'P0001'; end if;
    v_names := v_names || lower(v_label || '|' || v_unit); v_i := v_i + 1; v_id := null;
    if nullif(x ->> 'id', '') is not null then
      update app.report_figure set sort = v_i, label = v_label, value = v_num::numeric, unit = v_unit, source_url = case when v_src ~ '^https://' then v_src end, source_note = case when v_src !~ '^https://' then v_src end
        where id = (x ->> 'id')::uuid and report_id = r.id returning id into v_id;
    end if;
    if v_id is null then
      insert into app.report_figure (report_id, sort, label, value, unit, source_url, source_note)
      values (r.id, v_i, v_label, v_num::numeric, v_unit, case when v_src ~ '^https://' then v_src end, case when v_src !~ '^https://' then v_src end) returning id into v_id;
    end if;
    v_keep := v_keep || v_id;
  end loop;
  if exists (select 1 from app.report_figure f join app.case_study_result u on u.figure_id = f.id where f.report_id = r.id and not f.id = any (v_keep)) then
    raise exception 'A figure you removed is used in the case study. Take it out of the case study first.' using errcode = 'P0001';
  end if;
  delete from app.report_figure where report_id = r.id and not id = any (v_keep);
  if v_before is not null then
    select * into r from app.project_report where id = r.id;
    if v_before = app.report_row(r) - 'corrections' then raise exception 'Nothing changed, so there is nothing to correct.' using errcode = 'P0001'; end if;
    insert into app.report_correction (report_id, note, before, by_staff) values (r.id, v_note, v_before, app.me()) returning id into v_fix;
    perform set_config('app.report_correction', '', true);
    insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'report_correct', r.id::text, jsonb_build_object('note', v_note));
    perform app.notify('report_ready', 'client', pj.client_id, pj.id, null, jsonb_build_object('report_id', r.id, 'week_start', r.week_start, 'correction', v_note), false, 'report_fix|' || v_fix);
    -- a case study with a corrected figure no longer matches what the client approved: it left the site by itself
    if exists (select 1 from app.case_study cs where cs.project_id = pj.id and cs.status in ('approved', 'published') and cs.approved_sha256 is distinct from app.case_sha(cs)) then
      update app.case_study set status = 'draft', approved_sha256 = null, updated_at = now() where project_id = pj.id;
      perform app.todo_open('case_study:' || pj.id, 'case_study', 'A figure in the case study of ' || pj.number || ' was corrected: send it to the client again', 'admin', '/staff/case-studies', 2);
    end if;
  end if;
  perform app.live_bump(array['projects']);
  return jsonb_build_object('ok', true, 'id', r.id);
end $$;

create function app.report_publish(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare r app.project_report; pj app.project;
begin
  select * into r from app.project_report where id = (p ->> 'id')::uuid for update;
  select * into pj from app.project where id = r.project_id;
  if r.id is null then raise exception 'That report was not found.' using errcode = 'P0001'; end if;
  if not app.report_may_write(pj) then raise exception 'The delivery lead of this project or an Admin publishes its reports.' using errcode = '42501'; end if;
  if r.status = 'published' then raise exception 'This report is already published.' using errcode = 'P0001'; end if;
  if not exists (select 1 from app.report_figure where report_id = r.id) then raise exception 'Add at least one figure first.' using errcode = 'P0001'; end if;
  if length(r.summary) < 3 then raise exception 'Write the short summary first.' using errcode = 'P0001'; end if;
  if length(r.next_steps) < 3 then raise exception 'Write what is next first.' using errcode = 'P0001'; end if;
  update app.project_report set status = 'published', published_at = now(), published_by = app.me(), updated_at = now() where id = r.id;
  perform app.todo_done('report_due:' || pj.id);
  perform app.notify('report_ready', 'client', pj.client_id, pj.id, null, jsonb_build_object('report_id', r.id, 'week_start', r.week_start), false, 'report|' || r.id);
  perform app.note_activity('report_published', 'Results report for ' || pj.number || ', week of ' || r.week_start, '/staff/projects/' || pj.id || '/reports', app.me()::text, 'project', pj.id::text);
  perform app.live_bump(array['projects', 'todos', 'activity']);
  return jsonb_build_object('ok', true);
end $$;
create function app.report_discard(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare r app.project_report; pj app.project;
begin
  select * into r from app.project_report where id = (p ->> 'id')::uuid for update;
  select * into pj from app.project where id = r.project_id;
  if r.id is null or r.status <> 'draft' then raise exception 'Only a draft can be thrown away.' using errcode = 'P0001'; end if;
  if not app.report_may_write(pj) then raise exception 'The delivery lead of this project or an Admin writes its reports.' using errcode = '42501'; end if;
  delete from app.project_report where id = r.id;
  return jsonb_build_object('ok', true);
end $$;

-- The client's own published reports, newest first. A draft, or another client's project, is never in the answer.
create function app.client_reports(p_client uuid, p_project uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('id', pj.id, 'number', pj.number, 'project_name', pj.project_name, 'status', pj.status,
    'reports', (select coalesce(jsonb_agg(app.report_row(r) order by r.week_start desc), '[]') from (select * from app.project_report where project_id = pj.id and status = 'published' order by week_start desc limit 104) r))
  from app.project pj join app.client c on c.id = pj.client_id and c.closed_at is null where pj.id = p_project and pj.client_id = p_client $$;

-- A live project with no report for the setting's days: one to-do for its delivery lead, once a period.
select pg_temp.patch_fn('app.r2_jobs()'::regprocedure, $o$  if n_rem + n_exp + n_chase + n_late > 0 then$o$,
  $n$  for m in select pj.id, pj.number, pj.project_name, pj.delivery_id from app.project pj where pj.status = 'live'
            and greatest(pj.started_at, (select max(published_at) from app.project_report where project_id = pj.id)) < now() - make_interval(days => app.setting_int('reports.remind_days', 8))
            and not exists (select 1 from app.todo t where t.subject = 'report_due:' || pj.id and (t.done_at is null or t.created_at > now() - make_interval(days => app.setting_int('reports.remind_days', 8)))) loop
    perform app.todo_open('report_due:' || m.id, 'report', 'Write the results report for ' || m.number, 'delivery', '/staff/projects/' || m.id || '/reports', 2);
    update app.todo set assignee_id = m.delivery_id where subject = 'report_due:' || m.id and done_at is null and m.delivery_id is not null;
    n_late := n_late + 1;
  end loop;
  update app.todo t set done_at = now() where t.subject like 'report_due:%' and t.done_at is null and not exists (select 1 from app.project pj where pj.status = 'live' and t.subject = 'report_due:' || pj.id);
  if n_rem + n_exp + n_chase + n_late > 0 then$n$);

-- ---------------------------------------------------------------- case studies
create table app.case_study (
  id              uuid primary key default gen_random_uuid(),
  project_id      uuid not null unique references app.project (id),
  status          text not null default 'draft' check (status in ('draft', 'sent', 'approved', 'declined', 'withdrawn', 'published')),
  slug            text unique check (slug is null or slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title           text not null default '' check (length(title) <= 60),
  challenge       text not null default '' check (length(challenge) <= 3000),
  work            text not null default '' check (length(work) <= 6000),
  quote           text not null default '' check (length(quote) <= 600),
  quote_by        text not null default '' check (length(quote_by) <= 120),
  show_name       boolean not null default false,
  public_name     text not null default '' check (length(public_name) <= 120),
  link_token      text,
  token_sha256    text unique check (token_sha256 is null or token_sha256 ~ '^[0-9a-f]{64}$'),
  approved_sha256 text check (approved_sha256 is null or approved_sha256 ~ '^[0-9a-f]{64}$'),
  approved_at     timestamptz,
  client_note     text check (client_note is null or length(client_note) <= 1000),
  sent_at         timestamptz,
  published_at    timestamptz,
  published_by    uuid references app.staff (id) on delete set null,
  created_by      uuid references app.staff (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (status <> 'published' or (slug is not null and published_at is not null and approved_sha256 is not null))
);
create index case_study_published_by on app.case_study (published_by);
create index case_study_created_by on app.case_study (created_by);
create index case_study_status on app.case_study (status, published_at desc);
create table app.case_study_result (
  case_id   uuid not null references app.case_study (id) on delete cascade,
  figure_id uuid not null references app.report_figure (id),
  sort      integer not null default 0,
  primary key (case_id, figure_id)
);
create index case_study_result_figure on app.case_study_result (figure_id);

do $$ declare t text; begin
  foreach t in array array['project_report', 'report_figure', 'report_correction', 'case_study', 'case_study_result'] loop
    execute format('alter table app.%I enable row level security', t);
    execute format('revoke all on app.%I from public, anon, authenticated, service_role', t);
  end loop;
end $$;

create function app.case_results(p_case uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('figure_id', f.id, 'label', f.label, 'value', trim_scale(f.value)::text, 'unit', f.unit, 'source_url', f.source_url, 'source_note', f.source_note, 'week_start', r.week_start) order by u.sort, f.id), '[]')
  from app.case_study_result u join app.report_figure f on f.id = u.figure_id join app.project_report r on r.id = f.report_id where u.case_id = p_case $$;
-- The fingerprint of everything a reader would see: what the client approves, and what alone may be published.
create function app.case_sha(c app.case_study) returns text language sql stable security definer set search_path = app, pg_temp as $$
  select app.sha256_hex(jsonb_build_object('title', c.title, 'challenge', c.challenge, 'work', c.work, 'quote', c.quote, 'quote_by', c.quote_by, 'show_name', c.show_name, 'public_name', c.public_name, 'results', app.case_results(c.id))::text) $$;

create function app.case_guard() returns trigger language plpgsql security definer set search_path = app, pg_temp as $$
begin
  if new.status = 'published' and new.approved_sha256 is distinct from app.case_sha(new) then
    raise exception 'The client has not approved this text. Send it to them first.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger case_study_guard before insert or update on app.case_study for each row execute function app.case_guard();
create function app.case_result_guard() returns trigger language plpgsql security definer set search_path = app, pg_temp as $$
begin
  if not exists (select 1 from app.report_figure f join app.project_report r on r.id = f.report_id join app.case_study c on c.project_id = r.project_id where f.id = new.figure_id and c.id = new.case_id and r.status = 'published') then
    raise exception 'A case study uses figures from this project''s published reports only.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger case_study_result_guard before insert or update on app.case_study_result for each row execute function app.case_result_guard();

create function app.case_role() returns void language plpgsql stable security definer set search_path = app, pg_temp as $$
begin
  if app.my_role() not in ('admin', 'sales', 'delivery') then raise exception 'Case studies are for Admin, Sales and Delivery.' using errcode = '42501'; end if;
end $$;
create function app.d_case_studies(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
begin
  perform app.case_role();
  return jsonb_build_object('admin', app.my_role() = 'admin',
    'rows', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'status', c.status, 'title', c.title, 'slug', c.slug, 'number', pj.number, 'project', pj.project_name, 'updated_at', c.updated_at, 'published_at', c.published_at) order by c.updated_at desc)
      from app.case_study c join app.project pj on pj.id = c.project_id), '[]'),
    'ready', coalesce((select jsonb_agg(jsonb_build_object('project_id', pj.id, 'number', pj.number, 'project', pj.project_name, 'delivered_at', pj.delivered_at,
        'figures', (select count(*) from app.report_figure f join app.project_report r on r.id = f.report_id where r.project_id = pj.id and r.status = 'published')) order by pj.delivered_at desc nulls last)
      from app.project pj where pj.status in ('delivered', 'closed') and not exists (select 1 from app.case_study c where c.project_id = pj.id)), '[]'));
end $$;
create function app.d_case_study(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare c app.case_study; pj app.project;
begin
  perform app.case_role();
  select * into c from app.case_study where id = (p ->> 'id')::uuid;
  if c.id is null then raise exception 'That case study was not found.' using errcode = 'P0001'; end if;
  select * into pj from app.project where id = c.project_id;
  return to_jsonb(c) - 'link_token' - 'token_sha256' - 'approved_sha256' || jsonb_build_object('admin', app.my_role() = 'admin', 'number', pj.number, 'project', pj.project_name, 'results', app.case_results(c.id),
    'figures', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'label', f.label, 'value', trim_scale(f.value)::text, 'unit', f.unit, 'source_url', f.source_url, 'source_note', f.source_note, 'week_start', r.week_start) order by r.week_start desc, f.sort), '[]')
      from app.report_figure f join app.project_report r on r.id = f.report_id where r.project_id = pj.id and r.status = 'published'));
end $$;
create function app.case_start(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare pj app.project; v_id uuid;
begin
  perform app.case_role();
  select * into pj from app.project where id = (p ->> 'project_id')::uuid;
  if pj.id is null then raise exception 'That project was not found.' using errcode = 'P0001'; end if;
  if pj.status not in ('delivered', 'closed') then raise exception 'Start a case study once the project is delivered.' using errcode = 'P0001'; end if;
  insert into app.case_study (project_id, public_name, created_by) values (pj.id, left(coalesce(nullif(btrim((select company from app.client where id = pj.client_id)), ''), pj.project_name), 120), app.me())
  on conflict (project_id) do nothing returning id into v_id;
  if v_id is null then raise exception 'This project already has a case study.' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;
-- p: id, title, challenge, work, quote, quote_by, figures [figure ids in order]. Any change after an approval needs a new one.
create function app.case_save(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare c app.case_study; v_f text; v_i integer := 0;
begin
  perform app.case_role();
  select * into c from app.case_study where id = (p ->> 'id')::uuid for update;
  if c.id is null then raise exception 'That case study was not found.' using errcode = 'P0001'; end if;
  if c.status = 'sent' then raise exception 'The client is reading this. Take it back first.' using errcode = 'P0001'; end if;
  if c.status = 'published' then raise exception 'This is on the site. An Admin takes it off the site first.' using errcode = 'P0001'; end if;
  if length(btrim(coalesce(p ->> 'title', ''))) > 60 then raise exception 'Keep the title to 60 characters.' using errcode = 'P0001'; end if;
  update app.case_study set title = btrim(coalesce(p ->> 'title', '')), challenge = btrim(left(coalesce(p ->> 'challenge', ''), 3000)), work = btrim(left(coalesce(p ->> 'work', ''), 6000)),
    quote = btrim(left(coalesce(p ->> 'quote', ''), 600)), quote_by = btrim(left(coalesce(p ->> 'quote_by', ''), 120)), updated_at = now() where id = c.id;
  delete from app.case_study_result where case_id = c.id;
  for v_f in select jsonb_array_elements_text(coalesce(p -> 'figures', '[]')) limit 12 loop
    v_i := v_i + 1;
    insert into app.case_study_result (case_id, figure_id, sort) values (c.id, v_f::uuid, v_i) on conflict do nothing;
  end loop;
  select * into c from app.case_study where id = c.id;
  if c.status <> 'draft' and c.approved_sha256 is distinct from app.case_sha(c) then update app.case_study set status = 'draft', approved_sha256 = null, approved_at = null where id = c.id; end if;
  return jsonb_build_object('ok', true);
end $$;
create function app.case_send(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare c app.case_study; pj app.project; v_token text;
begin
  perform app.case_role();
  select * into c from app.case_study where id = (p ->> 'id')::uuid for update;
  if c.id is null then raise exception 'That case study was not found.' using errcode = 'P0001'; end if;
  if c.status in ('sent', 'approved', 'published') then raise exception 'It is already with the client or approved.' using errcode = 'P0001'; end if;
  if length(c.title) < 10 then raise exception 'Write a title of 10 to 60 characters.' using errcode = 'P0001'; end if;
  if length(c.challenge) < 40 then raise exception 'Write the challenge in a sentence or two.' using errcode = 'P0001'; end if;
  if length(c.work) < 40 then raise exception 'Write what we did in a sentence or two.' using errcode = 'P0001'; end if;
  if not exists (select 1 from app.case_study_result where case_id = c.id) then raise exception 'Pick at least one figure from the published reports.' using errcode = 'P0001'; end if;
  select * into pj from app.project where id = c.project_id;
  if not exists (select 1 from app.client where id = pj.client_id and closed_at is null) then raise exception 'The client closed their account, so nobody can approve this.' using errcode = 'P0001'; end if;
  v_token := coalesce(c.link_token, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));
  update app.case_study set status = 'sent', sent_at = now(), link_token = v_token, token_sha256 = app.sha256_hex(v_token), client_note = null, approved_sha256 = null, approved_at = null, updated_at = now() where id = c.id;
  perform app.todo_done('case_study:' || pj.id);
  perform app.notify('case_study_ready', 'client', pj.client_id, pj.id, null, jsonb_build_object('case_token', v_token, 'title', c.title), false, 'case|' || c.id || '|' || floor(extract(epoch from clock_timestamp()) * 1000));
  insert into app.audit_log (actor, action, subject) values (app.me()::text, 'case_study_send', c.id::text);
  return jsonb_build_object('ok', true);
end $$;
create function app.case_take_back(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
begin
  perform app.case_role();
  update app.case_study set status = 'draft', updated_at = now() where id = (p ->> 'id')::uuid and status = 'sent';
  if not found then raise exception 'It is not with the client.' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true);
end $$;
create function app.case_publish(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare c app.case_study; v_base text; v_slug text; v_i integer := 1; v_name text;
begin
  if app.my_role() <> 'admin' then raise exception 'Only an Admin publishes a case study.' using errcode = '42501'; end if;
  select * into c from app.case_study where id = (p ->> 'id')::uuid for update;
  if c.id is null then raise exception 'That case study was not found.' using errcode = 'P0001'; end if;
  if c.status <> 'approved' then raise exception 'The client has not approved this text. Send it to them first.' using errcode = 'P0001'; end if;
  select project_name into v_name from app.project where id = c.project_id;
  v_slug := c.slug;
  -- the address stays the same when it comes back, unless it would name a client who now stays anonymous
  if v_slug is null or (not c.show_name and exists (select 1 from app.case_names(c.project_id) n where v_slug like '%' || btrim(regexp_replace(lower(n), '[^a-z0-9]+', '-', 'g'), '-') || '%')) then
    v_base := coalesce(nullif(btrim(regexp_replace(lower(c.title), '[^a-z0-9]+', '-', 'g'), '-'), ''), 'case-study'); v_slug := v_base;
    while exists (select 1 from app.case_study where slug = v_slug and id <> c.id) loop v_i := v_i + 1; v_slug := v_base || '-' || v_i; end loop;
  end if;
  update app.case_study set status = 'published', slug = v_slug, published_at = now(), published_by = app.me(), updated_at = now() where id = c.id;
  perform app.todo_done('case_study:' || c.project_id);
  insert into app.audit_log (actor, action, subject) values (app.me()::text, 'case_study_publish', c.id::text);
  return jsonb_build_object('ok', true);
end $$;
create function app.case_unpublish(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
begin
  if app.my_role() <> 'admin' then raise exception 'Only an Admin takes a case study off the site.' using errcode = '42501'; end if;
  update app.case_study set status = 'approved', updated_at = now() where id = (p ->> 'id')::uuid and status = 'published';
  if not found then raise exception 'It is not on the site.' using errcode = 'P0001'; end if;
  insert into app.audit_log (actor, action, subject) values (app.me()::text, 'case_study_unpublish', p ->> 'id');
  return jsonb_build_object('ok', true);
end $$;

-- The names that would give an anonymous client away.
create function app.case_names(p_project uuid) returns setof text language sql stable security definer set search_path = app, pg_temp as $$
  select distinct btrim(n) from (select pj.project_name n from app.project pj where pj.id = p_project
    union all select c.company from app.project pj join app.client c on c.id = pj.client_id where pj.id = p_project
    union all select c.name from app.project pj join app.client c on c.id = pj.client_id where pj.id = p_project) x where length(btrim(n)) >= 3 $$;
create function app.case_has_name(p_project uuid, p_text text) returns boolean language sql stable security definer set search_path = app, pg_temp as $$
  select exists (select 1 from app.case_names(p_project) n where position(lower(n) in lower(coalesce(p_text, ''))) > 0) $$;

-- The client's page: the text to approve, and later its state (the same link withdraws it).
create function app.case_view(p_token_sha256 text) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('status', c.status, 'project', pj.project_name, 'title', c.title, 'challenge', c.challenge, 'work', c.work, 'quote', c.quote, 'quote_by', c.quote_by, 'show_name', c.show_name, 'public_name', c.public_name,
    'slug', case when c.status = 'published' then c.slug end, 'results', app.case_results(c.id), 'sha256', app.case_sha(c))
  from app.case_study c join app.project pj on pj.id = c.project_id where c.token_sha256 = p_token_sha256 and length(p_token_sha256) = 64 $$;
-- p: do (approve, decline, withdraw), sha256 (what the page showed), and for approve the client's own words and choices.
create function app.case_answer(p_token_sha256 text, p jsonb, p_rate_key text) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare c app.case_study; pj app.project; v_do text := p ->> 'do'; v_name text; v_text text;
begin
  if not app.rate_check('case:' || coalesce(p_rate_key, 'none'), 20, '1 hour') then raise exception 'That is a lot of tries in a short time. Wait a little and try again.' using errcode = 'P0001'; end if;
  select * into c from app.case_study where token_sha256 = p_token_sha256 and length(p_token_sha256) = 64 for update;
  if c.id is null then raise exception 'This link does not work. Ask us for a new one.' using errcode = 'P0001'; end if;
  select * into pj from app.project where id = c.project_id;
  if v_do = 'approve' then
    if c.status <> 'sent' then raise exception 'This case study is not waiting for your answer.' using errcode = 'P0001'; end if;
    if p ->> 'sha256' is distinct from app.case_sha(c) then raise exception 'The text changed while the page was open. Load the page again and read it once more.' using errcode = 'P0001'; end if;
    if length(btrim(coalesce(p ->> 'title', ''))) not between 10 and 60 then raise exception 'Keep the title between 10 and 60 characters.' using errcode = 'P0001'; end if;
    if length(btrim(coalesce(p ->> 'challenge', ''))) < 40 or length(btrim(coalesce(p ->> 'work', ''))) < 40 then raise exception 'Keep a sentence or two in each part.' using errcode = 'P0001'; end if;
    update app.case_study set title = btrim(p ->> 'title'), challenge = btrim(left(p ->> 'challenge', 3000)), work = btrim(left(p ->> 'work', 6000)), quote = btrim(left(coalesce(p ->> 'quote', ''), 600)),
      quote_by = btrim(left(coalesce(p ->> 'quote_by', ''), 120)), show_name = coalesce((p ->> 'show_name')::boolean, false), public_name = btrim(left(coalesce(p ->> 'public_name', ''), 120)) where id = c.id returning * into c;
    if c.show_name and length(c.public_name) < 2 then raise exception 'Write the name to show, or choose to stay anonymous.' using errcode = 'P0001'; end if;
    if not c.show_name then
      update app.case_study set public_name = '', quote_by = '' where id = c.id returning * into c;
      v_text := c.title || ' ' || c.challenge || ' ' || c.work || ' ' || c.quote || ' ' || (select coalesce(string_agg(x ->> 'label', ' '), '') from jsonb_array_elements(app.case_results(c.id)) x);
      select n into v_name from app.case_names(pj.id) n where position(lower(n) in lower(v_text)) > 0 limit 1;
      if v_name is not null then raise exception 'To stay anonymous, take "%" out of the text first.', v_name using errcode = 'P0001'; end if;
    end if;
    update app.case_study set status = 'approved', approved_at = now(), approved_sha256 = app.case_sha(c), client_note = null, updated_at = now() where id = c.id;
    perform app.todo_open('case_study:' || pj.id, 'case_study', 'Publish the case study the client of ' || pj.number || ' approved', 'admin', '/staff/case-studies/' || c.id, 2);
  elsif v_do = 'decline' then
    if c.status <> 'sent' then raise exception 'This case study is not waiting for your answer.' using errcode = 'P0001'; end if;
    update app.case_study set status = 'declined', client_note = nullif(btrim(left(coalesce(p ->> 'note', ''), 1000)), ''), updated_at = now() where id = c.id;
  elsif v_do = 'withdraw' then
    if c.status not in ('approved', 'published') then raise exception 'There is nothing to withdraw.' using errcode = 'P0001'; end if;
    update app.case_study set status = 'withdrawn', approved_sha256 = null, approved_at = null, client_note = nullif(btrim(left(coalesce(p ->> 'note', ''), 1000)), ''), updated_at = now() where id = c.id;
    perform app.todo_done('case_study:' || pj.id);
  else raise exception 'That action is not available.' using errcode = 'P0001'; end if;
  insert into app.audit_log (actor, action, subject) values ('client:' || pj.client_id, 'case_study_' || v_do, c.id::text);
  perform app.notify('staff_case_study_answered', 'staff', pj.client_id, pj.id, null, jsonb_build_object('case_id', c.id, 'answer', v_do, 'note', nullif(btrim(left(coalesce(p ->> 'note', ''), 600)), '')), false,
    'caseans|' || c.id || '|' || floor(extract(epoch from clock_timestamp()) * 1000));
  perform app.live_bump(array['projects', 'todos']);
  return jsonb_build_object('ok', true);
end $$;

-- What the site may show: published, and still word for word what the client approved. An anonymous client's source links stay private.
create function app.case_live() returns setof app.case_study language sql stable security definer set search_path = app, pg_temp as $$
  select * from app.case_study c where c.status = 'published' and c.approved_sha256 = app.case_sha(c) $$;
create function app.case_public(p_slug text) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('slug', c.slug, 'title', c.title, 'name', case when c.show_name then c.public_name end, 'challenge', c.challenge, 'work', c.work, 'quote', nullif(c.quote, ''), 'quote_by', case when c.show_name then nullif(c.quote_by, '') end,
    'published_at', c.published_at, 'updated_at', greatest(c.published_at, c.approved_at),
    'results', (select coalesce(jsonb_agg(case when c.show_name then x - 'figure_id' else x - 'figure_id' || jsonb_build_object('source_url', null, 'source_note', case when not app.case_has_name(c.project_id, x ->> 'source_note') then x ->> 'source_note' end) end), '[]')
      from jsonb_array_elements(app.case_results(c.id)) x))
  from app.case_live() c where c.slug = p_slug $$;

-- ---------------------------------------------------------------- published reviews
alter table app.review add column show_company boolean not null default false;
select pg_temp.patch_fn('app.review_submit(text, jsonb, text)'::regprocedure, $o$show_name = coalesce((p ->> 'show_name')::boolean, false),$o$,
  $n$show_name = coalesce((p ->> 'show_name')::boolean, false), show_company = coalesce((p ->> 'show_company')::boolean, false),$n$);
select pg_temp.patch_fn('app.d_reviews(jsonb)'::regprocedure, $o$'show_name', r.show_name,$o$, $n$'show_name', r.show_name, 'show_company', r.show_company,$n$);
select pg_temp.patch_fn('app.d_reviews(jsonb)'::regprocedure, $o$jsonb_build_object('admin', app.my_role() = 'admin',$o$,
  $n$jsonb_build_object('admin', app.my_role() = 'admin', 'minimum', greatest(app.setting_int('reviews.minimum_to_show', 3), 1),$n$);
create function app.reviews_public() returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select case when count(*) >= greatest(app.setting_int('reviews.minimum_to_show', 3), 1) then jsonb_build_object('count', count(*), 'average', round(avg(r.rating), 1)::text,
    'rows', (select jsonb_agg(jsonb_build_object('rating', x.rating, 'body', x.body, 'at', x.received_at,
        'name', nullif(concat_ws(', ', case when x.show_name then split_part(btrim(c.name), ' ', 1) end, case when x.show_company then nullif(btrim(c.company), '') end), '')) order by x.received_at desc)
      from (select * from app.review where status = 'published' order by received_at desc limit 60) x join app.client c on c.id = x.client_id)) end
  from app.review r where r.status = 'published' $$;
select pg_temp.patch_fn('app.site_public()'::regprocedure, $o$'content_at', greatest($o$,
  $n$'case_studies', (select coalesce(jsonb_agg(jsonb_build_object('slug', c.slug, 'title', c.title, 'name', case when c.show_name then c.public_name end, 'challenge', left(c.challenge, 300), 'updated_at', greatest(c.published_at, c.approved_at),
        'result', (app.case_results(c.id) -> 0) - 'source_url' - 'source_note' - 'figure_id') order by c.published_at desc), '[]') from app.case_live() c),
    'reviews', app.reviews_public(),
    'content_at', greatest($n$);
select pg_temp.patch_fn('app.seo_paths()'::regprocedure, $o$  union all select '/notes/' || slug from app.note_post where status = 'published'$o$,
  $n$  union all select '/notes/' || slug from app.note_post where status = 'published'
  union all select '/case-studies/' || slug from app.case_live()$n$);

-- a deleted account takes its case study off the site and its name out of it, and its company off its review
select pg_temp.patch_fn('app.client_delete_finish(text)'::regprocedure, $o$  update app.review set show_name = false where client_id = c.id;$o$,
  $n$  update app.review set show_name = false, show_company = false where client_id = c.id;
  update app.case_study cs set status = 'withdrawn', approved_sha256 = null, approved_at = null, show_name = false, public_name = '', quote_by = '', link_token = null, token_sha256 = null, updated_at = now()
    from app.project pj where pj.id = cs.project_id and pj.client_id = c.id;$n$);

-- ---------------------------------------------------------------- the client's account
create or replace function app.client_home(p_client uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object(
    'projects', (select coalesce(jsonb_agg(jsonb_build_object('id', pj.id, 'number', pj.number, 'project_name', pj.project_name, 'status', pj.status, 'currency', pj.currency,
        'next', (select jsonb_build_object('title', m.title, 'due_on', m.due_on, 'status', m.status) from app.milestone m where m.project_id = pj.id and m.status <> 'done' order by m.sort limit 1),
        'done', (select count(*) from app.milestone m where m.project_id = pj.id and m.status = 'done'), 'milestones', (select count(*) from app.milestone m where m.project_id = pj.id),
        'open_cents', (select coalesce(sum(total_cents - paid_cents), 0) from app.invoice where project_id = pj.id and status = 'open'),
        'to_answer', (select count(*) from app.milestone m where m.project_id = pj.id and m.status = 'review') + (select count(*) from app.scope_change s where s.project_id = pj.id and s.status = 'quoted'),
        'waiting', (select coalesce(jsonb_agg(w.x), '[]') from (
            select jsonb_build_object('kind', 'milestone', 'title', m.title) x from app.milestone m where m.project_id = pj.id and m.status = 'review'
            union all select jsonb_build_object('kind', 'change', 'title', left(s.body, 80)) from app.scope_change s where s.project_id = pj.id and s.status = 'quoted'
            union all select jsonb_build_object('kind', 'case_study', 'title', cs.title, 'token', cs.link_token) from app.case_study cs where cs.project_id = pj.id and cs.status = 'sent'
            union all select jsonb_build_object('kind', 'sign', 'title', pj.project_name, 'token', pr.link_token) from app.proposal pr where pr.id = pj.proposal_id and pj.signed_at is null and pj.status = 'accepted') w),
        'report', (select jsonb_build_object('week_start', r.week_start, 'published_at', r.published_at, 'summary', left(r.summary, 200)) from app.project_report r where r.project_id = pj.id and r.status = 'published' order by r.week_start desc limit 1),
        'message', (select jsonb_build_object('author', m.author, 'from', case when m.author = 'staff' then (select split_part(name, ' ', 1) from app.staff where id = m.staff_id) end, 'body', left(m.body, 160), 'at', m.at)
          from app.project_message m where m.project_id = pj.id order by m.at desc limit 1))
      order by pj.created_at desc), '[]') from app.project pj where pj.client_id = p_client),
    'proposals', (select coalesce(jsonb_agg(jsonb_build_object('number', e.number, 'project_name', e.project_name, 'expires_at', pr.expires_at, 'token', pr.link_token, 'total_cents', pr.total_cents, 'currency', pr.currency) order by pr.sent_at desc), '[]')
      from app.proposal pr join app.enquiry e on e.id = pr.enquiry_id where pr.client_id = p_client and pr.status = 'sent' and pr.expires_at > now()),
    'invoices', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'number', i.number, 'kind', i.kind, 'label', i.label, 'status', i.status, 'total_cents', i.total_cents, 'paid_cents', i.paid_cents, 'currency', i.currency,
        'due_on', i.due_on, 'issued_at', i.issued_at, 'project_id', i.project_id, 'overdue', i.status = 'open' and i.due_on < (now() at time zone 'America/Toronto')::date) order by i.issued_at desc), '[]')
      from app.invoice i where i.client_id = p_client and i.status <> 'void'),
    'updates', (select coalesce(jsonb_agg(jsonb_build_object('code', n.code, 'at', n.created_at, 'vars', n.vars - 'token' - 'email' - 'case_token' - 'review_token') order by n.created_at desc), '[]')
      from (select * from app.notice where audience = 'client' and client_id = p_client order by created_at desc limit 40) n)) $$;
select pg_temp.patch_fn('app.client_project(uuid, uuid)'::regprocedure, $o$'signed_at', pj.signed_at,$o$,
  $n$'signed_at', pj.signed_at, 'report', (select jsonb_build_object('week_start', r.week_start, 'published_at', r.published_at, 'summary', left(r.summary, 200)) from app.project_report r where r.project_id = pj.id and r.status = 'published' order by r.week_start desc limit 1),
    'case_study', (select jsonb_build_object('status', cs.status, 'token', cs.link_token, 'title', cs.title) from app.case_study cs where cs.project_id = pj.id and cs.status in ('sent', 'approved', 'published') and cs.link_token is not null),$n$);

-- Every invoice and every payment of one client, for the statement of account (PDF).
create function app.client_statement(p_client uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('client_name', c.name, 'client_company', c.company, 'client_email', c.email,
    'provider', coalesce(nullif(app.setting_text('brand.legal_name'), ''), 'TokenRocket'), 'address', nullif(app.setting_text('brand.mailing_address'), ''), 'desk', app.setting_text('contact.desk_email'),
    'invoices', (select coalesce(jsonb_agg(jsonb_build_object('number', i.number, 'label', i.label, 'status', i.status, 'currency', i.currency, 'total_cents', i.total_cents, 'paid_cents', i.paid_cents, 'issued_at', i.issued_at, 'due_on', i.due_on,
        'project', (select project_name from app.project where id = i.project_id)) order by i.issued_at), '[]') from app.invoice i where i.client_id = c.id and i.status <> 'void'),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object('at', y.created_at, 'invoice', y.reference, 'kind', y.kind, 'amount_cents', y.amount_cents, 'currency', y.currency, 'chain', y.chain, 'tx_hash', y.tx_hash,
        'coin', case when y.amount_units is not null then app.crypto_amount_text(y.amount_units, y.asset_code) end) order by y.created_at), '[]')
      from app.payment y join app.invoice i on i.number = y.reference where i.client_id = c.id))
  from app.client c where c.id = p_client and c.closed_at is null $$;
-- the invoice PDF of a paid invoice is its receipt: it names every transfer
select pg_temp.patch_fn('app.invoice_doc(uuid, uuid, uuid)'::regprocedure, $o$'tax_bp', pj.tax_bp,$o$,
  $n$'tax_bp', pj.tax_bp, 'payments', (select coalesce(jsonb_agg(jsonb_build_object('at', y.created_at, 'kind', y.kind, 'amount_cents', y.amount_cents, 'chain', y.chain, 'tx_hash', y.tx_hash,
      'coin', case when y.amount_units is not null then app.crypto_amount_text(y.amount_units, y.asset_code) end) order by y.created_at), '[]') from app.payment y where y.reference = i.number),$n$);

-- ---------------------------------------------------------------- the payment page (reads only: crediting is unchanged)
-- Exact for every coin: a division kept 16 digits, so an 18-decimal amount could print rounded.
create or replace function app.units_text(p_units numeric, p_decimals integer) returns text language sql immutable set search_path = '' as $$
  select trim_scale(p_units * ('1e-' || p_decimals)::numeric)::text $$;
-- Which amount the page shows. A transfer already on the chain comes first, even for an amount the client had left for another coin
-- (it asked them to send again before). An amount quoted before part of the invoice was paid is stale and is not shown.
select pg_temp.patch_fn('app.crypto_pay_view(text)'::regprocedure, $o$where invoice_id = i.id and status not in ('lapsed', 'cancelled', 'replaced') order by created_at desc limit 1;$o$,
  $n$where invoice_id = i.id and status not in ('lapsed', 'cancelled', 'replaced')
    and not (i.status = 'open' and status in ('open', 'expired') and due_cents <> i.total_cents - i.paid_cents)
    order by case when status = 'seen' then 0 when i.status = 'paid' and status = 'overpaid' then 1 when i.status = 'paid' and status = 'paid' then 2 else 3 end, created_at desc limit 1;$n$);

-- "My payment does not show": the client names the transaction from the payment page. Finance gets a to-do, the project gets the message.
create function app.crypto_help(p_token_sha256 text, p jsonb, p_rate_key text) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare l app.pay_link; i app.invoice; pj app.project; v_tx text := btrim(left(coalesce(p ->> 'tx_hash', ''), 120)); v_note text := btrim(left(coalesce(p ->> 'note', ''), 1000)); v_body text;
begin
  if not app.rate_check('pay_help:' || coalesce(p_rate_key, 'none'), 6, '1 hour') then raise exception 'That is a lot of tries in a short time. Wait a little and try again.' using errcode = 'P0001'; end if;
  select * into l from app.pay_link where token_sha256 = p_token_sha256 and length(p_token_sha256) = 64;
  if l.token_sha256 is null then raise exception 'This payment link is not valid.' using errcode = 'P0001'; end if;
  if v_tx <> '' and v_tx !~ '^[A-Za-z0-9]{20,100}$' then raise exception 'Paste the transaction hash on its own, letters and digits only.' using errcode = 'P0001'; end if;
  if v_tx = '' and length(v_note) < 5 then raise exception 'Paste the transaction hash, or tell us what happened.' using errcode = 'P0001'; end if;
  select * into i from app.invoice where id = l.invoice_id;
  select * into pj from app.project where id = i.project_id;
  v_body := 'Help with the payment for ' || i.number || '.' || case when v_tx <> '' then E'\nTransaction: ' || v_tx else '' end || case when v_note <> '' then E'\n' || v_note else '' end;
  insert into app.project_message (project_id, author, body) values (pj.id, 'client', v_body);
  perform app.todo_open('payment_help:' || i.id, 'payment', 'A client needs help with the payment for ' || i.number, 'finance', '/staff/projects/' || pj.id, 1, left(v_body, 600));
  perform app.alert_raise('crypto_check', 'Payment help asked: ' || i.number, left(v_body, 140), '/staff/projects/' || pj.id);
  perform app.notify('staff_client_message', 'staff', i.client_id, pj.id, null, jsonb_build_object('message', left(v_body, 600)), false, 'payhelp|' || i.id || '|' || floor(extract(epoch from clock_timestamp()) * 1000));
  perform app.live_bump(array['projects', 'payments', 'todos']);
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- the door and the grants
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$    when 'staff_read:reviews' then return app.d_reviews(p);$o$,
  $n$    when 'staff_read:reviews' then return app.d_reviews(p);
    when 'staff_read:client_reports' then return app.d_client_reports(p);
    when 'staff_read:project_reports' then return app.d_project_reports(p);
    when 'staff_do:report_save' then return app.report_save(p);
    when 'staff_do:report_publish' then return app.report_publish(p);
    when 'staff_do:report_discard' then return app.report_discard(p);
    when 'staff_read:case_studies' then return app.d_case_studies(p);
    when 'staff_read:case_study' then return app.d_case_study(p);
    when 'staff_do:case_start' then return app.case_start(p);
    when 'staff_do:case_save' then return app.case_save(p);
    when 'staff_do:case_send' then return app.case_send(p);
    when 'staff_do:case_take_back' then return app.case_take_back(p);
    when 'admin_do:case_publish' then return app.case_publish(p);
    when 'admin_do:case_unpublish' then return app.case_unpublish(p);$n$);
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, p.proname in ('client_reports', 'client_statement', 'case_view', 'case_answer', 'case_public', 'crypto_help') as open from pg_proc p where p.pronamespace = 'app'::regnamespace
           and p.proname in ('report_guard', 'report_may_write', 'report_figures', 'report_row', 'd_client_reports', 'd_project_reports', 'report_save', 'report_publish', 'report_discard', 'client_reports',
             'case_results', 'case_sha', 'case_guard', 'case_result_guard', 'case_role', 'd_case_studies', 'd_case_study', 'case_start', 'case_save', 'case_send', 'case_take_back', 'case_publish', 'case_unpublish',
             'case_names', 'case_has_name', 'case_view', 'case_answer', 'case_live', 'case_public', 'reviews_public', 'client_statement', 'crypto_help') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
    if f.open then execute format('grant execute on function %s to service_role', f.sig); end if;
  end loop;
end $$;

update app.schema_marker set version = 75, applied_at = now();
