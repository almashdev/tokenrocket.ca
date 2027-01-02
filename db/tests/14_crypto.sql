-- 0027 crypto payments: wallets hold public addresses only; quotes lock a rate and a unique amount; the watcher's
-- transfers move a quote through seen, confirmed, under or over paid; expiry, late and dropped transfers; Bitcoin
-- addresses per invoice; Finance links, ignores and records by hand; nothing sends funds.
select test.suite('crypto');
select test.mk_staff('cradm', 'admin') as adm \gset
select test.mk_staff('crfin', 'finance') as fin \gset
select test.mk_staff('crsales', 'sales') as sal \gset

-- a USD project with a signed statement and three open invoices
insert into app.lead (form, name, email, project_name) values ('contact', 'Vega Client', 'vega@example.test', 'Vega');
insert into app.enquiry (number, lead_id, project_name, token_hash, assignee_id) select 'TR-9101', id, 'Vega', repeat('a', 63) || '1', :'sal' from app.lead where email = 'vega@example.test';
select id as enq from app.enquiry where number = 'TR-9101' \gset
select app.door(:'adm', 'aal2', 'staff_do', 'proposal_save', jsonb_build_object('enquiry_id', :'enq', 'lines', jsonb_build_array(jsonb_build_object('name', 'Launch', 'amount', '1000'))));
select app.door(:'adm', 'aal2', 'staff_do', 'proposal_send', jsonb_build_object('id', (select id from app.proposal where enquiry_id = :'enq'), 'token', 'tokentokentokentokencr01', 'token_sha256', repeat('9', 63) || '1'));
select app.proposal_accept(repeat('9', 63) || '1', '{"terms":true}');
select id as proj, client_id as cl from app.project where enquiry_id = :'enq' \gset
update app.project set status = 'signed', signed_at = now() where id = :'proj';
select id as dep from app.invoice where project_id = :'proj' and kind = 'deposit' \gset
select app.invoice_add(:'proj', 'other', 'Extra one', 20000) as inv2 \gset
select app.invoice_add(:'proj', 'other', 'Extra two', 30000) as inv3 \gset
select app.invoice_add(:'proj', 'other', 'Extra three', 40000) as inv4 \gset
select app.crypto_pay_begin(jsonb_build_object('invoice_id', :'dep', 'client_id', :'cl', 'token_sha256', repeat('1', 63) || 'a'));
select app.crypto_pay_begin(jsonb_build_object('invoice_id', :'inv2', 'client_id', :'cl', 'token_sha256', repeat('1', 63) || 'b'));
select app.crypto_pay_begin(jsonb_build_object('invoice_id', :'inv3', 'client_id', :'cl', 'token_sha256', repeat('1', 63) || 'c'));
select app.crypto_pay_begin(jsonb_build_object('invoice_id', :'inv4', 'client_id', :'cl', 'token_sha256', repeat('1', 63) || 'd'));
select test.throws('a pay link for a closed account or a stranger is refused', format($$select app.crypto_pay_begin('{"invoice_id":"%s","client_id":"%s","token_sha256":"%s"}')$$, :'dep', gen_random_uuid(), repeat('2', 64)), '%not found%');

-- wallets: Admin only, public addresses only
select test.throws('Finance cannot change wallets', format($$select app.door(%L, 'aal2', 'admin_do', 'wallet_save', '{"chain":"base","address":"0x52908400098527886E0F7030069857D2E4169EE7"}')$$, :'fin'), '%administrators%');
select test.throws('Sales cannot read wallets', format($$select app.door(%L, 'aal2', 'admin_read', 'wallets', '{}')$$, :'sal'), '%administrators%');
select test.throws('a recovery phrase is refused', format($$select app.door(%L, 'aal2', 'admin_do', 'wallet_save', '{"chain":"base","address":"abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about"}')$$, :'adm'), '%private key or a recovery phrase%');
select test.throws('a raw private key is refused', format($$select app.door(%L, 'aal2', 'admin_do', 'wallet_save', '{"chain":"ethereum","address":"0x%s"}')$$, :'adm', repeat('4c', 32)), '%private key%');
select test.throws('an extended private key is refused', format($$select app.door(%L, 'aal2', 'admin_do', 'wallet_save', '{"chain":"bitcoin","xpub":"xprv9s21ZrQH143K3QTDL4LXw2F7HEK3wJUD2nW2nRk4stbPy6cq3jPPqjiChkVvvNKmPGJxWUtg6LnF5kejMRNNU3TGtRBeJgk33yuGBxrMPHi"}')$$, :'adm'), '%private key%');
select test.throws('a key paste in the label is refused too', format($$select app.door(%L, 'aal2', 'admin_do', 'wallet_save', '{"chain":"base","address":"0x52908400098527886E0F7030069857D2E4169EE7","label":"%s"}')$$, :'adm', repeat('ab', 32)), '%private key%');
select test.throws('an address of another network is refused', format($$select app.door(%L, 'aal2', 'admin_do', 'wallet_save', '{"chain":"tron","address":"0x52908400098527886E0F7030069857D2E4169EE7"}')$$, :'adm'), '%not a Tron address%');
select test.throws('an xpub is Bitcoin only', format($$select app.door(%L, 'aal2', 'admin_do', 'wallet_save', '{"chain":"base","xpub":"zpub6rFR7y4Q2AijBEqTUquhVz398htDFrtymD9xYYfG1m4wAcvPhXNfE3EfH1r1ADqtfSdVCToUG868RvUUkgDKf31mGDtKsAYz2oz2AGutZYs"}')$$, :'adm'), '%Bitcoin only%');
select test.ok('a key can never be stored even past the function', (select count(*) from app.crypto_wallet where chain <> 'tron') = 0);
select test.throws('the table refuses a key directly', $$insert into app.crypto_wallet (chain, address, label) values ('base', '0x52908400098527886E0F7030069857D2E4169EE7', repeat('ab', 32))$$, '%check%');
select app.door(:'adm', 'aal2', 'admin_do', 'wallet_save', '{"chain":"base","address":"0x0000000000000000000000000000000000000b01","label":"Old"}');
select app.door(:'adm', 'aal2', 'admin_do', 'wallet_save', '{"chain":"base","address":"0x52908400098527886E0F7030069857D2E4169EE7","label":"Main"}');
select test.ok('one active wallet per chain; the old one is kept, retired and audited', (select count(*) from app.crypto_wallet where chain = 'base' and active) = 1
  and exists (select 1 from app.crypto_wallet where address = '0x0000000000000000000000000000000000000b01' and not active and retired_by = :'adm')
  and (select count(*) from app.audit_log where action = 'crypto_wallet_save' and detail ->> 'chain' = 'base') = 2);
select test.eq('only coins on a chain with a wallet are offered', (select string_agg(x ->> 'code', ',') from jsonb_array_elements(app.crypto_pay_view(repeat('1', 63) || 'a') -> 'offered') x where x ->> 'chain' <> 'tron'), 'usdc-base,eth-base');
select test.throws('a coin with no wallet cannot be quoted', format($$select app.crypto_quote_prepare(%L, 'usdt-solana')$$, repeat('1', 63) || 'a'), '%not offered%');
select (app.crypto_quote_prepare(repeat('1', 63) || 'a', 'usdc-base') ->> 'wallet_id') as wal \gset

-- quotes: a stablecoin in its own currency is one to one; the amount must match the rate; every amount is unique
select test.eq('the deposit is due in full', (app.crypto_quote_prepare(repeat('1', 63) || 'a', 'usdc-base') ->> 'due_cents'), '50000');
select test.throws('a stablecoin in USD is not repriced', format($$select app.crypto_quote_make(%L, '{"asset_code":"usdc-base","wallet_id":"%s","rate":"0.99","rate_source":"x","base_units":"505051000"}')$$, repeat('1', 63) || 'a', :'wal'), '%one to one%');
select test.throws('an amount below the rate is refused', format($$select app.crypto_quote_make(%L, '{"asset_code":"usdc-base","wallet_id":"%s","rate":"1","rate_source":"peg","base_units":"499990000"}')$$, repeat('1', 63) || 'a', :'wal'), '%does not match the rate%');
select test.throws('an amount far above the rate is refused', format($$select app.crypto_quote_make(%L, '{"asset_code":"usdc-base","wallet_id":"%s","rate":"1","rate_source":"peg","base_units":"510000000"}')$$, repeat('1', 63) || 'a', :'wal'), '%does not match the rate%');
select app.crypto_quote_make(repeat('1', 63) || 'a', jsonb_build_object('asset_code', 'usdc-base', 'wallet_id', :'wal', 'rate', '1', 'rate_source', 'peg', 'base_units', '500000000')) ->> 'id' as qa \gset
select test.ok('the amount is the invoice plus a tag of 1 to 99 cents', (select amount_units - 500000000 between 10000 and 990000 and amount_units % 10000 = 0 and tag_units = amount_units - 500000000 from app.crypto_quote where id = :'qa'));
select test.ok('the quote holds the rate for the window and is watched after it', (select expires_at between now() + interval '29 minutes' and now() + interval '31 minutes' and watch_until = expires_at + interval '48 hours' from app.crypto_quote where id = :'qa'));
select test.ok('the client is emailed how to pay, and once only for a quick switch back', exists (select 1 from app.email_job where code = 'crypto_awaiting' and to_address = 'vega@example.test'));
-- the same 500.00 on invoice two: a different tag; the tag space is never shared by two watched quotes
update app.invoice set subtotal_cents = 50000, total_cents = 50000 where id = :'inv2';
select app.crypto_quote_make(repeat('1', 63) || 'b', jsonb_build_object('asset_code', 'usdc-base', 'wallet_id', :'wal', 'rate', '1', 'rate_source', 'peg', 'base_units', '500000000')) ->> 'id' as qb \gset
select test.ok('two invoices of the same amount get different amounts to send', (select amount_units from app.crypto_quote where id = :'qa') <> (select amount_units from app.crypto_quote where id = :'qb'));
select app.crypto_quote_make(repeat('1', 63) || 'b', jsonb_build_object('asset_code', 'usdc-base', 'wallet_id', :'wal', 'rate', '1', 'rate_source', 'peg', 'base_units', '500000000')) ->> 'id' as qb2 \gset
select test.ok('a fresh quote replaces the open one, which stays watched', (select status from app.crypto_quote where id = :'qb') = 'replaced' and (select status from app.crypto_quote where id = :'qb2') = 'open'
  and (select count(*) from app.email_job where code = 'crypto_awaiting' and data ->> 'invoice' = (select number from app.invoice where id = :'inv2')) = 1);

-- the watcher: seen, then confirmed
select (select amount_units from app.crypto_quote where id = :'qa') as ua \gset
select app.crypto_transfers_save(jsonb_build_object('transfers', jsonb_build_array(jsonb_build_object('asset_code', 'usdc-base', 'tx_hash', '0x' || md5('a1') || md5('a1b'), 'idx', 3,
  'to', '0x52908400098527886E0F7030069857D2E4169EE7', 'from', '0x00000000000000000000000000000000000000c1', 'units', :'ua', 'confirmations', 2))));
select test.ok('seen: the quote waits for confirmations and the client is told', (select status from app.crypto_quote where id = :'qa') = 'seen' and exists (select 1 from app.notice where code = 'crypto_seen')
  and (select status from app.invoice where id = :'dep') = 'open' and not exists (select 1 from app.payment where quote_id = :'qa'));
select test.eq('found by its exact amount', (select match from app.crypto_transfer where tx_hash = '0x' || md5('a1') || md5('a1b')), 'exact');
select test.throws('no new quote while a transfer is on its way', format($$select app.crypto_quote_prepare(%L, 'eth-base')$$, repeat('1', 63) || 'a'), '%Wait for it to confirm%');
select app.crypto_transfers_save(jsonb_build_object('transfers', jsonb_build_array(jsonb_build_object('asset_code', 'usdc-base', 'tx_hash', '0x' || md5('a1') || md5('a1b'), 'idx', 3,
  'to', '0x52908400098527886E0F7030069857D2E4169EE7', 'units', :'ua', 'confirmations', 30))));
select test.ok('confirmed: paid, one payment, the deposit starts the project', (select status from app.crypto_quote where id = :'qa') = 'paid' and (select status from app.invoice where id = :'dep') = 'paid'
  and (select count(*) from app.payment where quote_id = :'qa') = 1 and (select amount_cents from app.payment where quote_id = :'qa') = 50000 and (select status from app.project where id = :'proj') = 'deposit_paid');
select app.crypto_transfers_save(jsonb_build_object('transfers', jsonb_build_array(jsonb_build_object('asset_code', 'usdc-base', 'tx_hash', '0x' || md5('a1') || md5('a1b'), 'idx', 3,
  'to', '0x52908400098527886E0F7030069857D2E4169EE7', 'units', :'ua', 'confirmations', 90))));
select test.eq('the same transfer reported again changes nothing', (select count(*) from app.payment where quote_id = :'qa'), 1::bigint);

-- under: the share received is credited and the rest stays due; within the tolerance it is paid in full
select (select amount_units from app.crypto_quote where id = :'qb2') as ub \gset
select app.crypto_transfers_save(jsonb_build_object('transfers', jsonb_build_array(jsonb_build_object('asset_code', 'usdc-base', 'tx_hash', '0x' || md5('b1') || md5('b1b'),
  'to', '0x52908400098527886E0F7030069857D2E4169EE7', 'units', (:'ub'::numeric / 2)::text, 'confirmations', 30))));
select test.eq('with two quotes watched on the address, a different amount waits for Finance', (select match from app.crypto_transfer where tx_hash = '0x' || md5('b1') || md5('b1b')), 'none');
select test.ok('an unmatched transfer raises an alert and a Finance to-do', exists (select 1 from app.todo where subject like 'crypto_transfer:%' and done_at is null) and exists (select 1 from app.alert where code = 'crypto_check'));
update app.crypto_quote set status = 'lapsed' where id = :'qb';
select app.crypto_transfers_save(jsonb_build_object('transfers', jsonb_build_array(jsonb_build_object('asset_code', 'usdc-base', 'tx_hash', '0x' || md5('b2') || md5('b2b'),
  'to', '0x52908400098527886E0F7030069857D2E4169EE7', 'units', (:'ub'::numeric / 2)::text, 'confirmations', 30))));
select test.ok('with one quote watched, a different amount is matched to it and credited in part', (select match from app.crypto_transfer where tx_hash = '0x' || md5('b2') || md5('b2b')) = 'single'
  and (select status || ':' || credited_cents from app.crypto_quote where id = :'qb2') = 'underpaid:' || floor(50000 * (:'ub'::numeric / 2) / :'ub'::numeric)::bigint
  and (select status from app.invoice where id = :'inv2') = 'open' and exists (select 1 from app.notice where code = 'crypto_underpaid'));
select app.crypto_transfers_save(jsonb_build_object('transfers', jsonb_build_array(jsonb_build_object('asset_code', 'usdc-base', 'tx_hash', '0x' || md5('b3') || md5('b3b'),
  'to', '0x52908400098527886E0F7030069857D2E4169EE7', 'units', (:'ub'::numeric / 2 - 1000000)::text, 'confirmations', 30))));
select test.ok('a top-up within the tolerance pays it in full', (select status from app.crypto_quote where id = :'qb2') = 'paid' and (select status from app.invoice where id = :'inv2') = 'paid');

-- Finance: link or ignore what matched nothing; record by hand within the limit
select id as tnone from app.crypto_transfer where match = 'none' \gset
select test.throws('Sales cannot link a transfer', format($$select app.door(%L, 'aal2', 'staff_do', 'crypto_transfer_link', '{"transfer_id":"%s","invoice_id":"%s","amount":"100"}')$$, :'sal', :'tnone', :'inv3'), '%Finance or an Admin%');
select test.throws('a link is never above what is due', format($$select app.door(%L, 'aal2', 'staff_do', 'crypto_transfer_link', '{"transfer_id":"%s","invoice_id":"%s","amount":"301"}')$$, :'fin', :'tnone', :'inv3'), '%still due%');
select test.throws('a coin worth a dollar is not linked as worth 250', $$select app.crypto_worth_check('usdc-base', 1000000, 'usd', 25000, true)$$, '%worth about%');
select test.lives('a stablecoin at its own worth is fine', $$select app.crypto_worth_check('usdc-base', 250000000, 'usd', 25000, true)$$);
select test.throws('with no price to compare, an Admin links it', $$select app.crypto_worth_check('sol-solana', 1000, 'cad', 400000, true)$$, '%An Admin links this one%');
select test.lives('a payment written down by hand passes without a price', $$select app.crypto_worth_check('sol-solana', 1000, 'cad', 400000, false)$$);
select app.door(:'fin', 'aal2', 'staff_do', 'crypto_transfer_link', jsonb_build_object('transfer_id', :'tnone', 'invoice_id', :'inv3', 'amount', '250'));
select test.ok('linked: credited to the invoice, the to-do is done', (select paid_cents from app.invoice where id = :'inv3') = 25000 and (select match from app.crypto_transfer where id = :'tnone') = 'linked'
  and not exists (select 1 from app.todo where subject = 'crypto_transfer:' || :'tnone' and done_at is null));
select test.throws('a transfer is linked once', format($$select app.door(%L, 'aal2', 'staff_do', 'crypto_transfer_link', '{"transfer_id":"%s","invoice_id":"%s","amount":"1"}')$$, :'fin', :'tnone', :'inv3'), '%already handled%');
select test.throws('a hash of the wrong network is refused', format($$select app.door(%L, 'aal2', 'staff_do', 'invoice_record_payment', '{"invoice_id":"%s","asset_code":"btc-bitcoin","tx_hash":"0x12","amount":"10"}')$$, :'fin', :'inv3'), '%hash of Bitcoin%');
select app.door(:'fin', 'aal2', 'staff_do', 'invoice_record_payment', jsonb_build_object('invoice_id', :'inv3', 'asset_code', 'btc-bitcoin', 'tx_hash', upper(repeat('e1', 32)), 'amount', '50', 'units', '0.0005'));
select test.ok('recorded by hand: paid, hash kept lower case, coin amount in units', (select status from app.invoice where id = :'inv3') = 'paid'
  and exists (select 1 from app.payment where kind = 'manual' and tx_hash = repeat('e1', 32) and amount_units = 50000));
select test.throws('the same transaction is recorded once', format($$select app.door(%L, 'aal2', 'staff_do', 'invoice_record_payment', '{"invoice_id":"%s","asset_code":"btc-bitcoin","tx_hash":"%s","amount":"1"}')$$, :'fin', :'inv4', repeat('e1', 32)), '%already recorded%');
update app.manual_payment_limit set max_cents = 1000 where role = 'finance';
select test.throws('above the role''s limit it is refused', format($$select app.door(%L, 'aal2', 'staff_do', 'invoice_record_payment', '{"invoice_id":"%s","asset_code":"btc-bitcoin","tx_hash":"%s","amount":"20"}')$$, :'fin', :'inv4', repeat('e2', 32)), '%up to%');
update app.manual_payment_limit set max_cents = 2500000 where role = 'finance';

-- dust is ignored; a transfer older than anything watched there is not taken
select app.crypto_pay_begin(jsonb_build_object('invoice_id', :'inv4', 'client_id', :'cl', 'token_sha256', repeat('1', 63) || 'e'));
select app.crypto_quote_make(repeat('1', 63) || 'd', jsonb_build_object('asset_code', 'eth-base', 'wallet_id', :'wal', 'rate', '2000', 'rate_source', 'test', 'base_units', '200000000000000000')) ->> 'id' as qd \gset
select test.eq('ETH at 2000 USD: 400.00 is 0.2 ETH plus a tag in the seventh decimal', (select (amount_units - 200000000000000000) % 100000000000 = 0 and amount_units > 200000000000000000 from app.crypto_quote where id = :'qd'), true);
select app.crypto_transfers_save(jsonb_build_object('transfers', jsonb_build_array(
  jsonb_build_object('asset_code', 'eth-base', 'tx_hash', '0x' || md5('d0') || md5('d0b'), 'to', '0x52908400098527886E0F7030069857D2E4169EE7', 'units', '1000', 'confirmations', 1),
  jsonb_build_object('asset_code', 'eth-base', 'tx_hash', '0x' || md5('d9') || md5('d9b'), 'to', '0x52908400098527886E0F7030069857D2E4169EE7', 'units', '200000000000000000', 'confirmations', 900, 'at', now() - interval '3 days'))));
select test.ok('dust is kept as dust, and an old transfer is not taken at all', (select match from app.crypto_transfer where tx_hash = '0x' || md5('d0') || md5('d0b')) = 'dust'
  and not exists (select 1 from app.crypto_transfer where tx_hash = '0x' || md5('d9') || md5('d9b')) and (select status from app.crypto_quote where id = :'qd') = 'open');

-- expiry, then a late transfer at the held rate (flagged for Finance when the coin is not a stablecoin)
update app.crypto_quote set expires_at = now() - interval '1 minute', created_at = now() - interval '40 minutes' where id = :'qd';
select app.crypto_tick();
select test.ok('expired: the client is told and the quote is still watched', (select status from app.crypto_quote where id = :'qd') = 'expired' and exists (select 1 from app.notice where code = 'crypto_quote_expired'));
select (select amount_units from app.crypto_quote where id = :'qd') as ud \gset
select app.crypto_transfers_save(jsonb_build_object('transfers', jsonb_build_array(jsonb_build_object('asset_code', 'eth-base', 'tx_hash', '0x' || md5('d1') || md5('d1b'),
  'to', '0x52908400098527886E0F7030069857D2E4169EE7', 'units', :'ud', 'confirmations', 1))));
select test.eq('a transfer seen in time is seen', (select status from app.crypto_quote where id = :'qd'), 'seen');
-- it vanishes from the chain: dropped, and the quote goes back to expired
update app.crypto_transfer set last_seen_at = now() - interval '7 hours' where tx_hash = '0x' || md5('d1') || md5('d1b');
select app.crypto_tick();
select test.ok('a transfer gone for hours is dropped and the quote reopens', (select status from app.crypto_transfer where tx_hash = '0x' || md5('d1') || md5('d1b')) = 'dropped'
  and (select status from app.crypto_quote where id = :'qd') = 'expired');
select test.ok('a dropped transfer tells the client the payment did not complete, once', (select count(*) from app.notice where code = 'crypto_dropped') = 1
  and exists (select 1 from app.email_job where code = 'crypto_dropped'));
select app.crypto_transfers_save(jsonb_build_object('transfers', jsonb_build_array(jsonb_build_object('asset_code', 'eth-base', 'tx_hash', '0x' || md5('d2') || md5('d2b'),
  'to', '0x52908400098527886E0F7030069857D2E4169EE7', 'units', (:'ud'::numeric * 2)::text, 'confirmations', 40))));
select test.ok('late and twice the amount: credited what is due, flagged over-paid and late for Finance', (select status || ':' || late from app.crypto_quote where id = :'qd') = 'overpaid:true'
  and (select status from app.invoice where id = :'inv4') = 'paid' and exists (select 1 from app.todo where subject = 'crypto_overpaid:' || :'qd') and exists (select 1 from app.todo where subject = 'crypto_late:' || :'qd')
  and exists (select 1 from app.notice where code = 'crypto_overpaid'));
-- the extra is settled with a record: credited to an open invoice, or sent back by hand (0086)
select app.invoice_add(:'proj', 'other', 'Extra for the extra', 50000) as invx \gset
select x as ex from jsonb_array_elements(app.door(:'fin', 'aal2', 'staff_read', 'payments', '{}') -> 'extras') x where x ->> 'id' = :'qd' \gset
select test.eq('Finance sees what the extra is worth at the held rate', (:'ex'::jsonb ->> 'cents')::int, 40000);
select test.ok('and only invoices it fits on', (:'ex'::jsonb -> 'invoices')::text like '%' || :'invx' || '%' and (:'ex'::jsonb -> 'invoices')::text not like '%' || :'inv4' || '%');
select test.throws('Sales cannot settle it', format($$select app.door(%L, 'aal2', 'staff_do', 'crypto_extra_settle', '{"quote_id":"%s","how":"credited","invoice_id":"%s"}')$$, :'sal', :'qd', :'invx'), '%Finance or an Admin%');
select test.throws('it says how', format($$select app.door(%L, 'aal2', 'staff_do', 'crypto_extra_settle', '{"quote_id":"%s"}')$$, :'fin', :'qd'), '%sent back or credited%');
select test.throws('our own address is refused', format($$select app.door(%L, 'aal2', 'staff_do', 'crypto_extra_settle', '{"quote_id":"%s","how":"returned","to_address":"0x52908400098527886E0F7030069857D2E4169EE7","tx_hash":"%s"}')$$, :'fin', :'qd', '0x' || repeat('e', 64)), '%our own receiving%');
select test.throws('the client''s own transfer is not the one that sent it back', format($$select app.door(%L, 'aal2', 'staff_do', 'crypto_extra_settle', '{"quote_id":"%s","how":"returned","to_address":"0x0000000000000000000000000000000000000001","tx_hash":"%s"}')$$, :'fin', :'qd', '0x' || md5('d2') || md5('d2b')), '%own transfer%');
select test.throws('a paid invoice takes no credit', format($$select app.door(%L, 'aal2', 'staff_do', 'crypto_extra_settle', '{"quote_id":"%s","how":"credited","invoice_id":"%s"}')$$, :'fin', :'qd', :'inv4'), '%Pick an open invoice%');
begin;
update app.setting set value = '30000' where key = 'billing.refund_finance_limit_cents';
select test.throws('above the Finance limit an Admin records it', format($$select app.door(%L, 'aal2', 'staff_do', 'crypto_extra_settle', '{"quote_id":"%s","how":"returned","to_address":"0x0000000000000000000000000000000000000001","tx_hash":"%s"}')$$, :'fin', :'qd', '0x' || repeat('e', 64)), '%above the Finance limit%');
select test.eq('and Finance is told so on the list', (select x ->> 'can_return' from jsonb_array_elements(app.door(:'fin', 'aal2', 'staff_read', 'payments', '{}') -> 'extras') x where x ->> 'id' = :'qd'), 'false');
savepoint used;
update app.crypto_quote set extra_hashes = array['0x' || repeat('e', 64)] where id = (select id from app.crypto_quote where id <> :'qd' limit 1);
select test.throws('one transfer settles one extra', format($$select app.door(%L, 'aal2', 'staff_do', 'crypto_extra_settle', '{"quote_id":"%s","how":"returned","to_address":"0x0000000000000000000000000000000000000001","tx_hash":"%s"}')$$, :'adm', :'qd', '0x' || repeat('e', 64)), '%already recorded for another%');
rollback to used;
update app.invoice set kind = 'deposit' where id = :'invx';
-- the project as it was before the signature (0163: a deposit that is open again on a signed project takes money)
set local session_replication_role = replica;
update app.project set status = 'accepted', signed_at = null where id = :'proj';
set local session_replication_role = origin;
select test.throws('a deposit takes no credit before the signature', format($$select app.door(%L, 'aal2', 'staff_do', 'crypto_extra_settle', '{"quote_id":"%s","how":"credited","invoice_id":"%s"}')$$, :'adm', :'qd', :'invx'), '%Pick an open invoice%');
rollback to used;
select app.door(:'adm', 'aal2', 'staff_do', 'crypto_extra_settle', jsonb_build_object('quote_id', :'qd', 'how', 'returned', 'to_address', '0x0000000000000000000000000000000000000001', 'tx_hash', '0x' || repeat('e', 64)));
select test.ok('sent back: the client gets the hash, the to-do closes, no invoice changes', exists (select 1 from app.notice where code = 'refund_issued') and exists (select 1 from app.todo where subject = 'crypto_overpaid:' || :'qd' and done_at is not null)
  and (select paid_cents from app.invoice where id = :'inv4') = 40000 and (select paid_cents from app.invoice where id = :'invx') = 0);
rollback;
select app.door(:'fin', 'aal2', 'staff_do', 'crypto_extra_settle', jsonb_build_object('quote_id', :'qd', 'how', 'credited', 'invoice_id', :'invx'));
select test.ok('credited: the other invoice is paid down once, with the same transfer', (select paid_cents from app.invoice where id = :'invx') = 40000 and exists (select 1 from app.todo where subject = 'crypto_overpaid:' || :'qd' and done_at is not null));
select test.throws('the same extra is not settled twice', format($$select app.door(%L, 'aal2', 'staff_do', 'crypto_extra_settle', '{"quote_id":"%s","how":"credited","invoice_id":"%s"}')$$, :'fin', :'qd', :'invx'), '%already settled%');
select test.ok('and leaves the list', (app.door(:'fin', 'aal2', 'staff_read', 'payments', '{}') -> 'extras')::text not like '%' || :'qd' || '%');

-- Bitcoin with a zpub: each invoice its own address, reused by its later quotes, matched by address
select app.invoice_add(:'proj', 'other', 'Extra four', 10000) as inv5 \gset
select app.crypto_pay_begin(jsonb_build_object('invoice_id', :'inv5', 'client_id', :'cl', 'token_sha256', repeat('1', 63) || 'f'));
select app.door(:'adm', 'aal2', 'admin_do', 'wallet_save', '{"chain":"bitcoin","xpub":"zpub6rFR7y4Q2AijBEqTUquhVz398htDFrtymD9xYYfG1m4wAcvPhXNfE3EfH1r1ADqtfSdVCToUG868RvUUkgDKf31mGDtKsAYz2oz2AGutZYs"}');
select app.crypto_quote_prepare(repeat('1', 63) || 'f', 'btc-bitcoin') as prep \gset
select test.eq('the first invoice takes index 0', (:'prep'::jsonb ->> 'next_index'), '0');
select test.throws('an index other than the next one is refused', format($$select app.crypto_quote_make(%L, '{"asset_code":"btc-bitcoin","wallet_id":"%s","rate":"100000","rate_source":"test","base_units":"100000","index":5,"address":"bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu"}')$$,
  repeat('1', 63) || 'f', :'prep'::jsonb ->> 'wallet_id'), '%could not be made%');
select app.crypto_quote_make(repeat('1', 63) || 'f', jsonb_build_object('asset_code', 'btc-bitcoin', 'wallet_id', :'prep'::jsonb ->> 'wallet_id', 'rate', '100000', 'rate_source', 'test', 'base_units', '100000',
  'index', 0, 'address', 'bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu')) ->> 'id' as qf \gset
select test.ok('no tag on an address of its own', (select amount_units = 100000 and tag_units = 0 and derive_index = 0 from app.crypto_quote where id = :'qf'));
select test.eq('the next quote of the invoice reuses its address', (app.crypto_quote_prepare(repeat('1', 63) || 'f', 'btc-bitcoin') -> 'derived' ->> 'address'), 'bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu');
select app.crypto_transfers_save(jsonb_build_object('transfers', jsonb_build_array(jsonb_build_object('asset_code', 'btc-bitcoin', 'tx_hash', repeat('f1', 32), 'idx', 1,
  'to', 'bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu', 'units', '100000', 'confirmations', 2))));
select test.ok('matched by address and paid at 2 confirmations', (select match from app.crypto_transfer where tx_hash = repeat('f1', 32)) = 'address' and (select status from app.invoice where id = :'inv5') = 'paid');

-- voiding cancels the open quote; watches end; staff reads
select app.invoice_add(:'proj', 'other', 'Extra five', 10000) as inv6 \gset
select app.crypto_pay_begin(jsonb_build_object('invoice_id', :'inv6', 'client_id', :'cl', 'token_sha256', repeat('3', 64)));
select app.crypto_quote_make(repeat('3', 64), jsonb_build_object('asset_code', 'usdc-base', 'wallet_id', :'wal', 'rate', '1', 'rate_source', 'peg', 'base_units', '100000000')) ->> 'id' as qg \gset
select app.door(:'fin', 'aal2', 'staff_do', 'invoice_void', jsonb_build_object('id', :'inv6', 'reason', 'Not needed'));
select test.eq('a voided invoice cancels its open quote', (select status from app.crypto_quote where id = :'qg'), 'cancelled');
update app.crypto_quote set watch_until = now() - interval '1 minute', expires_at = now() - interval '2 minutes' where status = 'underpaid' or status = 'expired';
select app.crypto_tick();
select test.ok('a watch that ends lapses', not exists (select 1 from app.crypto_quote where status in ('expired', 'underpaid') and watch_until < now()));
select test.ok('Finance reads unmatched transfers, watched quotes and wallets', (app.door(:'fin', 'aal2', 'staff_read', 'payments', '{}') ? 'unmatched') and jsonb_array_length(app.door(:'fin', 'aal2', 'staff_read', 'payments', '{}') -> 'wallets') = 3);
select test.lives('the project page reads quotes and payments', format($$select app.door(%L, 'aal2', 'staff_read', 'project', '{"id":"%s"}')$$, :'fin', :'proj'));
update app.crypto_quote set watch_until = now() - interval '1 minute', expires_at = now() - interval '2 minutes' where asset_code = 'btc-bitcoin';
select test.ok('the watcher list holds only what is still watched', not exists (select 1 from jsonb_array_elements(app.crypto_watch_list()) x where x ->> 'asset_code' = 'btc-bitcoin'));
select test.ok('the money summary reads coins', (app.int_money((now() at time zone 'America/Toronto')::date - 1, (now() at time zone 'America/Toronto')::date + 1) -> 'by_method') ? 'usdc-base');
select test.ok('data health runs clean on this data', jsonb_array_length(app.data_health(true)) = 0);
select app.door(:'adm', 'aal2', 'admin_do', 'asset_save', '{"code":"eth-base","enabled":false,"confirmations":"40"}');
select test.ok('an Admin switches a coin off and sets its confirmations', not exists (select 1 from jsonb_array_elements(app.crypto_offered()) x where x ->> 'code' = 'eth-base')
  and (select confirmations from app.crypto_asset where code = 'usdc-base') = 30 and (select confirmations from app.crypto_asset where code = 'eth-base') = 40);

-- 0028: the published texts speak of crypto, not cards or texts
select test.ok('the current terms and privacy policy cover crypto and no card', (select bool_and(body like '%crypto%' or body like '%transaction%') and bool_and(body not like '%card%') from app.legal_text l
  where version = (select max(version) from app.legal_text where code = l.code) and code in ('terms', 'privacy')));
select test.ok('the privacy policy says we send no texts', (select body like '%We do not send text messages%' from app.legal_text where code = 'privacy' order by version desc limit 1));
select test.ok('the statement of work clients sign now is the crypto version', (app.agreement_current('sow') ->> 'version') = '2' and (app.agreement_current('sow') ->> 'body') not like '%by card%'
  and (app.agreement_current('sow') ->> 'body') like '%network confirmations%');
