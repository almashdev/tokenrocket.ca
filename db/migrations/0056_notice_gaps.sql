-- 0056 REQ-068 notification gaps: a client is told when a transfer they sent is dropped (payment failed), and when a security
-- change touches their account (a new sign-in, the second contact changed, a deletion asked). Both are transactional and locked.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

insert into app.notice_topic (code, audience, topic, label, locked) values
  ('crypto_dropped', 'client', 'payments', 'Crypto dropped', true),
  ('account_security_notice', 'client', 'account', 'Account security notice', true);

-- a transfer that was seen and then vanished from the network: tell the client it did not count, with the way forward
select pg_temp.patch_fn('app.crypto_tick()'::regprocedure,
  $o$update app.crypto_transfer set status = 'dropped' where id = t.id;$o$,
  $n$update app.crypto_transfer set status = 'dropped' where id = t.id;
    if t.quote_id is not null then
      select * into q from app.crypto_quote where id = t.quote_id;
      select * into i from app.invoice where id = q.invoice_id;
      select * into a from app.crypto_asset where code = q.asset_code;
      if i.id is not null and i.status = 'open' then
        perform app.notify('crypto_dropped', 'client', i.client_id, i.project_id, null, jsonb_build_object('invoice_id', i.id, 'invoice', i.number, 'label', i.label, 'coin', a.symbol, 'chain', a.chain,
          'tx_hash', t.tx_hash, 'amount_cents', i.total_cents - i.paid_cents), false, 'crypto_dropped|' || t.id);
      end if;
    end if;$n$);

-- a new sign-in
select pg_temp.patch_fn('app.client_session_start(uuid)'::regprocedure,
  $o$returning id into v;$o$,
  $n$returning id into v;
  perform app.notify('account_security_notice', 'client', p_client, null, null, jsonb_build_object('event', 'sign_in', 'at', now()), false, 'sec|' || v);$n$);

-- the second contact changed, or the account deletion asked
select pg_temp.patch_fn('app.client_post(uuid, jsonb)'::regprocedure,
  $o$elsif v_kind = 'profile' then$o$,
  $n$elsif v_kind = 'profile' then
    if lower(coalesce(btrim(p ->> 'second_email'), '')) is distinct from coalesce((select second_email from app.client where id = p_client), '') then
      perform app.notify('account_security_notice', 'client', p_client, null, null, jsonb_build_object('event', 'second_contact', 'at', now()), false, 'sec|contact|' || p_client || '|' || floor(extract(epoch from clock_timestamp())));
    end if;$n$);
select pg_temp.patch_fn('app.client_post(uuid, jsonb)'::regprocedure,
  $o$update app.client set delete_asked_at = coalesce(delete_asked_at, now()) where id = p_client;$o$,
  $n$update app.client set delete_asked_at = coalesce(delete_asked_at, now()) where id = p_client;
    perform app.notify('account_security_notice', 'client', p_client, null, null, jsonb_build_object('event', 'delete_asked', 'at', now()), false, 'sec|delete|' || p_client);$n$);

update app.schema_marker set version = 56, applied_at = now();
