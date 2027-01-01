-- 0077 REQ-028: quick find follows each list's role rules; a section of settings saves together or not at all; the card
-- accounts are off and the books still balance; late projects are listed; the money desk counts unmatched transfers.
select test.suite('portal ease');
select test.mk_staff('pe_adm', 'admin') as adm \gset
select test.mk_staff('pe_sa', 'sales') as sa \gset
select test.mk_staff('pe_sb', 'sales') as sb \gset
select test.mk_staff('pe_del', 'delivery') as del \gset
select test.mk_staff('pe_fin', 'finance') as fin \gset
create function pg_temp.found(p_staff uuid, p_q text) returns text language sql as $$
  select coalesce(string_agg(g ->> 'key' || '=' || jsonb_array_length(g -> 'rows'), ' ' order by g ->> 'key'), 'none') from jsonb_array_elements(app.door(p_staff, 'aal2', 'staff_read', 'find', jsonb_build_object('q', p_q)) -> 'groups') g $$;
insert into app.lead (id, form, name, email, project_name, owner_id) values
  (test.id('pe:l1'), 'contact', 'Wren Quill', 'pe-wren@example.test', 'Zephyrine', :'sa'), (test.id('pe:l2'), 'contact', 'Otto Quill', 'pe-otto@example.test', 'Zephyrine two', null);
insert into app.enquiry (id, number, lead_id, project_name, token_hash, assignee_id) values (test.id('pe:e1'), 'TR-9811', test.id('pe:l1'), 'Zephyrine', repeat('b', 63) || '1', :'sa');

select test.eq('an Admin finds both leads and the enquiry', pg_temp.found(:'adm', 'zephyrine'), 'enquiries=1 leads=2');
select test.eq('Sales find their own lead and the open pool', pg_temp.found(:'sa', 'zephyrine'), 'enquiries=1 leads=2');
select test.eq('Sales do not find a lead a colleague holds', pg_temp.found(:'sb', 'zephyrine'), 'enquiries=1 leads=1');
select test.eq('Delivery find no leads', pg_temp.found(:'del', 'zephyrine'), 'enquiries=1');
select test.eq('Sales find a lead by email when it is theirs', pg_temp.found(:'sa', 'pe-wren@'), 'leads=1');
select test.eq('and not by the hidden email of a pool lead', pg_temp.found(:'sa', 'pe-otto@'), 'none');
select test.eq('one letter finds nothing', pg_temp.found(:'adm', 'z'), 'none');
select test.eq('a percent sign is a letter, not a wildcard', pg_temp.found(:'adm', '%%'), 'none');

-- the enquiry becomes a project with an invoice
select app.door(:'adm', 'aal2', 'staff_do', 'proposal_save', jsonb_build_object('enquiry_id', test.id('pe:e1'), 'lines', jsonb_build_array(jsonb_build_object('name', 'Launch', 'amount', '1000')), 'milestones', jsonb_build_array(jsonb_build_object('title', 'Strategy', 'week', 1))));
select app.door(:'adm', 'aal2', 'staff_do', 'proposal_send', jsonb_build_object('id', (select id from app.proposal where enquiry_id = test.id('pe:e1')), 'token', 'tokentokentokentokenpe01', 'token_sha256', repeat('9', 60) || 'ae01'));
select app.proposal_accept(repeat('9', 60) || 'ae01', '{"terms":true}');
select id as proj from app.project where enquiry_id = test.id('pe:e1') \gset
select app.invoice_add(:'proj', 'other', 'Portal extra', 20000) as inv \gset
select number as invno from app.invoice where id = :'inv' \gset
select test.eq('Finance find the project and not the enquiry again', pg_temp.found(:'fin', 'TR-9811') like '%projects=1%' and pg_temp.found(:'fin', 'TR-9811') not like '%enquiries%', true);
select test.eq('Finance find an invoice by number', pg_temp.found(:'fin', :'invno') like '%invoices=1%', true);
select test.eq('Sales do not search invoices', pg_temp.found(:'sa', :'invno') like '%invoices%', false);
select test.eq('only an Admin finds client accounts', array[pg_temp.found(:'adm', 'Wren Quill') like '%clients=1%', pg_temp.found(:'fin', 'Wren Quill') like '%clients%'], array[true, false]);

-- late projects
update app.project set status = 'signed', signed_at = now() where id = :'proj';
update app.project set status = 'deposit_paid' where id = :'proj';
update app.project set status = 'live' where id = :'proj';
update app.milestone set due_on = (now() at time zone 'America/Toronto')::date - 3, done_at = null, status = 'open' where project_id = :'proj';
select test.ok('a project with a milestone past its date is on the late list', app.door(:'del', 'aal2', 'staff_read', 'projects', '{"status":"late"}') -> 'rows' @> jsonb_build_array(jsonb_build_object('id', :'proj')));
update app.milestone set done_at = now(), status = 'done' where project_id = :'proj';
select test.ok('and off it once the milestone is done', not app.door(:'del', 'aal2', 'staff_read', 'projects', '{"status":"late"}') -> 'rows' @> jsonb_build_array(jsonb_build_object('id', :'proj')));

-- the money desk and the payments page agree
create temp table pe_n as select (app.door(:'fin', 'aal2', 'staff_read', 'money') ->> 'transfers_to_match')::int as n;
insert into app.crypto_transfer (chain, asset_code, tx_hash, to_address, amount_units, status, match, at) values
  ('bitcoin', 'btc-bitcoin', repeat('a7', 32), 'bc1qexampleexampleexampleexampleexampleex', 1000, 'confirmed', 'none', now());
select test.eq('a confirmed transfer with no invoice waits on the money desk', (app.door(:'fin', 'aal2', 'staff_read', 'money') ->> 'transfers_to_match')::int, (select n + 1 from pe_n));
select test.eq('the same number as the payments page lists', (app.door(:'fin', 'aal2', 'staff_read', 'money') ->> 'transfers_to_match')::int, jsonb_array_length(app.door(:'fin', 'aal2', 'staff_read', 'payments', '{}') -> 'unmatched'));

-- a section of settings
select test.eq('two settings change in one save, the third is the same', app.door(:'adm', 'aal2', 'admin_do', 'settings_save', '{"values":{"leads.claim_minutes":77,"intent.hot_at":61,"brand.name":"TokenRocket"}}') ->> 'changed', '2');
select test.eq('each change has its own audit line', (select count(*) from app.audit_log where action = 'setting_set' and subject in ('leads.claim_minutes', 'intent.hot_at', 'brand.name') and actor = :'adm'), 2::bigint);
select test.throws('one bad value stops the save and names the setting', format($$select app.door(%L, 'aal2', 'admin_do', 'settings_save', '{"values":{"intent.hot_at":62,"leads.claim_minutes":"soon"}}')$$, :'adm'), 'Minutes a claim holds%wrong kind%');
select test.eq('and nothing of it is kept', app.setting_int('intent.hot_at', 0), 61);
select test.lives('the prize and the switch save together', format($$select app.door(%L, 'aal2', 'admin_do', 'settings_save', '{"values":{"game.on":true,"game.prize":"A free review"}}')$$, :'adm'));
select test.lives('and go off together', format($$select app.door(%L, 'aal2', 'admin_do', 'settings_save', '{"values":{"game.on":false,"game.prize":""}}')$$, :'adm'));
select test.throws('Sales cannot save settings', format($$select app.door(%L, 'aal2', 'admin_do', 'settings_save', '{"values":{}}')$$, :'sa'), '%administrators%');

-- the books without cards
select test.ok('no view names a card processor or a dispute', not exists (select 1 from unnest(array['tb', 'pl', 'bs', 'journal']) v where app.door(:'fin', 'aal2', 'staff_read', 'accounting', jsonb_build_object('view', v))::text ~* 'stripe|dispute|chargeback|card pay'));
select test.throws('a manual entry cannot use a switched off account', format($$select app.door(%L, 'aal2', 'staff_do', 'ledger_entry', '{"memo":"Test","account_1":"1000","debit_1":"5","account_2":"4000","credit_2":"5"}')$$, :'fin'), '%choose an account%');
select app.ledger_post('pe:old', 'manual', (now() at time zone 'America/Toronto')::date, null, 'An old card entry', '[{"a":"1000","cents":700},{"a":"4000","cents":-700}]');
select test.ok('an entry already on one still shows, so the sheet adds up', (select v -> 'rows' @> '[{"code":"1000"}]' and (v ->> 'assets_cents')::bigint = (v ->> 'liabilities_cents')::bigint + (v ->> 'equity_cents')::bigint from (select app.door(:'fin', 'aal2', 'staff_read', 'accounting', '{"view":"bs"}') v) x));
select test.ok('the trial balance balances', (select sum((x ->> 'debit_cents')::bigint) = sum((x ->> 'credit_cents')::bigint) from jsonb_array_elements(app.door(:'fin', 'aal2', 'staff_read', 'accounting', '{"view":"tb"}') -> 'rows') x));
select test.eq('the server role cannot call the two around the door', array[has_function_privilege('service_role', 'app.staff_find(jsonb)', 'execute'), has_function_privilege('service_role', 'app.admin_settings_save(jsonb)', 'execute')], array[false, false]);
