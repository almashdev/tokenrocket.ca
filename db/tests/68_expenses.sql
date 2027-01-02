-- 0163 expenses with receipts (ledger line expenses-receipts): staff add what they paid themselves and see only their own, somebody else says
-- yes, what is owed is marked paid back once, a repeated cost proposes its entry each month, and the books follow every step.
select test.suite('expenses');
select test.mk_staff('exadm', 'admin') as adm \gset
select test.mk_staff('exfin', 'finance') as fin \gset
select test.mk_staff('exfin2', 'finance') as fin2 \gset
select test.mk_staff('exsal', 'sales') as sal \gset
select test.mk_staff('exdel', 'delivery') as del \gset
update app.staff set owner = false where id in (:'adm', :'fin', :'fin2');
update app.setting set value = '"1.5"' where key = 'ledger.usd_cad';
create function pg_temp.file(p_n integer) returns jsonb language sql as $$ select jsonb_build_object('receipt_path', 'expenses/' || lpad(p_n::text, 8, '0') || '-0000-4000-8000-0000000000e1.pdf', 'receipt_name', 'bill.pdf', 'receipt_type', 'application/pdf', 'receipt_sha256', encode(sha256(p_n::text::bytea), 'hex')) $$;
create function pg_temp.base(p jsonb) returns jsonb language sql as $$ select jsonb_build_object('spent_on', (now() at time zone 'America/Toronto')::date, 'supplier', 'Example Tools', 'what', 'A design app', 'account', '6000', 'currency', 'cad', 'amount', '113', 'tax', '13') || p $$;
create function pg_temp.go(p_staff uuid, p_name text, p jsonb) returns jsonb language sql as $$ select app.door(p_staff, 'aal2', 'staff_do', p_name, p) $$;
create function pg_temp.q(p_staff uuid, p_name text, p jsonb) returns text language sql as $$ select format('select pg_temp.go(%L, %L, %L)', p_staff, p_name, p) $$;
create function pg_temp.desk(p_staff uuid, p jsonb default '{}') returns jsonb language sql as $$ select app.door(p_staff, 'aal2', 'staff_read', 'expenses', p) $$;
create function pg_temp.books(p_id uuid) returns text language sql as $$ select coalesce(string_agg(a || '=' || c, ' ' order by a), '') from (select l.account_code a, sum(l.debit_cents - l.credit_cents) c from app.journal j join app.journal_line l on l.journal_id = j.id
  where j.source_key in ('exp:' || p_id, 'expback:' || p_id, 'unexp:' || p_id) group by 1 having sum(l.debit_cents - l.credit_cents) <> 0) x $$;

-- ---------------------------------------------------------------- what is refused when one is added
select test.throws('who was paid', pg_temp.q(:'fin', 'expense_add', pg_temp.base('{"payer":"bank","supplier":""}')), '%who was paid%');
select test.throws('what for', pg_temp.q(:'fin', 'expense_add', pg_temp.base('{"payer":"bank","what":""}')), '%what it was for%');
select test.throws('USD or CAD', pg_temp.q(:'fin', 'expense_add', pg_temp.base('{"payer":"bank","currency":"eur"}')), '%USD or CAD%');
select test.throws('an amount', pg_temp.q(:'fin', 'expense_add', pg_temp.base('{"payer":"bank","amount":"0"}')), '%Enter the amount%');
select test.throws('HST below the amount', pg_temp.q(:'fin', 'expense_add', pg_temp.base('{"payer":"bank","tax":"113"}')), '%HST is part%');
select test.throws('HST that is a number', pg_temp.q(:'fin', 'expense_add', pg_temp.base('{"payer":"bank","tax":"some"}')), '%HST is part%');
select test.throws('a kind of cost, and only that', pg_temp.q(:'fin', 'expense_add', pg_temp.base('{"payer":"bank","account":"1010"}')), '%what kind of cost%');
select test.throws('a project that exists', pg_temp.q(:'fin', 'expense_add', pg_temp.base('{"payer":"bank","project":"TR-000000"}')), '%no project with that number%');
select test.throws('no day ahead', pg_temp.q(:'fin', 'expense_add', pg_temp.base(jsonb_build_object('payer', 'bank', 'spent_on', (now() at time zone 'America/Toronto')::date + 1))), '%day it was paid%');
select test.throws('a payer who is on the team', pg_temp.q(:'fin', 'expense_add', pg_temp.base('{"payer":"nobody"}')), '%who paid it%');
select test.throws('Sales do not add what the company paid', pg_temp.q(:'sal', 'expense_add', pg_temp.base('{"payer":"bank"}')), '%what you paid yourself%');
select test.throws('nor for a colleague', pg_temp.q(:'sal', 'expense_add', pg_temp.base(jsonb_build_object('payer', :'del'))), '%what you paid yourself%');
select test.throws('what you paid yourself needs its receipt', pg_temp.q(:'sal', 'expense_add', pg_temp.base('{}')), '%Add the receipt%');
select test.throws('a file elsewhere in the store is no receipt', pg_temp.q(:'sal', 'expense_add', pg_temp.base(pg_temp.file(1) || '{"receipt_path":"sign/2026/12/00000000-0000-4000-8000-00000000c00e.pdf"}')), '%receipt could not be read%');
select test.eq('nothing was written', (select count(*) from app.expense), 0::bigint);

-- ---------------------------------------------------------------- staff add, see only their own
select pg_temp.go(:'sal', 'expense_add', pg_temp.base(pg_temp.file(1))) ->> 'id' as s1 \gset
select pg_temp.go(:'del', 'expense_add', pg_temp.base(pg_temp.file(2) || '{"amount":"20","tax":"","currency":"usd"}')) ->> 'id' as d1 \gset
select test.throws('one file is one receipt', pg_temp.q(:'del', 'expense_add', pg_temp.base(pg_temp.file(1))), '%');
select test.ok('it waits, for one To do of Finance', (select status = 'waiting' and payer_id = :'sal' from app.expense where id = :'s1') and (select count(*) from app.todo where subject = 'expense_waiting' and role = 'finance' and done_at is null) = 1);
select test.ok('Sales see their own only, and no list of people', (select jsonb_array_length(d -> 'rows') = 1 and d -> 'rows' -> 0 ->> 'id' = :'s1' and not (d ->> 'all')::boolean and d -> 'people' = '[]' and d -> 'repeats' = '[]' from pg_temp.desk(:'sal') d));
select test.ok('not even by its id', jsonb_array_length(pg_temp.desk(:'sal', jsonb_build_object('on', :'d1')) -> 'rows') = 1 and app.door(:'sal', 'aal2', 'staff_read', 'expense_receipt', jsonb_build_object('id', :'d1')) is null);
select test.ok('the owner of the receipt and Finance open it', app.door(:'sal', 'aal2', 'staff_read', 'expense_receipt', jsonb_build_object('id', :'s1')) ->> 'path' like 'expenses/%' and app.door(:'fin', 'aal2', 'staff_read', 'expense_receipt', jsonb_build_object('id', :'s1')) ->> 'name' = 'bill.pdf');
select test.ok('Finance see all', jsonb_array_length(pg_temp.desk(:'fin') -> 'rows') = 2 and (pg_temp.desk(:'fin') ->> 'waiting') = '2');
select app.ledger_sweep(500);
select test.eq('what waits is not in the books', pg_temp.books(:'s1'), '');

-- ---------------------------------------------------------------- yes or no
select test.throws('Sales do not decide', pg_temp.q(:'sal', 'expense_decide', jsonb_build_object('id', :'s1', 'approve', true)), '%Finance or an Admin%');
select test.throws('a no needs its reason', pg_temp.q(:'fin', 'expense_decide', jsonb_build_object('id', :'d1', 'approve', false)), '%Write why not%');
select test.throws('no pay back before a yes', pg_temp.q(:'fin', 'expense_paid_back', jsonb_build_object('id', :'s1', 'from', 'bank')), '%yes to the expense first%');
update app.manual_payment_limit set max_cents = 11299 where role = 'finance';
select test.throws('the money limit of the role holds', pg_temp.q(:'fin', 'expense_decide', jsonb_build_object('id', :'s1', 'approve', true)), '%can record up to%');
update app.manual_payment_limit set max_cents = 2500000 where role = 'finance';
select test.lives('Finance say no', pg_temp.q(:'fin', 'expense_decide', jsonb_build_object('id', :'d1', 'approve', false, 'reason', 'Not for work')));
select test.ok('the person gets an alert with the reason, on its row', exists (select 1 from app.alert where staff_id = :'del' and code = 'expense_answered' and body = 'Not for work' and url = '/staff/expenses?on=' || :'d1'));
select test.lives('Finance say yes and correct the kind', pg_temp.q(:'fin', 'expense_decide', jsonb_build_object('id', :'s1', 'approve', true, 'account', '6400')));
select test.throws('once', pg_temp.q(:'fin', 'expense_decide', jsonb_build_object('id', :'s1', 'approve', true)), '%does not wait%');
select test.ok('the To do closes, the audit log has what changed', not exists (select 1 from app.todo where subject = 'expense_waiting' and done_at is null) and exists (select 1 from app.audit_log where action = 'expense_ok' and subject = :'s1' and detail -> 'was' ->> 'account' = '6000' and detail -> 'now' ->> 'account_code' = '6400'));
select app.ledger_sweep(500);
select test.eq('the books: the cost, its HST, and what the person is owed', pg_temp.books(:'s1'), '1300=1300 2300=-11300 6400=10000');
select test.ok('the person sees what they are owed', (select o ->> 'cents' = '11300' and o ->> 'currency' = 'cad' from jsonb_array_elements(pg_temp.desk(:'sal') -> 'owed') o));
-- Finance's own
select pg_temp.go(:'fin', 'expense_add', pg_temp.base(pg_temp.file(3) || '{"amount":"10","tax":"","currency":"usd"}')) ->> 'id' as f1 \gset
select test.eq('what Finance paid themselves waits too', (select status from app.expense where id = :'f1'), 'waiting');
select test.throws('and not for their own yes', pg_temp.q(:'fin', 'expense_decide', jsonb_build_object('id', :'f1', 'approve', true)), '%Somebody else%');
select test.lives('a colleague says yes', pg_temp.q(:'fin2', 'expense_decide', jsonb_build_object('id', :'f1', 'approve', true)));
select test.throws('nor do they record their own pay back', pg_temp.q(:'fin', 'expense_paid_back', jsonb_build_object('id', :'f1', 'from', 'bank')), '%Somebody else%');
select test.ok('two currencies are never added', (select count(*) from jsonb_array_elements(pg_temp.desk(:'fin') -> 'owed') o) = 2);

-- ---------------------------------------------------------------- paid back, once
select test.throws('Sales do not record it', pg_temp.q(:'sal', 'expense_paid_back', jsonb_build_object('id', :'s1', 'from', 'bank')), '%Finance or an Admin%');
select test.throws('from the bank or in crypto', pg_temp.q(:'fin', 'expense_paid_back', jsonb_build_object('id', :'s1')), '%from the bank or in crypto%');
select test.throws('not before the expense', pg_temp.q(:'fin', 'expense_paid_back', jsonb_build_object('id', :'s1', 'from', 'bank', 'paid_on', (now() at time zone 'America/Toronto')::date - 9)), '%day it was paid back%');
select test.lives('recorded', pg_temp.q(:'fin', 'expense_paid_back', jsonb_build_object('id', :'s1', 'from', 'bank', 'note', 'Transfer 12')));
select test.throws('once', pg_temp.q(:'fin', 'expense_paid_back', jsonb_build_object('id', :'s1', 'from', 'bank')), '%paid back already%');
select app.ledger_sweep(500);
select test.eq('the books: nothing is owed, the bank paid, the cost counts once', pg_temp.books(:'s1'), '1010=-11300 1300=1300 6400=10000');
select test.eq('and nothing is owed to them on the page', pg_temp.desk(:'sal') -> 'owed', '[]'::jsonb);

-- ---------------------------------------------------------------- what the company paid, and a void
select pg_temp.go(:'fin', 'expense_add', pg_temp.base('{"payer":"crypto","currency":"usd","amount":"100","tax":"","account":"6200"}')) ->> 'id' as c1 \gset
select test.ok('Finance''s entry stands at once, a receipt can follow', (select status = 'ok' and decided_by = :'fin' and payer_id is null from app.expense where id = :'c1'));
select test.throws('nobody is owed for it', pg_temp.q(:'fin', 'expense_paid_back', jsonb_build_object('id', :'c1', 'from', 'bank')), '%Nobody on the team%');
select test.throws('a stranger adds no receipt', pg_temp.q(:'sal', 'expense_receipt_add', jsonb_build_object('id', :'c1') || pg_temp.file(5)), '%not found%');
select test.throws('a receipt needs a file', pg_temp.q(:'fin', 'expense_receipt_add', jsonb_build_object('id', :'c1')), '%Add the receipt%');
select test.lives('the receipt', pg_temp.q(:'fin', 'expense_receipt_add', jsonb_build_object('id', :'c1') || pg_temp.file(5)));
select test.throws('is never replaced', pg_temp.q(:'fin', 'expense_receipt_add', jsonb_build_object('id', :'c1') || pg_temp.file(6)), '%has its receipt already%');
select app.ledger_sweep(500);
select test.eq('USD enters the books in CAD', pg_temp.books(:'c1'), '1100=-15000 6200=15000');
update app.setting set value = '"1.6"' where key = 'ledger.usd_cad';
select test.throws('a void needs its reason', pg_temp.q(:'fin', 'expense_void', jsonb_build_object('id', :'c1')), '%Write why%');
select test.throws('Sales do not void an approved one', pg_temp.q(:'sal', 'expense_void', jsonb_build_object('id', :'s1', 'reason', 'Mine')), '%Ask them to void%');
select test.throws('nor one that is not theirs', pg_temp.q(:'sal', 'expense_void', jsonb_build_object('id', :'c1', 'reason', 'Mine')), '%not found%');
select test.lives('Finance void it', pg_temp.q(:'fin', 'expense_void', jsonb_build_object('id', :'c1', 'reason', 'Entered twice')));
select test.lives('and one that was paid back', pg_temp.q(:'adm', 'expense_void', jsonb_build_object('id', :'s1', 'reason', 'A private bill')));
select app.ledger_sweep(500);
select test.ok('the books take both back at the value they were booked; for the one paid back, the money is still out and the person owes it', pg_temp.books(:'c1') = '' and pg_temp.books(:'s1') = '1010=-11300 2300=11300' and (select count(*) from app.journal where source_key = 'unexp:' || :'c1' and kind = 'expense_void') = 1);
select test.throws('once', pg_temp.q(:'fin', 'expense_void', jsonb_build_object('id', :'c1', 'reason', 'Again')), '%closed already%');
select test.ok('the rows stay, with who and why', (select count(*) from app.expense where status = 'void' and voided_by is not null and void_reason is not null) = 2);
select pg_temp.go(:'sal', 'expense_add', pg_temp.base(pg_temp.file(7))) ->> 'id' as s2 \gset
select test.ok('the same press twice is one expense', (pg_temp.go(:'sal', 'expense_add', pg_temp.base(pg_temp.file(7))) ->> 'note') ~ 'pressed twice' and (select count(*) from app.expense where receipt_sha256 = encode(sha256('7'), 'hex')) = 1);
select test.lives('a person takes back their own while it waits', pg_temp.q(:'sal', 'expense_void', jsonb_build_object('id', :'s2', 'reason', 'Wrong bill')));

-- ---------------------------------------------------------------- repeated costs
select test.throws('Sales set up none', pg_temp.q(:'sal', 'expense_recurring_add', pg_temp.base('{"from":"bank","day":"1"}')), '%Finance or an Admin%');
select test.throws('a day from 1 to 28', pg_temp.q(:'fin', 'expense_recurring_add', pg_temp.base('{"from":"bank","day":"31"}')), '%1 to 28%');
select test.throws('from where', pg_temp.q(:'fin', 'expense_recurring_add', pg_temp.base('{"day":"1"}')), '%from the bank or in crypto%');
select pg_temp.go(:'fin', 'expense_recurring_add', pg_temp.base('{"from":"bank","day":"5"}')) ->> 'id' as r1 \gset
select pg_temp.go(:'fin', 'expense_recurring_add', pg_temp.base('{"from":"bank","day":"20","supplier":"Second Tools"}')) ->> 'id' as r2 \gset
update app.expense_recurring set created_at = '2031-01-10 12:00-05' where id in (:'r1', :'r2');
select test.eq('nothing before its day', app.expense_month('2031-01-19'), 0);
select test.eq('proposed on its day', app.expense_month('2031-01-20'), 1);
select test.eq('once a month', app.expense_month('2031-01-25'), 0);
select test.eq('a site that was down catches up', app.expense_month('2031-03-06'), 3);
select test.ok('each waits with its month', (select count(*) from app.expense where recurring_id = :'r1' and status = 'waiting') = 2 and (select string_agg(month::text || ' ' || spent_on::text, ', ' order by month) from app.expense where recurring_id = :'r1') = '2031-02-01 2031-02-05, 2031-03-01 2031-03-05');
select test.ok('one To do a month', (select count(*) from app.todo where subject like 'expense_month:2031-%' and done_at is null and role = 'finance') = (select count(distinct month) from app.expense where recurring_id is not null and month > current_date - 400));
select id as p1 from app.expense where recurring_id = :'r1' and month = '2031-03-01' \gset
select test.throws('Sales add no receipt to a repeated cost', pg_temp.q(:'sal', 'expense_receipt_add', jsonb_build_object('id', :'p1') || pg_temp.file(8)), '%not found%');
select test.throws('nor void it', pg_temp.q(:'sal', 'expense_void', jsonb_build_object('id', :'p1', 'reason', 'No')), '%not found%');
select test.lives('a yes with the amount of this month''s bill', pg_temp.q(:'fin', 'expense_decide', jsonb_build_object('id', :'p1', 'approve', true, 'amount', '226', 'tax', '26')));
select test.eq('the bill counts, the next month keeps the usual amount', (select amount_cents || ' ' || tax_cents || ' ' || (select amount_cents from app.expense_recurring where id = :'r1') from app.expense where id = :'p1'), '22600 2600 11300');
select test.ok('the month''s To do closes with its last answer', not exists (select 1 from app.todo where subject = 'expense_month:2031-03' and done_at is null));
select app.expense_month('2031-03-21');
select test.eq('a later cost of the month opens the same one', (select count(*) || ' ' || count(*) filter (where done_at is null) from app.todo where subject = 'expense_month:2031-03'), '1 1');
select test.lives('stopped', pg_temp.q(:'fin', 'expense_recurring_stop', jsonb_build_object('id', :'r1')));
select test.throws('once', pg_temp.q(:'fin', 'expense_recurring_stop', jsonb_build_object('id', :'r1')), '%stopped already%');
select test.ok('and it proposes nothing more', app.expense_month('2031-04-28') = 1 and not exists (select 1 from app.expense where recurring_id = :'r1' and month = '2031-04-01'));
-- these days are ahead of the books: taken out of the way of the next tests
update app.expense set status = 'void', void_reason = 'Test', voided_by = :'fin', voided_at = now() where recurring_id is not null;
