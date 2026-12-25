-- 0086 REQ-042: the small gaps left after the December tests. Money: the reward of a referral leaves out tax and follows
-- refunds, extra money on an over-paid invoice is settled with a record, an unpaid deposit gets the same reminders as any
-- invoice, crypto recorded by hand goes to the crypto account of the books, and months start at midnight in Toronto.
-- Leads: a merge respects who holds the lead, and a closed lead is not claimed. Clients: sign out on every device.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void
language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

-- ---------------------------------------------------------------- referral rewards
-- What a referred client has paid for our work: without tax, and without what was refunded (invoice.paid_cents is net of refunds).
create function app.referral_base(p_project uuid) returns bigint language sql stable security definer set search_path = app, pg_temp as $$
  select coalesce(sum(round(i.paid_cents::numeric * i.subtotal_cents / nullif(i.total_cents, 0))), 0)::bigint from app.invoice i where i.project_id = p_project and i.status <> 'void' $$;
select pg_temp.patch_fn('app.d_referrals(jsonb)'::regprocedure,
  '(select coalesce(sum(i.paid_cents), 0) from app.invoice i where i.project_id = pj.id and i.status <> ''void'')', 'app.referral_base(pj.id)');
select pg_temp.patch_fn('app.d_referral_reward_add(jsonb)'::regprocedure,
  'select coalesce(sum(paid_cents), 0) into v_base from app.invoice where project_id = pj.id and status <> ''void'';', 'v_base := app.referral_base(pj.id);');
-- A reward still owed follows refunds: down with a refund, up again when the client pays again, never above what was recorded.
-- One already sent stays as it is and becomes a to-do for Finance.
alter table app.referral_reward add column first_base_cents bigint check (first_base_cents >= 0);
create function app.referral_sync(p_project uuid) returns void language plpgsql security definer set search_path = app, pg_temp as $$
declare r app.referral_reward; v_base bigint; v_amt bigint; v_subject text; v_title text;
begin
  -- a reward voided by a full refund has no base left; one a person voided keeps its base and stays void
  select * into r from app.referral_reward where project_id = p_project and (status in ('owed', 'paid') or base_cents = 0) for update;
  if r.id is null then return; end if;
  v_base := least(app.referral_base(p_project), coalesce(r.first_base_cents, r.base_cents));
  v_amt := round(v_base * r.reward_bp / 10000.0);
  if r.status = 'paid' then
    v_subject := 'referral_refund:' || r.id;
    if v_base >= r.base_cents then perform app.todo_done(v_subject); return; end if;
    v_title := 'A refund was sent on ' || (select number from app.project where id = p_project) || ' after its referral reward of ' || app.money_text(r.amount_cents, r.currency)
      || ' was paid. For what the client has paid now it would be ' || app.money_text(v_amt, r.currency);
    update app.todo set title = v_title where subject = v_subject and done_at is null;
    perform app.todo_open(v_subject, 'payment', v_title, 'finance', '/staff/referrals', 2);
  elsif v_base <> r.base_cents then
    update app.referral_reward set first_base_cents = coalesce(first_base_cents, base_cents), base_cents = v_base, amount_cents = v_amt,
      status = case when v_base = 0 then 'void' else 'owed' end, pay_note = case when v_base = 0 then 'The client was refunded in full' end where id = r.id;
    insert into app.audit_log (actor, action, subject, detail) values ('system', 'referral_reward_changed', r.id::text, jsonb_build_object('from_cents', r.amount_cents, 'to_cents', v_amt));
  end if;
end $$;
select pg_temp.patch_fn('app.invoice_sync(text)'::regprocedure, 'perform app.live_bump(array[''projects'', ''payments'']);', 'perform app.referral_sync(i.project_id);
  perform app.live_bump(array[''projects'', ''payments'']);');

-- ---------------------------------------------------------------- extra money on an over-paid invoice
alter table app.crypto_quote add column extra_settled_units numeric(78,0) not null default 0 check (extra_settled_units >= 0), add column extra_hashes text[] not null default '{}';
-- What arrived beyond what this quote was credited for, less what was already settled.
create function app.crypto_extra_units(q app.crypto_quote) returns numeric language sql stable security definer set search_path = app, pg_temp as $$
  select greatest(q.received_units - ceil(q.amount_units * q.credited_cents / q.due_cents) - q.extra_settled_units, 0) $$;
create function app.crypto_extra_cents(q app.crypto_quote) returns bigint language sql stable security definer set search_path = app, pg_temp as $$
  select floor(app.crypto_extra_units(q) * q.due_cents / q.amount_units)::bigint $$;
-- An invoice that can take money now: a deposit only once the statement of work is signed, nothing on a cancelled project.
create function app.invoice_takes_money(i app.invoice) returns boolean language sql stable security definer set search_path = app, pg_temp as $$
  select i.status = 'open' and exists (select 1 from app.project pj where pj.id = i.project_id and pj.status <> 'cancelled' and (i.kind <> 'deposit' or pj.status = 'signed')) $$;
-- p: quote_id, how ('returned' or 'credited'); returned needs to_address and tx_hash of the transfer Finance made by hand;
-- credited needs invoice_id, an open invoice of the same client in the same currency. The site itself never sends money.
create function app.crypto_extra_settle(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare q app.crypto_quote; a app.crypto_asset; i app.invoice; t app.invoice; v_units numeric; v_cents bigint; v_how text := coalesce(p ->> 'how', '');
  v_to text := btrim(coalesce(p ->> 'to_address', '')); v_hash text := btrim(coalesce(p ->> 'tx_hash', '')); v_src app.crypto_transfer;
begin
  perform app.money_role();
  select * into q from app.crypto_quote where id = (p ->> 'quote_id')::uuid for update;
  if q.id is null or q.status <> 'overpaid' then raise exception 'There is no extra money on that payment.' using errcode = 'P0001'; end if;
  v_units := app.crypto_extra_units(q); v_cents := app.crypto_extra_cents(q);
  if v_units <= 0 then raise exception 'The extra on this payment is already settled.' using errcode = 'P0001'; end if;
  select * into a from app.crypto_asset where code = q.asset_code;
  select * into i from app.invoice where id = q.invoice_id;
  if v_how = 'returned' then
    if app.my_role() <> 'admin' and v_cents > app.setting_int('billing.refund_finance_limit_cents', 100000) then raise exception 'This is above the Finance limit. An Admin records it.' using errcode = '42501'; end if;
    if not app.crypto_address_ok(a.chain, v_to) then raise exception 'Paste the client''s % address the extra went to.', initcap(a.chain) using errcode = 'P0001'; end if;
    if exists (select 1 from app.crypto_wallet where address = v_to) or exists (select 1 from app.crypto_invoice_address where address = v_to) then
      raise exception 'That is one of our own receiving addresses. Paste the client''s.' using errcode = 'P0001'; end if;
    if a.chain in ('ethereum', 'base', 'bitcoin', 'tron') then v_hash := lower(v_hash); end if;
    if a.chain in ('ethereum', 'base') and v_hash !~ '^0x' then v_hash := '0x' || v_hash; end if;
    if not app.crypto_tx_ok(a.chain, v_hash) then raise exception 'That is not a % transaction hash.', initcap(a.chain) using errcode = 'P0001'; end if;
    if exists (select 1 from app.crypto_transfer where chain = a.chain and tx_hash = v_hash) then raise exception 'That is the client''s own transfer. Paste the one that sent the extra back.' using errcode = 'P0001'; end if;
    perform pg_advisory_xact_lock(hashtext('extra_return|' || v_hash));
    if exists (select 1 from app.crypto_quote where v_hash = any (extra_hashes)) or exists (select 1 from app.payment where kind = 'refund' and chain = a.chain and tx_hash = v_hash) then
      raise exception 'That transfer is already recorded for another refund.' using errcode = 'P0001'; end if;
    perform app.notify('refund_issued', 'client', i.client_id, i.project_id, null, jsonb_build_object('invoice', i.number, 'amount_cents', v_cents, 'coin', a.symbol, 'chain', a.chain,
      'amount', app.units_text(v_units, a.decimals), 'to_address', v_to, 'tx_hash', v_hash), false, 'extra_returned|' || q.id || '|' || q.received_units);
  elsif v_how = 'credited' then
    select * into t from app.invoice where id = nullif(p ->> 'invoice_id', '')::uuid for update;
    if t.id is null or not app.invoice_takes_money(t) or t.client_id <> q.client_id or t.currency <> q.currency then raise exception 'Pick an open invoice of this client in the same currency.' using errcode = 'P0001'; end if;
    if v_cents <= 0 then raise exception 'The extra is worth less than a cent. Send it back or leave it.' using errcode = 'P0001'; end if;
    if v_cents > t.total_cents - t.paid_cents then raise exception 'The extra is more than % still due there. Send it back instead.', app.money_text(t.total_cents - t.paid_cents, t.currency) using errcode = 'P0001'; end if;
    perform app.money_limit_check(v_cents);
    select * into v_src from app.crypto_transfer where quote_id = q.id and status = 'confirmed' order by at desc, id limit 1;
    insert into app.payment (reference, party_id, kind, amount_cents, currency, asset_code, chain, amount_units, tx_hash, to_address, recorded_by, note)
    values (t.number, t.client_id, 'manual', v_cents, t.currency, q.asset_code, a.chain, v_units, v_src.tx_hash, v_src.to_address, app.me(), 'Extra from ' || i.number || ', at its held rate');
    perform app.note_activity('extra_credited', 'Extra from ' || i.number || ' credited to ' || t.number, '/staff/projects/' || t.project_id, app.me()::text, 'project', t.project_id::text);
  else
    raise exception 'Say if the extra was sent back or credited to an invoice.' using errcode = 'P0001';
  end if;
  update app.crypto_quote set extra_settled_units = extra_settled_units + v_units, extra_hashes = case when v_how = 'returned' then extra_hashes || v_hash else extra_hashes end where id = q.id;
  perform app.todo_done('crypto_overpaid:' || q.id);
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'crypto_extra_settle', q.id::text,
    jsonb_strip_nulls(jsonb_build_object('how', v_how, 'cents', v_cents, 'units', v_units::text, 'tx_hash', nullif(v_hash, ''), 'invoice', t.number)));
  perform app.live_bump(array['projects', 'payments', 'todos']);
  return jsonb_build_object('ok', true);
exception when invalid_text_representation then raise exception 'Pick the payment and the invoice from the list.' using errcode = 'P0001';
  when unique_violation then raise exception 'That transfer is already recorded on another payment. Send the extra back instead.' using errcode = 'P0001';
end $$;
select pg_temp.patch_fn('app.door_route(uuid,text,boolean,text,text,jsonb)'::regprocedure, 'when ''staff_do:crypto_transfer_ignore'' then return app.crypto_transfer_ignore(p);',
  'when ''staff_do:crypto_transfer_ignore'' then return app.crypto_transfer_ignore(p);
    when ''staff_do:crypto_extra_settle'' then return app.crypto_extra_settle(p);');
select pg_temp.patch_fn('app.payments_list(jsonb)'::regprocedure, '''wallets'', (select',
  '''extras'', (select coalesce(jsonb_agg(jsonb_build_object(''id'', q.id, ''invoice'', i.number, ''project_id'', i.project_id, ''client_name'', c.name, ''chain'', a.chain,
        ''amount'', app.units_text(app.crypto_extra_units(q), a.decimals) || '' '' || a.symbol, ''cents'', app.crypto_extra_cents(q), ''currency'', q.currency,
        ''can_return'', app.my_role() = ''admin'' or app.crypto_extra_cents(q) <= app.setting_int(''billing.refund_finance_limit_cents'', 100000),
        ''invoices'', (select coalesce(jsonb_agg(jsonb_build_object(''id'', o.id, ''number'', o.number) order by o.due_on), ''[]'') from app.invoice o
          where o.client_id = q.client_id and app.invoice_takes_money(o) and o.currency = q.currency and o.total_cents - o.paid_cents >= app.crypto_extra_cents(q))) order by q.created_at desc), ''[]'')
      from app.crypto_quote q join app.invoice i on i.id = q.invoice_id join app.client c on c.id = q.client_id join app.crypto_asset a on a.code = q.asset_code
      where q.status = ''overpaid'' and app.crypto_extra_units(q) > 0),
    ''wallets'', (select');
select pg_temp.patch_fn('app.crypto_settle(uuid,uuid)'::regprocedure, '''Settle the extra paid on '' || i.number || '' (refund it or credit it)'', ''finance'', ''/staff/projects/'' || i.project_id, 1)',
  '''Settle the extra paid on '' || i.number || '' (send it back or credit it)'', ''finance'', ''/staff/payments'', 1)');

-- ---------------------------------------------------------------- reminders, books and months
-- a deposit can be paid only after the statement of work is signed, so its reminders start then
select pg_temp.patch_fn('app.r2_jobs()'::regprocedure, 'where status = ''open'' and kind <> ''deposit'' and due_on', 'where status = ''open'' and (kind <> ''deposit'' or exists (select 1 from app.project pj where pj.id = invoice.project_id and pj.status = ''signed'')) and due_on');
-- every payment here is crypto, so one recorded by hand is in our wallet too
select pg_temp.patch_fn('app.ledger_extra_post(text,integer,text)'::regprocedure, 'case x.kind when ''manual'' then ''1010'' else ''1100'' end', '''1100''');
select pg_temp.patch_fn('app.payments_list(jsonb)'::regprocedure, 'date_trunc(''month'', now())', 'date_trunc(''month'', now() at time zone ''America/Toronto'') at time zone ''America/Toronto''');
select pg_temp.patch_fn('app.d_money(jsonb)'::regprocedure, 'date_trunc(''month'', now())', 'date_trunc(''month'', now() at time zone ''America/Toronto'') at time zone ''America/Toronto''');
select pg_temp.patch_fn('app.d_money(jsonb)'::regprocedure, 'date_trunc(''year'', now())', 'date_trunc(''year'', now() at time zone ''America/Toronto'') at time zone ''America/Toronto''');
select pg_temp.patch_fn('app.d_money(jsonb)'::regprocedure, 'current_date', '(now() at time zone ''America/Toronto'')::date');

-- a milestone is late from midnight in Toronto, as an invoice is
select pg_temp.patch_fn('app.projects_list(jsonb)'::regprocedure, 'm.due_on < current_date', 'm.due_on < (now() at time zone ''America/Toronto'')::date');
select pg_temp.patch_fn('app.d_live(jsonb)'::regprocedure, 'due_on < current_date', 'due_on < (now() at time zone ''America/Toronto'')::date');

-- ---------------------------------------------------------------- leads
select pg_temp.patch_fn('app.lead_claim(jsonb)'::regprocedure, 'if l.hold_until is not null',
  'if l.merged_into is not null then raise exception ''This lead was merged into another one. Open that one.''; end if;
  if l.status in (''won'', ''lost'', ''spam'') and l.owner_id is null and app.my_role() <> ''admin'' then raise exception ''This lead is closed. Ask an Admin to open it again.''; end if;
  if l.hold_until is not null');
select pg_temp.patch_fn('app.lead_merge(jsonb)'::regprocedure, 'update app.enquiry set lead_id = v_into where lead_id = v_from;',
  'if app.my_role() <> ''admin'' and exists (select 1 from app.lead where id in (v_from, v_into) and owner_id is not null and owner_id <> app.me()) then
    raise exception ''A colleague holds one of these leads. Ask them or an Admin to merge them.'' using errcode = ''42501''; end if;
  if app.my_role() <> ''admin'' and exists (select 1 from app.lead where id = v_into and owner_id is null and status in (''won'', ''lost'', ''spam'')) then
    raise exception ''The lead you keep is closed. Ask an Admin to open it again first.'' using errcode = ''P0001''; end if;
  update app.lead set owner_id = f.owner_id, claimed_at = f.claimed_at from (select owner_id, claimed_at from app.lead where id = v_from) f where id = v_into and app.lead.owner_id is null and f.owner_id is not null;
  update app.enquiry set lead_id = v_into where lead_id = v_from;');

-- ---------------------------------------------------------------- clients: sign out on every device
-- the phones stop getting alerts and an unused sign-in link stops working too
create function app.client_session_end_all(p_client uuid) returns integer language plpgsql security definer set search_path = app, pg_temp as $$
declare n integer;
begin
  update app.client_session set ended_at = now() where client_id = p_client and ended_at is null;
  get diagnostics n = row_count;
  delete from app.client_link where client_id = p_client;
  delete from app.native_push where client_id = p_client;
  return n;
end $$;

revoke execute on function app.referral_base(uuid), app.referral_sync(uuid), app.invoice_takes_money(app.invoice), app.crypto_extra_units(app.crypto_quote), app.crypto_extra_cents(app.crypto_quote), app.crypto_extra_settle(jsonb), app.client_session_end_all(uuid) from public, anon, authenticated;
grant execute on function app.client_session_end_all(uuid) to service_role;

update app.schema_marker set version = 86, applied_at = now();
