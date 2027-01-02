-- 0108 what the client owes (REQ-112): the list of open amounts, a sent proposal that changes on its own link, a price that goes down
-- and up after acceptance, a change without an email, and no dead ends.
select test.suite('owed');
-- the limit on what staff take off alone has its own test (price_guard)
update app.setting set value = '100' where key = 'billing.discount_max_pct';
select test.mk_staff('owadm', 'admin') as adm \gset
select test.mk_staff('owsal', 'sales') as sal \gset
select test.mk_staff('owsal2', 'sales') as sal2 \gset
select test.mk_staff('owfin', 'finance') as fin \gset
select test.mk_staff('owdel', 'delivery') as del \gset
-- one enquiry, its proposal sent on the link <l>: 'p' lines come from the test
create function pg_temp.enq(p_no text, p_mail text, p_country text, p_staff uuid) returns uuid language plpgsql as $$
declare v uuid; begin
  insert into app.lead (form, name, email, project_name, country) values ('contact', 'Owa Client', p_mail, p_no, p_country);
  insert into app.enquiry (number, lead_id, project_name, token_hash, assignee_id) select p_no, id, 'Project ' || p_no, md5(p_no) || md5(p_no), p_staff from app.lead where email = p_mail returning id into v; return v; end $$;
create function pg_temp.hash(p text) returns text language sql as $$ select md5(p) || md5(p || 'x') $$;
create function pg_temp.send(p_staff uuid, p_enq uuid, p_link text, p jsonb) returns uuid language plpgsql as $$
declare v uuid; begin
  perform app.door(p_staff, 'aal2', 'staff_do', 'proposal_save', p || jsonb_build_object('enquiry_id', p_enq));
  select id into v from app.proposal where enquiry_id = p_enq and status = 'draft';
  perform app.door(p_staff, 'aal2', 'staff_do', 'proposal_send', jsonb_build_object('id', v, 'token', 'tokentokentokentoken' || p_link, 'token_sha256', pg_temp.hash(p_link))); return v; end $$;
create function pg_temp.book(p_link text, p_sign boolean) returns uuid language plpgsql as $$
declare v uuid; begin
  v := (app.proposal_accept(pg_temp.hash(p_link), '{"terms":true}') ->> 'project_id')::uuid;
  if p_sign then
    update app.project set signed_at = now(), status = 'signed' where id = v; end if; return v; end $$;
create function pg_temp.paid(p_staff uuid, p_inv uuid, p_amount numeric, p_tx text) returns void language sql as $$
  select app.door(p_staff, 'aal2', 'staff_do', 'invoice_record_payment', jsonb_build_object('invoice_id', p_inv, 'asset_code', 'usdc-base', 'amount', p_amount, 'tx_hash', '0x' || pg_temp.hash(p_tx))) $$;
create function pg_temp.change(p_staff uuid, p_proj uuid, p_client uuid, p_amount numeric, p_body text) returns uuid language plpgsql as $$
declare v uuid; begin
  v := (app.door(p_staff, 'aal2', 'staff_do', 'change_quote', jsonb_build_object('project_id', p_proj, 'body', p_body, 'amount', p_amount)) ->> 'id')::uuid;
  perform app.client_post(p_client, jsonb_build_object('kind', 'change_answer', 'id', v, 'accept', true, 'amount_cents', round(p_amount * 100))); return v; end $$;
create function pg_temp.owed(p_client uuid, p_project uuid default null) returns text language sql as $$
  select coalesce(string_agg(x ->> 'number' || '=' || (x ->> 'cents'), ' ' order by n), '') from jsonb_array_elements(app.client_owed(p_client, p_project)) with ordinality t(x, n) $$;

-- ---------------------------------------------------------------- B: a sent proposal changes on its own link
insert into app.price_item (kind, name, detail, usd_cents, cad_cents) values ('package', 'Owed pack', 'As listed', 100000, 130000), ('addon', 'Owed add-on', null, 20000, 26000);
select id as pack from app.price_item where name = 'Owed pack' \gset
select id as addon from app.price_item where name = 'Owed add-on' \gset
select pg_temp.enq('TR-9601', 'owed1@example.test', 'US', :'sal') as e1 \gset
select pg_temp.send(:'sal', :'e1', 'ow01', jsonb_build_object('lines', jsonb_build_array(jsonb_build_object('item_id', :'pack'), jsonb_build_object('item_id', :'addon')))) as p1 \gset
update app.price_item set usd_cents = 150000, name = 'Owed pack 2' where id = :'pack';
update app.price_item set active = false where id = :'addon';
update app.proposal set expires_at = now() + interval '1 hour', reminded_at = now() where id = :'p1';
select app.door(:'sal', 'aal2', 'staff_do', 'proposal_update', jsonb_build_object('enquiry_id', :'e1', 'message', 'We added the second call you asked for.', 'lines', jsonb_build_array(jsonb_build_object('item_id', :'pack'),
  jsonb_build_object('item_id', :'addon'), jsonb_build_object('name', 'Second call', 'amount', '300'))));
select test.eq('one line added moves no other line: the price list may have changed since', (select string_agg(name || ':' || unit_cents, ',' order by sort) from app.proposal_line where proposal_id = :'p1'), 'Owed pack:100000,Owed add-on:20000,Second call:30000');
select test.ok('the same link shows the next version and its amount', (select (v ->> 'version') = '2' and (v ->> 'total_cents') = '150000' and (v ->> 'live')::boolean and v -> 'sow' ->> 'total' = 'USD 1,500.00' from app.proposal_view(pg_temp.hash('ow01')) v));
select test.ok('the client gets one email with the message, the old and the new total', (select count(*) = 1 and bool_and(data ->> 'message' = 'We added the second call you asked for.' and data ->> 'was_cents' = '120000' and data ->> 'total_cents' = '150000')
  from app.email_job where code = 'proposal_updated' and to_address = 'owed1@example.test'));
select test.ok('a changed proposal is open for its full time again', (select expires_at > now() + interval '6 days' and reminded_at is null from app.proposal where id = :'p1'));
select test.throws('a page left open cannot accept the old version', format($$select app.proposal_accept(%L, '{"terms":true,"version":1}')$$, pg_temp.hash('ow01')), '%changed while the page was open%');
select test.throws('the same content again sends nothing', format($$select app.door(%L, 'aal2', 'staff_do', 'proposal_update', '{"enquiry_id":"%s","lines":[{"item_id":"%s"},{"item_id":"%s"},{"name":"Second call","amount":"300"}]}')$$, :'sal', :'e1', :'pack', :'addon'), '%Nothing changed%');
select test.throws('a colleague cannot change it', format($$select app.door(%L, 'aal2', 'staff_do', 'proposal_update', '{"enquiry_id":"%s","lines":[{"name":"Mine","amount":"1"}]}')$$, :'sal2', :'e1'), '%colleague%');
select test.throws('Finance cannot change it', format($$select app.door(%L, 'aal2', 'staff_do', 'proposal_update', '{"enquiry_id":"%s","lines":[{"name":"Mine","amount":"1"}]}')$$, :'fin', :'e1'), '%Sales or an Admin%');
select test.throws('the draft form does not touch a sent one, and does not say to withdraw it', format($$select app.door(%L, 'aal2', 'staff_do', 'proposal_save', '{"enquiry_id":"%s","lines":[{"name":"Mine","amount":"1"}]}')$$, :'sal', :'e1'), '%change it there%');
select test.ok('the version before is on record', exists (select 1 from app.audit_log where action = 'proposal_update' and subject = :'p1' and detail -> 'before' ->> 'total_cents' = '120000'));

-- E: a change without an email
select count(*) as mails from app.email_job where to_address = 'owed1@example.test' \gset
select app.door(:'sal', 'aal2', 'staff_do', 'proposal_update', jsonb_build_object('enquiry_id', :'e1', 'tell', 'false', 'lines', jsonb_build_array(jsonb_build_object('item_id', :'pack'), jsonb_build_object('item_id', :'addon'))));
select test.ok('saved quietly: no email, no push, not in the client''s updates', (select count(*) from app.email_job where to_address = 'owed1@example.test') = :mails
  and (select quiet and pushed_at is not null from app.notice where proposal_id = :'p1' order by created_at desc limit 1)
  and not app.client_home((select client_id from app.proposal where id = :'p1')) -> 'updates' @> '[{"vars":{"version":3}}]');
select test.ok('the next email after a quiet one still goes', coalesce(current_setting('app.quiet', true), '') = '');
select app.door(:'sal', 'aal2', 'staff_read', 'proposal_editor', jsonb_build_object('enquiry_id', :'e1')) -> 'proposals' -> 0 as ed \gset
select test.ok('staff see it was not emailed and can send it', (:'ed'::jsonb ->> 'quiet')::boolean and :'ed'::jsonb ->> 'email_id' is not null);
select test.ok('the client''s page says nothing about it', not app.proposal_view(pg_temp.hash('ow01')) ?| array['told_cents', 'quiet', 'email_id']);
select test.throws('a colleague cannot email it', format($$select app.door(%L, 'aal2', 'staff_do', 'notice_email', '{"id":"%s"}')$$, :'sal2', :'ed'::jsonb ->> 'email_id'), '%colleague%');
select app.door(:'sal', 'aal2', 'staff_do', 'notice_email', jsonb_build_object('id', :'ed'::jsonb ->> 'email_id'));
select test.ok('emailed later: from the total last emailed to the one now', (select count(*) = 1 and bool_and(data ->> 'was_cents' = '150000' and data ->> 'total_cents' = '120000') from app.email_job where code = 'proposal_updated' and data ->> 'version' = '3'));
select test.throws('and not twice', format($$select app.door(%L, 'aal2', 'staff_do', 'notice_email', '{"id":"%s"}')$$, :'sal', :'ed'::jsonb ->> 'email_id'), '%nothing to email%');

-- D: a closed proposal
update app.proposal set status = 'withdrawn' where id = :'p1';
select app.proposal_ask_again(pg_temp.hash('ow01'), 'k1'); select app.proposal_ask_again(pg_temp.hash('ow01'), 'k1');
select test.ok('asking for a fresh proposal makes one To do for the person who wrote it', (select count(*) = 1 and bool_and(assignee_id = :'sal') from app.todo where subject = 'proposal_asked:' || :'e1' and done_at is null)
  and (app.proposal_view(pg_temp.hash('ow01')) ->> 'asked')::boolean);
select test.throws('a wrong link asks nothing', format($$select app.proposal_ask_again(%L, 'k1')$$, repeat('0', 64)), '%not valid%');
select pg_temp.send(:'sal', :'e1', 'ow02', '{"lines":[{"name":"Work","amount":"1000"}],"deposit_pct":"50"}') as p2 \gset
select test.ok('the fresh one closes the To do, and the old link leads to it', not exists (select 1 from app.todo where subject = 'proposal_asked:' || :'e1' and done_at is null)
  and app.proposal_view(pg_temp.hash('ow01')) ->> 'newer' = 'tokentokentokentokenow02');

-- ---------------------------------------------------------------- A: still to pay
select app.door(:'adm', 'aal2', 'admin_do', 'wallet_save', '{"chain":"base","address":"0x52908400098527886E0F7030069857D2E4169EE7","label":"Main"}');
select (select id from app.crypto_wallet where chain = 'base' and active) as wal \gset
select pg_temp.book('ow02', false) as j1 \gset
select client_id as c1 from app.project where id = :'j1' \gset
select id as d1 from app.invoice where project_id = :'j1' \gset
select test.ok('an accepted proposal that is not signed: its deposit is not owed yet, the page asks for the signature', app.client_owed(:'c1') = '[]' and app.client_home(:'c1') -> 'projects' @> '[{"waiting":[{"kind":"sign"}]}]');
update app.project set signed_at = now(), status = 'signed' where id = :'j1';
select app.invoice_add(:'j1', 'other', 'Extra work', 20000) as o1 \gset
update app.invoice set due_on = (now() at time zone 'America/Toronto')::date - 5 where id = :'o1';
select test.eq('every open amount, the oldest due day first', pg_temp.owed(:'c1'), 'TR-9601-2=20000 TR-9601-1=50000');
select test.ok('the late one says so, the others do not', (select string_agg(x ->> 'overdue', ',' order by x ->> 'number') from jsonb_array_elements(app.client_owed(:'c1')) x) = 'false,true');
select test.ok('the home page and the project page read the same list', app.client_home(:'c1') -> 'owed' = app.client_owed(:'c1') and app.client_project(:'c1', :'j1') -> 'owed' = app.client_owed(:'c1', :'j1'));
insert into app.client (email, name, activated_at) values ('owed-other@example.test', 'Other', now());
select id as cx from app.client where email = 'owed-other@example.test' \gset
select test.ok('another client sees none of it', app.client_owed(:'cx') = '[]' and app.client_owed(:'cx', :'j1') = '[]' and app.client_project(:'cx', :'j1') is null);
select app.crypto_pay_begin(jsonb_build_object('invoice_id', :'d1', 'client_id', :'c1', 'token_sha256', pg_temp.hash('pay1')));
select app.crypto_quote_make(pg_temp.hash('pay1'), jsonb_build_object('asset_code', 'usdc-base', 'wallet_id', :'wal', 'rate', '1', 'rate_source', 'peg', 'base_units', '500000000')) ->> 'id' as q1 \gset
select pg_temp.paid(:'fin', :'d1', 200, 'part');
select test.eq('after a part payment the rest is listed', pg_temp.owed(:'c1'), 'TR-9601-2=20000 TR-9601-1=30000');
select test.ok('the amount held for the old sum is off the page, and the page knows the coin', app.crypto_pay_view(pg_temp.hash('pay1')) -> 'quote' = 'null' and app.crypto_pay_view(pg_temp.hash('pay1')) ->> 'moved' = 'usdc-base' and app.crypto_pay_view(pg_temp.hash('pay1')) ->> 'due_cents' = '30000');
select app.crypto_quote_make(pg_temp.hash('pay1'), jsonb_build_object('asset_code', 'usdc-base', 'wallet_id', :'wal', 'rate', '1', 'rate_source', 'peg', 'base_units', '300000000')) ->> 'id' as q2 \gset
-- the client sends the OLD amount: it is seen, the new held amount leaves the page, nobody is asked twice
select amount_units as u1 from app.crypto_quote where id = :'q1' \gset
select app.crypto_transfers_save(jsonb_build_object('transfers', jsonb_build_array(jsonb_build_object('asset_code', 'usdc-base', 'tx_hash', '0x' || pg_temp.hash('late1'), 'to', '0x52908400098527886E0F7030069857D2E4169EE7', 'units', :'u1', 'confirmations', 3))));
select test.ok('a transfer seen: the page and the list say it is on its way', (select x -> 'seen' ->> 'confirmations' = '3' and x -> 'seen' ->> 'needed' = '30' from jsonb_array_elements(app.client_owed(:'c1')) x where x ->> 'invoice_id' = :'d1')
  and app.crypto_pay_view(pg_temp.hash('pay1')) -> 'quote' ->> 'status' = 'seen');
select app.crypto_transfers_save(jsonb_build_object('transfers', jsonb_build_array(jsonb_build_object('asset_code', 'usdc-base', 'tx_hash', '0x' || pg_temp.hash('late1'), 'to', '0x52908400098527886E0F7030069857D2E4169EE7', 'units', :'u1', 'confirmations', 40))));
select test.ok('never more than was owed is taken: the rest is extra money', (select paid_cents = 50000 and status = 'paid' from app.invoice where id = :'d1') and jsonb_array_length(app.crypto_pay_view(pg_temp.hash('pay1')) -> 'extras') = 1
  and jsonb_array_length(app.client_project(:'c1', :'j1') -> 'money' -> 'extras') = 1);
select app.crypto_pay_begin(jsonb_build_object('invoice_id', :'d1', 'client_id', :'c1', 'token_sha256', pg_temp.hash('pay2')));
select test.ok('paid in another tab: Pay opens the page that shows it as paid', app.crypto_pay_view(pg_temp.hash('pay2')) ->> 'status' = 'paid');
select test.throws('and takes nothing more', format($$select app.crypto_quote_prepare(%L, 'usdc-base')$$, pg_temp.hash('pay2')), '%no longer due%');
select test.eq('the deposit started the project', (select status from app.project where id = :'j1'), 'deposit_paid');

-- ---------------------------------------------------------------- B after acceptance: lower and higher (Canadian, 13 percent tax)
select pg_temp.enq('TR-9602', 'owed2@example.test', 'CA', :'sal') as e2 \gset
select pg_temp.send(:'sal', :'e2', 'ow03', '{"canadian":true,"deposit_pct":"60","lines":[{"name":"Work","amount":"1000"}]}') as p3 \gset
select pg_temp.book('ow03', true) as j2 \gset
select client_id as c2 from app.project where id = :'j2' \gset
select id as d2 from app.invoice where project_id = :'j2' \gset
select pg_temp.paid(:'fin', :'d2', 678, 'dep2');
select test.throws('a price cannot go down by more than the project costs', format($$select app.door(%L, 'aal2', 'staff_do', 'change_quote', '{"project_id":"%s","body":"Too much","amount":"-1000.01"}')$$, :'sal', :'j2'), '%more than the project costs%');
select pg_temp.change(:'sal', :'j2', :'c2', -300, 'Drop the video');
select test.ok('300 off: it comes off the balance that is not invoiced yet, and nothing goes back', (select credit_cents = 30000 from app.project where id = :'j2') and not exists (select 1 from app.todo where subject = 'credit_back:' || :'j2' and done_at is null)
  and (app.client_project(:'c2', :'j2') -> 'money') @> '{"total_cents":79100,"later_cents":11300,"back_cents":0}');
select test.ok('one email says what changed, the new price and what is left', (select count(*) = 1 and bool_and(data ->> 'change_cents' = '-30000' and data ->> 'price_cents' = '79100' and data ->> 'later_cents' = '11300' and data ->> 'back_cents' = '0')
  from app.email_job where code = 'project_price_changed' and to_address = 'owed2@example.test'));
select pg_temp.change(:'sal', :'j2', :'c2', -300, 'Drop the podcast');
select test.ok('300 more off: 100 off the balance, 200 plus tax goes back as one To do', (select title from app.todo where subject = 'credit_back:' || :'j2' and done_at is null) = 'Send back CAD 226.00 on TR-9602: the price went down'
  and (app.client_project(:'c2', :'j2') -> 'money') @> '{"total_cents":45200,"later_cents":0,"back_cents":22600,"paid_cents":67800}');
select pg_temp.change(:'sal', :'j2', :'c2', -50, 'Drop the banner');
select test.ok('it follows a later change down: still one To do', (select count(*) = 1 and min(title) like '%CAD 282.50%' from app.todo where subject = 'credit_back:' || :'j2' and done_at is null));
select pg_temp.change(:'sal', :'j2', :'c2', 150, 'Add a call');
select test.ok('and up: the dearer change uses it, no new invoice', (select title like '%CAD 113.00%' from app.todo where subject = 'credit_back:' || :'j2' and done_at is null) and (select count(*) from app.invoice where project_id = :'j2') = 1 and pg_temp.owed(:'c2') = '');
select test.throws('nothing goes back by itself, and Sales cannot ask for it', format($$select app.door(%L, 'aal2', 'staff_do', 'refund_ask', '{"payment_id":"%s","amount":"113","reason":"Lower price","to_address":"0x00000000000000000000000000000000000000c1"}')$$, :'sal',
  (select id from app.payment where reference = 'TR-9602-1' and kind <> 'refund')), '%Finance or an Admin%');
select test.ok('no refund exists before somebody asks', not exists (select 1 from app.refund_ask where project_id = :'j2'));
update app.setting set value = '5000' where key = 'billing.refund_finance_limit_cents';
select test.eq('it waits for approval like every refund above the limit', app.door(:'fin', 'aal2', 'staff_do', 'refund_ask', jsonb_build_object('payment_id', (select id from app.payment where reference = 'TR-9602-1' and kind <> 'refund'), 'amount', '113', 'credit', 'true', 'reason', 'Lower price',
  'to_address', '0x00000000000000000000000000000000000000c1')) ->> 'waiting', 'true');
select test.ok('asked: the To do is done, so nobody asks for it twice', not exists (select 1 from app.todo where subject = 'credit_back:' || :'j2' and done_at is null));
select app.door(:'adm', 'aal2', 'admin_do', 'refund_decide', jsonb_build_object('id', (select id from app.refund_ask where project_id = :'j2'), 'approve', false));
select test.ok('declined: it is owed again and the To do is back', exists (select 1 from app.todo where subject = 'credit_back:' || :'j2' and done_at is null));
update app.setting set value = '100000' where key = 'billing.refund_finance_limit_cents';
select app.door(:'fin', 'aal2', 'staff_do', 'refund_ask', jsonb_build_object('payment_id', (select id from app.payment where reference = 'TR-9602-1' and kind <> 'refund'), 'amount', '113', 'credit', 'true', 'reason', 'Lower price', 'to_address', '0x00000000000000000000000000000000000000c1'));
select app.door(:'fin', 'aal2', 'staff_do', 'refund_sent', jsonb_build_object('id', (select id from app.refund_ask where project_id = :'j2' and status = 'approved'), 'tx_hash', '0x' || pg_temp.hash('back2')));
select test.ok('sent: paid is the price, nothing is owed either way', (select paid_cents = total_cents and status = 'paid' from app.invoice where id = :'d2') and not exists (select 1 from app.todo where subject = 'credit_back:' || :'j2' and done_at is null)
  and (app.client_project(:'c2', :'j2') -> 'money') @> '{"back_cents":0,"refunded_cents":11300}');
select pg_temp.change(:'sal', :'j2', :'c2', 200, 'Add a second call');
select test.eq('a dearer change after that is a balance with its own invoice', pg_temp.owed(:'c2'), 'TR-9602-2=22600');
select test.ok('and one email about it', (select count(*) = 1 from app.email_job where code = 'invoice_ready' and to_address = 'owed2@example.test') and not exists (select 1 from app.email_job where code = 'project_price_changed' and data ->> 'change' = 'Add a second call'));
select pg_temp.change(:'sal', :'j2', :'c2', -200, 'No second call');
select test.ok('taken back before it is paid: nothing is due, nothing goes back, no receipt for zero', pg_temp.owed(:'c2') = '' and not exists (select 1 from app.todo where subject = 'credit_back:' || :'j2' and done_at is null)
  and not exists (select 1 from app.email_job where code = 'payment_receipt' and data ->> 'invoice' = 'TR-9602-2'));
-- 600 + 400, then 300, 300, 50 off, 150 on, 200 on and off: 500 before tax
select test.eq('the price is the sum of what was agreed', (app.client_project(:'c2', :'j2') -> 'money' ->> 'total_cents'), '56500');
select test.eq('and the balance on delivery is not billed on top', (select paid_cents from app.invoice where id = :'d2'), 56500::bigint);
update app.milestone set status = 'done' where project_id = :'j2';
select app.door(:'del', 'aal2', 'staff_do', 'project_status', jsonb_build_object('id', :'j2', 'status', 'live'));
select app.door(:'del', 'aal2', 'staff_do', 'project_status', jsonb_build_object('id', :'j2', 'status', 'delivered'));
select test.ok('delivery bills no balance the lower price took away', not exists (select 1 from app.invoice where project_id = :'j2' and kind = 'balance') and pg_temp.owed(:'c2') = '');
-- a goodwill refund is not billed again and is not part of a lower price
select app.door(:'fin', 'aal2', 'staff_do', 'refund_ask', jsonb_build_object('payment_id', (select id from app.payment where reference = 'TR-9602-1' and kind <> 'refund'), 'amount', '50', 'reason', 'Goodwill', 'to_address', '0x00000000000000000000000000000000000000c1'));
select app.door(:'fin', 'aal2', 'staff_do', 'refund_sent', jsonb_build_object('id', (select id from app.refund_ask where project_id = :'j2' and status = 'approved'), 'tx_hash', '0x' || pg_temp.hash('good2')));
select test.eq('goodwill is never billed again', pg_temp.owed(:'c2'), '');

-- a lower price on an open invoice: the balance after delivery
select pg_temp.enq('TR-9603', 'owed3@example.test', 'US', :'sal') as e3 \gset
select pg_temp.send(:'sal', :'e3', 'ow04', '{"deposit_pct":"0","lines":[{"name":"Work","amount":"1000"}]}') as p4 \gset
select (app.proposal_accept(pg_temp.hash('ow04'), '{"terms":true,"version":1}') ->> 'project_id') as j3 \gset
select client_id as c3 from app.project where id = :'j3' \gset
select app.sign_request_create(null, jsonb_build_object('token_sha256', pg_temp.hash('sig3'), 'kind', 'sow', 'subject', 'project:' || :'j3', 'party_id', :'c3', 'signer_name', 'Owa Client', 'signer_email', 'owed3@example.test', 'fields', app.sow_fields(:'p4'), 'content_sha256', repeat('1', 64)));
select app.sign_complete(pg_temp.hash('sig3'), jsonb_build_object('method', 'typed', 'signed_name', 'Owa Client', 'consent', true, 'consent_text', 'I agree to sign this document electronically.', 'content_sha256', repeat('1', 64)));
select test.eq('no deposit: signing starts the project, nobody waits for a payment', (select status from app.project where id = :'j3'), 'deposit_paid');
select app.door(:'del', 'aal2', 'staff_do', 'project_status', jsonb_build_object('id', :'j3', 'status', 'live'));
select app.door(:'del', 'aal2', 'staff_do', 'project_status', jsonb_build_object('id', :'j3', 'status', 'delivered'));
select id as b3 from app.invoice where project_id = :'j3' and kind = 'balance' \gset
select app.crypto_pay_begin(jsonb_build_object('invoice_id', :'b3', 'client_id', :'c3', 'token_sha256', pg_temp.hash('pay3')));
select app.crypto_quote_make(pg_temp.hash('pay3'), jsonb_build_object('asset_code', 'usdc-base', 'wallet_id', :'wal', 'rate', '1', 'rate_source', 'peg', 'base_units', '1000000000')) ->> 'id' as q3 \gset
select pg_temp.change(:'sal', :'j3', :'c3', -250, 'Less work');
select test.ok('the open invoice is lower, its link asks the new amount', pg_temp.owed(:'c3') = 'TR-9603-1=75000' and app.crypto_pay_view(pg_temp.hash('pay3')) ->> 'due_cents' = '75000' and app.crypto_pay_view(pg_temp.hash('pay3')) -> 'quote' = 'null'
  and app.crypto_pay_view(pg_temp.hash('pay3')) ->> 'moved' = 'usdc-base');
select app.door(:'fin', 'aal2', 'staff_do', 'invoice_void', jsonb_build_object('id', :'b3', 'reason', 'Wrong label'));
select app.door(:'del', 'aal2', 'staff_do', 'project_status', jsonb_build_object('id', :'j3', 'status', 'live', 'reason', 'The invoice was wrong'));
select app.door(:'del', 'aal2', 'staff_do', 'project_status', jsonb_build_object('id', :'j3', 'status', 'delivered'));
select test.eq('a balance that is voided and made again keeps the lower price', pg_temp.owed(:'c3'), 'TR-9603-2=75000');

-- too little is sent after a fresh amount: two amounts are watched, so it waits for Finance as before
select id as b4 from app.invoice where project_id = :'j3' and status = 'open' \gset
select app.crypto_pay_begin(jsonb_build_object('invoice_id', :'b4', 'client_id', :'c3', 'token_sha256', pg_temp.hash('pay4')));
update app.crypto_quote set status = 'lapsed' where asset_code = 'usdc-base' and status in ('open', 'seen', 'underpaid', 'expired', 'replaced');
select app.crypto_quote_make(pg_temp.hash('pay4'), jsonb_build_object('asset_code', 'usdc-base', 'wallet_id', :'wal', 'rate', '1', 'rate_source', 'peg', 'base_units', '750000000'));
select app.crypto_quote_make(pg_temp.hash('pay4'), jsonb_build_object('asset_code', 'usdc-base', 'wallet_id', :'wal', 'rate', '1', 'rate_source', 'peg', 'base_units', '750000000'));
select app.crypto_transfers_save(jsonb_build_object('transfers', jsonb_build_array(jsonb_build_object('asset_code', 'usdc-base', 'tx_hash', '0x' || pg_temp.hash('half4'), 'to', '0x52908400098527886E0F7030069857D2E4169EE7', 'units', '400000000', 'confirmations', 40))));
select test.ok('it matched no invoice, nothing is credited, Finance has the To do', (select match = 'none' and quote_id is null from app.crypto_transfer where tx_hash = '0x' || pg_temp.hash('half4')) and (select paid_cents = 0 from app.invoice where id = :'b4')
  and exists (select 1 from app.todo t join app.crypto_transfer x on t.subject = 'crypto_transfer:' || x.id where x.tx_hash = '0x' || pg_temp.hash('half4') and t.done_at is null));

-- the client answers the price they saw; a quiet price and a quiet invoice
select (app.door(:'sal', 'aal2', 'staff_do', 'change_quote', jsonb_build_object('project_id', :'j3', 'body', 'One more post', 'amount', '40', 'tell', 'false')) ->> 'id') as s3 \gset
select test.ok('a price saved quietly is not emailed, and is on the project page', not exists (select 1 from app.email_job where code = 'scope_change_quoted' and data ->> 'change' = 'One more post') and app.client_project(:'c3', :'j3') -> 'changes' -> 0 ->> 'amount_cents' = '4000');
select pg_sleep(1.1); -- a price is told once a second at most
select app.door(:'sal', 'aal2', 'staff_do', 'change_quote', jsonb_build_object('id', :'s3', 'amount', '60', 'tell', 'false'));
select test.throws('the old price cannot be accepted', format($$select app.client_post(%L, '{"kind":"change_answer","id":"%s","accept":true,"amount_cents":4000}')$$, :'c3', :'s3'), '%price changed while the page was open%');
select app.door(:'fin', 'aal2', 'staff_do', 'invoice_other', jsonb_build_object('project_id', :'j3', 'label', 'Quiet invoice', 'amount', '10', 'tell', 'false'));
select test.ok('a quiet invoice is not emailed', not exists (select 1 from app.email_job where code = 'invoice_ready' and data ->> 'label' = 'Quiet invoice'));
select app.door(:'fin', 'aal2', 'staff_read', 'project', jsonb_build_object('id', :'j3')) -> 'notices' as n3 \gset
select test.eq('only the last quiet price and the quiet invoice can be emailed', (select string_agg(x ->> 'code', ',' order by x ->> 'code') from jsonb_array_elements(:'n3'::jsonb) x where (x ->> 'can_email')::boolean), 'invoice_ready,scope_change_quoted');
update app.invoice set due_on = (now() at time zone 'America/Toronto')::date - 3 where label = 'Quiet invoice';
select app.r2_jobs();
select test.ok('a client who was not told gets no overdue email: Finance has the To do', not exists (select 1 from app.email_job where code = 'balance_overdue' and data ->> 'label' = 'Quiet invoice')
  and exists (select 1 from app.todo where subject = 'invoice_overdue:' || (select id from app.invoice where label = 'Quiet invoice') and done_at is null));
select app.door(:'fin', 'aal2', 'staff_do', 'notice_email', jsonb_build_object('id', (select x ->> 'id' from jsonb_array_elements(:'n3'::jsonb) x where x ->> 'code' = 'invoice_ready' and (x ->> 'can_email')::boolean)));
select test.ok('emailed later, and its due day did not pass before the client knew', exists (select 1 from app.email_job where code = 'invoice_ready' and data ->> 'label' = 'Quiet invoice') and (select due_on > (now() at time zone 'America/Toronto')::date from app.invoice where label = 'Quiet invoice'));
select test.throws('Finance does not send the price of a change', format($$select app.door(%L, 'aal2', 'staff_do', 'notice_email', '{"id":"%s"}')$$, :'fin', (select x ->> 'id' from jsonb_array_elements(:'n3'::jsonb) x where x ->> 'code' = 'scope_change_quoted' and (x ->> 'can_email')::boolean)), '%price a change%');

-- a deposit that Finance waived: staff can go on
select pg_temp.enq('TR-9604', 'owed4@example.test', 'US', :'sal') as e4 \gset
select pg_temp.send(:'sal', :'e4', 'ow05', '{"lines":[{"name":"Work","amount":"100"}]}');
select pg_temp.book('ow05', true) as j4 \gset
select test.throws('work does not start before the deposit', format($$select app.door(%L, 'aal2', 'staff_do', 'project_status', '{"id":"%s","status":"live"}')$$, :'del', :'j4'), '%deposit is not paid%');
select app.door(:'fin', 'aal2', 'staff_do', 'invoice_void', jsonb_build_object('id', (select id from app.invoice where project_id = :'j4'), 'reason', 'Waived'));
select test.ok('nothing is due: the work can start', (app.door(:'del', 'aal2', 'staff_read', 'project', jsonb_build_object('id', :'j4')) ->> 'can_start')::boolean);
select app.door(:'del', 'aal2', 'staff_do', 'project_status', jsonb_build_object('id', :'j4', 'status', 'live'));
select test.eq('and it does', (select status from app.project where id = :'j4'), 'live');
-- a cancelled project asks for nothing
select app.invoice_add(:'j4', 'other', 'Late extra', 10000) as o4 \gset
select pg_temp.paid(:'fin', :'o4', 40, 'part4');
select app.door(:'adm', 'aal2', 'staff_do', 'project_status', jsonb_build_object('id', :'j4', 'status', 'cancelled', 'reason', 'Stopped'));
select test.ok('a cancelled project owes nothing and does not stop the account from closing', pg_temp.owed((select client_id from app.project where id = :'j4')) = '' and app.client_delete_blocker((select client_id from app.project where id = :'j4')) is null);

-- ---------------------------------------------------------------- a lower price and other refunds are two things
create function pg_temp.proj(p_staff uuid, p_no text, p_link text, p_price text, p_dep text) returns uuid language plpgsql as $$
begin perform pg_temp.send(p_staff, pg_temp.enq(p_no, lower(p_no) || '@example.test', 'US', p_staff), p_link, jsonb_build_object('deposit_pct', p_dep, 'lines', jsonb_build_array(jsonb_build_object('name', 'Work', 'amount', p_price)))); return pg_temp.book(p_link, true); end $$;
create function pg_temp.cl(p_project uuid) returns uuid language sql as $$ select client_id from app.project where id = p_project $$;
create function pg_temp.inv(p_number text) returns uuid language sql as $$ select id from app.invoice where number = p_number $$;
create function pg_temp.ask(p_staff uuid, p_number text, p_amount text, p_credit text) returns jsonb language sql as $$ select app.door(p_staff, 'aal2', 'staff_do', 'refund_ask', jsonb_strip_nulls(jsonb_build_object('payment_id',
  (select id from app.payment where reference = p_number and kind <> 'refund'), 'amount', p_amount, 'credit', p_credit, 'reason', 'Refund test', 'to_address', '0x00000000000000000000000000000000000000c1'))) $$;
create function pg_temp.sent(p_staff uuid, p_project uuid, p_tx text) returns void language sql as $$ select app.door(p_staff, 'aal2', 'staff_do', 'refund_sent', jsonb_build_object('id', (select id from app.refund_ask where project_id = p_project and status = 'approved'), 'tx_hash', '0x' || pg_temp.hash(p_tx))) $$;
create function pg_temp.back(p_project uuid) returns text language sql as $$ select coalesce((select title from app.todo where subject = 'credit_back:' || p_project and done_at is null), 'nothing') $$;
update app.setting set value = '10000000' where key = 'billing.refund_finance_limit_cents';

select pg_temp.proj(:'sal', 'TR-9611', 'ow11', '1000', '100') as g \gset
select pg_temp.paid(:'fin', pg_temp.inv('TR-9611-1'), 1000, 'g11');
select pg_temp.ask(:'fin', 'TR-9611-1', '200', null); select pg_temp.sent(:'fin', :'g', 'g11r');
select pg_temp.change(:'sal', :'g', pg_temp.cl(:'g'), -300, 'Less work');
select test.ok('goodwill before a lower price does not use it up: all 300 goes back, and the email says so', pg_temp.back(:'g') like 'Send back USD 300.00%' and (select data ->> 'back_cents' = '30000' from app.email_job where code = 'project_price_changed' and to_address = 'tr-9611@example.test'));
select test.throws('while something waits, a refund says what it is for', $$select pg_temp.ask('$$ || :'fin' || $$', 'TR-9611-1', '50', null)$$, '%Say if this refund is for the lower price (USD 300.00%');
select pg_temp.ask(:'fin', 'TR-9611-1', '100', 'false'); select pg_temp.sent(:'fin', :'g', 'g11s');
select test.ok('goodwill after a lower price does not use it up either', pg_temp.back(:'g') like 'Send back USD 300.00%');
select pg_temp.change(:'sal', :'g', pg_temp.cl(:'g'), 300, 'The work is back');
select test.ok('the price back up: no new invoice, goodwill is not billed again, nothing goes back', pg_temp.owed(pg_temp.cl(:'g')) = '' and (select count(*) = 1 from app.invoice where project_id = :'g') and pg_temp.back(:'g') = 'nothing');
select test.throws('a page left open cannot ask back a lower price that a dearer change used up', $$select pg_temp.ask('$$ || :'fin' || $$', 'TR-9611-1', '300', 'true')$$, '%price changed, or this was asked already%');
select pg_temp.change(:'sal', :'g', pg_temp.cl(:'g'), -900, 'Much less work');
select test.ok('never more goes back than what is left of the money: 1000 less 300 of goodwill', pg_temp.back(:'g') like 'Send back USD 700.00%');

select pg_temp.proj(:'sal', 'TR-9612', 'ow12', '1000', '100') as k \gset
select pg_temp.paid(:'fin', pg_temp.inv('TR-9612-1'), 1000, 'k12');
select pg_temp.change(:'sal', :'k', pg_temp.cl(:'k'), -300, 'Less work');
select app.door(:'adm', 'aal2', 'staff_do', 'project_status', jsonb_build_object('id', :'k', 'status', 'cancelled', 'reason', 'Stopped'));
select pg_temp.ask(:'fin', 'TR-9612-1', '560', 'false'); select pg_temp.sent(:'fin', :'k', 'k12r');
select test.ok('a cancelled project: the refund of the terms leaves the lower price waiting', pg_temp.back(:'k') like 'Send back USD 300.00%');
select pg_temp.ask(:'fin', 'TR-9612-1', '300', 'true');
select test.ok('asked: its To do closes', pg_temp.back(:'k') = 'nothing');
select test.throws('and it is not asked twice', $$select pg_temp.ask('$$ || :'fin' || $$', 'TR-9612-1', '100', 'true')$$, '%USD 0.00 goes back%');

-- a refund that waits while the price goes up again: the person who decides sees what is owed, and a no nets the two
update app.setting set value = '100000' where key = 'billing.refund_finance_limit_cents';
select pg_temp.proj(:'sal', 'TR-9613', 'ow13', '5000', '100') as w \gset
select pg_temp.paid(:'adm', pg_temp.inv('TR-9613-1'), 5000, 'w13');
select pg_temp.change(:'sal', :'w', pg_temp.cl(:'w'), -2000, 'Less work');
select pg_temp.ask(:'fin', 'TR-9613-1', '2000', 'true');
select pg_temp.change(:'sal', :'w', pg_temp.cl(:'w'), 2500, 'More work');
select test.ok('the approval shows what it is for and what the client owes now', exists (select 1 from jsonb_array_elements(app.door(:'adm', 'aal2', 'staff_read', 'approvals', '{}') -> 'rows') r where r ->> 'number' = 'TR-9613' and (r ->> 'credit')::boolean and r ->> 'owes_cents' = '250000'));
select app.door(:'adm', 'aal2', 'admin_do', 'refund_decide', jsonb_build_object('id', (select id from app.refund_ask where project_id = :'w'), 'approve', false));
select test.ok('declined: it comes off what the client owes, and nobody owes and is owed', pg_temp.owed(pg_temp.cl(:'w')) = 'TR-9613-2=50000' and pg_temp.back(:'w') = 'nothing' and (select app.project_total_cents(p) = 550000 from app.project p where id = :'w'));

-- a part-paid invoice that goes below what was paid while another one is open
select pg_temp.proj(:'sal', 'TR-9614', 'ow14', '1000', '100') as n \gset
select app.invoice_add(:'n', 'other', 'Extra', 50000); select pg_temp.paid(:'fin', pg_temp.inv('TR-9614-2'), 400, 'n14');
select pg_temp.change(:'sal', :'n', pg_temp.cl(:'n'), -300, 'Less work');
select test.ok('what was paid above it comes off the other one: 1200 agreed, 400 paid, 800 owed', pg_temp.owed(pg_temp.cl(:'n')) = 'TR-9614-1=80000' and pg_temp.back(:'n') = 'nothing');

-- voiding a change invoice keeps the lower price that sits on it
select pg_temp.proj(:'sal', 'TR-9615', 'ow15', '1000', '100') as v \gset
select pg_temp.paid(:'fin', pg_temp.inv('TR-9615-1'), 1000, 'v15');
select pg_temp.change(:'sal', :'v', pg_temp.cl(:'v'), 500, 'A video'); select pg_temp.change(:'sal', :'v', pg_temp.cl(:'v'), -200, 'No report');
select app.door(:'fin', 'aal2', 'staff_do', 'invoice_void', jsonb_build_object('id', pg_temp.inv('TR-9615-2'), 'reason', 'No video')) ->> 'note' as vv \gset
select test.ok('the video is off, and the 200 for the report still goes back, and the answer names it', :'vv' like '%USD 200.00 before tax of a lower price%comes off the rest of the project%' and pg_temp.back(:'v') like 'Send back USD 200.00%' and (select app.project_total_cents(p) = 80000 from app.project p where id = :'v'));

-- a refund that was asked while the invoice is open is not forgotten when a lower price or a payment covers the invoice
update app.setting set value = '0' where key = 'billing.refund_finance_limit_cents';
create function pg_temp.decide(p_staff uuid, p_project uuid, p_yes boolean) returns void language sql as $$ select app.door(p_staff, 'aal2', 'admin_do', 'refund_decide', jsonb_build_object('id', (select id from app.refund_ask where project_id = p_project and status = 'waiting'), 'approve', p_yes)) $$;
select pg_temp.proj(:'sal', 'TR-9621', 'ow21', '1000', '100') as o \gset
select pg_temp.paid(:'fin', pg_temp.inv('TR-9621-1'), 500, 'o21'); select pg_temp.ask(:'fin', 'TR-9621-1', '200', null);
select pg_temp.change(:'sal', :'o', pg_temp.cl(:'o'), -500, 'Half the work');
select app.crypto_pay_begin(jsonb_build_object('invoice_id', pg_temp.inv('TR-9621-1'), 'client_id', pg_temp.cl(:'o'), 'token_sha256', pg_temp.hash('pay21')));
update app.invoice set due_on = (now() at time zone 'America/Toronto')::date - 3 where number = 'TR-9621-1'; select app.r2_jobs();
select test.ok('while the refund waits: the invoice is open and asks for nothing, on the list, the pay page, the phone and by email', (select status = 'open' from app.invoice where number = 'TR-9621-1') and pg_temp.owed(pg_temp.cl(:'o')) = ''
  and app.crypto_pay_view(pg_temp.hash('pay21')) ->> 'status' = 'covered' and app.client_glance(pg_temp.cl(:'o')) -> 'invoices' = '[]' and not exists (select 1 from app.email_job where code = 'balance_overdue' and to_address = 'tr-9621@example.test')
  and (app.data_health(true)::text is null or app.data_health(true)::text not like '%already covered%') and pg_temp.back(:'o') = 'nothing');
select test.throws('and takes no coin', format($$select app.crypto_quote_prepare(%L, 'usdc-base')$$, pg_temp.hash('pay21')), '%no longer due%');
select pg_temp.decide(:'adm', :'o', true); select pg_temp.sent(:'fin', :'o', 'o21r');
select test.ok('sent: 300 is kept of a price of 500, so 200 is due', pg_temp.owed(pg_temp.cl(:'o')) = 'TR-9621-1=20000' and app.crypto_pay_view(pg_temp.hash('pay21')) ->> 'status' = 'open');
select pg_temp.proj(:'sal', 'TR-9622', 'ow22', '1000', '100') as r \gset
select pg_temp.paid(:'fin', pg_temp.inv('TR-9622-1'), 500, 'r22'); select pg_temp.ask(:'fin', 'TR-9622-1', '200', null); select pg_temp.paid(:'fin', pg_temp.inv('TR-9622-1'), 500, 'r22b');
select test.ok('the same when a payment covers it', (select status = 'open' from app.invoice where number = 'TR-9622-1') and pg_temp.owed(pg_temp.cl(:'r')) = '');
select pg_temp.decide(:'adm', :'r', false);
select test.ok('declined: the invoice is settled, with its receipt, and the project starts', (select status = 'paid' from app.invoice where number = 'TR-9622-1') and (select status = 'deposit_paid' from app.project where id = :'r') and pg_temp.back(:'r') = 'nothing'
  and exists (select 1 from app.email_job where code = 'payment_receipt' and to_address = 'tr-9622@example.test'));

-- a refund from before 0108: part paid, partly refunded, then paid in full. The migration's own statement runs on it again.
update app.setting set value = '10000000' where key = 'billing.refund_finance_limit_cents';
select pg_temp.proj(:'sal', 'TR-9623', 'ow23', '1000', '100') as f \gset
select pg_temp.paid(:'fin', pg_temp.inv('TR-9623-1'), 500, 'f23'); select pg_temp.ask(:'fin', 'TR-9623-1', '200', null); select pg_temp.sent(:'fin', :'f', 'f23r'); select pg_temp.paid(:'fin', pg_temp.inv('TR-9623-1'), 700, 'f23b');
\set fill `sed -n '/^update app.refund_ask a set credit_cents/,/;$/p' db/migrations/0108_owed.sql`
begin;
update app.refund_ask set credit_cents = 0 where project_id = :'f';
:fill
select app.project_credit_cents(:'f') || ' ' || (app.client_money(p) ->> 'back_cents') || ' ' || coalesce(app.client_delete_blocker(p.client_id), '') as f1 from app.project p where id = :'f' \gset
rollback;
select test.ok('an old refund that was paid again is not money to send back, and stops no account from closing', :'f1' like '0 0 %' and :'f1' not like '%owe you a refund%');

-- a price cut between accepting and signing is in the statement that is signed
select pg_temp.send(:'sal', pg_temp.enq('TR-9616', 'owed16@example.test', 'CA', :'sal'), 'ow16', '{"canadian":true,"deposit_pct":"50","lines":[{"name":"Work","amount":"1500"}]}') as p16 \gset
select pg_temp.book('ow16', false) as u \gset
select app.sign_request_create(null, jsonb_build_object('token_sha256', pg_temp.hash('sig16'), 'kind', 'sow', 'subject', 'project:' || :'u', 'party_id', pg_temp.cl(:'u'), 'signer_name', 'Owa Client', 'signer_email', 'owed16@example.test', 'fields', app.sow_fields(:'p16'), 'content_sha256', repeat('1', 64)));
select pg_temp.change(:'sal', :'u', pg_temp.cl(:'u'), -1000, 'Drop the videos');
select test.ok('the statement lists the change, the new price and the deposit as it is asked', (select f ->> 'lines' like '%Agreed change, Drop the videos: minus CAD 1,000.00' and f ->> 'subtotal' = 'CAD 500.00' and f ->> 'total' = 'CAD 565.00' and f ->> 'deposit' = 'CAD 565.00' and f ->> 'deposit_pct' = '100'
  from app.sow_fields(:'p16') f) and (select total_cents = 56500 from app.invoice where project_id = :'u') and app.proposal_view(pg_temp.hash('ow16')) -> 'sow' ->> 'total' = 'CAD 565.00');
select test.throws('the statement with the old price cannot be signed', format($$select app.sign_complete(%L, '{"method":"typed","signed_name":"Owa Client","consent":true,"consent_text":"I agree to sign this document electronically.","content_sha256":"%s"}')$$, pg_temp.hash('sig16'), repeat('1', 64)), '%price changed while the page was open%');
select app.sign_request_create(null, jsonb_build_object('token_sha256', pg_temp.hash('sig16b'), 'kind', 'sow', 'subject', 'project:' || :'u', 'party_id', pg_temp.cl(:'u'), 'signer_name', 'Owa Client', 'signer_email', 'owed16@example.test', 'fields', app.sow_fields(:'p16'), 'content_sha256', repeat('2', 64)));
select app.sign_complete(pg_temp.hash('sig16b'), jsonb_build_object('method', 'typed', 'signed_name', 'Owa Client', 'consent', true, 'consent_text', 'I agree to sign this document electronically.', 'content_sha256', repeat('2', 64)));
select pg_temp.change(:'sal', :'u', pg_temp.cl(:'u'), 100, 'A later call');
select test.ok('signed: then the deposit is owed, and a later change does not move the statement', pg_temp.owed(pg_temp.cl(:'u')) like 'TR-9616-1=56500%' and app.sow_fields(:'p16') ->> 'total' = 'CAD 565.00');

-- two changes that cancel out leave the total as it was: the statement is still another one
select pg_temp.send(:'sal', pg_temp.enq('TR-9624', 'owed24@example.test', 'US', :'sal'), 'ow24', '{"deposit_pct":"50","lines":[{"name":"Work","amount":"1000"}]}') as p24 \gset
select pg_temp.book('ow24', false) as z \gset
select app.sign_request_create(null, jsonb_build_object('token_sha256', pg_temp.hash('sig24'), 'kind', 'sow', 'subject', 'project:' || :'z', 'party_id', pg_temp.cl(:'z'), 'signer_name', 'Owa Client', 'signer_email', 'owed24@example.test', 'fields', app.sow_fields(:'p24'), 'content_sha256', repeat('1', 64)));
select pg_temp.change(:'sal', :'z', pg_temp.cl(:'z'), -100, 'No report'); select pg_temp.change(:'sal', :'z', pg_temp.cl(:'z'), 100, 'A call');
select test.eq('the total did not move', app.sow_fields(:'p24') ->> 'total', 'USD 1,000.00');
select test.throws('and the old statement cannot be signed', format($$select app.sign_complete(%L, '{"method":"typed","signed_name":"Owa Client","consent":true,"consent_text":"I agree to sign this document electronically.","content_sha256":"%s"}')$$, pg_temp.hash('sig24'), repeat('1', 64)), '%price changed while the page was open%');

-- another client's money never pays this client's invoice: one address, two amounts of one client
select pg_temp.proj(:'sal', 'TR-9617', 'ow17', '1000', '50') as ja \gset
select pg_temp.proj(:'sal', 'TR-9618', 'ow18', '1000', '50') as jb \gset
create function pg_temp.quote(p_number text, p_link text, p_coin text) returns void language plpgsql as $$
declare i app.invoice; begin select * into i from app.invoice where number = p_number;
  if not exists (select 1 from app.pay_link where token_sha256 = pg_temp.hash(p_link)) then perform app.crypto_pay_begin(jsonb_build_object('invoice_id', i.id, 'client_id', i.client_id, 'token_sha256', pg_temp.hash(p_link))); end if;
  perform app.crypto_quote_make(pg_temp.hash(p_link), jsonb_build_object('asset_code', p_coin, 'wallet_id', (select w.id from app.crypto_wallet w join app.crypto_asset a on a.chain = w.chain where a.code = p_coin and w.active), 'rate', '1', 'rate_source', 'peg', 'base_units', ((i.total_cents - i.paid_cents) * 10000)::text)); end $$;
create function pg_temp.coins(p_tx text, p_units numeric) returns text language plpgsql as $$
begin perform app.crypto_transfers_save(jsonb_build_object('transfers', jsonb_build_array(jsonb_build_object('asset_code', 'usdc-base', 'tx_hash', '0x' || pg_temp.hash(p_tx), 'to', '0x52908400098527886E0F7030069857D2E4169EE7', 'units', p_units::text, 'confirmations', 40))));
  return (select match || coalesce(':' || quote_id, '') from app.crypto_transfer where tx_hash = '0x' || pg_temp.hash(p_tx)); end $$;
select app.door(:'adm', 'aal2', 'admin_do', 'wallet_save', '{"chain":"ethereum","address":"0x52908400098527886E0F7030069857D2E4169EE7","label":"Same key"}');
begin;
update app.crypto_quote set status = 'lapsed' where status in ('open', 'seen', 'underpaid', 'expired', 'replaced');
select pg_temp.quote('TR-9618-1', 'b18', 'usdc-base'); select pg_temp.coins('b18a', (select amount_units from app.crypto_quote where invoice_id = pg_temp.inv('TR-9618-1')));
select pg_temp.quote('TR-9617-1', 'a17', 'usdc-base'); select pg_temp.quote('TR-9617-1', 'a17', 'usdc-base');
select pg_temp.coins('b18b', 123450000) as m1 \gset
select (select paid_cents from app.invoice where number = 'TR-9617-1') as p1 \gset
rollback;
begin;
update app.crypto_quote set status = 'lapsed' where status in ('open', 'seen', 'underpaid', 'expired', 'replaced');
select pg_temp.quote('TR-9618-1', 'b18', 'usdc-base'); select app.door(:'fin', 'aal2', 'staff_do', 'invoice_void', jsonb_build_object('id', pg_temp.inv('TR-9618-1'), 'reason', 'Wrong'));
select pg_temp.quote('TR-9617-1', 'a17', 'usdc-base'); select pg_temp.quote('TR-9617-1', 'a17', 'usdc-base');
select pg_temp.coins('b18c', 250000000) as m2 \gset
rollback;
begin;
update app.crypto_quote set status = 'lapsed' where status in ('open', 'seen', 'underpaid', 'expired', 'replaced');
select pg_temp.quote('TR-9618-1', 'b18', 'usdt-ethereum');
select pg_temp.quote('TR-9617-1', 'a17', 'usdc-base'); select pg_temp.quote('TR-9617-1', 'a17', 'usdc-base');
select pg_temp.coins('b18d', 500010000 + 7770000) as m3 \gset
rollback;
begin;
update app.crypto_quote set status = 'lapsed' where status in ('open', 'seen', 'underpaid', 'expired', 'replaced');
select pg_temp.quote('TR-9617-1', 'a17', 'usdc-base'); select pg_temp.paid(:'fin', pg_temp.inv('TR-9617-1'), 500, 'a17h');
update app.crypto_quote set created_at = created_at - interval '40 minutes', expires_at = now() - interval '5 minutes' where invoice_id = pg_temp.inv('TR-9617-1'); select app.crypto_tick();
select status as s4 from app.crypto_quote where invoice_id = pg_temp.inv('TR-9617-1') \gset
select pg_temp.coins('b18e', 80000000) as m4 \gset
rollback;
-- as on main, how long an amount is watched does not change when its invoice is paid: a second watched amount sends an odd one to Finance
begin;
update app.crypto_quote set status = 'lapsed' where status in ('open', 'seen', 'underpaid', 'expired', 'replaced');
select pg_temp.quote('TR-9617-1', 'a17', 'usdc-base'); select pg_temp.quote('TR-9617-1', 'a17', 'usdc-base');
select pg_temp.coins('a17x', (select amount_units from app.crypto_quote where invoice_id = pg_temp.inv('TR-9617-1') and status = 'open'));
select pg_temp.quote('TR-9618-1', 'b18', 'usdc-base');
select pg_temp.coins('a17y', 80000000) as m5 \gset
select (select status from app.invoice where number = 'TR-9617-1') || ' ' || (select paid_cents from app.invoice where number = 'TR-9618-1') || ' ' ||
  (select count(*) from app.email_job where to_address = 'tr-9618@example.test' and code in ('crypto_seen', 'crypto_underpaid')) as p5 \gset
rollback;
begin;
update app.crypto_quote set status = 'lapsed' where status in ('open', 'seen', 'underpaid', 'expired', 'replaced');
select pg_temp.quote('TR-9617-1', 'a17', 'usdc-base'); select pg_temp.paid(:'fin', pg_temp.inv('TR-9617-1'), 500, 'a17z');
select pg_temp.quote('TR-9618-1', 'b18', 'usdc-base');
select pg_temp.coins('a17w', 80000000) as m6 \gset
select (select status from app.invoice where number = 'TR-9617-1') || ' ' || (select paid_cents from app.invoice where number = 'TR-9618-1') as p6 \gset
rollback;
select test.ok('a client who paid before sends more: Finance looks, nobody else is credited', :'m1' = 'none' and :'p1' = '0');
select test.eq('coins for a voided invoice wait for Finance', :'m2', 'none');
select test.eq('coins in the wrong coin wait for Finance', :'m3', 'none');
select test.ok('a client who took two amounts and paid the second sends more: not credited to the other client, who gets no email', :'m5' = 'none' and :'p5' = 'paid 0 0');
select test.ok('a client whose invoice was paid by hand sends more: not credited to the other client', :'m6' = 'none' and :'p6' = 'paid 0');
select test.ok('coins after an invoice was paid by hand wait for Finance', :'s4' = 'cancelled' and :'m4' = 'none');

-- money and the price of a project move one at a time: each of these takes the project before it takes a payment, an amount or an invoice
select test.eq('the lock comes first', (select string_agg(p.proname, ',' order by p.proname) from pg_proc p where p.pronamespace = 'app'::regnamespace
  and p.proname in ('invoice_void', 'invoice_record_payment', 'crypto_transfer_link', 'refund_ask_add', 'refund_decide', 'refund_sent', 'crypto_quote_make', 'crypto_settle', 'crypto_extra_settle', 'scope_change_apply')
  and not (position('project_lock(' in p.prosrc) > 0 and position('project_lock(' in p.prosrc) < position('for update' in p.prosrc || ' for update'))), null);
update app.setting set value = '30' where key = 'billing.discount_max_pct';
