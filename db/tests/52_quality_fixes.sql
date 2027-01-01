-- 0076 REQ-034: what broke when every flow was broken on purpose stays fixed.
select test.suite('quality fixes');
select test.mk_staff('qfadm', 'admin') as adm \gset
select test.mk_staff('qffin', 'finance') as fin \gset
select test.mk_staff('qfsal', 'sales') as sal \gset
select test.mk_staff('qfdel', 'delivery') as del \gset

-- enquiry: the same day, a new message
select app.capture_enquiry('{"name":"Quin Fix","email":"qf@example.test","project_name":"Quin","stage":"idea","budget_band":"25k-50k","message":"First words","form":"contact"}', 'qf1') as c1 \gset
select test.ok('the enquiry is taken', (:'c1'::jsonb ->> 'ok')::boolean and not (:'c1'::jsonb ->> 'duplicate')::boolean);
select app.capture_enquiry('{"name":"Quin Fix","email":"qf@example.test","project_name":"Quin","stage":"idea","budget_band":"25k-50k","message":"Other words","form":"contact"}', 'qf1');
select app.capture_enquiry('{"name":"Quin Fix","email":"qf@example.test","project_name":"Quin","stage":"idea","budget_band":"25k-50k","message":"Other words","form":"contact"}', 'qf1');
select test.eq('a second message the same day is kept once as a note on the lead', (select count(*) from app.lead_note where lead_id = (:'c1'::jsonb ->> 'lead_id')::uuid and body = 'Sent again with a new message: Other words'), 1::bigint);
insert into app.email_suppression (address, reason) values ('qf-unsub@example.test', 'unsubscribe'), ('qf-bounce@example.test', 'bounce') on conflict do nothing;
select test.ok('someone who only left the marketing list still gets the link they ask for', (app.draft_save('{"email":"qf-unsub@example.test"}', 'qf2') ->> 'ok')::boolean);
select test.ok('an address that bounced does not', not (app.draft_save('{"email":"qf-bounce@example.test"}', 'qf2') ->> 'ok')::boolean);

-- a signed project with two invoices of the same amount
select (:'c1'::jsonb ->> 'enquiry_id') as enq, (:'c1'::jsonb ->> 'lead_id') as lead \gset
select app.door(:'adm', 'aal2', 'staff_do', 'proposal_save', jsonb_build_object('enquiry_id', :'enq', 'lines', jsonb_build_array(jsonb_build_object('name', 'Launch', 'amount', '1000'))));
insert into app.client (email, name, closed_at) values ('qf@example.test', 'Quin Fix', now());
select app.door(:'adm', 'aal2', 'staff_do', 'proposal_send', jsonb_build_object('id', (select id from app.proposal where enquiry_id = :'enq'), 'token', 'tokentokentokentokenqf01', 'token_sha256', repeat('8', 63) || '1'));
select test.ok('a new proposal reopens a closed account, on record', (select closed_at is null from app.client where email = 'qf@example.test') and exists (select 1 from app.audit_log where action = 'client_reopened'));
select app.proposal_accept(repeat('8', 63) || '1', '{"terms":true}');
select id as proj, client_id as cl from app.project where enquiry_id = :'enq' \gset
update app.project set status = 'signed', signed_at = now() where id = :'proj';
select app.invoice_add(:'proj', 'other', 'One', 20000) as i1 \gset
select app.invoice_add(:'proj', 'other', 'Two', 20000) as i2 \gset
select app.crypto_pay_begin(jsonb_build_object('invoice_id', :'i1', 'client_id', :'cl', 'token_sha256', repeat('7', 63) || 'a'));
select app.crypto_pay_begin(jsonb_build_object('invoice_id', :'i2', 'client_id', :'cl', 'token_sha256', repeat('7', 63) || 'b'));
update app.crypto_wallet set active = false, retired_at = now() where chain = 'base' and active;
select app.door(:'adm', 'aal2', 'admin_do', 'wallet_save', '{"chain":"base","address":"0x00000000000000000000000000000000000075a1","label":"Qf"}');
select id as wal from app.crypto_wallet where address = '0x00000000000000000000000000000000000075a1' \gset
create function pg_temp.save(p_asset text, p_hash text, p_units text, p_conf integer) returns jsonb language sql as $$
  select app.crypto_transfers_save(jsonb_build_object('transfers', jsonb_build_array(jsonb_build_object('asset_code', p_asset, 'tx_hash', '0x' || md5(p_hash) || md5(p_hash || 'q'), 'to', '0x00000000000000000000000000000000000075a1', 'units', p_units, 'confirmations', p_conf)))) $$;

-- prices
select test.throws('a stablecoin price from a broken feed is refused', format($$select app.crypto_quote_make(%L, '{"asset_code":"usdc-base","wallet_id":"%s","rate":"0.0001","rate_source":"test","base_units":"1"}')$$, repeat('7', 63) || 'a', :'wal'), '%one to one%');
select app.crypto_quote_make(repeat('7', 63) || 'a', jsonb_build_object('asset_code', 'usdc-base', 'wallet_id', :'wal', 'rate', '1', 'rate_source', 'peg', 'base_units', '200000000')) ->> 'id' as q1 \gset
insert into app.crypto_quote (invoice_id, client_id, asset_code, wallet_id, address, currency, due_cents, rate, rate_source, amount_units, expires_at, watch_until, status)
  values (:'i2', :'cl', 'eth-ethereum', :'wal', '0x00000000000000000000000000000000000075ff', 'usd', 20000, 4000, 'test', 77, now(), now(), 'lapsed');
update app.crypto_asset set enabled = true where code = 'eth-ethereum';
insert into app.crypto_wallet (chain, address) select 'ethereum', '0x00000000000000000000000000000000000075a2' where not exists (select 1 from app.crypto_wallet where chain = 'ethereum' and active);
select id as wale from app.crypto_wallet where chain = 'ethereum' and active \gset
select test.throws('a coin price a hundred times too low is refused', format($$select app.crypto_quote_make(%L, '{"asset_code":"eth-ethereum","wallet_id":"%s","rate":"40","rate_source":"test","base_units":"5000000000000000000"}')$$, repeat('7', 63) || 'b', :'wale'), '%could not be trusted%');
select test.lives('a normal move of the price is not', format($$select app.crypto_quote_make(%L, '{"asset_code":"eth-ethereum","wallet_id":"%s","rate":"5000","rate_source":"test","base_units":"40000000000000000"}')$$, repeat('7', 63) || 'b', :'wale'));

-- a network that cannot be read is not a payment that is gone
select amount_units as u1 from app.crypto_quote where id = :'q1' \gset
select pg_temp.save('usdc-base', 'qf-1', :'u1', 1);
select test.throws('an invoice with a payment on its way is not voided', format($$select app.door(%L, 'aal2', 'staff_do', 'invoice_void', '{"id":"%s","reason":"Mistake"}')$$, :'fin', :'i1'), '%on its way%');
select test.throws('nor is its project cancelled', format($$select app.door(%L, 'aal2', 'staff_do', 'project_status', '{"id":"%s","status":"cancelled","reason":"Stop"}')$$, :'adm', :'proj'), '%on its way%');
update app.crypto_transfer set last_seen_at = now() - interval '7 hours' where to_address like '%75a1';
select app.crypto_transfers_save('{"transfers":[],"down":["base"]}');
select app.crypto_tick();
select test.eq('while the network is down the transfer stays seen', (select status from app.crypto_transfer where to_address like '%75a1'), 'seen');
select pg_temp.save('usdc-base', 'qf-1', :'u1', 40);
select test.eq('and it is credited when the network answers', (select status from app.invoice where id = :'i1'), 'paid');

-- the amount a paid quote still watches is not given to another client, whose invoice a double send would then pay
create function pg_temp.requote() returns text language plpgsql as $$ begin perform app.crypto_quote_make(repeat('7', 63) || 'b', jsonb_build_object('asset_code', 'usdc-base', 'wallet_id', (select id from app.crypto_wallet where address like '%75a1'), 'rate', '1', 'rate_source', 'peg', 'base_units', '200000000')); return 'made'; exception when others then return sqlerrm; end $$;
begin;
update app.crypto_asset set tag_max = 1 where code = 'usdc-base';
update app.crypto_quote q set amount_units = 200000000 + x.step, tag_units = x.step from (select power(10::numeric, decimals - tag_decimals) step from app.crypto_asset where code = 'usdc-base') x where q.id = :'q1';
select pg_temp.requote() as held \gset
update app.crypto_quote set expires_at = now() - interval '2 minutes', watch_until = now() - interval '1 minute' where id = :'q1';
select pg_temp.requote() as free \gset
rollback;
select test.ok('a paid amount is held until its watch ends', :'held' like 'Too many payments%' and :'free' = 'made');

-- the second payment and the wrong coin
select test.ok('a paid invoice is watched on until its watch ends, for every coin of the address', (select count(distinct x ->> 'asset_code') from jsonb_array_elements(app.crypto_watch_list()) x where x ->> 'address' like '%75a1' and x ->> 'asset_code' in ('usdc-base', 'eth-base', 'usdt-ethereum')) = 3);
select app.crypto_quote_make(repeat('7', 63) || 'b', jsonb_build_object('asset_code', 'usdc-base', 'wallet_id', :'wal', 'rate', '1', 'rate_source', 'peg', 'base_units', '200000000')) ->> 'id' as q2 \gset
update app.crypto_quote set amount_units = amount_units + 10000 where id = :'q2' and amount_units = :'u1';
select pg_temp.save('usdc-base', 'qf-2', :'u1', 40);
select test.ok('the same amount sent twice belongs to the paid invoice, never to the other one', (select status from app.crypto_quote where id = :'q1') = 'overpaid' and (select paid_cents from app.invoice where id = :'i2') = 0
  and exists (select 1 from app.todo where subject = 'crypto_overpaid:' || :'q1' and role = 'finance'));
select pg_temp.save('eth-base', 'qf-3', '50000000000000000', 40);
select test.ok('the wrong coin is recorded and handed to Finance', (select match from app.crypto_transfer where asset_code = 'eth-base' and to_address like '%75a1') = 'none');

-- every coin on every network: 0.4 percent short is paid, 2 percent short is part paid and the rest can follow, over, twice,
-- late, gone and back (a chain re-organisation)
create temp table qf_net (coin text, step text, got text);
do $$
declare a app.crypto_asset; v_adm uuid := test.mk_staff('qfadm', 'admin'); v_wal uuid; v_addr text; v_step text; v_inv uuid; v_q app.crypto_quote; v_link text; v_base numeric; v_unit numeric; v_rate numeric;
  v_proj uuid; v_cl uuid; n integer := 0; v_got text;
begin
  select id, client_id into v_proj, v_cl from app.project where number = (select number from app.enquiry where project_name = 'Quin' limit 1);
  update app.crypto_asset set enabled = true;
  for a in select * from app.crypto_asset order by sort, code loop
    v_addr := case a.chain when 'bitcoin' then 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4' when 'tron' then 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE' when 'solana' then '4Nd1mBQtrMJVYVfKf2PJy9NZUZdTAsp7D4xWLs4gDB4T' else '0x00000000000000000000000000000000000075b1' end;
    select id into v_wal from app.crypto_wallet where chain = a.chain and address = v_addr and active;
    if v_wal is null then
      update app.crypto_wallet set active = false, retired_at = now() where chain = a.chain and active;
      insert into app.crypto_wallet (chain, address) values (a.chain, v_addr) returning id into v_wal;
    end if;
    v_rate := case when a.stable is not null then 1 when a.chain = 'bitcoin' then 100000 else 4000 end;
    v_base := ceil(200 / v_rate * power(10::numeric, a.decimals) / power(10::numeric, a.decimals - a.tag_decimals)) * power(10::numeric, a.decimals - a.tag_decimals);
    foreach v_step in array array['short 0.4', 'short 2', 'over 3', 'exact', 'twice', 'late', 'gone and back'] loop
      n := n + 1; v_link := lpad(to_hex(n), 64, 'c');
      update app.crypto_quote set status = 'lapsed' where address = v_addr and status not in ('paid', 'overpaid');
      v_inv := app.invoice_add(v_proj, 'other', a.code || ' ' || v_step, 20000);
      perform app.crypto_pay_begin(jsonb_build_object('invoice_id', v_inv, 'client_id', v_cl, 'token_sha256', v_link));
      perform app.crypto_quote_make(v_link, jsonb_build_object('asset_code', a.code, 'wallet_id', v_wal, 'rate', v_rate::text, 'rate_source', case when a.stable is not null then 'peg' else 'test' end, 'base_units', v_base::text));
      select * into v_q from app.crypto_quote where invoice_id = v_inv and status = 'open';
      v_unit := v_q.amount_units;
      update app.crypto_quote set created_at = now() - interval '9 minutes' + n * interval '1 second' where id = v_q.id;
      declare
        h text := case a.chain when 'solana' then left(translate(md5(n::text) || md5(n::text || 'a') || md5(n::text || 'b'), '0', 'z'), 88) when 'bitcoin' then md5(n::text) || md5(n::text || 'a') when 'tron' then md5(n::text) || md5(n::text || 'a') else '0x' || md5(n::text) || md5(n::text || 'a') end;
        h2 text := case a.chain when 'solana' then left(translate(md5(n::text || 'x') || md5(n::text || 'y') || md5(n::text || 'w'), '0', 'z'), 88) when 'bitcoin' then md5(n::text || 'x') || md5(n::text || 'y') when 'tron' then md5(n::text || 'x') || md5(n::text || 'y') else '0x' || md5(n::text || 'x') || md5(n::text || 'y') end;
        u numeric := case v_step when 'short 0.4' then trunc(v_unit * 0.996) when 'short 2' then trunc(v_unit * 0.98) when 'over 3' then trunc(v_unit * 1.03) else v_unit end;
      begin
        if v_step = 'late' then update app.crypto_quote set created_at = now() - interval '50 minutes', expires_at = now() - interval '5 minutes' where id = v_q.id; perform app.crypto_tick(); end if;
        if v_step = 'gone and back' then
          perform app.crypto_transfers_save(jsonb_build_object('transfers', jsonb_build_array(jsonb_build_object('asset_code', a.code, 'tx_hash', h, 'to', v_addr, 'units', u::text, 'confirmations', 0))));
          update app.crypto_transfer set last_seen_at = now() - interval '7 hours' where tx_hash = h; perform app.crypto_tick();
        end if;
        perform app.crypto_transfers_save(jsonb_build_object('transfers', jsonb_build_array(jsonb_build_object('asset_code', a.code, 'tx_hash', h, 'to', v_addr, 'units', u::text, 'confirmations', a.confirmations))));
        if v_step in ('twice', 'short 2') then
          perform app.crypto_transfers_save(jsonb_build_object('transfers', jsonb_build_array(jsonb_build_object('asset_code', a.code, 'tx_hash', h2, 'to', v_addr, 'units', case v_step when 'twice' then u else v_unit - u end::text, 'confirmations', a.confirmations))));
        end if;
      end;
      select i.status || ' ' || i.paid_cents || ' ' || q.status into v_got from app.invoice i join app.crypto_quote q on q.invoice_id = i.id and q.id = v_q.id where i.id = v_inv;
      insert into qf_net values (a.code, v_step, v_got);
    end loop;
  end loop;
end $$;
select test.eq('all coins were tried', (select count(distinct coin) from qf_net), (select count(*) from app.crypto_asset));
select test.eq('0.4 percent short is paid in full on every network', (select string_agg(coin || ': ' || got, ', ') from qf_net where step = 'short 0.4' and got <> 'paid 20000 paid'), null);
select test.eq('2 percent short, then the rest, is paid in full', (select string_agg(coin || ': ' || got, ', ') from qf_net where step = 'short 2' and got <> 'paid 20000 paid'), null);
select test.eq('3 percent over and sent twice: credited once, flagged as over-paid', (select string_agg(coin || ' ' || step || ': ' || got, ', ') from qf_net where step in ('over 3', 'twice') and got <> 'paid 20000 overpaid'), null);
select test.eq('exact, late, and gone then back: paid once', (select string_agg(coin || ' ' || step || ': ' || got, ', ') from qf_net where step in ('exact', 'late', 'gone and back') and got <> 'paid 20000 paid'), null);
select test.eq('no invoice was ever credited above its total', (select count(*) from app.invoice where paid_cents > total_cents), 0::bigint);


-- every id in a client's address belongs to that client: a stranger's id reads and changes nothing
insert into app.client (id, email, name, activated_at) values (test.id('qf-other'), 'qf-other@example.test', 'Other Person', now());
insert into app.milestone (id, project_id, title, status, sort) values (test.id('qf-m'), :'proj', 'Plan', 'review', 1);
insert into app.scope_change (id, project_id, asked_by, body, status, amount_cents) values (test.id('qf-s2'), :'proj', 'client', 'Bigger', 'quoted', 5000);
insert into app.document (id, subject, kind, filename, storage_key, bytes, sha256) values (test.id('qf-d'), 'project:' || :'proj', 'sow', 'sow.pdf', 'k/qf', 1, repeat('a', 64));
select test.ok('the owner of the project opens its document and invoice', app.client_document(:'cl', test.id('qf-d')) is not null and app.invoice_doc(:'cl', null, :'i1') is not null);
select test.ok('another client opens neither, nor the project', app.client_document(test.id('qf-other'), test.id('qf-d')) is null and app.invoice_doc(test.id('qf-other'), null, :'i1') is null and app.client_project(test.id('qf-other'), :'proj') is null);
select test.throws('another client answers no milestone', format($$select app.client_post(%L, '{"kind":"milestone_answer","id":"%s","approve":true}')$$, test.id('qf-other'), test.id('qf-m')), '%not waiting%');
select test.throws('another client accepts no change', format($$select app.client_post(%L, '{"kind":"change_answer","id":"%s","accept":true}')$$, test.id('qf-other'), test.id('qf-s2')), '%not waiting%');
select test.throws('another client asks for no change', format($$select app.client_post(%L, '{"kind":"change","project_id":"%s","body":"Mine now"}')$$, test.id('qf-other'), :'proj'), '%not found%');

-- part paid, then cancelled
select amount_units as u2 from app.crypto_quote where id = :'q2' \gset
select pg_temp.save('usdc-base', 'qf-4', (:'u2'::numeric / 2)::bigint::text, 40);
select app.door(:'adm', 'aal2', 'staff_do', 'project_status', jsonb_build_object('id', :'proj', 'status', 'cancelled', 'reason', 'Stopped'));
select test.ok('Finance is asked to settle what was paid', exists (select 1 from app.todo where subject = 'project_cancelled_money:' || :'proj' and done_at is null));
select test.throws('a cancelled project takes no new payment, also with an old link', format($$select app.crypto_quote_prepare(%L, 'usdc-base')$$, repeat('7', 63) || 'b'), '%was cancelled%');
update app.invoice set due_on = (now() at time zone 'America/Toronto')::date - 9 where id = :'i2';
select app.r2_jobs();
select test.eq('and sends no reminder', (select chase_count from app.invoice where id = :'i2'), 0);
select test.throws('its proposal cannot be signed any more', format($$select app.proposal_accept(%L, '{"terms":true}')$$, repeat('8', 63) || '1'), '%was cancelled%');
insert into app.scope_change (id, project_id, asked_by, body, status, amount_cents) values (test.id('qf-s'), :'proj', 'client', 'More', 'quoted', 5000);
select test.throws('a change on it cannot be accepted', format($$select app.client_post(%L, '{"kind":"change_answer","id":"%s","accept":true}')$$, :'cl', test.id('qf-s')), '%project is closed%');
insert into app.refund_ask (project_id, payment_id, amount_cents, reason, asked_by, asset_code, to_address) select :'proj', id, 100, 'Test', :'fin', 'usdc-base', '0x0000000000000000000000000000000000000001' from app.payment where party_id = :'cl' limit 1;
select test.ok('an account we owe a refund is not deleted', app.client_delete_blocker(:'cl') like '%owe you a refund%');

-- email: one sender at a time, quiet hours in Toronto
insert into app.notification_outbox (to_address, subject, html, body_text, category) values ('qf-once@example.test', 's', 'h', 't', 'transactional');
select test.eq('a row is taken once', (select count(*) from jsonb_array_elements(app.outbox_due(200) -> 'rows') x where x ->> 'to' = 'qf-once@example.test'), 1::bigint);
select test.eq('the next sender does not get it', (select count(*) from jsonb_array_elements(app.outbox_due(200) -> 'rows') x where x ->> 'to' = 'qf-once@example.test'), 0::bigint);
select test.ok('the clock is Toronto''s', (app.outbox_due() ->> 'offset_minutes')::int in (-300, -240));

-- staff doors
insert into app.todo (id, title, role) values (test.id('qf-t'), 'Money', 'finance');
select test.throws('Sales cannot close a Finance to-do', format($$select app.door(%L, 'aal2', 'staff_do', 'todo_close', '{"id":"%s"}')$$, :'sal', test.id('qf-t')), '%another team%');
select test.lives('Finance can', format($$select app.door(%L, 'aal2', 'staff_do', 'todo_close', '{"id":"%s"}')$$, :'fin', test.id('qf-t')));
select test.throws('Delivery does not mark an enquiry won', format($$select app.door(%L, 'aal2', 'staff_do', 'enquiry_status', '{"id":"%s","status":"won"}')$$, :'del', :'enq'), '%cannot do this%');

-- every door name, for every role, a suspended person and a session without its second step
create temp table qf_door (name text, who text, state text);
do $$
declare c text; r record; v text; v_names text[];
begin
  select array_agg(distinct x[1]) into v_names from regexp_matches(pg_get_functiondef('app.door_route'::regproc), 'when ''((?:staff|admin)_(?:read|do):[a-z_]+)''', 'g') x;
  for r in select * from (values ('admin', test.mk_staff('qfm1', 'admin'), 'aal2'), ('sales', test.mk_staff('qfm2', 'sales'), 'aal2'), ('delivery', test.mk_staff('qfm3', 'delivery'), 'aal2'),
      ('finance', test.mk_staff('qfm4', 'finance'), 'aal2'), ('suspended', test.mk_staff('qfm5', 'admin'), 'aal2'), ('one step', test.mk_staff('qfm6', 'admin'), 'aal1')) v(who, id, aal) loop
    if r.who = 'suspended' then update app.staff set active = false where id = r.id; end if;
    foreach c in array v_names loop
      begin
        perform app.door(r.id, r.aal, split_part(c, ':', 1), split_part(c, ':', 2), jsonb_build_object('id', gen_random_uuid()));
        raise exception 'undo' using errcode = 'P0099';
      exception when others then v := sqlstate; end;
      insert into qf_door values (c, r.who, v);
    end loop;
  end loop;
end $$;
select test.ok('more than a hundred doors were tried', (select count(distinct name) from qf_door) > 100);
select test.eq('a suspended person passes no door', (select string_agg(name, ',') from qf_door where who = 'suspended' and state <> '42501'), null);
select test.eq('nor does a session without its second step', (select string_agg(name, ',') from qf_door where who = 'one step' and state <> '42501'), null);
select test.eq('an Admin door is closed to every other role', (select string_agg(name || ' ' || who, ',') from qf_door where name like 'admin%' and who in ('sales', 'delivery', 'finance') and state <> '42501'), null);
select test.eq('money doors are closed to Sales and Delivery', (select string_agg(name || ' ' || who, ',') from qf_door where who in ('sales', 'delivery') and state <> '42501'
  and name in ('staff_read:money', 'staff_read:payments', 'staff_read:accounting', 'staff_do:refund_ask', 'staff_do:refund_sent', 'staff_do:invoice_void', 'staff_do:invoice_other', 'staff_do:invoice_record_payment', 'staff_do:crypto_transfer_link', 'staff_do:crypto_transfer_ignore', 'staff_do:ledger_entry')), null);

-- the prize game: one prize a day per address
create temp table qf_set as select key, value from app.setting where key like 'game.%';
update app.setting set value = 'true' where key = 'game.on';
update app.setting set value = '"Free audit"' where key = 'game.prize';
select app.game_claim(jsonb_build_object('token', app.game_start(jsonb_build_object('visitor', gen_random_uuid()), 'qfg') ->> 'token', 'name', 'Quin', 'email', 'qf-game@example.test'), 'qfg') ->> 'ok' as g1 \gset
select app.game_claim(jsonb_build_object('token', app.game_start(jsonb_build_object('visitor', gen_random_uuid()), 'qfg') ->> 'token', 'name', 'Quin', 'email', 'QF-game@example.test'), 'qfg') ->> 'message' as g2 \gset
select test.ok('a second prize the same day for one address is refused', :'g1' = 'true' and :'g2' like '%already has a prize%');
update app.setting s set value = q.value from qf_set q where q.key = s.key;
delete from app.game_play;
