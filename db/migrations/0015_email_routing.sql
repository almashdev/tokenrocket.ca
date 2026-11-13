-- kit template upgrade-email-routing.sql.tmpl (kit 0.1.2: email routed by category), fitted to this repo.
-- This repo's own app.email_suppress returned nothing; the kit's returns how many queued rows it suppressed, so the old
-- one is dropped first (a return type cannot be changed in place).
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void
language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;
drop function app.email_suppress(text, text);
alter table app.notification_outbox add column if not exists template text;
update app.notification_outbox set status = 'failed', last_error = 'marketing mail needs an unsubscribe link' where category = 'marketing' and unsubscribe_url is null and status = 'queued';
do $$
declare c record;
begin
  -- the old category check, whatever it was named
  for c in select conname from pg_constraint where conrelid = 'app.notification_outbox'::regclass and contype = 'c'
            and pg_get_constraintdef(oid) like '%category%transactional%' and conname <> 'notification_outbox_category_check' loop
    execute format('alter table app.notification_outbox drop constraint %I', c.conname);
  end loop;
  alter table app.notification_outbox drop constraint if exists notification_outbox_category_check;
  alter table app.notification_outbox add constraint notification_outbox_category_check check (category in ('transactional', 'booking', 'payment', 'account', 'staff', 'owner', 'order', 'marketing'));
  if not exists (select 1 from pg_constraint where conrelid = 'app.notification_outbox'::regclass and conname = 'notification_outbox_provider_check') then
    alter table app.notification_outbox add constraint notification_outbox_provider_check check (provider is null or provider in ('ses', 'resend')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'app.notification_outbox'::regclass and conname = 'notification_outbox_marketing_not_ses') then
    -- not valid: marketing sent through SES before this rule stays in the history; no new row may say so
    alter table app.notification_outbox add constraint notification_outbox_marketing_not_ses check (not (category = 'marketing' and provider = 'ses')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'app.notification_outbox'::regclass and conname = 'notification_outbox_marketing_unsubscribe') then
    alter table app.notification_outbox add constraint notification_outbox_marketing_unsubscribe check (category <> 'marketing' or unsubscribe_url is not null) not valid;
  end if;
end $$;
create or replace function app.email_may_send(p_address text, p_category text) returns boolean
language sql stable security definer set search_path = app, pg_temp as $$
  select not exists (select 1 from app.email_suppression s where s.address = lower(btrim(p_address)) and (s.reason in ('bounce', 'complaint') or p_category = 'marketing')) $$;
create or replace function app.notification_outbox_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'queued' and not app.email_may_send(new.to_address, new.category) then new.status := 'suppressed'; end if;
  return new;
end $$;
revoke all on function app.notification_outbox_guard() from public, anon, authenticated;
drop trigger if exists notification_outbox_guard on app.notification_outbox;
create trigger notification_outbox_guard before insert or update of status, to_address, category on app.notification_outbox for each row execute function app.notification_outbox_guard();
create or replace function app.email_suppress(p_address text, p_reason text default 'unsubscribe') returns integer
language plpgsql security definer set search_path = app, pg_temp as $$
declare v_address text := lower(btrim(coalesce(p_address, ''))); v_n integer;
begin
  if v_address !~ '^[^@[:space:]]+@[^@[:space:]]+$' then raise exception 'That is not an email address.' using errcode = '22023'; end if;
  if p_reason not in ('bounce', 'complaint', 'unsubscribe') then raise exception 'Unknown reason.' using errcode = '22023'; end if;
  insert into app.email_suppression (address, reason) values (v_address, p_reason)
  on conflict (address) do update set reason = excluded.reason where app.email_suppression.reason = 'unsubscribe' and excluded.reason <> 'unsubscribe';
  with u as (
    update app.notification_outbox set status = 'suppressed'
     where status = 'queued' and lower(btrim(to_address)) = v_address and (category = 'marketing' or p_reason <> 'unsubscribe') returning 1
  ) select count(*)::integer into v_n from u;
  return v_n;
end $$;
revoke all on function app.email_may_send(text, text), app.email_suppress(text, text) from public, anon, authenticated;
grant execute on function app.email_may_send(text, text), app.email_suppress(text, text) to service_role;
update app.notification_outbox o set status = 'suppressed'
 where o.status = 'queued' and exists (select 1 from app.email_suppression s where s.address = lower(btrim(o.to_address)) and (s.reason in ('bounce', 'complaint') or o.category = 'marketing'));

-- The email job table takes the same categories as the outbox.
alter table app.email_job drop constraint email_job_category_check;
alter table app.email_job add constraint email_job_category_check check (category in ('transactional', 'booking', 'payment', 'account', 'staff', 'owner', 'order', 'marketing'));
-- Transactional mail stays on Amazon SES unless an Admin turns the fallback on (kit default: off).
insert into app.setting (key, value, grp, label, is_public) values
  ('email.transactional_fallback', 'false', 'email', 'Let transactional mail use the marketing sender while SES cannot send (marketing never moves to SES)', false);
update app.setting set label = 'Most emails a day through the marketing sender' where key = 'email.fallback_daily_cap';
select pg_temp.patch_fn('app.outbox_due(integer)'::regprocedure,
  $o$'ses_enabled', coalesce((app.setting('email.ses_enabled'))::text = 'true', true),$o$,
  $n$'ses_enabled', coalesce((app.setting('email.ses_enabled'))::text = 'true', true),
    'transactional_fallback', coalesce((app.setting('email.transactional_fallback'))::text = 'true', false),$n$);
-- One-click unsubscribe also suppresses marketing already queued for the address.
select pg_temp.patch_fn('app.unsubscribe(text)'::regprocedure,
  $o$insert into app.email_suppression (address, reason) values (v, 'unsubscribe') on conflict (address) do nothing;$o$,
  $n$perform app.email_suppress(v, 'unsubscribe');$n$);
-- This repo's rule: the server role calls only the pinned functions (email_suppress is one; email_may_send is not).
revoke all on function app.email_may_send(text, text) from public, anon, authenticated, service_role;
revoke all on function app.email_suppress(text, text) from public, anon, authenticated;

update app.schema_marker set version = 15, applied_at = now();
