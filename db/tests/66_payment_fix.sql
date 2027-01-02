-- 0161 a payment recorded on the wrong invoice (ledger line record-manual-payments): voided, moved or split with a reason. The old row stays as a marked void, the
-- invoices, the project and the books follow in the same transaction, limits and closed months hold, and no client is written to.
select test.suite('payment_fix');
select test.mk_staff('pfadm', 'admin') as adm \gset
select test.mk_staff('pffin', 'finance') as fin \gset
select test.mk_staff('pfsal', 'sales') as sal \gset
update app.setting set value = '"1.5"' where key = 'ledger.usd_cad';
create function pg_temp.hash(p text) returns text language sql as $$ select md5(p) || md5(p || 'x') $$;
-- a signed project with an open deposit, and its client
create function pg_temp.proj(p_no text, p_mail text, p_country text) returns uuid language plpgsql as $$
declare v uuid; s uuid := (select id from app.staff where email like 'pfadm%'); begin
  insert into app.lead (form, name, email, project_name, country) values ('contact', 'Pay Client', p_mail, p_no, p_country);
  insert into app.enquiry (number, lead_id, project_name, token_hash, assignee_id) select p_no, id, 'Project ' || p_no, pg_temp.hash(p_no), s from app.lead where email = p_mail and project_name = p_no returning id into v;
  perform app.door(s, 'aal2', 'staff_do', 'proposal_save', jsonb_build_object('enquiry_id', v, 'lines', '[{"name":"Launch","amount":"1000"}]'::jsonb));
  perform app.door(s, 'aal2', 'staff_do', 'proposal_send', jsonb_build_object('id', (select id from app.proposal where enquiry_id = v), 'token', 'tokentokentokentoken' || p_no, 'token_sha256', pg_temp.hash(p_no || 'l')));
  v := (app.proposal_accept(pg_temp.hash(p_no || 'l'), '{"terms":true}') ->> 'project_id')::uuid;
  update app.project set status = 'signed', signed_at = now() where id = v; return v; end $$;
create function pg_temp.pay(p_inv uuid, p_amount numeric, p_tx text) returns uuid language plpgsql as $$
declare v uuid; begin
  perform app.door((select id from app.staff where email like 'pffin%'), 'aal2', 'staff_do', 'invoice_record_payment', jsonb_build_object('invoice_id', p_inv, 'asset_code', 'usdc-base', 'amount', p_amount, 'units', p_amount, 'tx_hash', '0x' || pg_temp.hash(p_tx)));
  select id into v from app.payment where tx_hash = '0x' || pg_temp.hash(p_tx) and kind = 'manual'; return v; end $$;
create function pg_temp.fix(p_staff uuid, p_pay uuid, p jsonb) returns text language sql as $$
  select app.door(p_staff, 'aal2', 'staff_do', 'payment_fix', jsonb_build_object('payment_id', p_pay, 'reason', 'Wrong invoice') || p) ->> 'note' $$;
create function pg_temp.fixq(p_staff uuid, p_pay uuid, p jsonb) returns text language sql as $$ select format('select pg_temp.fix(%L, %L, %L)', p_staff, p_pay, p) $$;
create function pg_temp.inv(p_inv uuid) returns text language sql as $$ select status || ' ' || paid_cents from app.invoice where id = p_inv $$;
-- what the books hold for one payment and everything it became
create function pg_temp.books(p_pay uuid, p_account text) returns bigint language sql as $$
  select coalesce(sum(l.debit_cents - l.credit_cents), 0)::bigint from app.journal j join app.journal_line l on l.journal_id = j.id where l.account_code = p_account
    and j.source_key in (select k || y.id from app.payment y, unnest(array['pay:', 'unpay:']) k where y.id = p_pay or y.from_id = p_pay) $$;

create function pg_temp.l103() returns text language sql as $$ select x ->> 'cents' from jsonb_array_elements(app.door((select id from app.staff where email like 'pffin%'), 'aal2', 'staff_read', 'accounting', '{"view":"tax"}') -> 'lines') x where x ->> 'line' = '103' $$;

select pg_temp.proj('TR-9661', 'pf1@example.test', 'US') as p1 \gset
select pg_temp.proj('TR-9662', 'pf2@example.test', 'CA') as p2 \gset
select id as d1, number as d1n, total_cents as d1c, client_id as c1 from app.invoice where project_id = :'p1' and kind = 'deposit' \gset
select id as d2, client_id as c2 from app.invoice where project_id = :'p2' and kind = 'deposit' \gset
select app.invoice_add(:'p1', 'other', 'Extra one', 30000) as o1 \gset
select app.invoice_add(:'p1', 'other', 'Extra two', 20000) as o2 \gset
select app.invoice_add(:'p2', 'other', 'Extra three', 30000) as o3 \gset
select number as o1n from app.invoice where id = :'o1' \gset
select number as o2n from app.invoice where id = :'o2' \gset
select number as o3n from app.invoice where id = :'o3' \gset

-- ---------------------------------------------------------------- refusals
select pg_temp.pay(:'o1', 300, 'pf-a') as a \gset
select test.throws('Sales cannot correct a payment', pg_temp.fixq(:'sal', :'a', '{"what":"void"}'), '%Finance or an Admin%');
select test.throws('a reason is needed', pg_temp.fixq(:'fin', :'a', '{"what":"void","reason":" "}'), '%Write why%');
select test.throws('the three ways are named', pg_temp.fixq(:'fin', :'a', '{"what":"delete"}'), '%voided, moved or split%');
select test.throws('an id that is no payment', format($$select app.door(%L, 'aal2', 'staff_do', 'payment_fix', '{"payment_id":"nope","what":"void","reason":"Wrong"}')$$, :'fin'), '%from the list%');
select test.throws('a move needs an invoice', pg_temp.fixq(:'fin', :'a', '{"what":"move"}'), '%Pick the invoice%');
select test.throws('not to the invoice it is on', pg_temp.fixq(:'fin', :'a', jsonb_build_object('what', 'move', 'invoice', :'o1n')), '%on that invoice already%');
select test.throws('not for more than is due there', pg_temp.fixq(:'fin', :'a', jsonb_build_object('what', 'move', 'invoice', :'o2n')), '%more than the%still due%');
select test.throws('a split needs its amount', pg_temp.fixq(:'fin', :'a', jsonb_build_object('what', 'split', 'invoice', :'o2n', 'amount', 'x')), '%Enter the amount%');
select test.throws('a split leaves part of it', pg_temp.fixq(:'fin', :'a', jsonb_build_object('what', 'split', 'invoice', :'o2n', 'amount', '300')), '%keeps part%');
select app.invoice_add(:'p1', 'other', 'Gone', 50000) as gone \gset
select app.door(:'fin', 'aal2', 'staff_do', 'invoice_void', jsonb_build_object('id', :'gone', 'reason', 'Made by mistake'));
select test.throws('not to a void invoice', pg_temp.fixq(:'fin', :'a', jsonb_build_object('what', 'move', 'invoice', (select number from app.invoice where project_id = :'p1' and label = 'Gone'))), '%Nothing can be paid on%');
update app.invoice set currency = 'cad' where id = :'o3';
select test.throws('one currency never becomes another', pg_temp.fixq(:'fin', :'a', jsonb_build_object('what', 'move', 'invoice', :'o3n')), '%is in CAD%');
update app.invoice set currency = 'usd' where id = :'o3';
update app.manual_payment_limit set max_cents = 29999 where role = 'finance';
select test.throws('the money limit of the role holds', pg_temp.fixq(:'fin', :'a', '{"what":"void"}'), '%can record up to%');
update app.manual_payment_limit set max_cents = 2500000 where role = 'finance';
select test.eq('nothing above changed anything', (select string_agg(kind, ',') from app.payment where tx_hash = '0x' || pg_temp.hash('pf-a')), 'manual');

-- ---------------------------------------------------------------- split: two invoices, the books to the cent
select app.ledger_sweep(500);
select test.eq('the payment is in the books once (300.00 USD at 1.5)', pg_temp.books(:'a', '1100'), 45000::bigint);
select count(*) as mails from app.email_job where to_address like 'pf%@example.test' \gset
update app.setting set value = '"1.6"' where key = 'ledger.usd_cad';
select test.ok('the answer says what is due again, that a receipt is wrong, and that nobody was emailed', pg_temp.fix(:'fin', :'a', jsonb_build_object('what', 'split', 'invoice', lower(:'o2n'), 'amount', '100.01')) like '%100.01%moved to%is due on%receipt%wrong now%The client was not emailed%');
select test.eq('the other invoice has its part', pg_temp.inv(:'o2'), 'open 10001');
select test.eq('the first is open again with the rest', pg_temp.inv(:'o1'), 'open 19999');
select test.ok('the old row stays, marked with who, when and why', (select kind = 'void' and void_kind = 'manual' and voided_by = :'fin' and voided_at is not null and void_reason = 'Wrong invoice' and amount_cents = 30000 from app.payment where id = :'a'));
select test.eq('two parts of one transaction, of the same day, add up to it', (select sum(amount_cents) || ' ' || sum(amount_units) || ' ' || count(distinct tx_hash) || ' ' || bool_and(created_at = (select created_at from app.payment where id = :'a')) from app.payment where from_id = :'a'), '30000 300000000 1 true');
select test.eq('the books still hold it once, at the value it was booked', pg_temp.books(:'a', '1100'), 45000::bigint);
select test.eq('the entry was taken back in the same transaction', (select count(*) from app.journal where source_key = 'unpay:' || :'a' and kind = 'payment_void'), 1::bigint);
select app.ledger_sweep(500);
select test.eq('a later sweep adds nothing', pg_temp.books(:'a', '1100'), 45000::bigint);
select test.eq('no client was emailed', (select count(*) from app.email_job where to_address like 'pf%@example.test'), :mails::bigint);
select test.throws('a corrected row is not corrected twice', pg_temp.fixq(:'fin', :'a', '{"what":"void"}'), '%corrected already%');
select test.throws('the transaction cannot be recorded a second time', format($$select pg_temp.pay(%L, 10, 'pf-a')$$, :'o1'), '%already recorded%');
select test.throws('a payment row is never deleted by the app', $$set local role service_role; delete from app.payment$$, '%permission%');
select test.ok('the client sees the right balance and only payments that count', (select string_agg(x ->> 'number' || '=' || (x ->> 'cents'), ' ') from jsonb_array_elements(app.client_owed(:'c1')) x where x ->> 'number' in (:'o1n', :'o2n')) in (:'o1n' || '=10001 ' || :'o2n' || '=9999', :'o2n' || '=9999 ' || :'o1n' || '=10001')
  and not exists (select 1 from jsonb_array_elements(app.client_statement(:'c1') -> 'payments') y where y ->> 'kind' = 'void') and (select sum((y ->> 'amount_cents')::bigint) from jsonb_array_elements(app.client_statement(:'c1') -> 'payments') y) = 30000
  and jsonb_array_length(app.invoice_doc(:'c1', null, :'o1') -> 'payments') = 1);
select test.ok('staff see the marked row and what it became', (select r -> 'mark' ->> 'why' = 'Wrong invoice' and jsonb_array_length(r -> 'mark' -> 'became') = 2 and r -> 'mark' ->> 'tell' is not null from jsonb_array_elements(app.door(:'fin', 'aal2', 'staff_read', 'payments', jsonb_build_object('on', :'a')) -> 'rows') r where r ->> 'id' = :'a'));
select test.ok('the audit log has who, what and why', exists (select 1 from app.audit_log where action = 'payment_split' and subject = :'a' and actor = :'fin' and detail ->> 'reason' = 'Wrong invoice'));

-- Finance is told, and only Finance's press writes to the client
select test.ok('a To do for Finance names the wrong receipt', exists (select 1 from app.todo where subject = 'payment_tell:' || :'o1' and role = 'finance' and done_at is null and detail like '%receipt%wrong now%'));
update app.invoice set due_on = current_date - 5 where id in (:'o1', :'o2');
select app.r2_jobs();
select test.ok('no reminder goes out for it until the client is told', (select count(*) from app.notice where code = 'balance_overdue' and vars ->> 'invoice_id' = :'o1') = 0 and (select count(*) from app.notice where code = 'balance_overdue' and vars ->> 'invoice_id' = :'o2') = 1);
select id as told from app.notice where dedupe = 'payment_corrected|' || :'a' \gset
select test.throws('Sales cannot send it', format($$select app.door(%L, 'aal2', 'staff_do', 'notice_email', '{"id":"%s"}')$$, :'sal', :'told'), '%Finance or an Admin%');
select app.door(:'fin', 'aal2', 'staff_do', 'notice_email', jsonb_build_object('id', :'told'));
select test.ok('one email, with both invoices and what is due', (select count(*) = 1 and bool_and(data ->> 'invoice' = :'o1n' and data ->> 'to_invoice' = :'o2n' and data ->> 'due_cents' = '10001' and data ->> 'to_due_cents' = '9999' and (data ->> 'receipt')::boolean) from app.email_job where code = 'payment_corrected' and to_address = 'pf1@example.test'));
select test.ok('and the To do is closed', not exists (select 1 from app.todo where subject = 'payment_tell:' || :'o1' and done_at is null));
select test.throws('it is sent once', format($$select app.door(%L, 'aal2', 'staff_do', 'notice_email', '{"id":"%s"}')$$, :'fin', :'told'), '%nothing to email%');
-- paid again: a new receipt
select pg_temp.pay(:'o1', 100.01, 'pf-b');
select test.ok('paid again, the client gets a new receipt', pg_temp.inv(:'o1') = 'paid 30000' and (select count(*) from app.email_job where code = 'payment_receipt' and data ->> 'invoice' = :'o1n') = 2);

-- ---------------------------------------------------------------- void: money that never came
select pg_temp.l103() as tax \gset
select pg_temp.pay(:'o3', 300, 'pf-c') as c \gset
select app.ledger_sweep(500);
select test.ok('void leaves nothing of it', pg_temp.fix(:'fin', :'c', '{"what":"void"}') like 'Voided.%' and pg_temp.inv(:'o3') = 'open 0' and pg_temp.books(:'c', '1100') = 0 and pg_temp.books(:'c', '4010') = 0 and pg_temp.books(:'c', '2100') = 0);
select test.eq('the GST/HST return is as if it never came', pg_temp.l103(), :'tax');
select test.lives('the same transaction can be recorded on the right invoice', format($$select pg_temp.pay(%L, 99.99, 'pf-c')$$, :'o2'));

-- ---------------------------------------------------------------- move: a deposit that was not paid takes its project back
select pg_temp.pay(:'d2', (select total_cents / 100.0 from app.invoice where id = :'d2'), 'pf-d') as d \gset
select test.eq('the deposit starts the project', (select status from app.project where id = :'p2'), 'deposit_paid');
update app.invoice set total_cents = (select total_cents from app.invoice where id = :'d2'), subtotal_cents = (select subtotal_cents from app.invoice where id = :'d2'), tax_cents = (select tax_cents from app.invoice where id = :'d2') where id = :'d1';
select app.ledger_sweep(500);
select -pg_temp.books(:'d', '2100') as hst \gset
select test.ok('a payment moves to another client''s invoice', pg_temp.fix(:'fin', :'d', jsonb_build_object('what', 'move', 'invoice', :'d1')) like 'Moved to ' || :'d1n' || '%');
select test.ok('the right project starts, the other waits for its deposit again', (select status from app.project where id = :'p1') = 'deposit_paid' and (select status = 'signed' and starts_on is null from app.project where id = :'p2') and (select due_on > current_date from app.invoice where id = :'d2') and app.invoice_takes_money((select i from app.invoice i where id = :'d2')));
select test.eq('the row belongs to the other client now', (select party_id from app.payment where from_id = :'d'), :'c1'::uuid);
select test.ok('the first client is not told about the other', (select vars ->> 'what' = 'void' and not vars ? 'to_invoice' from app.notice where dedupe = 'payment_corrected|' || :'d'));
select test.ok('the receipt of the right invoice waits for a press of Finance', (select quiet and app.notice_can_email(n) from app.notice n where dedupe = 'payment_receipt|' || :'d1'));

-- ---------------------------------------------------------------- a closed month stays closed
select pg_temp.pay(:'o3', 300, 'pf-e') as e \gset
update app.payment set created_at = date_trunc('month', now() at time zone 'America/Toronto') - interval '20 days' where id = :'e';
select app.ledger_sweep(500);
insert into app.ledger_period (month, closed_at) values ((date_trunc('month', now() at time zone 'America/Toronto') - interval '1 month')::date, now()) on conflict (month) do update set closed_at = now();
select test.ok('the answer says where the correction is', pg_temp.fix(:'adm', :'e', '{"what":"void"}') like '%month is closed%');
select test.ok('the closed month keeps its figures and the open month takes it back', (select posted_on >= date_trunc('month', now() at time zone 'America/Toronto')::date from app.journal where source_key = 'unpay:' || :'e') and (select posted_on < date_trunc('month', now() at time zone 'America/Toronto')::date from app.journal where source_key = 'pay:' || :'e'));
update app.ledger_period set closed_at = null where month = (date_trunc('month', now() at time zone 'America/Toronto') - interval '1 month')::date;

-- ---------------------------------------------------------------- seen on the network, and refunds
insert into app.crypto_transfer (chain, asset_code, tx_hash, idx, to_address, from_address, amount_units, confirmations, status, match, at) values ('base', 'usdc-base', '0x' || pg_temp.hash('pf-f'), 0, '0x' || repeat('b', 40), '0x' || repeat('c', 40), 300000000, 50, 'confirmed', 'none', now()) returning id as t \gset
insert into app.payment (reference, party_id, kind, amount_cents, currency, asset_code, chain, amount_units, tx_hash, transfer_id, to_address) select number, client_id, 'crypto', 30000, 'usd', 'usdc-base', 'base', 300000000, '0x' || pg_temp.hash('pf-f'), :'t', '0x' || repeat('b', 40) from app.invoice where id = :'o3' returning id as f \gset
update app.crypto_transfer set payment_id = :'f', match = 'linked' where id = :'t';
select test.throws('a payment seen on the network is not voided', pg_temp.fixq(:'fin', :'f', '{"what":"void"}'), '%seen on the network%');
select app.invoice_add(:'p2', 'other', 'Extra four', 60000) as o4 \gset
select test.throws('nor split', pg_temp.fixq(:'fin', :'f', jsonb_build_object('what', 'split', 'invoice', :'o4', 'amount', '100')), '%stays whole%');
select test.ok('its link to the invoice moves, its transaction stays', pg_temp.fix(:'fin', :'f', jsonb_build_object('what', 'move', 'invoice', :'o4')) like 'Moved to%');
select test.ok('and the transaction stays with it', (select y.transfer_id = :'t' and y.kind = 'crypto' and y.tx_hash = t.tx_hash and t.payment_id = y.id and y.amount_units = t.amount_units from app.payment y join app.crypto_transfer t on t.id = :'t' where y.from_id = :'f') and pg_temp.inv(:'o4') like 'open%30000');
select id as g from app.payment where from_id = :'f' \gset
select app.door(:'fin', 'aal2', 'staff_do', 'refund_ask', jsonb_build_object('payment_id', :'g', 'amount', '20', 'reason', 'Asked by the client', 'to_address', '0x' || repeat('d', 40)));
select test.throws('a payment with a refund stays', pg_temp.fixq(:'fin', :'g', jsonb_build_object('what', 'move', 'invoice', :'o3')), '%refund%');
