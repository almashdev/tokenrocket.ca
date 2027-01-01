-- The widget and the Lock Screen card (0091, REQ-044): what a client's phone is told, when it is looked at again, and when it is forgotten.
select test.suite('widget and card');
insert into app.lead (form, name, email) values ('contact', 'Glance Client', 'glance@example.test');
select id as lead from app.lead where email = 'glance@example.test' \gset
insert into app.client (id, email, name, lead_id, activated_at) values (test.id('gl-c'), 'glance@example.test', 'Glance Client', :'lead', now()), (test.id('gl-o'), 'glance2@example.test', 'Other Client', null, now());
insert into app.enquiry (number, lead_id, project_name, token_hash) values ('TR-9871', :'lead', 'Glance', md5('gl') || md5('gl2'));
insert into app.proposal (id, enquiry_id, client_id, deposit_pct, status) select test.id('gl-pr'), id, test.id('gl-c'), 50, 'accepted' from app.enquiry where number = 'TR-9871';
insert into app.project (id, number, proposal_id, enquiry_id, client_id, status, project_name, currency, signed_at) select test.id('gl-pj'), 'TR-9871', test.id('gl-pr'), id, test.id('gl-c'), 'live', 'Glance', 'usd', now() from app.enquiry where number = 'TR-9871';
insert into app.milestone (project_id, title, due_on, status, sort) values (test.id('gl-pj'), 'Strategy', (now() at time zone 'America/Toronto')::date + 9, 'open', 1), (test.id('gl-pj'), 'Community', (now() at time zone 'America/Toronto')::date - 1, 'review', 2);
insert into app.invoice (id, number, project_id, client_id, kind, label, currency, subtotal_cents, total_cents, due_on) values (test.id('gl-inv'), 'TR-9871-1', test.id('gl-pj'), test.id('gl-c'), 'balance', 'Balance', 'usd', 1000, 1000, (now() at time zone 'America/Toronto')::date + 3);
insert into app.crypto_wallet (id, chain, label, address, active) select test.id('gl-w'), chain, 'Glance test', '0x' || repeat('c', 40), false from app.crypto_asset where code = 'usdc-base';
create function pg_temp.g() returns jsonb language sql as $$ select app.client_glance(test.id('gl-c')) $$;

select app.client_session_start(test.id('gl-c')) as s0 \gset
select app.client_session_start(test.id('gl-o')) as so \gset
select test.eq('an open invoice and work to approve wait for the client', pg_temp.g() -> 'invoices' -> 0 ->> 'number' || ' ' || (pg_temp.g() -> 'answers' -> 0 ->> 'number'), 'TR-9871-1 TR-9871');
select test.eq('nothing is being paid', pg_temp.g() -> 'paying', '[]'::jsonb);
select test.ok('no amount, name, title or coin is in what a phone is told', pg_temp.g()::text !~* 'cents|1000|glance|strategy|community|usd|0x');
select test.ok('another client is told nothing of it', app.client_glance(test.id('gl-o'))::text !~ 'TR-9871');

-- a phone, then a payment: the change makes the phone due at once
select app.client_glance_phone(jsonb_build_object('who', 'client:' || test.id('gl-c'), 'token', 'glance-phone-token-000000001', 'platform', 'ios', 'app', '1.1.0', 'start', md5('gl')), :'s0');
select app.client_glance_due(100);
select test.ok('a phone just looked at is not due', not exists (select 1 from jsonb_array_elements(app.client_glance_due(100)) x where x ->> 'token' = 'glance-phone-token-000000001'));
insert into app.crypto_quote (id, invoice_id, client_id, asset_code, wallet_id, address, currency, due_cents, rate, rate_source, amount_units, expires_at, watch_until)
  values (test.id('gl-q'), test.id('gl-inv'), test.id('gl-c'), 'usdc-base', test.id('gl-w'), '0x' || repeat('c', 40), 'usd', 1000, 1, 'fixed', 10000000, now() + interval '20 minutes', now() + interval '2 days');
select test.ok('a held rate makes it due at once', exists (select 1 from jsonb_array_elements(app.client_glance_due(100)) x where x ->> 'token' = 'glance-phone-token-000000001'));
select test.eq('the held rate is the thing in progress', pg_temp.g() -> 'paying' -> 0 ->> 'id', test.id('gl-q')::text);
select test.ok('and it was not seen on the network yet', pg_temp.g() -> 'paying' -> 0 ->> 'seen_at' is null);
insert into app.crypto_transfer (chain, asset_code, tx_hash, to_address, amount_units, match, quote_id, at) select chain, code, '0x' || repeat('d', 64), '0x' || repeat('c', 40), 10000000, 'exact', test.id('gl-q'), now() from app.crypto_asset where code = 'usdc-base';
update app.crypto_quote set status = 'seen' where id = test.id('gl-q');
select test.ok('seen on the network: the same thing, now confirming', pg_temp.g() -> 'paying' -> 0 ->> 'id' = test.id('gl-q')::text and pg_temp.g() -> 'paying' -> 0 ->> 'seen_at' is not null);
select test.eq('and its invoice no longer asks to be paid', pg_temp.g() -> 'invoices', '[]'::jsonb);
update app.crypto_quote set status = 'paid', closed_at = now() where id = test.id('gl-q');
select test.eq('credited: nothing is in progress', pg_temp.g() -> 'paying', '[]'::jsonb);

-- a phone whose own sign-in is over gets no card any more, whatever other devices the client has
select app.client_session_start(test.id('gl-c')) as s1 \gset
create function pg_temp.phone() returns text language sql as $$ select split_part(who, ':', 1) || case when start_token is null then '' else ' can start' end from app.glance_phone where token = 'glance-phone-token-000000001' $$;
select app.client_glance_due(100);
select test.eq('signed in: the phone is the client''s', pg_temp.phone(), 'client can start');
select app.glance_card_put(jsonb_build_object('who', 'client:' || test.id('gl-c'), 'token', 'glance-phone-token-000000001', 'key', 'payment:' || test.id('gl-q'), 'activity', 'act-1', 'live', md5('live')));
select app.client_session_end(:'s0');
select test.ok('signed out on this phone only: it is due at once, as nobody', exists (select 1 from jsonb_array_elements(app.client_glance_due(100)) x where x ->> 'token' = 'glance-phone-token-000000001' and x ->> 'who' like 'nobody:%' and x ->> 'activity' = md5('live')));
select test.eq('and it can start no card', pg_temp.phone(), 'nobody');
select app.glance_result(jsonb_build_array(jsonb_build_object('token', 'glance-phone-token-000000001', 'event', 'end', 'key', 'payment:' || test.id('gl-q'), 'outcome', 'sent')));
select app.client_glance_due(100);
select test.ok('its card taken away, the phone is forgotten', pg_temp.phone() is null);
select app.client_glance_phone(jsonb_build_object('who', 'client:' || test.id('gl-c'), 'token', 'glance-phone-token-000000001', 'platform', 'ios', 'app', '1.1.0', 'start', md5('gl')), :'s1');
update app.client_session set last_seen_at = now() - interval '15 days' where id = :'s1';
select app.client_glance_due(100);
select test.ok('14 days unused: forgotten too', pg_temp.phone() is null);
update app.client set closed_at = now() where id = test.id('gl-c');
select test.ok('a closed account is told nothing', pg_temp.g() is null);
