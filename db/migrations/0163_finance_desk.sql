-- 0163 The finance desk (ledger lines record-manual-payments, invoices-to-anyone, expenses-receipts, finance-overview-reports): a payment put on the wrong invoice is voided, moved or split; an invoice to anyone; expenses with
-- receipts; what each project made and cost.
-- Tests: db/tests/66_payment_fix.sql, 67_invoice_direct.sql, 68_expenses.sql, 69_project_money.sql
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

-- The same button pressed twice with the same words within 20 seconds is one press. The second waits for the first, and the first counts only when it worked.
create function app.pressed_twice(p_name text, p jsonb) returns boolean language plpgsql security definer set search_path = app, pg_temp as $$
declare v_key text := 'pressed:' || app.me() || ':' || p_name || ':' || md5((p - 'receipt_path')::text);
begin
  perform pg_advisory_xact_lock(hashtextextended(v_key, 0));
  if exists (select 1 from app.rate_limit_hits where key = v_key and last_hit_at > clock_timestamp() - interval '20 seconds') then return true; end if;
  perform app.rate_limit(v_key, 1000, interval '20 seconds');
  return false;
end $$;
create function app.pressed_note() returns jsonb language sql immutable set search_path = pg_catalog as $$ select jsonb_build_object('ok', true, 'note', 'Done already: the button was pressed twice.') $$;
revoke all on function app.pressed_twice(text, jsonb), app.pressed_note() from public, anon, authenticated, service_role;

-- ================================================================ 1. a payment on the wrong invoice
-- A corrected payment stays on record as kind 'void' (what it was is in void_kind) with who, when and why. Every total reads kinds
-- crypto, manual and refund, so a void row counts nowhere. What it became is a new row with from_id, the same day and the same
-- transaction; one transaction split over two invoices is two parts.
alter table app.payment add column part smallint not null default 1 check (part between 1 and 99), add column from_id uuid references app.payment (id),
  add column void_kind text check (void_kind in ('crypto', 'manual')), add column voided_by uuid references app.staff (id), add column voided_at timestamptz,
  add column void_reason text check (length(btrim(void_reason)) between 3 and 300);
alter table app.payment drop constraint payment_kind_check;
alter table app.payment add constraint payment_kind_check check (kind in ('crypto', 'manual', 'refund', 'void')),
  add constraint payment_void_check check ((kind = 'void') = (void_kind is not null) and (kind = 'void') = (voided_by is not null) and (kind = 'void') = (voided_at is not null) and (kind = 'void') = (void_reason is not null)
    and (kind <> 'void' or refunded_cents = 0));
create index payment_from on app.payment (from_id);
create index payment_voided_by on app.payment (voided_by);
drop index app.payment_manual_once;
create unique index payment_manual_once on app.payment (chain, tx_hash, part) where kind = 'manual';
alter table app.payment drop constraint payment_transfer_id_key;
create unique index payment_transfer_once on app.payment (transfer_id) where kind = 'crypto';
create index payment_transfer on app.payment (transfer_id);

insert into app.status_flow (entity, from_status, to_status) values ('project', 'deposit_paid', 'signed') on conflict do nothing;
insert into app.notice_topic (code, audience, topic, label, locked) values ('payment_corrected', 'client', 'payments', 'A payment was corrected', true) on conflict do nothing;

/** The invoice is not covered any more: it is open again, with a new due day, and a deposit that is not paid takes its project back to signed. */
create function app.invoice_reopen(p_invoice uuid) returns void language plpgsql security definer set search_path = app, pg_temp as $$
declare i app.invoice; pj app.project;
begin
  select * into i from app.invoice where id = p_invoice for update;
  if i.status <> 'paid' or app.invoice_covered(i) then return; end if;
  select * into pj from app.project where id = i.project_id;
  if pj.status = 'cancelled' and i.paid_cents = 0 then
    update app.invoice set status = 'void', paid_at = null, void_reason = 'Project cancelled' where id = i.id;
    return;
  end if;
  update app.invoice set status = 'open', paid_at = null, chased_at = null, chase_count = 0,
    due_on = greatest(due_on, (now() at time zone 'America/Toronto')::date + app.setting_int('billing.balance_due_days', 14)) where id = i.id;
  -- the next time it is paid is a new receipt
  update app.notice set dedupe = dedupe || '|before ' || extract(epoch from clock_timestamp()) where dedupe in ('payment_receipt|' || i.id, 'staff_payment_received|' || i.id);
  if i.kind = 'deposit' and pj.status = 'deposit_paid' then
    update app.milestone m set due_on = null from app.proposal_milestone pm where m.project_id = pj.id and pm.proposal_id = pj.proposal_id and pm.title = m.title
      and m.status = 'open' and m.due_on = pj.starts_on + 7 * pm.week;
    perform set_config('app.status_reason', 'The deposit was recorded by mistake', true);
    update app.project set status = 'signed', starts_on = null where id = pj.id;
    perform set_config('app.status_reason', '', true);
  end if;
end $$;
-- a deposit that is open again while the work already runs can still be paid, and is reminded of like any invoice
select pg_temp.patch_fn('app.invoice_takes_money(app.invoice)'::regprocedure, $o$pj.status = 'signed')$o$, $n$pj.status = 'signed' or pj.signed_at is not null)$n$);
select pg_temp.patch_fn('app.r2_jobs()'::regprocedure, $o$where pj.id = invoice.project_id and pj.status = 'signed')$o$, $n$where pj.id = invoice.project_id and (pj.status = 'signed' or pj.signed_at is not null))$n$);
-- nobody is reminded of an invoice while Finance still has to tell the client what was corrected on it
select pg_temp.patch_fn('app.r2_jobs()'::regprocedure, $o$             and not exists (select 1 from app.project pj where pj.id = invoice.project_id and pj.status = 'cancelled')$o$,
  $n$             and not exists (select 1 from app.project pj where pj.id = invoice.project_id and pj.status = 'cancelled')
             and not exists (select 1 from app.todo td where td.subject = 'payment_tell:' || invoice.id and td.done_at is null)$n$);

/** p: payment_id, what (void, move, split), invoice (number or id of the other invoice), amount (split: what goes to the other one), reason. */
create function app.payment_fix(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare y app.payment; a app.invoice; b app.invoice; v_what text := coalesce(p ->> 'what', ''); v_why text := btrim(left(coalesce(p ->> 'reason', ''), 300)); v_to text := btrim(coalesce(p ->> 'invoice', ''));
  v_move bigint; v_units numeric; v_part integer; v_new uuid; v_id uuid; v_keep uuid; v_quiet text := coalesce(current_setting('app.quiet', true), ''); v_receipt boolean; v_note text; v_same boolean; v_url text;
begin
  perform app.money_role();
  select * into y from app.payment where id = (p ->> 'payment_id')::uuid;
  if y.id is null or y.kind = 'refund' then raise exception 'There is no payment like that to correct.' using errcode = 'P0001'; end if;
  if v_what not in ('void', 'move', 'split') then raise exception 'Say if the payment is voided, moved or split.' using errcode = 'P0001'; end if;
  select * into a from app.invoice where number = y.reference;
  if v_what <> 'void' then select * into b from app.invoice where id::text = v_to or number = upper(v_to); end if;
  perform 1 from app.project where id in (a.project_id, b.project_id) order by id for no key update;
  perform 1 from app.invoice where id in (a.id, b.id) order by id for update;
  select * into y from app.payment where id = y.id for update;
  select * into a from app.invoice where id = a.id;
  select * into b from app.invoice where id = b.id;
  if y.kind = 'void' then raise exception 'This payment was corrected already.' using errcode = 'P0001'; end if;
  if length(v_why) < 3 then raise exception 'Write why the payment is corrected.' using errcode = 'P0001'; end if;
  if y.refunded_cents > 0 or exists (select 1 from app.refund_ask where payment_id = y.id and status in ('waiting', 'approved')) then
    raise exception 'Money of this payment was refunded, or a refund is asked. It stays where it is.' using errcode = 'P0001'; end if;
  if v_what = 'void' and (y.kind = 'crypto' or exists (select 1 from app.crypto_transfer where chain = y.chain and tx_hash = y.tx_hash)) then
    raise exception 'This transaction was seen on the network, so the money is here. Move it to the right invoice instead.' using errcode = 'P0001'; end if;
  if v_what = 'split' and y.kind = 'crypto' then raise exception 'A payment seen on the network stays whole. Move it, or record the part by hand.' using errcode = 'P0001'; end if;
  if exists (select 1 from app.crypto_quote q where q.id = y.quote_id and q.status = 'overpaid' and app.crypto_extra_units(q) > 0) then
    raise exception 'The client sent more than asked with this payment. Settle the extra first.' using errcode = 'P0001'; end if;
  v_move := y.amount_cents;
  if v_what <> 'void' then
    if b.id is null then raise exception 'Pick the invoice the money belongs to.' using errcode = 'P0001'; end if;
    if b.id = a.id then raise exception 'The payment is on that invoice already.' using errcode = 'P0001'; end if;
    if b.currency <> y.currency then raise exception 'The payment is in %, and % is in %. Void it and record it again at its worth.', upper(y.currency), b.number, upper(b.currency) using errcode = 'P0001'; end if;
    if not app.invoice_takes_money(b) then raise exception 'Nothing can be paid on % now. Pick an open invoice.', b.number using errcode = 'P0001'; end if;
    if v_what = 'split' then
      v_move := app.cents_in(p ->> 'amount');
      if v_move is null or v_move <= 0 then raise exception 'Enter the amount that goes to the other invoice.' using errcode = 'P0001'; end if;
      if v_move >= y.amount_cents then raise exception 'A split keeps part of the payment here: enter less than %, or move the whole payment.', app.money_text(y.amount_cents, y.currency) using errcode = 'P0001'; end if;
    end if;
    if v_move > b.total_cents - b.paid_cents then raise exception 'That is more than the % still due on %.', app.money_text(b.total_cents - b.paid_cents, b.currency), b.number using errcode = 'P0001'; end if;
  end if;
  perform app.money_limit_check(y.amount_cents);

  v_receipt := a.status = 'paid' and exists (select 1 from app.notice where dedupe = 'payment_receipt|' || a.id and not quiet);
  perform set_config('app.quiet', 'on', true);   -- a correction writes to no client by itself
  update app.payment set kind = 'void', void_kind = y.kind, voided_by = app.me(), voided_at = now(), void_reason = v_why, updated_at = now() where id = y.id;
  if v_what <> 'void' then
    select coalesce(max(part), 0) into v_part from app.payment where chain = y.chain and tx_hash = y.tx_hash;
    v_units := case when v_what = 'split' then trunc(y.amount_units * v_move / y.amount_cents) else y.amount_units end;
    insert into app.payment (created_at, reference, party_id, kind, amount_cents, currency, asset_code, chain, amount_units, tx_hash, quote_id, transfer_id, to_address, recorded_by, note, part, from_id)
      values (y.created_at, b.number, b.client_id, y.kind, v_move, y.currency, y.asset_code, y.chain, nullif(v_units, 0), y.tx_hash, y.quote_id, y.transfer_id, y.to_address, y.recorded_by, y.note, v_part + 1, y.id) returning id into v_new;
    if v_what = 'split' then
      insert into app.payment (created_at, reference, party_id, kind, amount_cents, currency, asset_code, chain, amount_units, tx_hash, quote_id, transfer_id, to_address, recorded_by, note, part, from_id)
        values (y.created_at, y.reference, y.party_id, y.kind, y.amount_cents - v_move, y.currency, y.asset_code, y.chain, nullif(y.amount_units - v_units, 0), y.tx_hash, y.quote_id, y.transfer_id, y.to_address, y.recorded_by, y.note, v_part + 2, y.id) returning id into v_keep;
    end if;
    if y.transfer_id is not null then update app.crypto_transfer set payment_id = v_new, match = 'linked', handled_by = app.me() where id = y.transfer_id; end if;
    -- the payment page of the old invoice does not show the amount that was asked there any more
    update app.crypto_quote set status = 'cancelled', closed_at = coalesce(closed_at, now()) where id = y.quote_id and status <> 'seen';
  end if;
  perform app.invoice_sync(a.number);
  perform app.invoice_reopen(a.id);
  perform app.project_net(x), app.project_credit_todo(x) from unnest(array[a.project_id, b.project_id]) x where x is not null;

  -- the books, in the same transaction: the entry is reversed at the value it was booked, and the new rows share that value
  if exists (select 1 from app.journal where source_key = 'pay:' || y.id) then
    perform app.ledger_extra_post('unpay:' || y.id, 15, y.id::text);
    for v_id in select id from app.payment where from_id = y.id order by part loop perform app.ledger_extra_post('pay:' || v_id, 10, v_id::text); end loop;
  end if;

  select * into a from app.invoice where id = a.id;
  select * into b from app.invoice where id = b.id;
  v_same := b.id is not null and b.client_id = a.client_id; v_url := app.invoice_url(a);
  perform app.notify('payment_corrected', 'client', a.client_id, a.project_id, null, jsonb_strip_nulls(jsonb_build_object('invoice_id', a.id, 'invoice', a.number, 'label', a.label, 'currency', a.currency, 'what', case when v_same then v_what else case when v_what = 'split' then 'part' else 'void' end end,
    'amount_cents', v_move, 'due_cents', greatest(a.total_cents - a.paid_cents, 0), 'to_invoice', case when v_same then b.number end, 'to_invoice_id', case when v_same then b.id end, 'to_due_cents', case when v_same then greatest(b.total_cents - b.paid_cents, 0) end,
    'receipt', v_receipt)), false, 'payment_corrected|' || y.id);
  perform set_config('app.quiet', v_quiet, true);
  perform app.todo_open('payment_tell:' || a.id, 'payment', 'Tell the client about the corrected payment on ' || a.number, 'finance', '/staff/payments?on=' || y.id, 2,
    case when v_receipt then 'They have a receipt for ' || a.number || ' that is wrong now. ' else '' end || 'Press Email the client beside the payment, or write to them yourself and mark this done. No reminder goes out for ' || a.number || ' until then.');
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'payment_' || v_what, y.id::text,
    jsonb_strip_nulls(jsonb_build_object('invoice', a.number, 'to', b.number, 'amount_cents', y.amount_cents, 'moved_cents', case when v_what <> 'void' then v_move end, 'reason', v_why, 'new', v_new, 'kept', v_keep)));
  perform app.note_activity('payment_' || v_what, 'Payment on ' || a.number || case v_what when 'void' then ' voided' when 'move' then ' moved to ' || b.number else ' split with ' || b.number end, v_url, app.me()::text, 'payment', y.id::text);
  perform app.live_bump(array['projects', 'payments', 'todos']);
  v_note := case v_what when 'void' then 'Voided.' when 'move' then 'Moved to ' || b.number || '.' else app.money_text(v_move, y.currency) || ' moved to ' || b.number || '.' end
    || case when a.status = 'open' then ' ' || app.money_text(a.total_cents - a.paid_cents, a.currency) || ' is due on ' || a.number || '.' else '' end
    || case when v_receipt and a.status <> 'paid' then ' The client has a receipt for it that is wrong now.' else '' end || ' The client was not emailed: press Email the client when you want to tell them.'
    || case when exists (select 1 from app.ledger_period where month = date_trunc('month', y.created_at at time zone 'America/Toronto')::date and closed_at is not null) then ' That month is closed, so the correction is in the first open month of the books.' else '' end;
  return jsonb_build_object('ok', true, 'note', v_note);
exception when invalid_text_representation then raise exception 'Pick the payment from the list.' using errcode = 'P0001';
end $$;

-- where staff open an invoice: its project, or the Invoices page
create function app.invoice_url(i app.invoice) returns text language sql stable security definer set search_path = app, pg_temp as $$
  select coalesce('/staff/projects/' || i.project_id, '/staff/invoices?on=' || i.id) $$;

-- the books: a correction takes back the entry at the value it was booked, and the rows it became share that value to the cent
select pg_temp.patch_fn('app.ledger_extra_due(integer)'::regprocedure, $o$    union all select 'refund:' || x.id, 20,$o$,
  $n$    union all select 'unpay:' || x.id, 15, x.id::text from app.payment x where x.kind = 'void' and exists (select 1 from app.journal j where j.source_key = 'pay:' || x.id) and not exists (select 1 from app.journal j where j.source_key = 'unpay:' || x.id)
    union all select 'refund:' || x.id, 20,$n$);
create function app.ledger_back(p_key text, p_of text[], p_kind text, p_memo text) returns void language sql security definer set search_path = app, pg_temp as $$
  select app.ledger_post(p_key, p_kind, min(j.event_on), min(j.ref), p_memo, jsonb_agg(jsonb_build_object('a', l.account_code, 'party', l.party_id, 'cents', l.credit_cents - l.debit_cents)))
    from app.journal j join app.journal_line l on l.journal_id = j.id where j.source_key = any (p_of) having count(*) > 0 $$;
create function app.ledger_moved_cents(x app.payment) returns bigint language sql stable security definer set search_path = app, pg_temp as $$
  select round(b.cents::numeric * (s.before + x.amount_cents) / o.amount_cents)::bigint - round(b.cents::numeric * s.before / o.amount_cents)::bigint
    from app.payment o
    cross join lateral (select sum(l.debit_cents) cents from app.journal j join app.journal_line l on l.journal_id = j.id where j.source_key = 'pay:' || o.id) b
    cross join lateral (select coalesce(sum(amount_cents), 0) before from app.payment where from_id = o.id and part < x.part) s
   where o.id = x.from_id and b.cents is not null $$;
select pg_temp.patch_fn('app.ledger_extra_post(text, integer, text)'::regprocedure, $o$  v_amt := app.ledger_base(x.amount_cents, x.currency, v_day);
  if p_o = 10 then$o$, $n$  if p_o = 15 then
    perform app.ledger_back(p_key, array['pay:' || x.id], 'payment_void', 'Takes back the payment on ' || x.reference || ': ' || x.void_reason);
    return;
  end if;
  v_amt := coalesce(app.ledger_moved_cents(x), app.ledger_base(x.amount_cents, x.currency, v_day));
  if p_o = 10 then$n$);
-- line 103 is the tax of the payments that stand: a payment taken back is not a refund (104)
select pg_temp.patch_fn('app.ledger_report(jsonb)'::regprocedure, $o$select coalesce(sum(l.credit_cents), 0), -coalesce(sum(l.debit_cents), 0) into v_103, v_104$o$,
  $n$select coalesce(sum(l.credit_cents), 0) - coalesce(sum(l.debit_cents) filter (where j.kind = 'payment_void'), 0), -coalesce(sum(l.debit_cents) filter (where j.kind <> 'payment_void'), 0) into v_103, v_104$n$);

-- a void row is in no total and on no paper of the client
select pg_temp.patch_fn('app.client_statement(uuid)'::regprocedure, 'where i.client_id = c.id))', $n$where i.client_id = c.id and y.kind <> 'void'))$n$);
select pg_temp.patch_fn('app.invoice_doc(uuid, uuid, uuid)'::regprocedure, 'from app.payment y where y.reference = i.number)', $n$from app.payment y where y.reference = i.number and y.kind <> 'void')$n$);
select pg_temp.patch_fn('app.d_reports(jsonb)'::regprocedure, 'from app.payment pm where pm.created_at >', $n$from app.payment pm where pm.kind <> 'void' and pm.created_at >$n$);
select pg_temp.patch_fn('app.payments_list(jsonb)'::regprocedure, $o$else amount_cents end) cents from app.payment
        where created_at >=$o$, $n$else amount_cents end) cents from app.payment
        where kind <> 'void' and created_at >=$n$);
-- staff see what was corrected, by whom and why, what it became, and can tell the client with one press
create function app.payment_mark(y app.payment) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select case when y.kind = 'void' then jsonb_build_object('was', y.void_kind, 'by', (select name from app.staff where id = y.voided_by), 'at', y.voided_at, 'why', y.void_reason,
      'became', (select coalesce(jsonb_agg(jsonb_build_object('invoice', n.reference, 'amount_cents', n.amount_cents) order by n.part), '[]') from app.payment n where n.from_id = y.id),
      'tell', (select n.id from app.notice n where n.dedupe = 'payment_corrected|' || y.id and app.notice_can_email(n)))
    when y.from_id is not null then jsonb_build_object('from', (select o.reference from app.payment o where o.id = y.from_id)) end $$;
select pg_temp.patch_fn('app.payments_list(jsonb)'::regprocedure, $o$'note', y.note, 'recorded_by',$o$, $n$'note', y.note, 'mark', app.payment_mark(y), 'recorded_by',$n$);
select pg_temp.patch_fn('app.payments_list(jsonb)'::regprocedure, '(select * from app.payment order by created_at desc limit', $n$(select * from app.payment order by (id::text = p ->> 'on') desc nulls last, created_at desc, part limit$n$);
select pg_temp.patch_fn('app.payments_list(jsonb)'::regprocedure, $o$'chase_count', i.chase_count) order by$o$, $n$'chase_count', i.chase_count, 'takes', app.invoice_takes_money(i)) order by$n$);
select pg_temp.patch_fn('app.project_get(jsonb)'::regprocedure, $o$'note', y.note, 'recorded_by',$o$, $n$'note', y.note, 'mark', app.payment_mark(y), 'recorded_by',$n$);

-- "Email the client": the amounts of today, and the To do closes
select pg_temp.patch_fn('app.notice_can_email(app.notice)'::regprocedure, $o$    when 'invoice_ready' then$o$, $n$    when 'payment_corrected' then true
    when 'payment_receipt' then exists (select 1 from app.invoice where id = (n.vars ->> 'invoice_id')::uuid and status = 'paid')
    when 'invoice_ready' then$n$);
select pg_temp.patch_fn('app.notice_email(jsonb)'::regprocedure, $o$  elsif n.code = 'invoice_ready' then$o$, $n$  elsif n.code in ('payment_corrected', 'payment_receipt') then
    perform app.money_role();
    if n.code = 'payment_corrected' then
      v_vars := v_vars || jsonb_strip_nulls(jsonb_build_object('due_cents', (select greatest(total_cents - paid_cents, 0) from app.invoice where id = (v_vars ->> 'invoice_id')::uuid),
        'to_due_cents', (select greatest(total_cents - paid_cents, 0) from app.invoice where id = (v_vars ->> 'to_invoice_id')::uuid)));
      perform app.todo_done('payment_tell:' || (v_vars ->> 'invoice_id'));
    end if;
  elsif n.code = 'invoice_ready' then$n$);
select pg_temp.patch_fn('app.referral_sync(uuid)'::regprocedure, $o$'A refund was sent on ' ||$o$, $n$'Money was refunded or corrected on ' ||$n$);
select pg_temp.patch_fn('app.referral_sync(uuid)'::regprocedure, $o$'The client was refunded in full'$o$, $n$'Nothing the client paid is left on the project'$n$);
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$    when 'staff_do:refund_ask' then return app.refund_ask_add(p);$o$, $n$    when 'staff_do:refund_ask' then return app.refund_ask_add(p);
    when 'staff_do:payment_fix' then return app.payment_fix(p);$n$);
-- ================================================================ 2. an invoice to any person or company
-- kind 'direct' has no project. Who pays is an app.client row (found by email), so the payment page, the account, the books, the ageing,
-- the reminders, a refund and a correction all work as for a project invoice. Its pay link stays valid for a year and is in every email.
alter table app.invoice alter column project_id drop not null, add column tax_bp integer check (tax_bp between 0 and 3000), add column pay_token text unique check (pay_token ~ '^[0-9a-f]{64}$');
alter table app.invoice drop constraint invoice_kind_check;
alter table app.invoice add constraint invoice_kind_check check (kind in ('deposit', 'balance', 'change', 'other', 'direct')),
  add constraint invoice_direct_check check ((kind = 'direct') = (project_id is null) and (kind = 'direct') = (tax_bp is not null) and (kind = 'direct') = (pay_token is not null));
alter table app.refund_ask alter column project_id drop not null;
create sequence app.direct_invoice_seq start 1001;
create table app.invoice_line (invoice_id uuid not null references app.invoice (id), sort smallint not null, label text not null check (length(btrim(label)) between 2 and 160), cents bigint not null check (cents > 0), primary key (invoice_id, sort));
-- a credit takes off part of an open invoice, with the reason; its amount is before tax
create table app.invoice_credit (id uuid primary key default gen_random_uuid(), invoice_id uuid not null references app.invoice (id), cents bigint not null check (cents > 0), reason text not null check (length(btrim(reason)) between 3 and 300),
  created_by uuid not null references app.staff (id), created_at timestamptz not null default now());
create index invoice_credit_invoice on app.invoice_credit (invoice_id);
create index invoice_credit_by on app.invoice_credit (created_by);
alter table app.invoice_line enable row level security;
alter table app.invoice_credit enable row level security;
revoke all on app.invoice_line, app.invoice_credit from public, anon, authenticated, service_role;
revoke all on sequence app.direct_invoice_seq from public, anon, authenticated, service_role;

select pg_temp.patch_fn('app.invoice_takes_money(app.invoice)'::regprocedure, $o$exists (select 1 from app.project pj where pj.id = i.project_id and pj.status <> 'cancelled' and (i.kind <> 'deposit' or pj.status = 'signed' or pj.signed_at is not null))$o$,
  $n$(i.project_id is null or exists (select 1 from app.project pj where pj.id = i.project_id and pj.status <> 'cancelled' and (i.kind <> 'deposit' or pj.status = 'signed' or pj.signed_at is not null)))$n$);
create function app.invoice_lines(p_invoice uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('label', label, 'cents', cents) order by part, n), '[]') from (
    select 1 part, sort::bigint n, label, cents from app.invoice_line where invoice_id = p_invoice
    union all select 2, row_number() over (order by created_at), 'Credit: ' || reason, -cents from app.invoice_credit where invoice_id = p_invoice) x $$;
-- the links staff get
select pg_temp.patch_fn(f::regprocedure, $o$'/staff/projects/' || i.project_id$o$, 'app.invoice_url(i)') from unnest(array['app.invoice_sync(text)', 'app.r2_jobs()', 'app.refund_ask_add(jsonb)', 'app.crypto_settle(uuid, uuid)', 'app.invoice_void(jsonb)']) f;
select pg_temp.patch_fn('app.refund_ask_add(jsonb)'::regprocedure, $o$'project', i.project_id::text$o$, $n$case when i.project_id is null then 'invoice' else 'project' end, coalesce(i.project_id, i.id)::text$n$);
select pg_temp.patch_fn('app.crypto_extra_settle(jsonb)'::regprocedure, $o$'/staff/projects/' || t.project_id, app.me()::text, 'project', t.project_id::text$o$, $n$app.invoice_url(t), app.me()::text, 'invoice', t.id::text$n$);
select pg_temp.patch_fn('app.staff_find(jsonb)'::regprocedure, 'select x.number, x.label, x.status, x.project_id', 'select x.id, x.number, x.label, x.status, x.project_id');
select pg_temp.patch_fn('app.staff_find(jsonb)'::regprocedure, $o$'/staff/projects/' || i.project_id || '#' || i.number$o$, $n$coalesce('/staff/projects/' || i.project_id || '#' || i.number, '/staff/invoices?on=' || i.id)$n$);
select pg_temp.patch_fn(p.oid::regprocedure, $o$'/staff/projects/' || i.project_id$o$, 'app.invoice_url(i)') from pg_proc p where p.pronamespace = 'app'::regnamespace and p.proname = '_inbox_events';
select pg_temp.patch_fn(p.oid::regprocedure, $o$i.number || ' (project ' || i.project_id || ')'$o$, $n$i.number || coalesce(' (project ' || i.project_id || ')', '')$n$) from pg_proc p where p.pronamespace = 'app'::regnamespace and p.proname = '_agent_work';
select pg_temp.patch_fn('app.payments_list(jsonb)'::regprocedure, $o$'project_id', i.project_id,$o$, $n$'project_id', i.project_id, 'url', app.invoice_url(i),$n$);
-- help asked on the payment page: on a project it is a message there, without one the To do holds the words
select pg_temp.patch_fn('app.crypto_help(text, jsonb, text)'::regprocedure, $o$insert into app.project_message (project_id, author, body) values (pj.id, 'client', v_body);$o$,
  $n$if pj.id is not null then insert into app.project_message (project_id, author, body) values (pj.id, 'client', v_body); end if;$n$);
select pg_temp.patch_fn('app.crypto_help(text, jsonb, text)'::regprocedure, $o$'/staff/projects/' || pj.id$o$, 'app.invoice_url(i)');
-- refunds of one
select pg_temp.patch_fn('app.approvals_list(jsonb)'::regprocedure, $o$join app.project pj on pj.id = a.project_id join app.client c on c.id = pj.client_id
    join app.payment y on y.id = a.payment_id$o$, $n$left join app.project pj on pj.id = a.project_id
    join app.payment y on y.id = a.payment_id join app.invoice v on v.number = y.reference join app.client c on c.id = v.client_id$n$);
select pg_temp.patch_fn('app.approvals_list(jsonb)'::regprocedure, $o$'project_id', a.project_id, 'number', pj.number,$o$, $n$'project_id', a.project_id, 'url', app.invoice_url(v), 'number', coalesce(pj.number, v.number),$n$);
select pg_temp.patch_fn('app.approvals_list(jsonb)'::regprocedure, 'where i.project_id = a.project_id and', 'where (i.project_id = a.project_id or i.id = v.id) and');
select pg_temp.patch_fn('app.internal_approvals()'::regprocedure, 'from app.refund_ask r join app.project p on p.id = r.project_id', 'from app.refund_ask r join app.payment y on y.id = r.payment_id left join app.project p on p.id = r.project_id');
select pg_temp.patch_fn('app.internal_approvals()'::regprocedure, $o$'Refund on ' || p.number$o$, $n$'Refund on ' || coalesce(p.number, y.reference)$n$);
select pg_temp.patch_fn('app.internal_approvals()'::regprocedure, $o$'currency', 'CAD'$o$, $n$'currency', upper(y.currency)$n$);
-- the client's side: the list of open amounts, the papers, closing the account, no "next project" mail to somebody who owes
select pg_temp.patch_fn('app.client_owed(uuid, uuid)'::regprocedure, 'from app.invoice i join app.project pj', 'from app.invoice i left join app.project pj');
select pg_temp.patch_fn('app.client_owed(uuid, uuid)'::regprocedure, $o$'project_name', pj.project_name$o$, $n$'project_name', coalesce(pj.project_name, '')$n$);
select pg_temp.patch_fn('app.client_home(uuid)'::regprocedure, $o$n.vars - 'token'$o$, $n$n.vars - 'pay_token' - 'token'$n$);
select pg_temp.patch_fn('app.client_delete_blocker(uuid)'::regprocedure, $o$from app.refund_ask r join app.project pj on pj.id = r.project_id where pj.client_id = p_client$o$, $n$from app.refund_ask r join app.payment y on y.id = r.payment_id join app.invoice v on v.number = y.reference where v.client_id = p_client$n$);
select pg_temp.patch_fn('app.client_delete_blocker(uuid)'::regprocedure, $o$join app.project pj on pj.id = i.project_id where i.client_id = p_client and i.status = 'open' and pj.status <> 'cancelled'$o$, $n$left join app.project pj on pj.id = i.project_id where i.client_id = p_client and i.status = 'open' and pj.status is distinct from 'cancelled'$n$);
select pg_temp.patch_fn(p.oid::regprocedure, $o$from app.invoice i join app.project o on o.id = i.project_id where o.client_id = c.id$o$, 'from app.invoice i where i.client_id = c.id') from pg_proc p where p.pronamespace = 'app'::regnamespace and p.proname = 'offers_run';
select pg_temp.patch_fn('app.invoice_doc(uuid, uuid, uuid)'::regprocedure, 'from app.invoice i join app.project pj', 'from app.invoice i left join app.project pj');
select pg_temp.patch_fn('app.invoice_doc(uuid, uuid, uuid)'::regprocedure, $o$'tax_bp', pj.tax_bp,$o$, $n$'tax_bp', coalesce(i.tax_bp, pj.tax_bp), 'lines', app.invoice_lines(i.id),$n$);

/** What an email about an invoice with no project needs: its own number and pay link, where a project's emails have the project. */
create function app.invoice_facts(p jsonb) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('invoice_id', i.id, 'number', i.number, 'project_name', i.label, 'currency', i.currency, 'pay_token', i.pay_token) from app.invoice i
   where i.kind = 'direct' and (i.id::text = p ->> 'invoice_id' or (p ->> 'invoice_id' is null and i.number = p ->> 'invoice')) $$;
select pg_temp.patch_fn('app.notify(text, text, uuid, uuid, uuid, jsonb, boolean, text)'::regprocedure, $o$app.notice_facts(p_client, p_project, p_proposal) || coalesce(p_vars, '{}'::jsonb);$o$,
  $n$app.notice_facts(p_client, p_project, p_proposal) || coalesce(case when p_project is null and p_proposal is null then app.invoice_facts(p_vars) end, '{}'::jsonb) || coalesce(p_vars, '{}'::jsonb);$n$);

select pg_temp.patch_fn('app.crypto_pay_view(text)'::regprocedure, $o$'project_id', pj.id, 'currency'$o$, $n$'project_id', pj.id, 'lines', app.invoice_lines(i.id), 'currency'$n$);

create function app.cents_in(p text) returns bigint language plpgsql immutable set search_path = app, pg_temp as $$
begin return round(nullif(btrim(p), '')::numeric * 100)::bigint; exception when others then return null; end $$;

/** p: name, email, company, country, canadian, currency, label, due_on, line_1..line_10 with amount_1..amount_10 (before tax), tell. */
create function app.invoice_direct(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare c app.client; i app.invoice; v_mail text := lower(btrim(coalesce(p ->> 'email', ''))); v_name text := btrim(left(coalesce(p ->> 'name', ''), 120)); v_country text := upper(nullif(btrim(coalesce(p ->> 'country', '')), ''));
  v_ca boolean := coalesce(nullif(p ->> 'canadian', '')::boolean, false); v_cur text := lower(coalesce(nullif(p ->> 'currency', ''), 'usd')); v_label text := btrim(left(coalesce(p ->> 'label', ''), 160)); v_due date; v_today date := (now() at time zone 'America/Toronto')::date;
  v_bp integer; v_sub bigint := 0; v_cents bigint; v_line text; v_lines jsonb := '[]'; n integer;
begin
  perform app.money_role();
  if v_mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Enter the email address the invoice goes to.' using errcode = 'P0001'; end if;
  if v_cur not in ('usd', 'cad') then raise exception 'Invoices are in USD or CAD.' using errcode = 'P0001'; end if;
  if length(v_label) < 2 then raise exception 'Write what the invoice is for.' using errcode = 'P0001'; end if;
  begin v_due := coalesce(nullif(btrim(p ->> 'due_on'), '')::date, v_today + app.setting_int('billing.balance_due_days', 14)); exception when others then v_due := null; end;
  if v_due is null or v_due < v_today or v_due > v_today + 365 then raise exception 'Pick a due date from today up to a year from now.' using errcode = 'P0001'; end if;
  for n in 1..10 loop
    v_line := btrim(left(coalesce(p ->> ('line_' || n), ''), 160)); v_cents := app.cents_in(p ->> ('amount_' || n));
    continue when v_line = '' and btrim(coalesce(p ->> ('amount_' || n), '')) = '';
    if length(v_line) < 2 or v_cents is null or v_cents <= 0 then raise exception 'Line % needs what it is for and an amount above zero.', n using errcode = 'P0001'; end if;
    v_sub := v_sub + v_cents; v_lines := v_lines || jsonb_build_object('label', v_line, 'cents', v_cents);
  end loop;
  if v_sub = 0 then raise exception 'Add at least one line with an amount.' using errcode = 'P0001'; end if;
  select * into c from app.client where email = v_mail for update;
  if c.closed_at is not null then raise exception 'The account with this email address is closed. Use another address.' using errcode = 'P0001'; end if;
  if c.id is null and length(v_name) < 2 then raise exception 'Enter the name of the person or company.' using errcode = 'P0001'; end if;
  v_country := coalesce(v_country, upper(nullif(btrim(c.country), '')));
  if v_country is not null and v_country !~ '^[A-Z]{2}$' then raise exception 'Pick the country from the list.' using errcode = 'P0001'; end if;
  if v_country is not null and v_ca <> (v_country = 'CA') then
    raise exception '%', case when v_ca then 'HST is for a client in Canada. Check the country or switch HST off.' else 'This client is in Canada: switch HST on.' end using errcode = 'P0001'; end if;
  perform app.quiet_set(p);
  if c.id is null then
    insert into app.client (email, name, company, country) values (v_mail, v_name, nullif(btrim(left(coalesce(p ->> 'company', ''), 160)), ''), v_country) returning * into c;
  end if;
  v_bp := case when v_ca then app.setting_int('billing.tax_bp_ca', 1300) else 0 end;
  insert into app.invoice (number, client_id, kind, label, currency, subtotal_cents, tax_cents, total_cents, tax_bp, due_on, created_by, pay_token)
    values ('INV-' || nextval('app.direct_invoice_seq'), c.id, 'direct', v_label, v_cur, v_sub, app.with_tax(v_sub, v_bp) - v_sub, app.with_tax(v_sub, v_bp), v_bp, v_due, app.me(),
      replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')) returning * into i;
  insert into app.invoice_line (invoice_id, sort, label, cents) select i.id, o, x ->> 'label', (x ->> 'cents')::bigint from jsonb_array_elements(v_lines) with ordinality t(x, o);
  insert into app.pay_link (token_sha256, invoice_id, client_id, expires_at) values (encode(sha256(i.pay_token::bytea), 'hex'), i.id, c.id, now() + interval '1 year');
  perform app.notify('invoice_ready', 'client', c.id, null, null, jsonb_build_object('invoice_id', i.id, 'invoice', i.number, 'amount_cents', i.total_cents, 'label', i.label, 'due_on', i.due_on), false, 'invoice_ready|' || i.id);
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'invoice_direct', i.number, jsonb_build_object('total_cents', i.total_cents, 'currency', i.currency, 'client', c.id));
  perform app.note_activity('invoice_direct', 'Invoice ' || i.number || ' issued', app.invoice_url(i), app.me()::text, 'invoice', i.id::text);
  perform app.live_bump(array['payments']);
  return jsonb_build_object('ok', true, 'id', i.id, 'note', 'Invoice ' || i.number || ' is issued for ' || app.money_text(i.total_cents, i.currency) || case when current_setting('app.quiet', true) = 'on' then '. Nobody was emailed: send the pay link yourself, or press Email it now.' else ' and emailed to ' || c.email || '.' end);
end $$;

/** p: id, amount (before tax), reason, tell. Takes part of an open invoice off; what is paid already goes back as a refund, not here. */
create function app.invoice_credit_add(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare i app.invoice; v_cents bigint := app.cents_in(p ->> 'amount'); v_why text := btrim(left(coalesce(p ->> 'reason', ''), 300)); v_id uuid; v_total bigint;
begin
  perform app.money_role();
  select * into i from app.invoice where id = (p ->> 'id')::uuid for update;
  if i.id is null or i.kind <> 'direct' then raise exception 'A project invoice is lowered with a change on the project.' using errcode = 'P0001'; end if;
  if i.status <> 'open' then raise exception 'Only an open invoice takes a credit. Refund the payment instead.' using errcode = 'P0001'; end if;
  if exists (select 1 from app.crypto_quote where invoice_id = i.id and status = 'seen') then raise exception 'A payment for this invoice is on its way. Wait until it is confirmed.' using errcode = 'P0001'; end if;
  if v_cents is null or v_cents <= 0 then raise exception 'Enter the amount to take off, before tax.' using errcode = 'P0001'; end if;
  if length(v_why) < 3 then raise exception 'Write why the invoice is credited.' using errcode = 'P0001'; end if;
  if v_cents >= i.subtotal_cents then raise exception 'That is the whole invoice. Void it instead.' using errcode = 'P0001'; end if;
  v_total := app.with_tax(i.subtotal_cents - v_cents, i.tax_bp);
  if v_total < i.paid_cents then raise exception 'That is more than what is left to pay. Refund the payment for the rest.' using errcode = 'P0001'; end if;
  perform app.quiet_set(p);
  insert into app.invoice_credit (invoice_id, cents, reason, created_by) values (i.id, v_cents, v_why, app.me()) returning id into v_id;
  update app.invoice set subtotal_cents = subtotal_cents - v_cents, tax_cents = v_total - (subtotal_cents - v_cents), total_cents = v_total where id = i.id returning * into i;
  if app.invoice_covered(i) then
    update app.invoice set status = 'paid', paid_at = now() where id = i.id returning * into i;
    perform app.todo_done('invoice_overdue:' || i.id);
  end if;
  perform app.notify('invoice_credited', 'client', i.client_id, null, null, jsonb_build_object('invoice_id', i.id, 'invoice', i.number, 'amount_cents', app.with_tax(v_cents, i.tax_bp), 'due_cents', i.total_cents - i.paid_cents, 'reason', v_why, 'label', i.label), false, 'invoice_credited|' || v_id);
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'invoice_credit', i.number, jsonb_build_object('cents', v_cents, 'reason', v_why));
  perform app.note_activity('invoice_credit', 'Invoice ' || i.number || ' credited', app.invoice_url(i), app.me()::text, 'invoice', i.id::text);
  perform app.live_bump(array['payments']);
  return jsonb_build_object('ok', true, 'note', app.money_text(i.total_cents - i.paid_cents, i.currency) || ' is due on ' || i.number || ' now.');
end $$;
insert into app.notice_topic (code, audience, topic, label, locked) values ('invoice_credited', 'client', 'payments', 'An invoice was lowered', true) on conflict do nothing;
select pg_temp.patch_fn('app.notice_can_email(app.notice)'::regprocedure, $o$    when 'payment_corrected' then true$o$, $n$    when 'payment_corrected' then true
    when 'invoice_credited' then true$n$);
select pg_temp.patch_fn('app.notice_email(jsonb)'::regprocedure, $o$in ('payment_corrected', 'payment_receipt') then$o$, $n$in ('payment_corrected', 'payment_receipt', 'invoice_credited') then$n$);
select pg_temp.patch_fn('app.notice_email(jsonb)'::regprocedure, $o$if n.code = 'payment_corrected' then
      v_vars$o$, $n$if n.code <> 'payment_receipt' then
      v_vars$n$);

/** Finance and Admin: the invoices with no project, newest first, and one of them (p.on) with its lines, payments and emails. */
create function app.invoices_desk(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
begin
  perform app.money_role();
  return jsonb_build_object('tax_bp_ca', app.setting_int('billing.tax_bp_ca', 1300), 'due_days', app.setting_int('billing.balance_due_days', 14),
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'number', i.number, 'label', i.label, 'client_name', c.name, 'company', c.company, 'currency', i.currency, 'total_cents', i.total_cents, 'paid_cents', i.paid_cents, 'status', i.status,
        'due_on', i.due_on, 'issued_at', i.issued_at, 'chase_count', i.chase_count, 'overdue', i.status = 'open' and i.due_on < (now() at time zone 'America/Toronto')::date) order by i.issued_at desc, i.number desc), '[]')
      from (select * from app.invoice where kind = 'direct' order by issued_at desc limit app.lim(p) offset app.off(p)) i join app.client c on c.id = i.client_id),
    'one', (select to_jsonb(i) || jsonb_build_object('client', jsonb_build_object('name', c.name, 'email', c.email, 'company', c.company, 'country', c.country), 'by', (select name from app.staff where id = i.created_by), 'lines', app.invoice_lines(i.id), 'takes', app.invoice_takes_money(i),
        'refund_limit_cents', app.setting_int('billing.refund_finance_limit_cents', 100000),
        'payments', (select coalesce(jsonb_agg(jsonb_build_object('id', y.id, 'created_at', y.created_at, 'reference', y.reference, 'kind', y.kind, 'amount_cents', y.amount_cents, 'refunded_cents', y.refunded_cents, 'currency', y.currency, 'asset_code', y.asset_code, 'chain', y.chain,
            'coin_amount', case when y.amount_units is not null then app.crypto_amount_text(y.amount_units, y.asset_code) end, 'tx_hash', y.tx_hash, 'mark', app.payment_mark(y), 'recorded_by', (select name from app.staff where id = y.recorded_by)) order by y.created_at desc, y.part), '[]')
          from app.payment y where y.reference = i.number),
        'assets', (select coalesce(jsonb_agg(jsonb_build_object('code', a.code, 'symbol', a.symbol, 'chain', a.chain) order by a.sort), '[]') from app.crypto_asset a),
        'notices', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'code', n.code, 'at', n.created_at, 'quiet', n.quiet, 'can_email', app.notice_can_email(n)) order by n.created_at desc), '[]')
          from app.notice n where n.audience = 'client' and n.client_id = i.client_id and n.project_id is null and (n.vars ->> 'invoice_id' = i.id::text or n.vars ->> 'invoice' = i.number)))
      from app.invoice i join app.client c on c.id = i.client_id where i.kind = 'direct' and i.id::text = p ->> 'on'));
end $$;
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$    when 'staff_do:payment_fix' then return app.payment_fix(p);$o$, $n$    when 'staff_do:payment_fix' then return app.payment_fix(p);
    when 'staff_read:invoices' then return app.invoices_desk(p);
    when 'staff_do:invoice_direct' then if app.pressed_twice('invoice_direct', p) then return app.pressed_note(); end if; return app.invoice_direct(p);
    when 'staff_do:invoice_credit' then if app.pressed_twice('invoice_credit', p) then return app.pressed_note(); end if; return app.invoice_credit_add(p);$n$);

-- ================================================================ 3. expenses
-- What the company spent, with its receipt. Anybody on the team adds what they paid themselves and sees only their own; Finance and Admin
-- see all, say yes or no, and record that the person got the money back. Nothing here sends money. A wrong one is voided, never deleted.
insert into app.ledger_account (code, name, type) values ('2300', 'Owed to the team for expenses', 'liability'), ('6000', 'Software and subscriptions', 'expense'), ('6100', 'Advertising and promotion', 'expense'),
  ('6200', 'Contractors and creators', 'expense'), ('6300', 'Travel and meals', 'expense'), ('6400', 'Equipment and supplies', 'expense'), ('6500', 'Legal, accounting and other fees', 'expense'), ('6900', 'Other costs', 'expense');
create table app.expense_recurring (
  id uuid primary key default gen_random_uuid(), supplier text not null check (length(btrim(supplier)) between 2 and 120), what text not null check (length(btrim(what)) between 2 and 200), account_code text not null references app.ledger_account (code),
  currency text not null check (currency in ('usd', 'cad')), amount_cents bigint not null check (amount_cents > 0), tax_cents bigint not null default 0 check (tax_cents >= 0 and tax_cents < amount_cents), project_id uuid references app.project (id),
  paid_from text not null check (paid_from in ('bank', 'crypto')), day smallint not null check (day between 1 and 28), created_by uuid not null references app.staff (id), created_at timestamptz not null default now(), stopped_at timestamptz, stopped_by uuid references app.staff (id));
create table app.expense (
  id uuid primary key default gen_random_uuid(), spent_on date not null, supplier text not null check (length(btrim(supplier)) between 2 and 120), what text not null check (length(btrim(what)) between 2 and 200), account_code text not null references app.ledger_account (code),
  currency text not null check (currency in ('usd', 'cad')), amount_cents bigint not null check (amount_cents > 0), tax_cents bigint not null default 0 check (tax_cents >= 0 and tax_cents < amount_cents), project_id uuid references app.project (id),
  payer_id uuid references app.staff (id), paid_from text check (paid_from in ('bank', 'crypto')), status text not null default 'waiting' check (status in ('waiting', 'ok', 'declined', 'void')),
  added_by uuid references app.staff (id), created_at timestamptz not null default now(), decided_by uuid references app.staff (id), decided_at timestamptz, decline_reason text check (length(btrim(decline_reason)) between 3 and 300),
  paid_back_on date, paid_back_from text check (paid_back_from in ('bank', 'crypto')), paid_back_by uuid references app.staff (id), paid_back_note text check (length(paid_back_note) <= 200),
  voided_by uuid references app.staff (id), voided_at timestamptz, void_reason text check (length(btrim(void_reason)) between 3 and 300), recurring_id uuid references app.expense_recurring (id), month date,
  receipt_path text unique check (receipt_path ~ '^expenses/[0-9a-f-]{36}\.(pdf|jpg|png)$'), receipt_name text check (length(receipt_name) between 1 and 120), receipt_type text check (receipt_type in ('application/pdf', 'image/jpeg', 'image/png')), receipt_sha256 text check (receipt_sha256 ~ '^[0-9a-f]{64}$'),
  -- either a person paid it (and is owed), or the company did from one of its two places
  check ((payer_id is null) = (paid_from is not null)), check (paid_back_on is null or payer_id is not null), check ((paid_back_on is null) = (paid_back_from is null) and (paid_back_on is null) = (paid_back_by is null)),
  check ((status = 'void') = (void_reason is not null)), check (status <> 'declined' or decline_reason is not null), check ((recurring_id is null) = (month is null)), check ((receipt_path is null) = (receipt_type is null) and (receipt_path is null) = (receipt_sha256 is null)),
  unique (recurring_id, month));
create index expense_spent on app.expense (spent_on desc);
create index expense_project on app.expense (project_id);
create index expense_payer on app.expense (payer_id, status);
create index expense_account on app.expense (account_code);
create index expense_added on app.expense (added_by);
create index expense_decided on app.expense (decided_by);
create index expense_back_by on app.expense (paid_back_by);
create index expense_voided on app.expense (voided_by);
create index expense_recurring_account on app.expense_recurring (account_code);
create index expense_recurring_project on app.expense_recurring (project_id);
create index expense_recurring_by on app.expense_recurring (created_by);
create index expense_recurring_stopped on app.expense_recurring (stopped_by);
alter table app.expense enable row level security;
alter table app.expense_recurring enable row level security;
revoke all on app.expense, app.expense_recurring from public, anon, authenticated, service_role;
insert into app.alert_rule (rule, label, grp, who, tier, topic) values ('expense_answered', 'An expense you paid was answered', 'projects', '{admin,sales,delivery,finance}', 'normal', 'projects') on conflict do nothing;

create function app.may_money() returns boolean language sql stable security definer set search_path = app, pg_temp as $$
  select app.my_role() in ('admin', 'finance') or coalesce((select owner from app.staff where id = app.me()), false) $$;
/** The fields an expense and a repeated cost share, checked once. */
create function app.expense_fields(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare v_sup text := btrim(left(coalesce(p ->> 'supplier', ''), 120)); v_what text := btrim(left(coalesce(p ->> 'what', ''), 200)); v_cents bigint := app.cents_in(p ->> 'amount'); v_tax bigint := coalesce(app.cents_in(p ->> 'tax'), 0); v_cur text := lower(coalesce(p ->> 'currency', '')); v_pj uuid;
begin
  if length(v_sup) < 2 then raise exception 'Write who was paid.' using errcode = 'P0001'; end if;
  if length(v_what) < 2 then raise exception 'Write what it was for.' using errcode = 'P0001'; end if;
  if v_cur not in ('usd', 'cad') then raise exception 'Pick USD or CAD.' using errcode = 'P0001'; end if;
  if v_cents is null or v_cents <= 0 then raise exception 'Enter the amount, tax included.' using errcode = 'P0001'; end if;
  if v_tax < 0 or v_tax >= v_cents or (btrim(coalesce(p ->> 'tax', '')) <> '' and app.cents_in(p ->> 'tax') is null) then raise exception 'The HST is part of the amount: enter less than the amount, or leave it empty.' using errcode = 'P0001'; end if;
  if not exists (select 1 from app.ledger_account where code = p ->> 'account' and type = 'expense' and active and code >= '6000') then raise exception 'Pick what kind of cost it is.' using errcode = 'P0001'; end if;
  if nullif(btrim(p ->> 'project'), '') is not null then
    select id into v_pj from app.project where number = upper(btrim(p ->> 'project'));
    if v_pj is null then raise exception 'There is no project with that number.' using errcode = 'P0001'; end if;
  end if;
  return jsonb_build_object('supplier', v_sup, 'what', v_what, 'currency', v_cur, 'amount_cents', v_cents, 'tax_cents', v_tax, 'account_code', p ->> 'account', 'project_id', v_pj);
end $$;
/** One To do while anything waits for a yes, and the month's own one while a repeated cost waits. */
create function app.expense_todos() returns void language plpgsql security definer set search_path = app, pg_temp as $$
declare m record;
begin
  if exists (select 1 from app.expense where status = 'waiting' and recurring_id is null) then
    perform app.todo_open('expense_waiting', 'payment', 'Check the expenses the team paid', 'finance', '/staff/expenses?status=waiting', 2, 'Say yes or no beside each. After a yes the person is owed the money until you mark it paid back.');
  else perform app.todo_done('expense_waiting'); end if;
  for m in select month, bool_or(status = 'waiting') w from app.expense where recurring_id is not null and month > (now() at time zone 'America/Toronto')::date - 400 group by month loop
    if not m.w then perform app.todo_done('expense_month:' || to_char(m.month, 'YYYY-MM'));
    elsif exists (select 1 from app.todo where subject = 'expense_month:' || to_char(m.month, 'YYYY-MM')) then
      update app.todo set done_at = null where subject = 'expense_month:' || to_char(m.month, 'YYYY-MM') and done_at is not null;   -- one a month: a later cost opens the same one
    else perform app.todo_open('expense_month:' || to_char(m.month, 'YYYY-MM'), 'payment', 'Check the repeated costs of ' || to_char(m.month, 'FMMonth YYYY'), 'finance', '/staff/expenses?status=waiting', 2, 'Each repeated cost waits for your yes. Change the amount when the bill was different, and add the receipt.');
    end if;
  end loop;
  perform app.live_bump(array['expenses', 'todos']);
end $$;

/** p: spent_on, supplier, what, account, currency, amount, tax, project, payer (me, bank, crypto, or for Finance a person's id); the server adds receipt_* of a file it stored. */
create function app.expense_add(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare f jsonb := app.expense_fields(p); v_money boolean := app.may_money(); v_payer text := coalesce(nullif(p ->> 'payer', ''), 'me'); v_who uuid; v_on date; v_today date := (now() at time zone 'America/Toronto')::date; x app.expense; v_status text;
begin
  begin v_on := (nullif(btrim(p ->> 'spent_on'), ''))::date; exception when others then v_on := null; end;
  if v_on is null or v_on > v_today or v_on < v_today - 400 then raise exception 'Pick the day it was paid: today or earlier, within the last 13 months.' using errcode = 'P0001'; end if;
  if v_payer <> 'me' and not v_money then raise exception 'You add what you paid yourself. Finance adds what the company paid.' using errcode = '42501'; end if;
  if v_payer not in ('bank', 'crypto') then
    select id into v_who from app.staff where id::text = case when v_payer = 'me' then app.me()::text else v_payer end and active;
    if v_who is null then raise exception 'Pick who paid it.' using errcode = 'P0001'; end if;
  end if;
  if v_who = app.me() and p ->> 'receipt_path' is null then raise exception 'Add the receipt: a PDF or a photo of it.' using errcode = 'P0001'; end if;
  -- what somebody paid themselves is checked by another person
  v_status := case when v_money and (v_who is distinct from app.me() or (select owner from app.staff where id = app.me())) then 'ok' else 'waiting' end;
  if v_status = 'ok' then perform app.money_limit_check((f ->> 'amount_cents')::bigint); end if;
  insert into app.expense (spent_on, supplier, what, account_code, currency, amount_cents, tax_cents, project_id, payer_id, paid_from, status, added_by, decided_by, decided_at, receipt_path, receipt_name, receipt_type, receipt_sha256)
    values (v_on, f ->> 'supplier', f ->> 'what', f ->> 'account_code', f ->> 'currency', (f ->> 'amount_cents')::bigint, (f ->> 'tax_cents')::bigint, (f ->> 'project_id')::uuid, v_who, case when v_who is null then v_payer end, v_status, app.me(),
      case when v_status = 'ok' then app.me() end, case when v_status = 'ok' then now() end, p ->> 'receipt_path', left(p ->> 'receipt_name', 120), p ->> 'receipt_type', p ->> 'receipt_sha256') returning * into x;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'expense_add', x.id::text, jsonb_build_object('amount_cents', x.amount_cents, 'currency', x.currency, 'status', x.status, 'payer', x.payer_id));
  perform app.expense_todos();
  return jsonb_build_object('ok', true, 'id', x.id, 'note', case when v_status = 'waiting' then 'Saved. Finance checks it, and you get an alert with the answer.' when x.payer_id is not null then 'Saved. ' || app.money_text(x.amount_cents, x.currency) || ' is owed to ' || (select name from app.staff where id = x.payer_id) || '.' else 'Saved. It enters the books within a minute.' end);
exception when check_violation then raise exception 'The receipt could not be read. Choose a PDF, a JPG or a PNG.' using errcode = 'P0001';
end $$;
/** A receipt for one that has none: Finance for any, a person for their own while it waits. A receipt is never replaced. */
create function app.expense_receipt_add(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare x app.expense;
begin
  select * into x from app.expense where id::text = p ->> 'id' for update;
  if x.id is null or not (app.may_money() or (coalesce(app.me() in (x.payer_id, x.added_by), false) and x.status = 'waiting')) then raise exception 'That expense was not found.' using errcode = 'P0001'; end if;
  if x.receipt_path is not null then raise exception 'It has its receipt already. Void the expense and add it again if the receipt is wrong.' using errcode = 'P0001'; end if;
  if x.status in ('declined', 'void') then raise exception 'This expense is closed.' using errcode = 'P0001'; end if;
  if p ->> 'receipt_path' is null then raise exception 'Add the receipt: a PDF or a photo of it.' using errcode = 'P0001'; end if;
  update app.expense set receipt_path = p ->> 'receipt_path', receipt_name = left(p ->> 'receipt_name', 120), receipt_type = p ->> 'receipt_type', receipt_sha256 = p ->> 'receipt_sha256' where id = x.id;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'expense_receipt', x.id::text, '{}');
  return jsonb_build_object('ok', true, 'note', 'The receipt is added.');
exception when check_violation then raise exception 'The receipt could not be read. Choose a PDF, a JPG or a PNG.' using errcode = 'P0001';
end $$;
/** Where the receipt is, for a person who may read it: Finance and Admin, and who paid or added it. */
create function app.expense_receipt(p jsonb) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('path', x.receipt_path, 'type', x.receipt_type, 'name', x.receipt_name) from app.expense x where x.id::text = p ->> 'id' and x.receipt_path is not null and (app.may_money() or app.me() in (x.payer_id, x.added_by)) $$;

/** p: id, approve, reason (no), and with a yes what Finance corrects: account, tax, project, and the amount of a repeated cost. */
create function app.expense_decide(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare x app.expense; f jsonb; v_yes boolean := coalesce(nullif(p ->> 'approve', '')::boolean, false); v_why text := btrim(left(coalesce(p ->> 'reason', ''), 300));
begin
  perform app.money_role();
  select * into x from app.expense where id::text = p ->> 'id' for update;
  if x.id is null or x.status <> 'waiting' then raise exception 'This expense does not wait for an answer.' using errcode = 'P0001'; end if;
  if x.payer_id = app.me() and not coalesce((select owner from app.staff where id = app.me()), false) then raise exception 'Somebody else in Finance or an Admin checks what you paid yourself.' using errcode = '42501'; end if;
  if not v_yes and length(v_why) < 3 then raise exception 'Write why not: the person reads it.' using errcode = 'P0001'; end if;
  if v_yes then
    f := app.expense_fields(jsonb_build_object('supplier', x.supplier, 'what', x.what, 'currency', x.currency, 'account', coalesce(nullif(p ->> 'account', ''), x.account_code),
      'amount', case when x.recurring_id is not null and btrim(coalesce(p ->> 'amount', '')) <> '' then p ->> 'amount' else (x.amount_cents / 100.0)::text end, 'tax', coalesce(p ->> 'tax', (x.tax_cents / 100.0)::text),
      'project', coalesce(p ->> 'project', (select number from app.project where id = x.project_id))));
    perform app.money_limit_check((f ->> 'amount_cents')::bigint);
    update app.expense set account_code = f ->> 'account_code', amount_cents = (f ->> 'amount_cents')::bigint, tax_cents = (f ->> 'tax_cents')::bigint, project_id = (f ->> 'project_id')::uuid, status = 'ok', decided_by = app.me(), decided_at = now() where id = x.id;
  else
    update app.expense set status = 'declined', decline_reason = v_why, decided_by = app.me(), decided_at = now() where id = x.id;
  end if;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, case when v_yes then 'expense_ok' else 'expense_declined' end, x.id::text, jsonb_strip_nulls(jsonb_build_object('reason', nullif(v_why, ''), 'was', jsonb_build_object('account', x.account_code, 'amount_cents', x.amount_cents, 'tax_cents', x.tax_cents, 'project', x.project_id), 'now', f - 'supplier' - 'what')));
  if x.payer_id is not null and x.payer_id <> app.me() then
    perform app.alert_raise('expense_answered', case when v_yes then 'Your expense is approved: ' else 'Your expense was declined: ' end || x.supplier, case when v_yes then app.money_text(x.amount_cents, x.currency) || ' comes back to you.' else v_why end, '/staff/expenses?on=' || x.id, x.payer_id);
  end if;
  perform app.expense_todos();
  return jsonb_build_object('ok', true);
end $$;
/** p: id, paid_on, from (bank, crypto), note. Recording only: the money was sent outside this site. */
create function app.expense_paid_back(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare x app.expense; v_on date; v_today date := (now() at time zone 'America/Toronto')::date;
begin
  perform app.money_role();
  select * into x from app.expense where id::text = p ->> 'id' for update;
  if x.id is null or x.payer_id is null then raise exception 'Nobody on the team is owed anything for this.' using errcode = 'P0001'; end if;
  if x.status <> 'ok' then raise exception 'Say yes to the expense first.' using errcode = 'P0001'; end if;
  if x.paid_back_on is not null then raise exception 'It was paid back already.' using errcode = 'P0001'; end if;
  if x.payer_id = app.me() and not coalesce((select owner from app.staff where id = app.me()), false) then raise exception 'Somebody else in Finance or an Admin records what you get back.' using errcode = '42501'; end if;
  begin v_on := coalesce(nullif(btrim(p ->> 'paid_on'), '')::date, v_today); exception when others then v_on := null; end;
  if v_on is null or v_on > v_today or v_on < x.spent_on then raise exception 'Pick the day it was paid back: from the day of the expense up to today.' using errcode = 'P0001'; end if;
  if coalesce(p ->> 'from', '') not in ('bank', 'crypto') then raise exception 'Say if it was paid back from the bank or in crypto.' using errcode = 'P0001'; end if;
  perform app.money_limit_check(x.amount_cents);
  update app.expense set paid_back_on = v_on, paid_back_from = p ->> 'from', paid_back_by = app.me(), paid_back_note = nullif(btrim(left(coalesce(p ->> 'note', ''), 200)), '') where id = x.id;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'expense_paid_back', x.id::text, jsonb_build_object('amount_cents', x.amount_cents, 'on', v_on, 'from', p ->> 'from'));
  if x.payer_id <> app.me() then perform app.alert_raise('expense_answered', 'You were paid back for ' || x.supplier, app.money_text(x.amount_cents, x.currency), '/staff/expenses?on=' || x.id, x.payer_id); end if;
  perform app.live_bump(array['expenses']);
  return jsonb_build_object('ok', true);
end $$;
/** p: id, reason. The row stays; the books take back what it posted. A person takes back their own while it waits. */
create function app.expense_void(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare x app.expense; v_why text := btrim(left(coalesce(p ->> 'reason', ''), 300));
begin
  select * into x from app.expense where id::text = p ->> 'id' for update;
  if x.id is null or not (app.may_money() or coalesce(app.me() in (x.payer_id, x.added_by), false)) then raise exception 'That expense was not found.' using errcode = 'P0001'; end if;
  if x.status in ('declined', 'void') then raise exception 'This expense is closed already.' using errcode = 'P0001'; end if;
  if x.status = 'ok' and not app.may_money() then raise exception 'Finance approved it. Ask them to void it.' using errcode = '42501'; end if;
  if length(v_why) < 3 then raise exception 'Write why it is voided.' using errcode = 'P0001'; end if;
  if x.status = 'ok' then perform app.money_limit_check(x.amount_cents); end if;
  update app.expense set status = 'void', voided_by = app.me(), voided_at = now(), void_reason = v_why where id = x.id;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'expense_void', x.id::text, jsonb_build_object('reason', v_why, 'amount_cents', x.amount_cents, 'was', x.status));
  perform app.expense_todos();
  return jsonb_build_object('ok', true, 'note', case when x.paid_back_on is not null then 'Voided. It was marked paid back: if that money went out, ask for it back.' else 'Voided.' end);
end $$;
/** p: the fields of an expense, from (bank, crypto), day 1 to 28. Each month it proposes its entry, which waits for a yes. */
create function app.expense_recurring_add(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare f jsonb; v_id uuid; v_day integer;
begin
  perform app.money_role();
  f := app.expense_fields(p);
  if coalesce(p ->> 'from', '') not in ('bank', 'crypto') then raise exception 'Say if it is paid from the bank or in crypto.' using errcode = 'P0001'; end if;
  begin v_day := (p ->> 'day')::integer; exception when others then v_day := null; end;
  if v_day is null or v_day not between 1 and 28 then raise exception 'Pick a day of the month from 1 to 28.' using errcode = 'P0001'; end if;
  perform app.money_limit_check((f ->> 'amount_cents')::bigint);
  insert into app.expense_recurring (supplier, what, account_code, currency, amount_cents, tax_cents, project_id, paid_from, day, created_by)
    values (f ->> 'supplier', f ->> 'what', f ->> 'account_code', f ->> 'currency', (f ->> 'amount_cents')::bigint, (f ->> 'tax_cents')::bigint, (f ->> 'project_id')::uuid, p ->> 'from', v_day, app.me()) returning id into v_id;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'expense_recurring_add', v_id::text, f || jsonb_build_object('day', v_day));
  perform app.live_bump(array['expenses']);
  return jsonb_build_object('ok', true, 'id', v_id, 'note', 'Saved. It is proposed on day ' || v_day || ' of each month and waits for your yes.');
end $$;
create function app.expense_recurring_stop(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
begin
  perform app.money_role();
  update app.expense_recurring set stopped_at = now(), stopped_by = app.me() where id::text = p ->> 'id' and stopped_at is null;
  if not found then raise exception 'That repeated cost is stopped already.' using errcode = 'P0001'; end if;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'expense_recurring_stop', p ->> 'id', '{}');
  perform app.live_bump(array['expenses']);
  return jsonb_build_object('ok', true);
end $$;
/** The minute job: what repeats and is due is proposed once for its month (two months back at most, after a stop of the site). */
create function app.expense_month(p_today date) returns integer language plpgsql security definer set search_path = app, pg_temp as $$
declare n integer;
begin
  insert into app.expense (spent_on, supplier, what, account_code, currency, amount_cents, tax_cents, project_id, paid_from, recurring_id, month)
    select m.d::date + r.day - 1, r.supplier, r.what, r.account_code, r.currency, r.amount_cents, r.tax_cents, r.project_id, r.paid_from, r.id, m.d::date
      from app.expense_recurring r cross join generate_series(date_trunc('month', p_today::timestamp) - interval '2 months', date_trunc('month', p_today::timestamp), interval '1 month') m(d)
     where r.stopped_at is null and m.d::date + r.day - 1 between (r.created_at at time zone 'America/Toronto')::date and p_today
    on conflict (recurring_id, month) do nothing;
  get diagnostics n = row_count;
  if n > 0 then perform app.expense_todos(); end if;
  return n;
end $$;
select pg_temp.patch_fn('app.r2_jobs()'::regprocedure, $o$  if n_rem + n_exp + n_chase + n_late > 0 then$o$, $n$  perform app.expense_month(v_today);
  if n_rem + n_exp + n_chase + n_late > 0 then$n$);

-- the books: the cost on its day, what a person is owed on 2300 until they are paid back, and a void that takes both back
select pg_temp.patch_fn('app.ledger_extra_due(integer)'::regprocedure, $o$  ) d order by 2, 1$o$, $n$    union all select 'exp:' || e.id, 30, e.id::text from app.expense e where e.status = 'ok' and not exists (select 1 from app.journal j where j.source_key = 'exp:' || e.id)
    union all select 'expback:' || e.id, 40, e.id::text from app.expense e where e.status in ('ok', 'void') and e.paid_back_on is not null and not exists (select 1 from app.journal j where j.source_key = 'expback:' || e.id) and exists (select 1 from app.journal j where j.source_key = 'exp:' || e.id)
    union all select 'unexp:' || e.id, 50, e.id::text from app.expense e where e.status = 'void' and exists (select 1 from app.journal j where j.source_key = 'exp:' || e.id) and not exists (select 1 from app.journal j where j.source_key = 'unexp:' || e.id)
  ) d order by 2, 1$n$);
create function app.expense_post(p_key text, p_o integer, p_id uuid) returns void language plpgsql security definer set search_path = app, pg_temp as $$
declare e app.expense; v_amt bigint; v_tax bigint; v_ref text;
begin
  select * into e from app.expense where id = p_id;
  v_ref := 'EXP-' || left(e.id::text, 8);
  if p_o = 50 then
    perform app.ledger_back(p_key, array['exp:' || e.id], 'expense_void', 'Takes back ' || e.supplier || ': ' || e.void_reason);
  elsif p_o = 40 then
    select sum(l.credit_cents) into v_amt from app.journal j join app.journal_line l on l.journal_id = j.id where j.source_key = 'exp:' || e.id and l.account_code = '2300';
    perform app.ledger_post(p_key, 'expense_back', e.paid_back_on, v_ref, 'Paid back to the team: ' || e.supplier, jsonb_build_array(jsonb_build_object('a', '2300', 'cents', v_amt), jsonb_build_object('a', case e.paid_back_from when 'bank' then '1010' else '1100' end, 'cents', -v_amt)));
  else
    v_amt := app.ledger_base(e.amount_cents, e.currency, e.spent_on); v_tax := round(v_amt::numeric * e.tax_cents / e.amount_cents)::bigint;
    perform app.ledger_post(p_key, 'expense', e.spent_on, v_ref, e.supplier || ': ' || e.what, jsonb_build_array(jsonb_build_object('a', e.account_code, 'cents', v_amt - v_tax), jsonb_build_object('a', '1300', 'cents', v_tax),
      jsonb_build_object('a', case when e.payer_id is not null then '2300' when e.paid_from = 'bank' then '1010' else '1100' end, 'cents', -v_amt)));
  end if;
end $$;
select pg_temp.patch_fn('app.ledger_extra_post(text, integer, text)'::regprocedure, $o$  select * into x from app.payment where id = p_i::uuid;$o$, $n$  if p_o >= 30 then perform app.expense_post(p_key, p_o, p_i::uuid); return; end if;
  select * into x from app.payment where id = p_i::uuid;$n$);
select pg_temp.patch_fn('app.ledger_sweep(integer)'::regprocedure, $o$case split_part(v_key, ':', 1) when 'pay' then 'payment' else 'refund' end$o$, $n$case when v_key like '%exp%' then 'expense' when v_key like '%pay:%' then 'payment' else 'refund' end$n$);

/** p: status, on. Finance and Admin: all, what each person is owed, what repeats. Others: only what they paid or added. */
create function app.expenses_desk(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare v_all boolean := app.may_money(); v_me uuid := app.me(); v_st text := nullif(p ->> 'status', '');
begin
  return jsonb_build_object('all', v_all, 'me', v_me,
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'spent_on', e.spent_on, 'supplier', e.supplier, 'what', e.what, 'account', e.account_code, 'kind', a.name, 'currency', e.currency, 'amount_cents', e.amount_cents, 'tax_cents', e.tax_cents, 'project', pj.number, 'project_id', e.project_id,
        'payer', s.name, 'mine', e.payer_id = v_me, 'paid_from', e.paid_from, 'status', e.status, 'added_by', (select name from app.staff where id = e.added_by), 'decided_by', (select name from app.staff where id = e.decided_by), 'why', coalesce(e.void_reason, e.decline_reason), 'paid_back_on', e.paid_back_on, 'paid_back_note', e.paid_back_note,
        'repeated', e.recurring_id is not null, 'receipt', substring(e.receipt_path from '[a-z]+$'), 'can_decide', v_all and e.status = 'waiting' and (e.payer_id is distinct from v_me or o.owner), 'can_pay_back', v_all and e.status = 'ok' and e.payer_id is not null and e.paid_back_on is null and (e.payer_id <> v_me or o.owner),
        'can_void', e.status = 'waiting' or (e.status = 'ok' and v_all)) order by (e.id::text = p ->> 'on') desc nulls last, e.spent_on desc, e.created_at desc), '[]')
      from (select * from app.expense x where (v_all or v_me in (x.payer_id, x.added_by)) and (v_st is null or x.status = v_st or (v_st = 'owed' and x.status = 'ok' and x.payer_id is not null and x.paid_back_on is null) or x.id::text = p ->> 'on')
        order by (x.id::text = p ->> 'on') desc nulls last, x.spent_on desc, x.created_at desc limit app.lim(p) offset app.off(p)) e
      join app.ledger_account a on a.code = e.account_code left join app.project pj on pj.id = e.project_id left join app.staff s on s.id = e.payer_id left join app.staff o on o.id = v_me),
    'owed', (select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'currency', o.currency, 'cents', o.cents, 'count', o.n) order by s.name, o.currency), '[]') from (select payer_id, currency, sum(amount_cents) cents, count(*) n from app.expense where status = 'ok' and payer_id is not null and paid_back_on is null and (v_all or payer_id = v_me) group by 1, 2) o join app.staff s on s.id = o.payer_id),
    'waiting', (select count(*) from app.expense where status = 'waiting' and (v_all or v_me in (payer_id, added_by))),
    'month', (select coalesce(jsonb_object_agg(currency, cents), '{}') from (select currency, sum(amount_cents) cents from app.expense where v_all and status = 'ok' and spent_on >= date_trunc('month', now() at time zone 'America/Toronto')::date group by 1) m),
    'kinds', (select jsonb_agg(jsonb_build_object('code', code, 'name', name) order by code) from app.ledger_account where type = 'expense' and active and code >= '6000'),
    'projects', (select coalesce(jsonb_agg(jsonb_build_object('number', number, 'name', project_name) order by created_at desc), '[]') from ((select number, project_name, created_at from app.project where status <> 'cancelled' order by created_at desc limit 200)
        union select j.number, j.project_name, j.created_at from app.project j join app.expense w on w.project_id = j.id where w.status = 'waiting' and v_all) x),
    'people', case when v_all then (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name) order by name), '[]') from app.staff where active and id <> v_me and not app._agent_is(id)) else '[]' end,
    'repeats', case when v_all then (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'supplier', r.supplier, 'what', r.what, 'kind', a.name, 'currency', r.currency, 'amount_cents', r.amount_cents, 'day', r.day, 'paid_from', r.paid_from, 'project', (select number from app.project where id = r.project_id)) order by r.supplier), '[]')
      from app.expense_recurring r join app.ledger_account a on a.code = r.account_code where r.stopped_at is null) else '[]' end);
end $$;
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$    when 'staff_read:invoices' then return app.invoices_desk(p);$o$, $n$    when 'staff_read:invoices' then return app.invoices_desk(p);
    when 'staff_read:expenses' then return app.expenses_desk(p);
    when 'staff_read:expense_receipt' then return app.expense_receipt(p);
    when 'staff_do:expense_add' then if app.pressed_twice('expense_add', p) then return app.pressed_note(); end if; return app.expense_add(p);
    when 'staff_do:expense_receipt_add' then return app.expense_receipt_add(p);
    when 'staff_do:expense_decide' then return app.expense_decide(p);
    when 'staff_do:expense_paid_back' then return app.expense_paid_back(p);
    when 'staff_do:expense_void' then return app.expense_void(p);
    when 'staff_do:expense_recurring_add' then return app.expense_recurring_add(p);
    when 'staff_do:expense_recurring_stop' then return app.expense_recurring_stop(p);$n$);

-- ================================================================ 4. money made and cost, for each project and month
-- Each amount once: a payment that stands in its month, a refund in the month it was sent, an approved expense in the month it was paid.
-- A void row, a credit, an unpaid invoice and a pay back to the team are no money made and no cost. Currencies stay apart.
create function app.project_money(p_from date, p_to date) returns table (project_id uuid, number text, name text, month date, currency text, received_cents bigint, tax_cents bigint, refunded_cents bigint, refund_tax_cents bigint, cost_cents bigint)
language sql stable security definer set search_path = app, pg_temp as $$
  with pay as (   -- the tax of an invoice is shared over its payments to the cent
    select i.project_id pid, case when i.project_id is null then 'direct' end what, date_trunc('month', y.created_at at time zone 'America/Toronto')::date m, y.currency cur, y.amount_cents c,
      round(i.tax_cents::numeric * sum(y.amount_cents) over w / nullif(i.total_cents, 0)) - round(i.tax_cents::numeric * (sum(y.amount_cents) over w - y.amount_cents) / nullif(i.total_cents, 0)) t
      from app.payment y join app.invoice i on i.number = y.reference where y.kind in ('crypto', 'manual') window w as (partition by i.id order by y.created_at, y.id)),
  back as (
    select i.project_id pid, case when i.project_id is null then 'direct' end what, date_trunc('month', y.created_at at time zone 'America/Toronto')::date m, y.currency cur, y.amount_cents c, round(i.tax_cents::numeric * y.amount_cents / nullif(i.total_cents, 0)) t
      from app.payment y join app.invoice i on i.number = y.reference where y.kind = 'refund'),
  cost as (select e.project_id pid, case when e.project_id is null then 'company' end what, date_trunc('month', e.spent_on)::date m, e.currency cur, e.amount_cents - e.tax_cents c from app.expense e where e.status = 'ok'),
  rows as (select pid, what, m, cur, c r, t rt, 0::bigint b, 0::numeric bt, 0::bigint k from pay union all select pid, what, m, cur, 0, 0, c, t, 0 from back union all select pid, what, m, cur, 0, 0, 0, 0, c from cost)
  select pj.id, pj.number, coalesce(pj.project_name, case r.what when 'direct' then 'Invoices without a project' else 'Company costs' end), r.m, r.cur, sum(r.r)::bigint, coalesce(sum(r.rt), 0)::bigint, sum(r.b)::bigint, coalesce(sum(r.bt), 0)::bigint, sum(r.k)::bigint
    from rows r left join app.project pj on pj.id = r.pid where r.m between date_trunc('month', p_from::timestamp)::date and p_to group by pj.id, pj.number, pj.project_name, r.what, r.m, r.cur $$;
/** p: from, to (YYYY-MM; the last 6 months when empty). Money made is what came in less refunds, both without tax; left is that less the cost. */
create function app.project_money_report(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare v_this date := date_trunc('month', now() at time zone 'America/Toronto')::date; v_from date; v_to date;
begin
  perform app.money_role();
  begin v_from := coalesce(to_date(nullif(p ->> 'from', ''), 'YYYY-MM'), (v_this - interval '5 months')::date); v_to := coalesce(to_date(nullif(p ->> 'to', ''), 'YYYY-MM'), v_this); exception when others then v_from := null; end;
  if v_from is null or v_to is null or v_to < v_from or v_to > v_from + interval '36 months' then raise exception 'Pick a first and a last month, at most three years apart.' using errcode = 'P0001'; end if;
  return (with x as (select m.*, received_cents - tax_cents - refunded_cents + refund_tax_cents made from app.project_money(v_from, v_to) m),
      j as (select jsonb_build_object('currency', currency, 'received_cents', sum(received_cents), 'refunded_cents', sum(refunded_cents), 'tax_cents', sum(tax_cents - refund_tax_cents), 'made_cents', sum(made), 'cost_cents', sum(cost_cents), 'left_cents', sum(made) - sum(cost_cents)) v,
          grouping(month) gm, grouping(number, name, project_id) gp, project_id, number, name, month, currency, sum(made) s from x group by grouping sets ((project_id, number, name, month, currency), (project_id, number, name, currency), (month, currency), (currency)))
    select jsonb_build_object('from', to_char(v_from, 'YYYY-MM'), 'to', to_char(v_to, 'YYYY-MM'),
      'rows', coalesce(jsonb_agg(v || jsonb_build_object('project_id', project_id, 'number', number, 'name', name, 'month', to_char(month, 'YYYY-MM')) order by month desc, number desc nulls last, name, currency) filter (where gm = 0 and gp = 0), '[]'),
      'projects', coalesce(jsonb_agg(v || jsonb_build_object('project_id', project_id, 'number', number, 'name', name) order by number desc nulls last, name, currency) filter (where gm = 1 and gp = 0), '[]'),
      'months', coalesce(jsonb_agg(v || jsonb_build_object('month', to_char(month, 'YYYY-MM')) order by month desc, currency) filter (where gm = 0 and gp > 0), '[]'),
      'totals', coalesce(jsonb_agg(v order by currency) filter (where gm = 1 and gp > 0), '[]')) from j);
end $$;
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$    when 'staff_read:expenses' then return app.expenses_desk(p);$o$, $n$    when 'staff_read:expenses' then return app.expenses_desk(p);
    when 'staff_read:project_money' then return app.project_money_report(p);$n$);

-- nothing above is called from outside: the door is the only way in
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'app'::regnamespace and p.proname in ('invoice_reopen', 'payment_fix', 'invoice_url', 'ledger_back', 'ledger_moved_cents', 'payment_mark',
    'invoice_lines', 'invoice_facts', 'cents_in', 'invoice_direct', 'invoice_credit_add', 'invoices_desk',
    'may_money', 'expense_fields', 'expense_todos', 'expense_add', 'expense_receipt_add', 'expense_receipt', 'expense_decide', 'expense_paid_back', 'expense_void', 'expense_recurring_add', 'expense_recurring_stop', 'expense_month', 'expense_post', 'expenses_desk', 'project_money', 'project_money_report') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f);
  end loop;
end $$;
update app.schema_marker set version = 163, applied_at = now();
