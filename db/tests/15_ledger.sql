-- 0032 ledger: the books are reached through the door; entries balance, post once and are never changed; a USD payment
-- does not post without a rate; a payment pays for its invoice (tax to 2100, the rest to 4010); a refund gives back in
-- proportion; dates are Toronto days.
select test.suite('ledger');
select test.mk_staff('ldadm', 'admin') as adm \gset
select test.mk_staff('ldfin', 'finance') as fin \gset
select test.mk_staff('ldsal', 'sales') as sal \gset

select test.ok('the server role cannot post to the books or read a report', not has_function_privilege('service_role', 'app.ledger_post(text, text, date, text, text, jsonb, uuid)', 'execute') and not has_function_privilege('service_role', 'app.ledger_report(jsonb)', 'execute'));
select test.ok('the server role can run the sweep and nothing for anon', has_function_privilege('service_role', 'app.ledger_sweep(integer)', 'execute') and not has_function_privilege('anon', 'app.ledger_sweep(integer)', 'execute'));
select test.lives('the sweep runs with no events', $$select app.ledger_sweep(10)$$);
select test.eq('the starter chart and TokenRocket accounts exist', (select count(*) from app.ledger_account where code in ('1010', '1100', '2000', '2100', '4010', '4900')), 6::bigint);
select test.throws('Sales cannot open the books', format($$select app.door(%L, 'aal2', 'staff_read', 'accounting', '{"view":"tb"}')$$, :'sal'), '%cannot do this%');
select test.eq('Finance opens the trial balance', app.door(:'fin', 'aal2', 'staff_read', 'accounting', '{"view":"tb"}') ->> 'view', 'tb');

select test.throws('an unbalanced entry is refused', $$select app.ledger_post('t:bad', 'manual', (now() at time zone 'America/Toronto')::date, null, 'bad', '[{"a":"1100","cents":500},{"a":"4010","cents":-400}]')$$, '%balance%');
select test.ok('a balanced entry posts', app.ledger_post('t:ok', 'manual', (now() at time zone 'America/Toronto')::date, null, 'ok', '[{"a":"1100","cents":500},{"a":"4010","cents":-500}]') is not null);
select test.eq('the same event posts once', app.ledger_post('t:ok', 'manual', (now() at time zone 'America/Toronto')::date, null, 'ok', '[{"a":"1100","cents":500},{"a":"4010","cents":-500}]'), null::bigint);
select test.throws('an entry cannot be changed', $$update app.journal set memo = 'changed' where source_key = 't:ok'$$, '%reversing%');

-- a USD project with an open invoice
insert into app.lead (form, name, email, project_name) values ('contact', 'Ledger Client', 'ledger@example.test', 'Ledger');
insert into app.enquiry (number, lead_id, project_name, token_hash, assignee_id) select 'TR-9201', id, 'Ledger', repeat('a', 63) || '2', :'sal' from app.lead where email = 'ledger@example.test';
select id as enq from app.enquiry where number = 'TR-9201' \gset
select app.door(:'adm', 'aal2', 'staff_do', 'proposal_save', jsonb_build_object('enquiry_id', :'enq', 'lines', jsonb_build_array(jsonb_build_object('name', 'Launch', 'amount', '1000'))));
select app.door(:'adm', 'aal2', 'staff_do', 'proposal_send', jsonb_build_object('id', (select id from app.proposal where enquiry_id = :'enq'), 'token', 'tokentokentokentokenld01', 'token_sha256', repeat('8', 63) || '2'));
select app.proposal_accept(repeat('8', 63) || '2', '{"terms":true}');
select id as proj from app.project where enquiry_id = :'enq' \gset
update app.project set status = 'signed', signed_at = now() where id = :'proj';
select app.invoice_add(:'proj', 'other', 'Ledger extra', 20000) as inv \gset
select number as invno from app.invoice where id = :'inv' \gset
select app.door(:'fin', 'aal2', 'staff_do', 'invoice_record_payment', jsonb_build_object('invoice_id', :'inv', 'asset_code', 'btc-bitcoin', 'tx_hash', upper(repeat('d1', 32)), 'amount', '50', 'units', '0.0005'));
select id as pay from app.payment where reference = :'invno' and kind = 'manual' \gset

select test.eq('a USD payment does not post without a rate', (app.ledger_sweep(100) ->> 'failed')::int >= 1, true);
select test.ok('however many wait, the missing rate is one to-do for the Admins', (select count(*) from app.todo where kind = 'ledger_rate' and role = 'admin' and done_at is null) = 1 and not exists (select 1 from app.todo where subject = 'ledger:pay:' || :'pay'));
select test.ok('and Accounting says how many wait and why', (select (r ->> 'waiting')::int >= 1 and (r ->> 'no_rate')::boolean from app.door(:'fin', 'aal2', 'staff_read', 'accounting', '{}') r));
select test.throws('a rate with a comma is refused', format($$select app.door(%L, 'aal2', 'admin_do', 'setting_set', '{"key":"ledger.usd_cad","value":"1,38"}')$$, (select id from app.staff where role = 'admin' and active limit 1)), '%number with a point%');
update app.setting set value = '"$1.38"' where key = 'ledger.usd_cad';
select test.lives('an old bad value stops neither the sweep nor the Accounting page', format($$select app.ledger_sweep(100), app.door(%L, 'aal2', 'staff_read', 'accounting', '{}')$$, :'fin'));
update app.setting set value = '"1.5"' where key = 'ledger.usd_cad';
select test.eq('with the rate set the payment posts', (app.ledger_sweep(100) ->> 'posted')::int >= 1, true);
select test.ok('the to-do closes by itself and nothing waits', not exists (select 1 from app.todo where kind = 'ledger_rate' and done_at is null) and app.door(:'fin', 'aal2', 'staff_read', 'accounting', '{}') ->> 'waiting' = '0');
select test.eq('the payment is in the books in CAD at the rate (50.00 USD at 1.5)', (select sum(l.debit_cents) from app.journal j join app.journal_line l on l.journal_id = j.id where j.source_key = 'pay:' || :'pay' and l.account_code = '1100'), 7500::bigint);
select test.ok('the entry pays for its invoice: tax to 2100, the rest to 4010', (select sum(credit_cents) from app.journal_line l join app.journal j on j.id = l.journal_id where j.source_key = 'pay:' || :'pay' and l.account_code in ('2100', '4010')) = 7500);
select test.eq('the sweep posts it once', (select count(*) from app.journal where source_key = 'pay:' || :'pay'), 1::bigint);
select test.eq('it is dated on the Toronto day', (select posted_on from app.journal where source_key = 'pay:' || :'pay'), (select (created_at at time zone 'America/Toronto')::date from app.payment where id = :'pay'));

-- a refund gives back in proportion, once
insert into app.payment (reference, party_id, kind, amount_cents, currency, asset_code, chain, amount_units, tx_hash, to_address, parent_id, recorded_by)
  select reference, party_id, 'refund', 2000, currency, asset_code, chain, 20000, lower(repeat('d2', 32)), 'bc1qtestaddress0000000000000000000000000', id, :'fin' from app.payment where id = :'pay';
select test.eq('the refund posts', (app.ledger_sweep(100) ->> 'posted')::int, 1);
select test.eq('it gives back 20.00 USD at the rate (30.00 CAD) from the cash account', (select sum(l.credit_cents) from app.journal j join app.journal_line l on l.journal_id = j.id where j.kind = 'refund' and j.ref = :'invno' and l.account_code = '1100'), 3000::bigint);
select test.eq('the books still balance', (select sum(debit_cents) - sum(credit_cents) from app.journal_line), 0::numeric);

-- a month closes only when nothing is stuck; an Admin reaches the period and entry doors
select test.lives('Finance writes a manual entry', format($$select app.door(%L, 'aal2', 'staff_do', 'ledger_entry', '{"memo":"Wallet fee","account_1":"5900","debit_1":"2.00","account_2":"1100","credit_2":"2.00"}')$$, :'fin'));
select test.throws('debits must equal credits', format($$select app.door(%L, 'aal2', 'staff_do', 'ledger_entry', '{"memo":"Off","account_1":"5900","debit_1":"2","account_2":"1100","credit_2":"1"}')$$, :'fin'), '%equal%');
