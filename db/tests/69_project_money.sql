-- 0163 money made and cost for each project and month (ledger line finance-overview-reports): every amount once, also after a refund, a credit,
-- a void and a payment that moved; currencies apart.
select test.suite('project_money');
select test.mk_staff('pmadm', 'admin') as adm \gset
select test.mk_staff('pmfin', 'finance') as fin \gset
select test.mk_staff('pmsal', 'sales') as sal \gset
create function pg_temp.proj(p_no text, p_mail text) returns uuid language plpgsql as $$
declare v uuid; s uuid := (select id from app.staff where email like 'pmadm%'); begin
  insert into app.lead (form, name, email, project_name, country) values ('contact', 'Money Client', p_mail, p_no, 'CA');
  insert into app.enquiry (number, lead_id, project_name, token_hash, assignee_id) select p_no, id, 'Project ' || p_no, md5(p_no) || md5(p_no), s from app.lead where email = p_mail returning id into v;
  perform app.door(s, 'aal2', 'staff_do', 'proposal_save', jsonb_build_object('enquiry_id', v, 'canadian', true, 'lines', '[{"name":"Launch","amount":"1000"}]'::jsonb));
  perform app.door(s, 'aal2', 'staff_do', 'proposal_send', jsonb_build_object('id', (select id from app.proposal where enquiry_id = v), 'token', 'tokentokentokentoken' || p_no, 'token_sha256', md5(p_no || 'l') || md5(p_no)));
  v := (app.proposal_accept(md5(p_no || 'l') || md5(p_no), '{"terms":true}') ->> 'project_id')::uuid;
  update app.project set status = 'signed', signed_at = now() where id = v; return v; end $$;
create function pg_temp.pay(p_inv uuid, p_amount numeric, p_tx text) returns uuid language plpgsql as $$
begin perform app.door((select id from app.staff where email like 'pmfin%'), 'aal2', 'staff_do', 'invoice_record_payment', jsonb_build_object('invoice_id', p_inv, 'asset_code', 'usdc-base', 'amount', p_amount, 'tx_hash', '0x' || md5(p_tx) || md5(p_tx || 'x')));
  return (select id from app.payment where tx_hash = '0x' || md5(p_tx) || md5(p_tx || 'x') and kind = 'manual'); end $$;
-- one project's line: received, refunded, tax, made, cost, left
create function pg_temp.line(p_no text, p jsonb default '{}') returns text language sql as $$
  select string_agg(concat_ws(' ', x ->> 'currency', x ->> 'received_cents', x ->> 'refunded_cents', x ->> 'tax_cents', x ->> 'made_cents', x ->> 'cost_cents', x ->> 'left_cents'), ', ' order by x ->> 'currency')
    from jsonb_array_elements(app.door((select id from app.staff where email like 'pmfin%'), 'aal2', 'staff_read', 'project_money', p) -> 'projects') x where coalesce(x ->> 'number', x ->> 'name') = p_no $$;
create function pg_temp.sums(p_part text, p_key text) returns bigint language sql as $$ select coalesce(sum((x ->> p_key)::bigint), 0)::bigint from jsonb_array_elements(app.door((select id from app.staff where email like 'pmfin%'), 'aal2', 'staff_read', 'project_money', '{}') -> p_part) x where x ->> 'currency' = 'cad' $$;

select test.throws('Sales do not read it', format($$select app.door(%L, 'aal2', 'staff_read', 'project_money', '{}')$$, :'sal'), '%Finance or an Admin%');
select test.throws('months in order', format($$select app.door(%L, 'aal2', 'staff_read', 'project_money', '{"from":"2026-05","to":"2026-01"}')$$, :'fin'), '%first and a last month%');
select test.throws('months that are months', format($$select app.door(%L, 'aal2', 'staff_read', 'project_money', '{"from":"soon"}')$$, :'fin'), '%first and a last month%');
select test.throws('at most three years', format($$select app.door(%L, 'aal2', 'staff_read', 'project_money', '{"from":"2020-01","to":"2026-01"}')$$, :'fin'), '%first and a last month%');

select pg_temp.proj('TR-9691', 'pm1@example.test') as p1 \gset
select pg_temp.proj('TR-9692', 'pm2@example.test') as p2 \gset
select app.invoice_add(:'p1', 'other', 'One', 100000) as i1 \gset
select app.invoice_add(:'p2', 'other', 'Two', 100000) as i2 \gset
select test.eq('an invoice nobody paid is no money', pg_temp.line('TR-9691'), null);
select pg_temp.pay(:'i1', 333.33, 'pm-a') as a \gset
select pg_temp.pay(:'i1', 796.67, 'pm-b') as b \gset
select test.eq('two payments of one invoice: the HST comes off to the cent', pg_temp.line('TR-9691'), 'cad 113000 0 13000 100000 0 100000');
-- a cost, and the pay back of it
select app.door(:'adm', 'aal2', 'staff_do', 'expense_add', jsonb_build_object('spent_on', (now() at time zone 'America/Toronto')::date, 'supplier', 'A creator', 'what', 'Video', 'account', '6200', 'currency', 'cad', 'amount', '226', 'tax', '26', 'project', 'TR-9691', 'payer', :'sal')) ->> 'id' as e1 \gset
select test.eq('a cost counts without its HST', pg_temp.line('TR-9691'), 'cad 113000 0 13000 100000 20000 80000');
select app.door(:'adm', 'aal2', 'staff_do', 'expense_paid_back', jsonb_build_object('id', :'e1', 'from', 'bank'));
select test.eq('the money the person gets back is no second cost', pg_temp.line('TR-9691'), 'cad 113000 0 13000 100000 20000 80000');
select app.door(:'adm', 'aal2', 'staff_do', 'expense_add', jsonb_build_object('spent_on', (now() at time zone 'America/Toronto')::date, 'supplier', 'A creator', 'what', 'Video', 'account', '6200', 'currency', 'usd', 'amount', '50', 'project', 'TR-9691', 'payer', 'bank'));
select test.eq('two currencies are two lines', pg_temp.line('TR-9691'), 'cad 113000 0 13000 100000 20000 80000, usd 0 0 0 0 5000 -5000');
-- a refund
select app.door(:'fin', 'aal2', 'staff_do', 'refund_ask', jsonb_build_object('payment_id', :'b', 'amount', '113', 'reason', 'A part was dropped', 'to_address', '0x' || repeat('e', 40)));
select test.eq('a refund that waits changes nothing', split_part(pg_temp.line('TR-9691'), ',', 1), 'cad 113000 0 13000 100000 20000 80000');
update app.refund_ask set status = 'approved' where payment_id = :'b' and status = 'waiting';
select app.door(:'fin', 'aal2', 'staff_do', 'refund_sent', jsonb_build_object('id', (select id from app.refund_ask where payment_id = :'b'), 'tx_hash', '0x' || repeat('c4', 32)));
select test.eq('sent, it comes off once', split_part(pg_temp.line('TR-9691'), ',', 1), 'cad 113000 11300 11700 90000 20000 70000');
-- moved, split and voided
select app.door(:'fin', 'aal2', 'staff_do', 'payment_fix', jsonb_build_object('payment_id', :'a', 'what', 'move', 'invoice', (select number from app.invoice where id = :'i2'), 'reason', 'Wrong project'));
select test.eq('a moved payment leaves the first project', split_part(pg_temp.line('TR-9691'), ',', 1), 'cad 79667 11300 7865 60502 20000 40502');
select test.eq('and is in the other, once', pg_temp.line('TR-9692'), 'cad 33333 0 3835 29498 0 29498');
select id as a2 from app.payment where from_id = :'a' \gset
select app.invoice_add(:'p2', 'other', 'Three', 10000) as i3 \gset
select app.door(:'fin', 'aal2', 'staff_do', 'payment_fix', jsonb_build_object('payment_id', :'a2', 'what', 'split', 'invoice', (select number from app.invoice where id = :'i3'), 'amount', '100', 'reason', 'Two invoices'));
select test.eq('a split is the same money', (select x ->> 'received_cents' from jsonb_array_elements(app.door(:'fin', 'aal2', 'staff_read', 'project_money', '{}') -> 'projects') x where x ->> 'number' = 'TR-9692'), '33333');
select app.door(:'fin', 'aal2', 'staff_do', 'payment_fix', jsonb_build_object('payment_id', y.id, 'what', 'void', 'reason', 'Never arrived')) from (select id from app.payment where from_id = :'a2' and part = 2) y;
select app.door(:'fin', 'aal2', 'staff_do', 'payment_fix', jsonb_build_object('payment_id', y.id, 'what', 'void', 'reason', 'Never arrived')) from (select id from app.payment where from_id = :'a2' and kind = 'manual') y;
select test.eq('all voided, nothing is left of it', pg_temp.line('TR-9692'), null);
-- a credit on an invoice without a project
select app.door(:'fin', 'aal2', 'staff_do', 'invoice_direct', '{"name":"Direct Money","email":"pm3@example.test","country":"CA","canadian":"true","currency":"cad","label":"A talk","line_1":"Talk","amount_1":"200"}') ->> 'id' as x1 \gset
select coalesce(pg_temp.line('Invoices without a project'), 'cad 0 0 0 0 0 0') as before \gset
select split_part(:'before', ' ', 5)::bigint as made0 \gset
select app.door(:'fin', 'aal2', 'staff_do', 'invoice_credit', jsonb_build_object('id', :'x1', 'amount', '100', 'reason', 'Half the time'));
select pg_temp.pay(:'x1', 113, 'pm-x');
select test.eq('a credit is no cost and no refund: what was paid counts', split_part(pg_temp.line('Invoices without a project'), ' ', 5)::bigint - :made0, 10000::bigint);
-- a void expense, and the months
select app.door(:'adm', 'aal2', 'staff_do', 'expense_void', jsonb_build_object('id', :'e1', 'reason', 'Entered twice'));
select test.ok('a void expense is no cost', split_part(pg_temp.line('TR-9691'), ',', 1) like 'cad % 0 60502');
select test.ok('projects, months and lines all add up to the total', pg_temp.sums('projects', 'made_cents') = pg_temp.sums('totals', 'made_cents') and pg_temp.sums('months', 'made_cents') = pg_temp.sums('totals', 'made_cents') and pg_temp.sums('rows', 'left_cents') = pg_temp.sums('totals', 'left_cents') and pg_temp.sums('months', 'cost_cents') = pg_temp.sums('totals', 'cost_cents'));
select test.eq('and the money received is the money of the payments that stand', pg_temp.sums('totals', 'received_cents'), (select sum(amount_cents)::bigint from app.payment where kind in ('crypto', 'manual') and currency = 'cad' and created_at > date_trunc('month', now() at time zone 'America/Toronto') at time zone 'America/Toronto' - interval '5 months'));
update app.payment set created_at = (date_trunc('month', now() at time zone 'America/Toronto') - interval '1 minute') at time zone 'America/Toronto' where id = :'b';
select test.eq('the last minute of a month in Toronto is in that month', (select x ->> 'received_cents' from jsonb_array_elements(app.door(:'fin', 'aal2', 'staff_read', 'project_money', '{}') -> 'rows') x where x ->> 'number' = 'TR-9691' and x ->> 'currency' = 'cad' and x ->> 'month' = to_char((now() at time zone 'America/Toronto') - interval '1 month', 'YYYY-MM')), '79667');
select test.ok('a refund stays in the month it was sent', (select x ->> 'refunded_cents' = '11300' and x ->> 'received_cents' = '0' from jsonb_array_elements(app.door(:'fin', 'aal2', 'staff_read', 'project_money', '{}') -> 'rows') x where x ->> 'number' = 'TR-9691' and x ->> 'currency' = 'cad' and x ->> 'month' = to_char(now() at time zone 'America/Toronto', 'YYYY-MM')));
