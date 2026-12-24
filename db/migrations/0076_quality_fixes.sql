-- 0076 REQ-034: faults found by breaking every flow on purpose. Money first: a payment is no longer called lost while a
-- network cannot be read, a second or a wrong-coin transfer is found instead of missed, an email is taken by one sender
-- at a time. Then races (double click, two runs at once) and doors that stayed open on closed work.
-- Test: db/tests/52_quality_fixes.sql.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

-- 1. Enquiry: two sends at the same moment are one enquiry; a second message the same day reaches the lead.
select pg_temp.patch_fn('app.capture_enquiry(jsonb,text,text)',
$o$  select id into v_lead from app.lead where dedupe_key = v_key;$o$,
$n$  perform pg_advisory_xact_lock(hashtextextended(v_key, 0));
  select id into v_lead from app.lead where dedupe_key = v_key;$n$);
select pg_temp.patch_fn('app.capture_enquiry(jsonb,text,text)',
$o$where lead_id = v_lead order by created_at desc limit 1;
    return$o$,
$n$where lead_id = v_lead order by created_at desc limit 1;
    if v_message is not null and v_message is distinct from (select e.message from app.enquiry e where e.id = v_enq)
       and not exists (select 1 from app.lead_note n where n.lead_id = v_lead and n.author is null and n.body = left('Sent again with a new message: ' || v_message, 2000)) then
      insert into app.lead_note (lead_id, body) values (v_lead, left('Sent again with a new message: ' || v_message, 2000));
      perform app.alert_raise('lead_new', 'New message on enquiry ' || v_number, 'The same visitor sent the form again. The message is in the notes of the lead.', '/staff/leads/' || v_lead);
      perform app.live_bump(array['leads']);
    end if;
    return$n$);
-- an address that only left the marketing list still gets the link it asks for
select pg_temp.patch_fn('app.draft_save(jsonb,text,text)', $o$where address = v_email) then$o$, $n$where address = v_email and reason in ('bounce', 'complaint')) then$n$);

-- 2. Crypto. The watcher says which networks it could not read: their transfers are not called gone. Runs take turns.
select pg_temp.patch_fn('app.crypto_transfers_save(jsonb)', $o$begin
  for x in select$o$, $n$begin
  perform pg_advisory_xact_lock(hashtextextended('crypto_transfers_save', 0));
  if jsonb_typeof(p -> 'down') = 'array' then
    update app.crypto_transfer set last_seen_at = now() where status = 'seen' and (p -> 'down') ? chain;
  end if;
  for x in select$n$);
-- any coin sent to an address of ours while it is watched is recorded, also the wrong one
select pg_temp.patch_fn('app.crypto_transfers_save(jsonb)', $o$from app.crypto_quote where asset_code = a.code and address = x ->> 'to') s;$o$, $n$from app.crypto_quote where address = x ->> 'to') s;$n$);
-- a small rest that is really owed is a payment, not dust
select pg_temp.patch_fn('app.crypto_transfers_save(jsonb)', $o$if v_units < a.min_units then$o$, $n$if v_units < a.min_units and not exists (select 1 from app.crypto_quote where asset_code = a.code and address = x ->> 'to'
          and status in ('open', 'seen', 'underpaid', 'expired', 'replaced') and v_units >= (amount_units - received_units) * 0.995) then$n$);
-- the exact amount of an invoice that is already paid or was cancelled: that payment sent twice, never another invoice's
select pg_temp.patch_fn('app.crypto_transfers_save(jsonb)', $o$          if q.id is not null then v_quote := q.id; v_match := 'exact';
$o$, $n$          if q.id is null then
            select * into q from app.crypto_quote where asset_code = a.code and address = x ->> 'to' and derive_index is null and amount_units = v_units
              and status in ('paid', 'overpaid', 'cancelled') and created_at <= v_at + interval '2 minutes' and watch_until >= v_at order by created_at desc limit 1;
          end if;
          if q.id is not null then v_quote := q.id; v_match := 'exact';
$n$);
create or replace function app.crypto_watch_list() returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  -- every coin on an address we showed, until its watch ends: a second payment, the wrong coin and money sent to a
  -- cancelled invoice are found too. An address works on every EVM network, so both are read.
  select coalesce(jsonb_agg(jsonb_build_object('chain', a.chain, 'asset_code', a.code, 'contract', a.contract, 'decimals', a.decimals, 'address', x.address, 'since', x.since,
    'confirmations', a.confirmations) order by x.since), '[]')
  from (select b.code, w.address, min(w.since) since   -- on the way first, then the newest, if there are ever too many
          from (select asset_code, address, created_at - interval '10 minutes' since, status = 'seen' seen from app.crypto_quote where status <> 'lapsed' and (watch_until > now() or status = 'seen')
                union all
                select asset_code, to_address, at - interval '10 minutes', true from app.crypto_transfer where status = 'seen') w
          join app.crypto_asset wa on wa.code = w.asset_code
          join app.crypto_asset b on b.chain = wa.chain or (b.chain in ('ethereum', 'base') and wa.chain in ('ethereum', 'base'))
         group by b.code, w.address order by bool_or(w.seen) desc, max(w.since) desc limit 300) x
  join app.crypto_asset a on a.code = x.code $$;
-- a price that cannot be right (a broken price feed) is refused before the client sees an amount
select pg_temp.patch_fn('app.crypto_quote_make(text,jsonb)', $o$  -- the server's amount must cover$o$, $n$  if (a.stable is not null and a.stable is distinct from i.currency and v_rate not between 0.4 and 2.5)
     or (a.stable is null and exists (select 1 from (select percentile_cont(0.5) within group (order by z.rate) mid from (select rate from app.crypto_quote
           where asset_code = a.code and currency = i.currency and created_at > now() - interval '7 days' order by created_at desc limit 5) z) m where m.mid is not null and v_rate not between m.mid / 3 and m.mid * 3)) then
    raise exception 'The price of this coin could not be trusted just now. Pick another coin or try again in a few minutes.' using errcode = 'P0001';
  end if;
  -- the server's amount must cover$n$);
-- an amount a paid or cancelled quote still watches is not given to another client: a double send can never pay their invoice
select pg_temp.patch_fn('app.crypto_quote_make(text,jsonb)', $o$        insert into app.crypto_quote (invoice_id, client_id, asset_code, wallet_id, address, currency,$o$, $n$        if exists (select 1 from app.crypto_quote where address = w.address and asset_code = a.code and amount_units = v_base + v_tag * v_step
                    and status in ('paid', 'overpaid', 'cancelled') and watch_until > now()) then raise unique_violation; end if;
        insert into app.crypto_quote (invoice_id, client_id, asset_code, wallet_id, address, currency,$n$);
-- nobody is asked to pay for a cancelled project, by link, by quote or by reminder
select pg_temp.patch_fn('app.crypto_quote_make(text,jsonb)', $o$  if i.status <> 'open' then$o$, $n$  if exists (select 1 from app.project where id = i.project_id and status = 'cancelled') then raise exception 'This project was cancelled, so the invoice is not due.' using errcode = 'P0001'; end if;
  if i.status <> 'open' then$n$);
select pg_temp.patch_fn('app.crypto_quote_prepare(text,text)', $o$  if i.status <> 'open' then$o$, $n$  if exists (select 1 from app.project where id = i.project_id and status = 'cancelled') then raise exception 'This project was cancelled, so the invoice is not due.' using errcode = 'P0001'; end if;
  if i.status <> 'open' then$n$);
select pg_temp.patch_fn('app.r2_jobs()', $o$chase_count < app.setting_int('billing.chase_max', 3)$o$, $n$chase_count < app.setting_int('billing.chase_max', 3)
             and not exists (select 1 from app.project pj where pj.id = invoice.project_id and pj.status = 'cancelled')$n$);
select pg_temp.patch_fn('app.project_set_status(jsonb)', $o$    update app.invoice set status = 'void', void_reason = 'Project cancelled' where project_id = pj.id and status = 'open' and paid_cents = 0;$o$,
$n$    if exists (select 1 from app.crypto_quote q join app.invoice i on i.id = q.invoice_id where i.project_id = pj.id and q.status = 'seen') then
      raise exception 'A payment for this project is on its way. Wait until it is confirmed, then cancel and refund it.' using errcode = 'P0001';
    end if;
    update app.invoice set status = 'void', void_reason = 'Project cancelled' where project_id = pj.id and status = 'open' and paid_cents = 0;
    update app.crypto_quote q set status = 'cancelled', closed_at = now() from app.invoice i where i.id = q.invoice_id and i.project_id = pj.id and q.status = 'open';
    if exists (select 1 from app.invoice where project_id = pj.id and paid_cents > 0) then
      perform app.todo_open('project_cancelled_money:' || pj.id, 'payment', 'Settle what was paid on the cancelled project ' || pj.number, 'finance', '/staff/projects/' || pj.id, 1,
        'Refund what the terms give back. A part-paid invoice can be voided once its payment is refunded.');
    end if;$n$);
select pg_temp.patch_fn('app.invoice_void(jsonb)', $o$  if length(btrim(coalesce(p ->> 'reason', ''))) < 3$o$, $n$  if exists (select 1 from app.crypto_quote where invoice_id = i.id and status = 'seen') then raise exception 'A payment for this invoice is on its way. Wait until it is confirmed.' using errcode = 'P0001'; end if;
  if length(btrim(coalesce(p ->> 'reason', ''))) < 3$n$);
-- invoice numbers are counted one at a time
select pg_temp.patch_fn('app.invoice_add(uuid,text,text,bigint,uuid)', $o$from app.project where id = p_project;$o$, $n$from app.project where id = p_project for update;$n$);

-- 3. Closed and cancelled work stays closed for the client too; a returning client gets the account back.
select pg_temp.patch_fn('app.client_post(uuid,jsonb)', $o$'That change is not waiting for your answer.' using errcode = 'P0001'; end if;$o$, $n$'That change is not waiting for your answer.' using errcode = 'P0001'; end if;
    if pj.status in ('closed', 'cancelled') then raise exception 'This project is closed. Send us a new enquiry for more work.' using errcode = 'P0001'; end if;$n$);
select pg_temp.patch_fn('app.client_post(uuid,jsonb)', $o$'That deliverable is not waiting for your answer.' using errcode = 'P0001'; end if;$o$, $n$'That deliverable is not waiting for your answer.' using errcode = 'P0001'; end if;
    if pj.status in ('closed', 'cancelled') then raise exception 'This project is closed. Send us a new enquiry for more work.' using errcode = 'P0001'; end if;$n$);
select pg_temp.patch_fn('app.proposal_accept(text,jsonb)', $o$    select id into v_project from app.project where proposal_id = pr.id;
$o$, $n$    select id into v_project from app.project where proposal_id = pr.id;
    if exists (select 1 from app.project where id = v_project and status = 'cancelled') then raise exception 'This project was cancelled. Send us a new enquiry to start again.' using errcode = 'P0001'; end if;
$n$);
select pg_temp.patch_fn('app.proposal_send(jsonb)', $o$  returning id into v_client;
$o$, $n$  returning id into v_client;
  update app.client set closed_at = null, delete_asked_at = null where id = v_client and closed_at is not null;
  if found then insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'client_reopened', v_client::text, jsonb_build_object('proposal', pr.id)); end if;
$n$);
create or replace function app.client_delete_blocker(p_client uuid) returns text language sql stable security definer set search_path = app, pg_temp as $$
  select case
    when exists (select 1 from app.refund_ask r join app.project pj on pj.id = r.project_id where pj.client_id = p_client and r.status in ('waiting', 'approved'))
      then 'We still owe you a refund. We send it first, then you can delete the account.'
    when exists (select 1 from app.invoice where client_id = p_client and status = 'open')
      then 'You have an unpaid invoice. Pay it first, or write to us on your project page. Then you can delete the account.'
    when exists (select 1 from app.project where client_id = p_client and status not in ('closed', 'cancelled'))
      then 'You have a project in progress. It must be finished or cancelled before the account can be deleted. Write to us on your project page.'
    when exists (select 1 from app.referral_reward r join app.referral_partner p on p.id = r.partner_id where p.client_id = p_client and r.status = 'owed')
      then 'We still owe you a referral reward. We send it first, then you can delete the account.'
  end $$;

-- 4. Email: a sender takes a row for five minutes, so the page and the minute job never send it twice. Quiet hours follow
--    the clock in Toronto (the old sum was always 0, so they ran on UTC).
create or replace function app.outbox_due(p_limit integer default 50) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_ids uuid[]; v_tz text := coalesce(app.setting_text('brand.timezone'), 'America/Toronto');
begin
  with due as (select id from app.notification_outbox where status = 'queued' and send_after <= now() order by send_after limit least(greatest(p_limit, 1), 200) for update skip locked),
       taken as (update app.notification_outbox o set send_after = now() + interval '5 minutes' from due where o.id = due.id returning o.id)
  select coalesce(array_agg(id), '{}') into v_ids from taken;
  return (with due as (select * from app.notification_outbox where id = any (v_ids))
  select jsonb_build_object(
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'to', to_address, 'subject', subject, 'html', html, 'text', body_text, 'category', category,
              'attempts', attempts, 'unsubscribeUrl', unsubscribe_url, 'replyTo', reply_to) order by created_at), '[]') from due),
    'hard', (select coalesce(jsonb_agg(address), '[]') from app.email_suppression where reason in ('bounce', 'complaint') and address in (select lower(to_address) from due)),
    'unsub', (select coalesce(jsonb_agg(address), '[]') from app.email_suppression where reason = 'unsubscribe' and address in (select lower(to_address) from due)),
    'ses_used', (select count(*) from app.notification_outbox where status = 'sent' and provider = 'ses' and sent_at >= date_trunc('day', now())),
    'fallback_used', (select count(*) from app.notification_outbox where status = 'sent' and provider = 'resend' and sent_at >= date_trunc('day', now())),
    'from', app.setting_text('email.from'),
    'ses_enabled', coalesce((app.setting('email.ses_enabled'))::text = 'true', true),
    'transactional_fallback', coalesce((app.setting('email.transactional_fallback'))::text = 'true', false),
    'ses_cap', app.setting_int('email.ses_daily_cap', 200), 'fallback_cap', app.setting_int('email.fallback_daily_cap', 100),
    'quiet_from', app.setting_int('email.quiet_from_hour', 21), 'quiet_until', app.setting_int('email.quiet_until_hour', 8),
    'offset_minutes', (extract(epoch from (now() at time zone v_tz) - (now() at time zone 'UTC')) / 60)::integer));
end $$;
-- notices kept for a summary still go out when the person switches back to instant
select pg_temp.patch_fn('app.notify_digest_sweep()', $o$s.frequency <> 'instant' and (s.frequency = 'daily' or$o$, $n$(s.frequency in ('instant', 'daily') or$n$);
select pg_temp.patch_fn('app.notify_digest_sweep()', $o$jsonb_build_object('frequency', r.frequency,$o$, $n$jsonb_build_object('frequency', case when r.frequency = 'weekly' then 'weekly' else 'daily' end,$n$);

-- 5. Prize game: one play a day also for two taps at once, and one prize a day per email address.
select pg_temp.patch_fn('app.game_start(jsonb,text)', $o$  select * into g from app.game_play where visitor$o$, $n$  perform pg_advisory_xact_lock(hashtextextended('game:' || v_vis, 0));
  select * into g from app.game_play where visitor$n$);
select pg_temp.patch_fn('app.game_claim(jsonb,text)', $o$  v_code := 'TR-'$o$, $n$  perform pg_advisory_xact_lock(hashtextextended('game_claim:' || v_email, 0));
  if exists (select 1 from app.game_play p2 join app.lead l on l.id = p2.lead_id where lower(l.email) = v_email and p2.claimed_at > now() - interval '1 day') then
    return jsonb_build_object('ok', false, 'message', 'This email address already has a prize today. Use the code we showed you.');
  end if;
  v_code := 'TR-'$n$);

-- 6. Staff: a to-do of another role is changed by that role, its assignee or an Admin; enquiries by Sales or an Admin.
create function app.todo_may(p_id uuid) returns void language plpgsql stable security definer set search_path = app, pg_temp as $$
begin
  if app.my_role() <> 'admin' and exists (select 1 from app.todo where id = p_id and role is not null and role <> app.my_role() and assignee_id is distinct from app.me()) then
    raise exception 'This to-do belongs to another team.' using errcode = '42501';
  end if;
end $$;
revoke all on function app.todo_may(uuid) from public, anon, authenticated;
select pg_temp.patch_fn('app.todo_close(jsonb)', $o$begin
$o$, $n$begin
  perform app.todo_may((p ->> 'id')::uuid);
$n$);
select pg_temp.patch_fn('app.todo_snooze(jsonb)', $o$begin
$o$, $n$begin
  perform app.todo_may((p ->> 'id')::uuid);
$n$);
select pg_temp.patch_fn('app.todo_assign(jsonb)', $o$begin
$o$, $n$begin
  perform app.todo_may((p ->> 'id')::uuid);
$n$);
select pg_temp.patch_fn('app.enquiry_set_status(jsonb)', $o$begin
$o$, $n$begin
  perform app.need_role('admin', 'sales');
$n$);

update app.schema_marker set version = 76, applied_at = now();
