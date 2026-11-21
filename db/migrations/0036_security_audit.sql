-- 0036 security audit (November 2026, docs/security/audit-2026-11.md). New code: no inventory row covers it.
-- Client sign-ins become sessions the database can end (sign-out ends the cookie's and the app's token at once); one
-- email reader for every address; a break-glass code is used once; a Finance refund that skips the Admin's approval
-- stays within the Finance limit in total, not per ask; every definer function names pg_temp last on its path.

create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

-- ---------------------------------------------------------------- client sessions
-- The cookie and the app's bearer token hold a signed session id; the session row says whether it is still live.
create table app.client_session (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid not null references app.client (id) on delete cascade,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at   timestamptz not null,
  ended_at     timestamptz
);
create index client_session_client on app.client_session (client_id);
alter table app.client_session enable row level security;
revoke all on app.client_session from public, anon, authenticated, service_role;

-- A new session for a client who just proved the address (a used sign-in link or an accepted proposal link).
create function app.client_session_start(p_client uuid) returns uuid language plpgsql security definer set search_path = app, pg_temp as $$
declare v uuid;
begin
  if not exists (select 1 from app.client where id = p_client and closed_at is null) then return null; end if;
  insert into app.client_session (client_id, expires_at) values (p_client, now() + interval '30 days') returning id into v;
  return v;
end $$;
-- The client a live session belongs to, or null (ended, past its time, idle 14 days, or the account closed).
create function app.client_session_client(p_sid uuid) returns uuid language plpgsql security definer set search_path = app, pg_temp as $$
declare s app.client_session;
begin
  select * into s from app.client_session where id = p_sid and ended_at is null and expires_at > now() and last_seen_at > now() - interval '14 days';
  if s.id is null or not exists (select 1 from app.client where id = s.client_id and closed_at is null) then return null; end if;
  if s.last_seen_at < now() - interval '5 minutes' then update app.client_session set last_seen_at = now() where id = s.id; end if;
  return s.client_id;
end $$;
create function app.client_session_end(p_sid uuid) returns boolean language sql security definer set search_path = app, pg_temp as $$
  update app.client_session set ended_at = now() where id = p_sid and ended_at is null returning true $$;

-- ---------------------------------------------------------------- email (checklist 20)
-- NFKC (fullwidth letters, the Kelvin sign), trimmed, lower case, printable ASCII only, 254 characters at most; else null.
create function app.email_norm(p text) returns text language plpgsql immutable set search_path = pg_catalog, pg_temp as $$
declare v text;
begin
  if p is null then return null; end if;
  v := lower(btrim(normalize(p, NFKC)));
  if v = '' or length(v) > 254 or v !~ '^[\x21-\x7e]+$' or v !~ '^[^@]+@[^@]+\.[^@]{2,}$' then return null; end if;
  return v;
end $$;
revoke all on function app.email_norm(text) from public, anon, authenticated, service_role;
create function app.email_guard() returns trigger language plpgsql set search_path = pg_catalog, pg_temp as $$
declare v_col text := tg_argv[0]; v_raw text := to_jsonb(new) ->> v_col; v text;
begin
  if v_raw is null or (v_col <> 'email' and btrim(v_raw) = '') then return new; end if;
  v := app.email_norm(v_raw);
  if v is null then raise exception 'Enter a valid email address.' using errcode = 'P0001'; end if;
  return jsonb_populate_record(new, jsonb_build_object(v_col, v));
end $$;
revoke all on function app.email_guard() from public, anon, authenticated, service_role;
create trigger email_guard before insert or update of email on app.client for each row execute function app.email_guard('email');
create trigger email_guard_second before insert or update of second_email on app.client for each row execute function app.email_guard('second_email');
select pg_temp.patch_fn('app.client_link_begin(text, text, text, text)'::regprocedure,
  $o$where email = lower(btrim(p_email)) and closed_at is null$o$, $o$where email = app.email_norm(p_email) and closed_at is null$o$);
select pg_temp.patch_fn('app.client_link_begin(text, text, text, text)'::regprocedure,
  $o$'client_link_email:' || lower(coalesce(p_email, ''))$o$, $o$'client_link_email:' || coalesce(app.email_norm(p_email), lower(coalesce(p_email, '')))$o$);

-- an enquiry's address is read the same way (a look-alike is refused at the form, so it never reaches a client account)
select pg_temp.patch_fn('app.capture_enquiry(jsonb, text, text)'::regprocedure,
  $o$v_email text := lower(btrim(coalesce(p ->> 'email', '')));$o$,
  $o$v_email text := coalesce(app.email_norm(p ->> 'email'), case when btrim(coalesce(p ->> 'email', '')) = '' then '' else '!' end);$o$);

-- ---------------------------------------------------------------- break-glass: a code once
alter table app.local_admin add column last_step bigint;
-- The time step of a right code. A step at or before the last one accepted is a replay and refused.
create function app.local_admin_step(p_step bigint) returns boolean language plpgsql security definer set search_path = app, pg_temp as $$
begin
  update app.local_admin set last_step = p_step where id and (last_step is null or last_step < p_step);
  return found;
end $$;

-- ---------------------------------------------------------------- refunds: the Finance limit counts in total
-- An ask is approved at once only while everything approved that way on the same payment, and everything the same person
-- had approved that way in the last 24 hours, stays within the Finance limit. Splitting a refund into small asks no longer
-- skips the Admin.
select pg_temp.patch_fn('app.refund_ask_add(jsonb)'::regprocedure,
  $o$  if length(btrim(coalesce(p ->> 'reason', ''))) < 3 then$o$,
  $o$  if v_cents <= v_limit and v_cents + coalesce((select sum(r.amount_cents) from app.refund_ask r where r.status in ('approved', 'done') and r.decided_by = r.asked_by
        and (r.payment_id = y.id or (r.asked_by = app.me() and r.created_at > now() - interval '24 hours'))), 0) > v_limit then
    v_limit := 0;
  end if;
  if length(btrim(coalesce(p ->> 'reason', ''))) < 3 then$o$);

-- ---------------------------------------------------------------- grants
do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'app'::regnamespace and p.proname in ('client_session_start', 'client_session_client', 'client_session_end', 'local_admin_step') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- ---------------------------------------------------------------- checklist 12: pg_temp last on every definer path
-- Without it pg_temp is searched first for tables, so a caller's temporary table could stand in for one of ours.
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig, substr(c, 13) as path from pg_proc p, unnest(p.proconfig) c
            where p.pronamespace = 'app'::regnamespace and p.prosecdef and c like 'search_path=%' and c not like '%pg_temp%' loop
    execute format('alter function %s set search_path = %s, pg_temp', r.sig, r.path);
  end loop;
end $$;

update app.schema_marker set version = 36, applied_at = now();
