-- 0059 Delete my account, in the app and on the site (REQ-094; Apple rule 5.1.1(v): an app with accounts lets people delete
-- the account inside the app). New code: the code source's row (Account deletion (5)) only records a request an Admin
-- finishes by hand; here the client finishes it. Two steps: the signed-in client types DELETE and gets a one-time
-- link by email (client_delete_begin); the link's button deletes the account (client_delete_finish). Refused while an
-- invoice is unpaid, a project is in progress or a referral reward is still owed to the client. The account is closed and its
-- personal data removed; invoices, payments, signed statements of work and the project records stay as the law and the
-- books require (with the billing name only when there is such a record). Every session, sign-in link and phone ends.
-- Investor sign-in from the app: a session the app holds for 30 days (the web cookie stays 14).
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

create table app.client_delete_ask (
  token_sha256 text primary key check (token_sha256 ~ '^[0-9a-f]{64}$'),
  client_id    uuid not null references app.client (id) on delete cascade,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null,
  used_at      timestamptz
);
create index client_delete_ask_client on app.client_delete_ask (client_id, created_at desc);
alter table app.client_delete_ask enable row level security;
revoke all on app.client_delete_ask from public, anon, authenticated, service_role;
comment on table app.client_delete_ask is 'REQ-094: a client asked to delete the account; the emailed link (its SHA-256 here) finishes it once, before it runs out.';

-- What stops a deletion, in plain words, or null. One rule for the app and the site.
create function app.client_delete_blocker(p_client uuid) returns text language sql stable security definer set search_path = app, pg_temp as $$
  select case
    when exists (select 1 from app.invoice where client_id = p_client and status = 'open')
      then 'You have an unpaid invoice. Pay it first, or write to us on your project page. Then you can delete the account.'
    when exists (select 1 from app.project where client_id = p_client and status not in ('closed', 'cancelled'))
      then 'You have a project in progress. It must be finished or cancelled before the account can be deleted. Write to us on your project page.'
    when exists (select 1 from app.referral_reward r join app.referral_partner p on p.id = r.partner_id where p.client_id = p_client and r.status = 'owed')
      then 'We still owe you a referral reward. We send it first, then you can delete the account.'
  end $$;

-- The profile's Delete my account box: what stops it, and a link already emailed and still open.
create function app.client_delete_state(p_client uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('blocker', app.client_delete_blocker(c.id), 'email', c.email,
    'sent_at', (select max(a.created_at) from app.client_delete_ask a where a.client_id = c.id and a.used_at is null and a.expires_at > now()),
    'minutes', app.setting_int('portal.link_minutes', 20))
  from app.client c where c.id = p_client and c.closed_at is null $$;

-- Step 1: the signed-in client typed DELETE. Emails a one-time link (the earlier ones stop working).
create function app.client_delete_begin(p_client uuid, p_typed text, p_token text, p_token_sha256 text) returns jsonb
language plpgsql security definer set search_path = app, pg_temp as $$
declare c app.client; v_block text; v_min integer := app.setting_int('portal.link_minutes', 20);
begin
  select * into c from app.client where id = p_client and closed_at is null;
  if c.id is null then raise exception 'Sign in again to continue.' using errcode = '42501'; end if;
  if not app.rate_check('client_delete:' || p_client, 5, '1 hour') then raise exception 'That is a lot of tries in a short time. Wait a little and try again.' using errcode = 'P0001'; end if;
  if btrim(coalesce(p_typed, '')) <> 'DELETE' then raise exception 'Type DELETE in capital letters to confirm.' using errcode = 'P0001'; end if;
  v_block := app.client_delete_blocker(p_client);
  if v_block is not null then raise exception '%', v_block using errcode = 'P0001'; end if;
  if coalesce(p_token_sha256, '') !~ '^[0-9a-f]{64}$' or coalesce(p_token, '') !~ '^[A-Za-z0-9_-]{20,64}$' then raise exception 'That did not work. Try again.' using errcode = 'P0001'; end if;
  delete from app.client_delete_ask where client_id = p_client and used_at is null;
  insert into app.client_delete_ask (token_sha256, client_id, expires_at) values (p_token_sha256, p_client, now() + make_interval(mins => v_min));
  insert into app.email_job (code, to_address, category, data) values ('client_delete_confirm', c.email, 'transactional',
    jsonb_build_object('name', c.name, 'token', p_token, 'minutes', v_min));
  insert into app.audit_log (actor, action, subject, detail) values ('client:' || p_client, 'client_delete_asked', p_client::text, '{}'::jsonb);
  return jsonb_build_object('ok', true, 'minutes', v_min);
end $$;

-- Step 2: the emailed link's button. Deletes the account at once, once.
create function app.client_delete_finish(p_token_sha256 text) returns jsonb
language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.client_delete_ask; c app.client; v_block text; v_anon text; v_keep boolean;
begin
  select * into a from app.client_delete_ask where token_sha256 = coalesce(p_token_sha256, '') and used_at is null and expires_at > now() for update;
  select * into c from app.client where id = a.client_id and closed_at is null for update;
  if a.token_sha256 is null or c.id is null then raise exception 'That link was used already or ran out. Start again from your profile.' using errcode = 'P0001'; end if;
  update app.client_delete_ask set used_at = now() where token_sha256 = a.token_sha256;
  v_block := app.client_delete_blocker(c.id);
  if v_block is not null then raise exception '%', v_block using errcode = 'P0001'; end if;
  v_anon := 'deleted-' || replace(c.id::text, '-', '') || '@tokenrocket.invalid';
  -- the billing name stays on the account only when an invoice or a signed project needs it
  v_keep := exists (select 1 from app.invoice where client_id = c.id) or exists (select 1 from app.project where client_id = c.id);

  -- sign-in ends everywhere: sessions (web and app), sign-in links, phones, choices
  update app.client_session set ended_at = now() where client_id = c.id and ended_at is null;
  delete from app.client_link where client_id = c.id;
  delete from app.native_push where client_id = c.id;
  delete from app.notify_pref where owner_kind = 'client' and owner_id = c.id;
  delete from app.client_delete_ask where client_id = c.id and token_sha256 <> a.token_sha256;
  update app.proposal set status = 'withdrawn', closed_reason = 'The client deleted the account.', updated_at = now() where client_id = c.id and status in ('draft', 'sent');

  -- personal details: the lead behind the account, its chats, drafts, consents and the emails it was sent
  update app.lead set name = null, email = null, phone = null, telegram = null, message = null, links = null, visitor = null, referrer = null, utm = '{}'::jsonb, country = null, updated_at = now()
   where id = c.lead_id or lower(email) = c.email;
  update app.chat_conversation set name = null, email = null, phone = null where lower(email) = c.email;
  delete from app.enquiry_draft where lower(email) = c.email;
  delete from app.contact_consent where lower(email) = c.email;
  update app.notice set vars = vars - 'name' - 'email' - 'token' - 'second_email' where client_id = c.id;
  update app.email_job set status = case when status = 'pending' then 'skipped' else status end, to_address = v_anon, data = data - 'name' - 'email' - 'token'
   where lower(to_address) = c.email or (c.second_email is not null and lower(to_address) = c.second_email);
  update app.notification_outbox set status = case when status = 'queued' then 'suppressed' else status end, to_address = v_anon, html = '<p>Removed when the account was deleted.</p>', body_text = 'Removed when the account was deleted.'
   where lower(to_address) = c.email or (c.second_email is not null and lower(to_address) = c.second_email);
  update app.referral_partner set name = 'Deleted client', email = null, active = false where client_id = c.id;
  update app.review set show_name = false where client_id = c.id;

  update app.client set email = v_anon, phone = null, second_name = null, second_email = null, lead_id = null,
    name = case when v_keep then name else 'Deleted client' end, company = case when v_keep then company end, country = case when v_keep then country end,
    delete_asked_at = coalesce(delete_asked_at, now()), closed_at = now()
   where id = c.id;
  perform app.todo_done('client_delete:' || c.id);
  insert into app.audit_log (actor, action, subject, detail) values ('client:' || c.id, 'client_deleted', c.id::text, jsonb_build_object('billing_name_kept', v_keep));
  -- the last email to the address: the confirmation (sent after the clean-up above, so it is not removed with the rest)
  insert into app.email_job (code, to_address, category, data, dedupe_key) values ('client_deleted', c.email, 'transactional',
    jsonb_build_object('name', split_part(c.name, ' ', 1), 'kept', v_keep), 'client_deleted|' || c.id) on conflict (dedupe_key) do nothing;
  perform app.live_bump(array['projects']);
  return jsonb_build_object('ok', true);
end $$;

-- the app's investor sign-in holds its session 30 days; the web cookie keeps 14
select pg_temp.patch_fn('app.investor(text, jsonb)'::regprocedure,
  $o$values (p_ ->> 'session_sha256', v_id, now() + interval '14 days');$o$,
  $n$values (p_ ->> 'session_sha256', v_id, now() + case when p_ ->> 'days' = '30' then interval '30 days' else interval '14 days' end);$n$);

do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'app'::regnamespace and p.proname in ('client_delete_blocker', 'client_delete_state', 'client_delete_begin', 'client_delete_finish') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'app'::regnamespace and p.proname in ('client_delete_state', 'client_delete_begin', 'client_delete_finish') loop
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
revoke all on function app.client_delete_blocker(uuid) from service_role;

update app.schema_marker set version = 59, applied_at = now();
