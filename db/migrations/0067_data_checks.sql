-- 0067: Data checks (REQ-029, REQ-035; kit 0.42.0 sql/data-checks.sql.tmpl filled with app.staff). Each check is a row in
-- app.data_check with its app.dc_<key>(uuid). The client checks of 0033 (app.client_checks: country, company, name) are wrapped,
-- so the account pop-up and the staff pages read one rule. New project checks: the statement of work not signed after the
-- proposal was accepted (blocking), tax charged for a region that is not the client's country, and the statement of work
-- signed in a name that is not the client's. No phone line here, so no phone check. Staff see the kit pop-up on the project
-- page, put a warning off or mark it correct with a reason (the client's own pop-up drops it too), and from
-- /staff/data-checks email the client what to fix (once in 20 hours, the new client_data_check email). New tables:
-- row-level security on, no policy, no grant.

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

-- ------------------------------------------------------------------ the kit template (data-checks.sql.tmpl, kit 0.42.0)
create table app.data_check (
  key      text primary key check (key ~ '^[a-z][a-z0-9_]{2,40}$'),
  subject  text not null check (subject ~ '^[a-z][a-z_]{1,30}$'),
  severity text not null check (severity in ('blocking', 'warning')),
  label    text not null check (char_length(label) between 3 and 120),
  sort     integer not null default 0,
  active   boolean not null default true
);
create table app.data_check_answer (
  key         text not null references app.data_check (key) on delete cascade,
  subject_id  uuid not null,
  answer      text not null check (answer in ('later', 'correct')),
  reason      text check (char_length(reason) <= 300),
  fingerprint text not null,
  until       timestamptz,
  by_staff    uuid references app.staff (id) on delete set null,
  created_at  timestamptz not null default now(),
  primary key (key, subject_id)
);
create index data_check_answer_by on app.data_check_answer (by_staff);
create table app.data_check_reminder (
  subject     text not null,
  subject_id  uuid not null,
  sent_at     timestamptz not null default now(),
  by_staff    uuid references app.staff (id) on delete set null,
  primary key (subject, subject_id)
);
create index data_check_reminder_by on app.data_check_reminder (by_staff);
alter table app.data_check enable row level security;
alter table app.data_check_answer enable row level security;
alter table app.data_check_reminder enable row level security;
revoke all on app.data_check, app.data_check_answer, app.data_check_reminder from public, anon, authenticated, service_role;

create function app.dc_issue(p_message text, p_fix text, p_value text) returns jsonb language sql immutable set search_path = app, pg_temp as $$
  select jsonb_build_object('message', p_message, 'fix', p_fix, 'fingerprint', md5(coalesce(p_value, '')))
$$;
create function app.dc_postal_province(p_postal text) returns text language sql immutable set search_path = app, pg_temp as $$
  select case when upper(regexp_replace(coalesce(p_postal, ''), '\s', '', 'g')) ~ '^[ABCEGHJ-NPRSTVXY][0-9][A-Z][0-9][A-Z][0-9]$' then
    case left(upper(btrim(p_postal)), 1)
      when 'A' then 'NL' when 'B' then 'NS' when 'C' then 'PE' when 'E' then 'NB' when 'G' then 'QC' when 'H' then 'QC' when 'J' then 'QC'
      when 'K' then 'ON' when 'L' then 'ON' when 'M' then 'ON' when 'N' then 'ON' when 'P' then 'ON' when 'R' then 'MB' when 'S' then 'SK'
      when 'T' then 'AB' when 'V' then 'BC' when 'X' then 'NT' when 'Y' then 'YT' end end
$$;
create function app.dc_phone_ok(p_phone text) returns boolean language sql immutable set search_path = app, pg_temp as $$
  select coalesce(regexp_replace(regexp_replace(p_phone, '[^0-9]', '', 'g'), '^1(?=[0-9]{10}$)', '') ~ '^[2-9][0-9]{2}[2-9][0-9]{6}$', false)
$$;
create function app.dc_same_name(p_a text, p_b text) returns boolean language sql immutable set search_path = app, pg_temp as $$
  select exists (
    select 1 from regexp_split_to_table(lower(regexp_replace(coalesce(p_a, ''), '[^[:alpha:] ]', ' ', 'g')), '\s+') a
     where char_length(a) >= 2
       and a in (select b from regexp_split_to_table(lower(regexp_replace(coalesce(p_b, ''), '[^[:alpha:] ]', ' ', 'g')), '\s+') b))
$$;

create function app.data_issues_of(p_subject text, p_id uuid) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare k app.data_check; v jsonb; out jsonb := '[]'::jsonb; a app.data_check_answer;
begin
  if p_id is null then return out; end if;
  for k in select * from app.data_check where subject = p_subject and active order by sort, key loop
    continue when to_regprocedure(format('app.%I(uuid)', 'dc_' || k.key)) is null;
    execute format('select app.%I($1)', 'dc_' || k.key) into v using p_id;
    continue when v is null;
    a := null;
    select * into a from app.data_check_answer where key = k.key and subject_id = p_id;
    continue when a.key is not null and k.severity = 'warning' and a.fingerprint = v ->> 'fingerprint' and (a.answer = 'correct' or a.until > now());
    out := out || jsonb_build_object('key', k.key, 'severity', k.severity, 'label', k.label, 'message', v ->> 'message', 'fix', v ->> 'fix', 'fingerprint', v ->> 'fingerprint');
  end loop;
  return out;
end $$;

create function app.data_check_unwired() returns setof text language sql stable security definer set search_path = app, pg_temp as $$
  select k.key from app.data_check k where to_regprocedure(format('app.%I(uuid)', 'dc_' || k.key)) is null order by k.key
$$;

create function app.data_check_answer_do(p_key text, p_subject uuid, p_answer text, p_reason text, p_staff uuid, p_later_hours integer default 24)
returns void language plpgsql security definer set search_path = app, pg_temp as $$
declare k app.data_check; v jsonb;
begin
  select * into k from app.data_check where key = p_key and active;
  if k.key is null then raise exception 'That check was not found.' using errcode = 'P0001'; end if;
  if k.severity = 'blocking' then raise exception 'This one cannot be put off: it has to be fixed.' using errcode = 'P0001'; end if;
  if p_answer is null or p_answer not in ('later', 'correct') then raise exception 'Choose Remind me later or It is correct.' using errcode = 'P0001'; end if;
  if p_answer = 'correct' and p_staff is null then raise exception 'Only staff can confirm a detail is correct.' using errcode = 'P0001'; end if;
  if p_answer = 'correct' and char_length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'Say why it is correct, in a few words.' using errcode = 'P0001'; end if;
  if to_regprocedure(format('app.%I(uuid)', 'dc_' || k.key)) is null then return; end if;
  execute format('select app.%I($1)', 'dc_' || k.key) into v using p_subject;
  if v is null then return; end if;
  insert into app.data_check_answer (key, subject_id, answer, reason, fingerprint, until, by_staff)
  values (k.key, p_subject, p_answer, nullif(left(btrim(coalesce(p_reason, '')), 300), ''), v ->> 'fingerprint',
          case when p_answer = 'later' then now() + make_interval(hours => greatest(coalesce(p_later_hours, 24), 1)) end, p_staff)
  on conflict (key, subject_id) do update set answer = excluded.answer, reason = excluded.reason, fingerprint = excluded.fingerprint,
    until = excluded.until, by_staff = excluded.by_staff, created_at = now();
end $$;

create function app.data_check_reminder_ok(p_subject text, p_id uuid, p_staff uuid) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v jsonb; last timestamptz;
begin
  select sent_at into last from app.data_check_reminder where subject = p_subject and subject_id = p_id;
  if last > now() - interval '20 hours' then raise exception 'A reminder went out in the last day. Try again tomorrow.' using errcode = 'P0001'; end if;
  delete from app.data_check_answer a using app.data_check k where a.key = k.key and k.subject = p_subject and a.subject_id = p_id and a.answer = 'later';
  v := app.data_issues_of(p_subject, p_id);
  if jsonb_array_length(v) = 0 then raise exception 'Nothing is open on this record.' using errcode = 'P0001'; end if;
  insert into app.data_check_reminder (subject, subject_id, sent_at, by_staff) values (p_subject, p_id, now(), p_staff)
  on conflict (subject, subject_id) do update set sent_at = excluded.sent_at, by_staff = excluded.by_staff;
  return v;
end $$;

insert into app.setting (key, value, grp, label) values ('portal.data_check_later_hours', '24', 'portal', 'Data checks: hours that Remind me later closes a warning');

-- The client checks of 0033, one per key. The fingerprint is the value the check reads, so a change opens it again.
create function app.dc_client_pick(p_client uuid, p_code text, p_value text) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select app.dc_issue(x ->> 'message', 'The client fixes it in their account profile, or staff fix it with them.', p_value)
    from jsonb_array_elements(app.client_checks(p_client)) x where x ->> 'code' = p_code limit 1 $$;
create function app.dc_client_country(p uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select app.dc_client_pick(p, 'country_missing', (select country from app.client where id = p)) $$;
create function app.dc_client_company(p uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select app.dc_client_pick(p, 'company_missing', (select company from app.client where id = p)) $$;
create function app.dc_client_name(p uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select app.dc_client_pick(p, 'name_looks_wrong', (select name from app.client where id = p)) $$;
create function app.dc_project_agreement(p uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select app.dc_issue('The statement of work is not signed.', 'The client signs it from the proposal page. Work and the deposit wait for it.', pj.status)
    from app.project pj where pj.id = p and pj.status = 'accepted' and pj.signed_at is null $$;
create function app.dc_project_tax_region(p uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select app.dc_issue(case when pr.canadian then 'Canadian tax is charged, and the client''s country is not Canada.' else 'No Canadian tax is charged, and the client''s country is Canada.' end,
      'Check the country with the client. A wrong tax line needs a new proposal or a correction on the next invoice.', concat_ws('|', pr.canadian::text, c.country))
    from app.project pj join app.proposal pr on pr.id = pj.proposal_id join app.client c on c.id = pj.client_id
   where pj.id = p and pj.status not in ('closed', 'cancelled') and nullif(btrim(c.country), '') is not null and pr.canadian <> (upper(btrim(c.country)) = 'CA') $$;
create function app.dc_project_signer_name(p uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select app.dc_issue('The statement of work is signed in a name that is not the client''s.', 'Check who signed. A person who may sign for the client is added as the second contact.', g.signed_name)
    from app.project pj join app.client c on c.id = pj.client_id join app.signature g on g.sign_request_id = pj.sow_request_id
   where pj.id = p and not app.dc_same_name(g.signed_name, c.name) and not app.dc_same_name(g.signed_name, c.second_name) $$;

insert into app.data_check (key, subject, severity, label, sort) values
  ('client_country', 'client', 'blocking', 'Country', 10),
  ('client_company', 'client', 'warning', 'Company or project name', 20),
  ('client_name', 'client', 'warning', 'Full name', 30),
  ('project_agreement', 'project', 'blocking', 'Statement of work', 10),
  ('project_tax_region', 'project', 'warning', 'Tax region', 20),
  ('project_signer_name', 'project', 'warning', 'Name on the statement of work', 30);

-- The client's own pop-up drops a warning staff marked correct (the same answer the staff list reads).
select pg_temp.patch_fn('app.client_checks(uuid)'::regprocedure, $o$select coalesce(jsonb_agg(x), '[]') from ($o$,
  $n$select coalesce(jsonb_agg(x) filter (where not exists (select 1 from app.data_check_answer a join app.data_check k on k.key = a.key
      where a.subject_id = p_client and a.answer = 'correct' and k.severity = 'warning'
        and k.key = case x ->> 'code' when 'company_missing' then 'client_company' when 'name_looks_wrong' then 'client_name' end
        and a.fingerprint = md5(coalesce(case k.key when 'client_company' then (select company from app.client where id = p_client) else (select name from app.client where id = p_client) end, '')))), '[]') from ($n$);

select pg_temp.patch_fn('app.project_get(jsonb)'::regprocedure, $o$'refund_limit_cents', app.setting_int('billing.refund_finance_limit_cents', 100000),$o$,
  $n$'data_checks', app.data_issues_of('project', pj.id) || app.data_issues_of('client', pj.client_id), 'client_id', pj.client_id,
    'refund_limit_cents', app.setting_int('billing.refund_finance_limit_cents', 100000),$n$);

-- Staff: projects under way and their clients with something open.
create function app.data_checks_view(p jsonb) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object(
    'projects', (select coalesce(jsonb_agg(jsonb_build_object('id', pj.id, 'number', pj.number, 'name', pj.project_name, 'issues', i.v,
        'reminded_at', (select r.sent_at from app.data_check_reminder r where r.subject = 'project' and r.subject_id = pj.id)) order by pj.created_at desc), '[]'::jsonb)
      from app.project pj cross join lateral (select app.data_issues_of('project', pj.id) v) i where pj.status not in ('closed', 'cancelled') and jsonb_array_length(i.v) > 0),
    'clients', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'company', c.company, 'project_id', y.id, 'issues', i.v,
        'reminded_at', (select r.sent_at from app.data_check_reminder r where r.subject = 'client' and r.subject_id = c.id)) order by y.created_at desc), '[]'::jsonb)
      from app.client c
      cross join lateral (select pj.id, pj.created_at from app.project pj where pj.client_id = c.id and pj.status not in ('closed', 'cancelled') order by pj.created_at desc limit 1) y
      cross join lateral (select app.data_issues_of('client', c.id) v) i where c.closed_at is null and jsonb_array_length(i.v) > 0)) $$;

create function app.data_check_answer_staff(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare k app.data_check; v_id uuid; v_found boolean;
begin
  select * into k from app.data_check where key = p ->> 'key';
  if k.key is null then raise exception 'That check was not found.' using errcode = 'P0001'; end if;
  begin v_id := (p ->> 'subject_id')::uuid; exception when invalid_text_representation then v_id := null; end;
  v_found := case k.subject when 'client' then exists (select 1 from app.client where id = v_id and closed_at is null) else exists (select 1 from app.project where id = v_id) end;
  if v_id is null or not v_found then raise exception 'That record was not found.' using errcode = 'P0001'; end if;
  perform app.data_check_answer_do(k.key, v_id, p ->> 'answer', p ->> 'reason', nullif(current_setting('app.staff_id', true), '')::uuid, app.setting_int('portal.data_check_later_hours', 24));
  return jsonb_build_object('ok', true);
end $$;

-- Email the client what to fix (a client, or the client of a project). Once in 20 hours a record.
create function app.data_check_remind(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v jsonb; v_subject text := coalesce(nullif(p ->> 'subject', ''), 'client'); v_id uuid; v_client uuid; v_project uuid;
begin
  begin v_id := (p ->> 'id')::uuid; exception when invalid_text_representation then v_id := null; end;
  if v_subject not in ('client', 'project') then raise exception 'Choose a client or a project.' using errcode = 'P0001'; end if;
  if v_subject = 'client' then select id into v_client from app.client where id = v_id and closed_at is null;
  else select pj.client_id, pj.id into v_client, v_project from app.project pj join app.client c on c.id = pj.client_id where pj.id = v_id and c.closed_at is null; end if;
  if v_client is null then raise exception 'That client was not found.' using errcode = 'P0001'; end if;
  v := app.data_check_reminder_ok(v_subject, v_id, nullif(current_setting('app.staff_id', true), '')::uuid);
  perform app.notify('client_data_check', 'client', v_client, v_project, null,
    jsonb_build_object('check_items', (select jsonb_agg(e ->> 'message') from jsonb_array_elements(v) e)), false, 'datacheck:' || v_id || ':' || current_date);
  return jsonb_build_object('ok', true, 'sent', jsonb_array_length(v));
end $$;

insert into app.notice_topic (code, audience, topic, label, locked) values ('client_data_check', 'client', 'account', 'Details to check on your account', true);

select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$    when 'admin_read:clients' then return app.admin_clients(p);$o$,
  $n$    when 'staff_read:data_checks' then return app.data_checks_view(p);
    when 'staff_do:data_check_answer' then return app.data_check_answer_staff(p);
    when 'staff_do:data_check_remind' then return app.data_check_remind(p);
    when 'admin_read:clients' then return app.admin_clients(p);$n$);

do $$ declare f text; begin
  foreach f in array array['app.dc_issue(text, text, text)', 'app.dc_postal_province(text)', 'app.dc_phone_ok(text)', 'app.dc_same_name(text, text)',
    'app.data_issues_of(text, uuid)', 'app.data_check_unwired()', 'app.data_check_answer_do(text, uuid, text, text, uuid, integer)', 'app.data_check_reminder_ok(text, uuid, uuid)',
    'app.dc_client_pick(uuid, text, text)', 'app.dc_client_country(uuid)', 'app.dc_client_company(uuid)', 'app.dc_client_name(uuid)', 'app.dc_project_agreement(uuid)', 'app.dc_project_tax_region(uuid)', 'app.dc_project_signer_name(uuid)',
    'app.data_checks_view(jsonb)', 'app.data_check_answer_staff(jsonb)', 'app.data_check_remind(jsonb)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f);
  end loop;
end $$;

update app.schema_marker set version = 67, applied_at = now();
