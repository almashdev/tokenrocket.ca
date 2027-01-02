-- 0161 an invoice to any person or company (ledger line invoices-to-anyone): written by Finance with no project, paid on the same crypto
-- payment page, reminded, in the ageing and the books, credited or voided with a reason.
select test.suite('invoice_direct');
select test.mk_staff('idadm', 'admin') as adm \gset
select test.mk_staff('idfin', 'finance') as fin \gset
select test.mk_staff('idsal', 'sales') as sal \gset
update app.setting set value = '"1.5"' where key = 'ledger.usd_cad';
create function pg_temp.base() returns jsonb language sql as $$ select '{"name":"Ina Direct","email":"Direct1@example.test","company":"Direct Co","country":"CA","canadian":"true","currency":"cad","label":"Two talks","line_1":"Talk one","amount_1":"1000","line_2":"Talk two","amount_2":"250.50"}'::jsonb $$;
create function pg_temp.bad(p_staff uuid, p jsonb) returns text language sql as $$ select format('select app.door(%L, ''aal2'', ''staff_do'', ''invoice_direct'', %L)', p_staff, pg_temp.base() || p) $$;

-- ---------------------------------------------------------------- refusals
select test.throws('Sales cannot write one', pg_temp.bad(:'sal', '{}'), '%Finance or an Admin%');
select test.throws('Sales cannot read them', format($$select app.door(%L, 'aal2', 'staff_read', 'invoices', '{}')$$, :'sal'), '%Finance or an Admin%');
select test.throws('an email address is needed', pg_temp.bad(:'fin', '{"email":"nobody"}'), '%email address%');
select test.throws('a name for somebody new', pg_temp.bad(:'fin', '{"name":""}'), '%name of the person%');
select test.throws('USD or CAD', pg_temp.bad(:'fin', '{"currency":"eur"}'), '%USD or CAD%');
select test.throws('what it is for', pg_temp.bad(:'fin', '{"label":""}'), '%what the invoice is for%');
select test.throws('no day in the past', pg_temp.bad(:'fin', jsonb_build_object('due_on', (now() at time zone 'America/Toronto')::date - 1)), '%due date%');
select test.throws('no day that is none', pg_temp.bad(:'fin', '{"due_on":"soon"}'), '%due date%');
select test.throws('a line needs its amount', pg_temp.bad(:'fin', '{"amount_2":""}'), '%Line 2%');
select test.throws('no line below zero', pg_temp.bad(:'fin', '{"amount_2":"-5"}'), '%Line 2%');
select test.throws('at least one line', pg_temp.bad(:'fin', '{"line_1":"","amount_1":"","line_2":"","amount_2":""}'), '%at least one line%');
select test.throws('HST is for Canada', pg_temp.bad(:'fin', '{"country":"US"}'), '%HST is for a client in Canada%');
select test.throws('and Canada has it', pg_temp.bad(:'fin', '{"canadian":"false"}'), '%switch HST on%');
select test.ok('nothing was written', not exists (select 1 from app.client where email = 'direct1@example.test') and not exists (select 1 from app.invoice where kind = 'direct'));

-- ---------------------------------------------------------------- issue it, with its email
select app.door(:'fin', 'aal2', 'staff_do', 'invoice_direct', pg_temp.base()) ->> 'id' as i1 \gset
select number as n1, client_id as c1, pay_token as t1 from app.invoice where id = :'i1' \gset
select test.ok('lines, HST at the same rate as a proposal, due in the days of the setting', (select kind = 'direct' and project_id is null and subtotal_cents = 125050 and tax_cents = round(125050 * app.setting_int('billing.tax_bp_ca', 1300) / 10000.0) and currency = 'cad' and created_by = :'fin'
  and due_on = (now() at time zone 'America/Toronto')::date + app.setting_int('billing.balance_due_days', 14) and number like 'INV-%' from app.invoice where id = :'i1') and (select count(*) from app.invoice_line where invoice_id = :'i1') = 2);
select test.ok('one email with the number and the pay link', (select count(*) = 1 and bool_and(data ->> 'number' = :'n1' and data ->> 'pay_token' = :'t1' and data ->> 'currency' = 'cad' and data ->> 'project_name' = 'Two talks' and not data ? 'project_id') from app.email_job where code = 'invoice_ready' and to_address = 'direct1@example.test'));
select test.ok('the pay link opens the payment page', (select v ->> 'number' = :'n1' and v ->> 'status' = 'open' and (v ->> 'due_cents')::bigint = (select total_cents from app.invoice where id = :'i1') and not (v ->> 'link_expired')::boolean from app.crypto_pay_view(encode(sha256(:'t1'::bytea), 'hex')) v));
select test.ok('an amount can be asked on it', app.invoice_takes_money(app.pay_link_invoice(encode(sha256(:'t1'::bytea), 'hex'))));
select test.ok('the account shows it, the key of the link stays out of the updates', (select x ->> 'number' = :'n1' from jsonb_array_elements(app.client_owed(:'c1')) x) and app.client_home(:'c1')::text not like '%' || :'t1' || '%');
select test.ok('the PDF has the lines and the buyer', (select jsonb_array_length(d -> 'lines') = 2 and d ->> 'client_company' = 'Direct Co' and d ->> 'tax_bp' = '1300' from app.invoice_doc(:'c1', null, :'i1') d));
select test.ok('the ageing and the open invoices include it', (select (x ->> 'count')::int >= 1 from jsonb_array_elements(app.door(:'fin', 'aal2', 'staff_read', 'money', '{}') -> 'aging') x where x ->> 'currency' = 'cad' and x ->> 'bucket' = 'Not due')
  and exists (select 1 from jsonb_array_elements(app.door(:'fin', 'aal2', 'staff_read', 'payments', '{}') -> 'open') x where x ->> 'number' = :'n1' and x ->> 'url' = '/staff/invoices?on=' || :'i1'));
select test.ok('the quick find opens it', app.door(:'fin', 'aal2', 'staff_read', 'find', jsonb_build_object('q', :'n1'))::text like '%/staff/invoices?on=' || :'i1' || '%');

-- without the email
select app.door(:'fin', 'aal2', 'staff_do', 'invoice_direct', '{"name":"Uma Direct","email":"direct2@example.test","country":"US","label":"Advice","line_1":"One call","amount_1":"100","tell":"false"}') ->> 'id' as i2 \gset
select test.ok('no HST outside Canada, in USD, and nobody was emailed', (select tax_cents = 0 and currency = 'usd' from app.invoice where id = :'i2') and not exists (select 1 from app.email_job where to_address = 'direct2@example.test'));
select id as q2 from app.notice where dedupe = 'invoice_ready|' || :'i2' \gset
select app.door(:'fin', 'aal2', 'staff_do', 'notice_email', jsonb_build_object('id', :'q2'));
select test.ok('Email it now sends it with its pay link', (select count(*) = 1 and bool_and(data ->> 'pay_token' = (select pay_token from app.invoice where id = :'i2')) from app.email_job where code = 'invoice_ready' and to_address = 'direct2@example.test'));
-- a client we know, by email: no second person
select app.door(:'fin', 'aal2', 'staff_do', 'invoice_direct', pg_temp.base() || '{"name":"","email":"direct1@example.test"}') ->> 'id' as i3 \gset
select test.ok('a known address is the same client, whose name stays', (select client_id = :'c1' from app.invoice where id = :'i3') and (select name from app.client where id = :'c1') = 'Ina Direct');
update app.client set closed_at = now() where email = 'direct2@example.test';
select test.throws('not to a closed account', pg_temp.bad(:'fin', '{"email":"direct2@example.test","country":"US","canadian":"false"}'), '%is closed%');
update app.client set closed_at = null where email = 'direct2@example.test';

-- ---------------------------------------------------------------- credit
create function pg_temp.credit(p_staff uuid, p_inv uuid, p jsonb) returns text language sql as $$ select format('select app.door(%L, ''aal2'', ''staff_do'', ''invoice_credit'', %L)', p_staff, jsonb_build_object('id', p_inv, 'reason', 'Shorter talk') || p) $$;
select test.throws('Sales cannot credit', pg_temp.credit(:'sal', :'i1', '{"amount":"10"}'), '%Finance or an Admin%');
select test.throws('a credit needs its amount', pg_temp.credit(:'fin', :'i1', '{"amount":""}'), '%amount to take off%');
select test.throws('and its reason', pg_temp.credit(:'fin', :'i1', '{"amount":"10","reason":""}'), '%Write why%');
select test.throws('the whole invoice is a void', pg_temp.credit(:'fin', :'i1', '{"amount":"1250.50"}'), '%Void it instead%');
select app.door(:'fin', 'aal2', 'staff_do', 'invoice_record_payment', jsonb_build_object('invoice_id', :'i1', 'asset_code', 'usdc-base', 'amount', '1000', 'tx_hash', '0x' || repeat('a7', 32)));
select test.throws('no more than what is left to pay', pg_temp.credit(:'fin', :'i1', '{"amount":"400"}'), '%more than what is left%');
select test.lives('a credit in range', pg_temp.credit(:'fin', :'i1', '{"amount":"250.50","tell":"true"}'));
select test.ok('tax and total follow, the reason is on the paper', (select subtotal_cents = 100000 and tax_cents = 13000 and total_cents = 113000 and status = 'open' from app.invoice where id = :'i1') and app.invoice_doc(:'c1', null, :'i1') -> 'lines' -> 2 = jsonb_build_object('label', 'Credit: Shorter talk', 'cents', -25050));
select test.ok('the client gets one email with what is left', (select count(*) = 1 and bool_and(data ->> 'due_cents' = '13000' and data ->> 'reason' = 'Shorter talk' and data ->> 'pay_token' = :'t1') from app.email_job where code = 'invoice_credited' and to_address = 'direct1@example.test'));
select test.throws('a project invoice is lowered on its project', pg_temp.credit(:'fin', (select id from app.invoice where kind <> 'direct' limit 1), '{"amount":"1"}'), '%change on the project%');

-- ---------------------------------------------------------------- reminders, payment, books, refund
update app.invoice set due_on = current_date - 3 where id = :'i1';
select app.r2_jobs();
select test.ok('a reminder as for a project invoice, and the To do opens it', (select count(*) = 1 and bool_and(data ->> 'pay_token' = :'t1' and data ->> 'amount_cents' = '13000') from app.email_job where code = 'balance_overdue' and to_address = 'direct1@example.test')
  and (select url from app.todo where subject = 'invoice_overdue:' || :'i1') = '/staff/invoices?on=' || :'i1');
select app.door(:'fin', 'aal2', 'staff_do', 'invoice_record_payment', jsonb_build_object('invoice_id', :'i1', 'asset_code', 'usdc-base', 'amount', '130', 'tx_hash', '0x' || repeat('a8', 32)));
select test.ok('paid: a receipt goes out and the reminder To do closes', (select status from app.invoice where id = :'i1') = 'paid' and exists (select 1 from app.email_job where code = 'payment_receipt' and to_address = 'direct1@example.test' and data ->> 'pay_token' = :'t1') and not exists (select 1 from app.todo where subject = 'invoice_overdue:' || :'i1' and done_at is null));
select test.throws('a paid one takes no credit', pg_temp.credit(:'fin', :'i1', '{"amount":"1"}'), '%Refund the payment%');
select app.ledger_sweep(500);
select test.ok('the books have it once, with its tax (each payment rounds its own share of the tax to a cent)', (select sum(l.debit_cents - l.credit_cents) filter (where l.account_code = '1100') = 113000 and abs(sum(l.credit_cents - l.debit_cents) filter (where l.account_code = '2100') - 13000) <= 1 from app.journal j join app.journal_line l on l.journal_id = j.id where j.ref = :'n1'));
select id as y1 from app.payment where reference = :'n1' order by amount_cents limit 1 \gset
select test.lives('a refund is asked', format($$select app.door(%L, 'aal2', 'staff_do', 'refund_ask', '{"payment_id":"%s","amount":"130","reason":"One talk was cancelled","to_address":"0x%s"}')$$, :'fin', :'y1', repeat('e', 40)));
select id as r1 from app.refund_ask where payment_id = :'y1' \gset
select test.ok('it shows in Approvals with its invoice and its page', (select x ->> 'number' = :'n1' and x ->> 'client_name' = 'Ina Direct' and x ->> 'url' = '/staff/invoices?on=' || :'i1' from jsonb_array_elements(app.door(:'fin', 'aal2', 'staff_read', 'approvals', '{}') -> 'rows') x where x ->> 'id' = :'r1'));
select test.ok('the account cannot close while a refund is owed', app.client_delete_blocker(:'c1') like '%owe you a refund%');
select test.lives('and it is sent', format($$select app.door(%L, 'aal2', 'staff_do', 'refund_sent', '{"id":"%s","tx_hash":"0x%s"}')$$, :'fin', :'r1', repeat('b9', 32)));
select test.ok('the email about it has the number and the link', (select data ->> 'number' = :'n1' and data ->> 'pay_token' = :'t1' from app.email_job where code = 'refund_issued' and to_address = 'direct1@example.test'));
select test.ok('the desk shows one with its lines, payments and emails', (select o ->> 'number' = :'n1' and jsonb_array_length(o -> 'payments') = 3 and jsonb_array_length(o -> 'notices') >= 5 and o -> 'client' ->> 'email' = 'direct1@example.test' from (select app.door(:'adm', 'aal2', 'staff_read', 'invoices', jsonb_build_object('on', :'i1')) -> 'one' o) x));

-- ---------------------------------------------------------------- void, and a payment moved from a project invoice
select test.throws('a void needs its reason', format($$select app.door(%L, 'aal2', 'staff_do', 'invoice_void', '{"id":"%s"}')$$, :'fin', :'i2'), '%Write why%');
select test.lives('Finance voids it', format($$select app.door(%L, 'aal2', 'staff_do', 'invoice_void', '{"id":"%s","reason":"Wrong person"}')$$, :'fin', :'i2'));
select test.ok('a void one is not due, and its link says so', (select v ->> 'status' = 'void' from app.crypto_pay_view(encode(sha256((select pay_token from app.invoice where id = :'i2')::bytea), 'hex')) v) and app.client_owed((select client_id from app.invoice where id = :'i2')) = '[]');
select id as y3 from app.payment where reference = :'n1' and kind = 'manual' order by amount_cents desc limit 1 \gset
select test.lives('a payment moves to another direct invoice', format($$select app.door(%L, 'aal2', 'staff_do', 'payment_fix', '{"payment_id":"%s","what":"move","invoice":"%s","reason":"For the second invoice"}')$$, :'fin', :'y3', :'i3'));
select test.eq('and both follow', (select string_agg(status || ' ' || paid_cents, ', ' order by number) from app.invoice where id in (:'i1', :'i3')), 'open 0, open 100000');
select test.ok('help asked on the page reaches Finance without a project', (select (app.crypto_help(encode(sha256((select pay_token from app.invoice where id = :'i3')::bytea), 'hex'), '{"note":"I sent it twice"}', 'idtest') ->> 'ok')::boolean) );
select test.eq('with a To do that opens the invoice', (select url from app.todo where subject = 'payment_help:' || :'i3' and done_at is null), '/staff/invoices?on=' || :'i3');
