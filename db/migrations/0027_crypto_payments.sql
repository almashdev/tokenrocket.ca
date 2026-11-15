-- 0027 TokenRocket takes payment in crypto to its own wallets, not by card. New code: no inventory row covers it.
-- Removed: the card processor's tables and functions (0022), the pay links and the card webhook's calls, disputes, and
-- every text on the shared line (urgent notice texts from 0024, the lead text from 0014).
-- Added: the coins and chains offered, the receiving wallets an Admin keeps (public addresses only: a private key or
-- recovery phrase is refused), pay links, quotes (an exact amount at a rate locked for a set window, a unique tag in the
-- last digits, or an address of its own per invoice where a Bitcoin xpub/zpub is set), the transfers the watcher sees,
-- the state machine (awaiting, seen, confirmed, under or over paid, expired), the ledger, and refunds an Admin approves
-- and a person sends by hand and records with the transaction hash. Nothing here ever sends funds.
-- Rules held here: an amount is unique among the quotes still watched on one address; a transfer is applied once; a
-- payment is credited only after the coin's confirmations; credit never exceeds what an invoice still owes; a refund is
-- never above what was taken; a refund above the Finance limit waits for an Admin who did not ask for it.

create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

-- R2 has never taken a payment on the live site; refuse to run over one rather than lose it.
do $$ begin
  if exists (select 1 from app.payment) then raise exception '0027: payments are on record; move them by hand before replacing the ledger'; end if;
end $$;

-- ---------------------------------------------------------------- the card processor goes
drop trigger payment_dispute_project on app.payment_dispute;
drop trigger payment_project_notice on app.payment;
drop function app.dispute_project_notice(), app.payment_project_notice();
drop function app.payment_event_once(text, text), app.payment_customer_set(uuid, text), app.payment_status_of(text, jsonb), app.payment_record(jsonb), app.payment_intent_event(jsonb),
  app.hold_captured(text, bigint), app.hold_released(text), app.holds_expiring(text), app.refund_event(jsonb), app.dispute_event(jsonb), app.payreq_create(uuid, jsonb), app.payreq_facts(text),
  app.payreq_attach(uuid, text), app.payreq_cancel(uuid, uuid), app.payreq_settle(uuid, jsonb), app.manual_payment_limit_set(uuid, text, bigint), app.manual_payment_record(uuid, jsonb),
  app.payment_unlinked_list(), app.payment_unlinked_resolve(uuid, text, text, uuid), app.connect_account_sync(jsonb), app.payout_queue(jsonb), app.payout_claim(integer), app.payout_sent(uuid, text),
  app.payout_failed(uuid, text), app.payout_hold(uuid, uuid, boolean, text), app.payout_cancel(uuid, uuid, text), app.payout_transfer_event(jsonb),
  app.invoice_pay_begin(jsonb), app.invoice_pay_view(text), app.refund_ready(app.refund_ask), app.refund_result(jsonb);
drop table app.payout, app.connect_account, app.payment_dispute, app.payment_unlinked, app.payment_request, app.payment_event, app.payment_part, app.payment_customer;
delete from app.alert_rule where rule in ('payment_failed', 'dispute_opened');

-- ---------------------------------------------------------------- texts on the shared line go
drop function app.notice_texts_due(integer), app.notice_texted(uuid, boolean, text);
delete from app.setting where key in ('notices.texts_on', 'notices.text_daily_cap');
select pg_temp.patch_fn('app.notify(text, text, uuid, uuid, uuid, jsonb, boolean, text)'::regprocedure,
  $o$  insert into app.notice (audience, client_id, project_id, proposal_id, code, vars, urgent, dedupe, text_state)
  values (p_audience, p_client, p_project, p_proposal, p_code, v_facts, p_urgent, p_dedupe,
          case when p_audience = 'client' and p_urgent then 'due' else 'none' end)$o$,
  $n$  insert into app.notice (audience, client_id, project_id, proposal_id, code, vars, urgent, dedupe)
  values (p_audience, p_client, p_project, p_proposal, p_code, v_facts, p_urgent, p_dedupe)$n$);
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$when 'staff_read:lead_text_target' then return app.lead_text_target(p);$o$, '');
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$when 'staff_do:lead_text_sent' then return app.lead_text_sent(p);$o$, '');
drop function app.lead_text_target(jsonb), app.lead_text_sent(jsonb);

-- ---------------------------------------------------------------- settings (Admin > Settings > Crypto)
insert into app.setting (key, value, grp, label, is_public) values
  ('crypto.quote_minutes', '30', 'crypto', 'Minutes a quoted crypto amount and its rate are held before the client asks for a fresh one', true),
  ('crypto.watch_hours', '48', 'crypto', 'Hours after a quote ends during which a late transfer is still matched to it', false),
  ('crypto.under_bp', '50', 'crypto', 'A transfer this far below the quote (hundredths of a percent; 50 is 0.5 percent) still counts as paid in full', false),
  ('crypto.over_bp', '100', 'crypto', 'A transfer this far above the quote (hundredths of a percent) is flagged as over-paid for Finance', false),
  ('crypto.link_days', '30', 'crypto', 'Days a payment link from an email or the account works', false),
  ('crypto.stale_hours', '6', 'crypto', 'Hours a transfer may stay unconfirmed and unseen by the watcher before it counts as dropped', false)
on conflict (key) do nothing;
update app.setting set label = 'Refunds above this amount (cents of the invoice currency) wait for an Admin who did not ask for them' where key = 'billing.refund_finance_limit_cents';

insert into app.alert_rule (rule, label, grp, who, tier, topic, enabled, fixed, hint) values
  ('crypto_check', 'A crypto payment needs a look (no match, over-paid or paid after the rate lock)', 'projects', '{admin,finance}', 'urgent', 'projects', true, true,
   'Open Payments: link or ignore a transfer, or settle the difference with the client.'),
  ('refund_to_send', 'An approved refund waits to be sent from the wallet', 'projects', '{admin,finance}', 'urgent', 'projects', true, true,
   'Send it from the wallet, then record the transaction hash on the refund.')
on conflict (rule) do nothing;

-- ---------------------------------------------------------------- what we accept
create function app.crypto_chain_ok(p text) returns boolean language sql immutable set search_path = '' as $$ select p in ('bitcoin', 'ethereum', 'base', 'tron', 'solana') $$;
-- A public receiving address in the chain's own format.
create function app.crypto_address_ok(p_chain text, p text) returns boolean language sql immutable set search_path = '' as $$
  select case p_chain
    when 'bitcoin' then p ~ '^(bc1[02-9ac-hj-np-z]{11,71}|[13][1-9A-HJ-NP-Za-km-z]{25,34})$'
    when 'ethereum' then p ~ '^0x[0-9a-fA-F]{40}$'
    when 'base' then p ~ '^0x[0-9a-fA-F]{40}$'
    when 'tron' then p ~ '^T[1-9A-HJ-NP-Za-km-z]{33}$'
    when 'solana' then p ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'
    else false end $$;
create function app.crypto_tx_ok(p_chain text, p text) returns boolean language sql immutable set search_path = '' as $$
  select case p_chain
    when 'ethereum' then p ~ '^0x[0-9a-f]{64}$'
    when 'base' then p ~ '^0x[0-9a-f]{64}$'
    when 'bitcoin' then p ~ '^[0-9a-f]{64}$'
    when 'tron' then p ~ '^[0-9a-f]{64}$'
    when 'solana' then p ~ '^[1-9A-HJ-NP-Za-km-z]{64,90}$'
    else false end $$;
-- Anything that could spend funds: a recovery phrase, a raw or WIF private key, an extended private key, a key file.
create function app.crypto_secret_like(p text) returns boolean language sql immutable set search_path = '' as $$
  select p is not null and (
    array_length(regexp_split_to_array(btrim(p), '\s+'), 1) >= 11
    or btrim(p) ~ '^(0x)?[0-9a-fA-F]{64}$'
    or btrim(p) ~ '^[5KLc9][1-9A-HJ-NP-Za-km-z]{50,51}$'
    or btrim(p) ~* '^[a-z]prv'
    or btrim(p) ~ '^[1-9A-HJ-NP-Za-km-z]{80,90}$'
    or btrim(p) ~ '^\s*\[') $$;
-- An account-level extended public key (BIP32 xpub for legacy, zpub for native segwit).
create function app.crypto_xpub_ok(p text) returns boolean language sql immutable set search_path = '' as $$ select p ~ '^[xz]pub[1-9A-HJ-NP-Za-km-z]{100,112}$' $$;

create table app.crypto_asset (
  code          text primary key check (code ~ '^[a-z0-9]{2,10}-[a-z]{3,10}$'),
  chain         text not null check (app.crypto_chain_ok(chain)),
  symbol        text not null check (symbol ~ '^[A-Z0-9]{2,10}$'),
  name          text not null,
  decimals      integer not null check (decimals between 0 and 30),
  contract      text,                                     -- the token's contract or mint (public); null for the chain's own coin
  stable        text check (stable in ('usd')),          -- a stablecoin: priced one to one against this currency
  rate_id       text not null,                            -- the coin's id at the rate provider
  tag_decimals  integer not null check (tag_decimals between 0 and 18),  -- the precision shown; the unique tag sits in its last digits
  tag_max       integer not null check (tag_max between 1 and 9999),
  min_units     numeric(78, 0) not null check (min_units > 0),       -- smaller transfers are dust (address poisoning) and ignored
  confirmations integer not null check (confirmations between 1 and 500),
  enabled       boolean not null default true,
  sort          integer not null default 0,
  check (tag_decimals <= decimals),
  check (contract is null or app.crypto_address_ok(chain, contract))
);
-- Default confirmations: Bitcoin 2, Ethereum 12, Base 30, Tron 20, Solana 32 (finalized). Admin > Wallets changes them.
insert into app.crypto_asset (code, chain, symbol, name, decimals, contract, stable, rate_id, tag_decimals, tag_max, min_units, confirmations, sort) values
  ('usdt-ethereum', 'ethereum', 'USDT', 'Tether USD', 6, '0xdAC17F958D2ee523a2206206994597C13D831ec7', 'usd', 'tether', 2, 99, 1000000, 12, 10),
  ('usdc-ethereum', 'ethereum', 'USDC', 'USD Coin', 6, '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', 'usd', 'usd-coin', 2, 99, 1000000, 12, 11),
  ('eth-ethereum', 'ethereum', 'ETH', 'Ether', 18, null, null, 'ethereum', 7, 999, 100000000000000, 12, 12),
  ('usdt-tron', 'tron', 'USDT', 'Tether USD', 6, 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', 'usd', 'tether', 2, 99, 1000000, 20, 20),
  ('usdt-solana', 'solana', 'USDT', 'Tether USD', 6, 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', 'usd', 'tether', 2, 99, 1000000, 32, 30),
  ('usdc-solana', 'solana', 'USDC', 'USD Coin', 6, 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', 'usd', 'usd-coin', 2, 99, 1000000, 32, 31),
  ('usdc-base', 'base', 'USDC', 'USD Coin', 6, '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', 'usd', 'usd-coin', 2, 99, 1000000, 30, 40),
  ('eth-base', 'base', 'ETH', 'Ether', 18, null, null, 'ethereum', 7, 999, 100000000000000, 30, 41),
  ('btc-bitcoin', 'bitcoin', 'BTC', 'Bitcoin', 8, null, null, 'bitcoin', 8, 999, 10000, 2, 50);

-- The receiving wallets: one active per chain. Public addresses only. On Bitcoin an xpub or zpub gives every invoice an
-- address of its own (derived on the server, receive branch 0); without one the single address takes tagged amounts.
create table app.crypto_wallet (
  id          uuid primary key default gen_random_uuid(),
  chain       text not null check (app.crypto_chain_ok(chain)),
  label       text check (label is null or length(label) <= 80),
  address     text check (address is null or app.crypto_address_ok(chain, address)),
  xpub        text check (xpub is null or (chain = 'bitcoin' and app.crypto_xpub_ok(xpub))),
  next_index  integer not null default 0 check (next_index >= 0),
  active      boolean not null default true,
  created_by  uuid references app.staff (id) on delete set null,
  created_at  timestamptz not null default now(),
  retired_by  uuid references app.staff (id) on delete set null,
  retired_at  timestamptz,
  check (address is not null or xpub is not null),
  check (not app.crypto_secret_like(address) and not app.crypto_secret_like(xpub) and not app.crypto_secret_like(label))
);
create unique index crypto_wallet_one_active on app.crypto_wallet (chain) where active;
create index crypto_wallet_created_by on app.crypto_wallet (created_by);
create index crypto_wallet_retired_by on app.crypto_wallet (retired_by);

-- A Bitcoin address of an invoice's own, derived from the wallet's xpub at one index (reused by every quote of the invoice).
create table app.crypto_invoice_address (
  invoice_id   uuid not null references app.invoice (id),
  wallet_id    uuid not null references app.crypto_wallet (id),
  derive_index integer not null check (derive_index >= 0),
  address      text not null check (app.crypto_address_ok('bitcoin', address)),
  created_at   timestamptz not null default now(),
  primary key (invoice_id, wallet_id),
  unique (wallet_id, derive_index),
  unique (address)
);

-- Pay links: the key to one invoice's payment page, from an email or the client's account. Only the hash is kept.
create table app.pay_link (
  token_sha256 text primary key check (token_sha256 ~ '^[0-9a-f]{64}$'),
  invoice_id   uuid not null references app.invoice (id),
  client_id    uuid not null references app.client (id),
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null
);
create index pay_link_invoice on app.pay_link (invoice_id);
create index pay_link_client on app.pay_link (client_id);

-- open: waiting for a transfer while the rate is held. seen: a transfer is on the chain, not yet confirmed.
-- paid, overpaid: credited in full (over: more than the tolerance; Finance settles the extra). underpaid: part credited,
-- the rest is still due on the invoice. expired: the rate window passed with nothing seen. replaced: the client asked
-- for another coin or a fresh amount. Expired, replaced and underpaid quotes are still watched until watch_until, so a
-- late transfer is matched. lapsed: the watch is over. cancelled: the invoice was voided before anything arrived.
create table app.crypto_quote (
  id             uuid primary key default gen_random_uuid(),
  invoice_id     uuid not null references app.invoice (id),
  client_id      uuid not null references app.client (id),
  asset_code     text not null references app.crypto_asset (code),
  wallet_id      uuid not null references app.crypto_wallet (id),
  address        text not null,
  derive_index   integer,
  currency       text not null check (currency in ('usd', 'cad')),
  due_cents      bigint not null check (due_cents > 0),
  rate           numeric(30, 10) not null check (rate > 0),   -- invoice currency per one whole coin, held for the window
  rate_source    text not null check (rate_source ~ '^[a-z0-9_-]{2,30}$'),
  amount_units   numeric(78, 0) not null check (amount_units > 0), -- the exact amount to send, in the coin's smallest unit, tag included
  tag_units      numeric(78, 0) not null default 0 check (tag_units >= 0),
  received_units numeric(78, 0) not null default 0,               -- confirmed
  credited_cents bigint not null default 0 check (credited_cents >= 0),
  status         text not null default 'open' check (status in ('open', 'seen', 'paid', 'overpaid', 'underpaid', 'expired', 'replaced', 'lapsed', 'cancelled')),
  late           boolean not null default false,
  expires_at     timestamptz not null,
  watch_until    timestamptz not null,
  created_at     timestamptz not null default now(),
  closed_at      timestamptz,
  check (watch_until >= expires_at),
  check (credited_cents <= due_cents)
);
create index crypto_quote_invoice on app.crypto_quote (invoice_id, created_at desc);
create index crypto_quote_client on app.crypto_quote (client_id);
create index crypto_quote_wallet on app.crypto_quote (wallet_id);
create index crypto_quote_asset on app.crypto_quote (asset_code);
create index crypto_quote_watch on app.crypto_quote (asset_code, address) where status in ('open', 'seen', 'underpaid', 'expired', 'replaced');
-- the tag: among the quotes still watched on one shared address, no two ask for the same amount of the same coin
create unique index crypto_quote_amount_unique on app.crypto_quote (asset_code, address, amount_units)
  where derive_index is null and status in ('open', 'seen', 'underpaid', 'expired', 'replaced');

-- What the watcher saw arrive at a watched address. A transfer is one transaction output (a log index, an output or a
-- token balance change), applied once. seen: on the chain, fewer confirmations than the coin needs. confirmed: enough.
-- dropped: it was seen and then vanished (replaced or reorganised away). match says how it found its quote.
create table app.crypto_transfer (
  id            uuid primary key default gen_random_uuid(),
  chain         text not null check (app.crypto_chain_ok(chain)),
  asset_code    text not null references app.crypto_asset (code),
  tx_hash       text not null check (app.crypto_tx_ok(chain, tx_hash)),
  idx           integer not null default 0 check (idx >= 0),
  to_address    text not null,
  from_address  text,
  amount_units  numeric(78, 0) not null check (amount_units > 0),
  block_number  bigint,
  confirmations integer not null default 0 check (confirmations >= 0),
  status        text not null default 'seen' check (status in ('seen', 'confirmed', 'dropped')),
  match         text not null check (match in ('exact', 'address', 'single', 'linked', 'none', 'ignored', 'dust')),
  quote_id      uuid references app.crypto_quote (id),
  payment_id    uuid,
  at            timestamptz not null,
  first_seen_at timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  confirmed_at  timestamptz,
  note          text check (note is null or length(note) <= 300),
  handled_by    uuid references app.staff (id) on delete set null,
  unique (chain, tx_hash, idx)
);
create index crypto_transfer_quote on app.crypto_transfer (quote_id);
create index crypto_transfer_open on app.crypto_transfer (first_seen_at desc) where match = 'none';
create index crypto_transfer_seen on app.crypto_transfer (last_seen_at) where status = 'seen';
create index crypto_transfer_asset on app.crypto_transfer (asset_code);
create index crypto_transfer_handled_by on app.crypto_transfer (handled_by);

-- ---------------------------------------------------------------- the ledger, for crypto
-- One row per credit (a confirmed transfer, or one recorded by hand by Finance with its hash) and per refund sent.
-- Money is integer cents of the invoice currency; the coin amount and hash are kept beside it.
drop table app.payment cascade;
create table app.payment (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  reference      text not null check (length(reference) between 1 and 200),
  party_id       uuid,
  kind           text not null check (kind in ('crypto', 'manual', 'refund')),
  amount_cents   bigint not null check (amount_cents > 0),
  refunded_cents bigint not null default 0 check (refunded_cents >= 0),
  currency       text not null default 'usd' check (currency ~ '^[a-z]{3}$'),
  asset_code     text not null references app.crypto_asset (code),
  chain          text not null check (app.crypto_chain_ok(chain)),
  amount_units   numeric(78, 0) check (amount_units is null or amount_units > 0),
  tx_hash        text not null check (app.crypto_tx_ok(chain, tx_hash)),
  quote_id       uuid references app.crypto_quote (id),
  transfer_id    uuid unique references app.crypto_transfer (id),
  to_address     text,
  parent_id      uuid references app.payment (id),
  recorded_by    uuid references app.staff (id),
  note           text check (note is null or length(note) <= 500),
  check (refunded_cents <= amount_cents),
  check (kind <> 'crypto' or (transfer_id is not null and amount_units is not null)),
  check (kind <> 'manual' or recorded_by is not null),
  check (kind <> 'refund' or (parent_id is not null and recorded_by is not null and to_address is not null))
);
create index payment_reference on app.payment (reference, created_at desc);
create index payment_party on app.payment (party_id, created_at desc);
create index payment_parent on app.payment (parent_id);
create index payment_recorded_by on app.payment (recorded_by);
create index payment_quote on app.payment (quote_id);
create index payment_asset on app.payment (asset_code);
-- a transaction is recorded by hand once, and never beside the same transfer credited by the watcher
create unique index payment_manual_once on app.payment (chain, tx_hash) where kind = 'manual';
create unique index payment_refund_once on app.payment (chain, tx_hash) where kind = 'refund';
alter table app.crypto_transfer add constraint crypto_transfer_payment_fk foreign key (payment_id) references app.payment (id);
create index crypto_transfer_payment on app.crypto_transfer (payment_id);

-- Refunds: the coin and the client's address are given when it is asked, so the approver sees where it goes. Nothing
-- sends it: a person sends it from the wallet and records the hash (status done).
delete from app.refund_ask;
alter table app.refund_ask add constraint refund_ask_payment_id_fkey foreign key (payment_id) references app.payment (id);
alter table app.refund_ask add column asset_code text not null references app.crypto_asset (code), add column to_address text not null,
  add column tx_hash text, add column sent_by uuid references app.staff (id), add column sent_at timestamptz;
alter table app.refund_ask drop constraint refund_ask_status_check;
alter table app.refund_ask add constraint refund_ask_status_check check (status in ('waiting', 'approved', 'declined', 'done'));
create index refund_ask_asset on app.refund_ask (asset_code);
create index refund_ask_sent_by on app.refund_ask (sent_by);

do $$
declare t text;
begin
  foreach t in array array['crypto_asset', 'crypto_wallet', 'crypto_invoice_address', 'pay_link', 'crypto_quote', 'crypto_transfer', 'payment'] loop
    execute format('alter table app.%I enable row level security', t);
    execute format('revoke all on app.%I from public, anon, authenticated, service_role', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- the rules
create function app.units_text(p_units numeric, p_decimals integer) returns text language sql immutable set search_path = '' as $$
  select rtrim(rtrim(to_char(p_units / power(10::numeric, p_decimals), 'FM999999999999999990.' || repeat('0', greatest(p_decimals, 1))), '0'), '.') $$;
create function app.crypto_amount_text(p_units numeric, p_asset text) returns text language sql stable security definer set search_path = app as $$
  select app.units_text(p_units, a.decimals) || ' ' || a.symbol from app.crypto_asset a where a.code = p_asset $$;
-- What a role may credit or record by hand in one go (owners always can).
create function app.money_limit_check(p_cents bigint) returns void language plpgsql stable security definer set search_path = app as $$
declare v_limit bigint;
begin
  if coalesce((select owner from app.staff where id = app.me()), false) then return; end if;
  select max_cents into v_limit from app.manual_payment_limit where role = app.my_role();
  if v_limit is null then raise exception 'Your role cannot record payments.' using errcode = '42501'; end if;
  if p_cents > v_limit then raise exception 'Your role can record up to % at a time. Ask an Admin for more.', app.money_text(v_limit, 'usd') using errcode = '42501'; end if;
end $$;

-- What an invoice was paid: every credit less what went back. An invoice covered in full is paid; a paid deposit starts
-- the project (its milestone dates count from today).
create or replace function app.invoice_sync(p_reference text) returns void language plpgsql security definer set search_path = app as $$
declare i app.invoice; v_paid bigint; pj app.project;
begin
  select * into i from app.invoice where number = p_reference for update;
  if i.id is null then return; end if;
  select coalesce(sum(amount_cents - refunded_cents), 0) into v_paid from app.payment where reference = p_reference and kind in ('crypto', 'manual');
  update app.invoice set paid_cents = greatest(v_paid, 0) where id = i.id;
  if i.status = 'open' and v_paid >= i.total_cents then
    update app.invoice set status = 'paid', paid_at = now() where id = i.id;
    select * into pj from app.project where id = i.project_id for update;
    if i.kind = 'deposit' and pj.status = 'signed' then
      update app.project set status = 'deposit_paid', starts_on = (now() at time zone 'America/Toronto')::date where id = pj.id;
      update app.milestone m set due_on = (now() at time zone 'America/Toronto')::date + 7 * pm.week
        from app.proposal_milestone pm where m.project_id = pj.id and pm.proposal_id = pj.proposal_id and pm.title = m.title and m.due_on is null;
    end if;
    perform app.notify('payment_receipt', 'client', i.client_id, i.project_id, null, jsonb_build_object('invoice_id', i.id, 'invoice', i.number, 'amount_cents', i.total_cents, 'label', i.label, 'kind', i.kind,
      'paid', (select coalesce(jsonb_agg(jsonb_build_object('amount', app.crypto_amount_text(y.amount_units, y.asset_code), 'tx_hash', y.tx_hash, 'chain', y.chain) order by y.created_at), '[]')
        from app.payment y where y.reference = i.number and y.kind in ('crypto', 'manual'))), false, 'payment_receipt|' || i.id);
    perform app.notify('staff_payment_received', 'staff', i.client_id, i.project_id, null, jsonb_build_object('invoice', i.number, 'amount_cents', i.total_cents, 'label', i.label), false, 'staff_payment_received|' || i.id);
    perform app.alert_raise('payment_received', 'Paid: ' || i.number, app.money_text(i.total_cents, i.currency), '/staff/projects/' || i.project_id);
    perform app.todo_done('invoice_overdue:' || i.id);
    perform app.note_activity('invoice_paid', 'Invoice ' || i.number || ' was paid', '/staff/projects/' || i.project_id, 'system', 'invoice', i.id::text);
  end if;
  perform app.live_bump(array['projects', 'payments']);
end $$;

create function app.payment_sync() returns trigger language plpgsql security definer set search_path = app as $$
begin
  if new.kind in ('crypto', 'manual') then perform app.invoice_sync(new.reference); end if;
  return new;
end $$;
create trigger payment_sync after insert or update of amount_cents, refunded_cents on app.payment for each row execute function app.payment_sync();

-- The invoice behind a pay link, with the checks every payment step makes.
create function app.pay_link_invoice(p_token_sha256 text) returns app.invoice language plpgsql stable security definer set search_path = app as $$
declare l app.pay_link; i app.invoice;
begin
  select * into l from app.pay_link where token_sha256 = p_token_sha256 and length(p_token_sha256) = 64;
  if l.token_sha256 is null then raise exception 'This payment link is not valid.' using errcode = 'P0001'; end if;
  if l.expires_at <= now() then raise exception 'This payment link has expired. Open the invoice from your account for a fresh one.' using errcode = 'P0001'; end if;
  select * into i from app.invoice where id = l.invoice_id;
  return i;
end $$;

-- p: invoice_id, token_sha256 (the new link), and client_id (signed in) or proposal_token_sha256 (the proposal page).
-- The deposit is paid only after the statement of work is signed.
create function app.crypto_pay_begin(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare i app.invoice; pj app.project; c app.client; v_client uuid := nullif(p ->> 'client_id', '')::uuid;
begin
  if v_client is null and p ->> 'proposal_token_sha256' is not null then
    select pr.client_id into v_client from app.proposal pr where pr.token_sha256 = p ->> 'proposal_token_sha256' and pr.status = 'accepted';
  end if;
  select * into i from app.invoice where id = (p ->> 'invoice_id')::uuid;
  if i.id is null or v_client is null or i.client_id <> v_client then raise exception 'That invoice was not found.' using errcode = 'P0001'; end if;
  if i.status = 'paid' then raise exception 'This invoice is already paid. Thank you.' using errcode = 'P0001'; end if;
  if i.status <> 'open' then raise exception 'This invoice is no longer due.' using errcode = 'P0001'; end if;
  select * into pj from app.project where id = i.project_id;
  if pj.status = 'cancelled' then raise exception 'This project was cancelled, so the invoice is not due.' using errcode = 'P0001'; end if;
  if i.kind = 'deposit' and pj.signed_at is null then raise exception 'Sign the statement of work first, then pay the deposit.' using errcode = 'P0001'; end if;
  if coalesce(p ->> 'token_sha256', '') !~ '^[0-9a-f]{64}$' then raise exception 'That did not work. Try again.' using errcode = 'P0001'; end if;
  select * into c from app.client where id = i.client_id;
  if c.closed_at is not null then raise exception 'This account is closed. Write to us to pay.' using errcode = 'P0001'; end if;
  insert into app.pay_link (token_sha256, invoice_id, client_id, expires_at) values (p ->> 'token_sha256', i.id, c.id, now() + make_interval(days => app.setting_int('crypto.link_days', 30)));
  return jsonb_build_object('ok', true);
end $$;

create function app.crypto_quote_row(q app.crypto_quote) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('id', q.id, 'asset_code', q.asset_code, 'symbol', a.symbol, 'chain', a.chain, 'name', a.name, 'decimals', a.decimals, 'contract', a.contract, 'address', q.address,
    'amount_units', q.amount_units::text, 'amount', app.units_text(q.amount_units, a.decimals), 'received_units', q.received_units::text, 'received', app.units_text(q.received_units, a.decimals),
    'tag_units', q.tag_units::text, 'derived', q.derive_index is not null, 'rate', q.rate::text, 'rate_source', q.rate_source, 'currency', q.currency, 'due_cents', q.due_cents,
    'credited_cents', q.credited_cents, 'status', q.status, 'late', q.late, 'expires_at', q.expires_at, 'watch_until', q.watch_until, 'created_at', q.created_at, 'confirmations', a.confirmations,
    'transfers', (select coalesce(jsonb_agg(jsonb_build_object('tx_hash', t.tx_hash, 'amount', app.units_text(t.amount_units, a.decimals), 'confirmations', least(t.confirmations, a.confirmations),
        'status', t.status, 'at', t.at) order by t.at), '[]') from app.crypto_transfer t where t.quote_id = q.id))
  from app.crypto_asset a where a.code = q.asset_code $$;

-- The coins offered now: enabled, with an active wallet on their chain.
create function app.crypto_offered() returns jsonb language sql stable security definer set search_path = app as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', a.code, 'chain', a.chain, 'symbol', a.symbol, 'name', a.name, 'stable', a.stable) order by a.sort), '[]')
  from app.crypto_asset a where a.enabled and exists (select 1 from app.crypto_wallet w where w.chain = a.chain and w.active) $$;

-- What the payment page shows for a link: the invoice, the coins offered and the latest quote.
create function app.crypto_pay_view(p_token_sha256 text) returns jsonb language plpgsql stable security definer set search_path = app as $$
declare l app.pay_link; i app.invoice; pj app.project; q app.crypto_quote;
begin
  select * into l from app.pay_link where token_sha256 = p_token_sha256 and length(p_token_sha256) = 64;
  if l.token_sha256 is null then return null; end if;
  select * into i from app.invoice where id = l.invoice_id;
  select * into pj from app.project where id = i.project_id;
  select * into q from app.crypto_quote where invoice_id = i.id and status not in ('lapsed', 'cancelled', 'replaced') order by created_at desc limit 1;
  return jsonb_build_object('invoice_id', i.id, 'number', i.number, 'label', i.label, 'kind', i.kind, 'project', pj.number, 'project_name', pj.project_name, 'project_id', pj.id, 'currency', i.currency,
    'subtotal_cents', i.subtotal_cents, 'tax_cents', i.tax_cents, 'total_cents', i.total_cents, 'paid_cents', i.paid_cents, 'due_cents', greatest(i.total_cents - i.paid_cents, 0), 'status', i.status,
    'link_expired', l.expires_at <= now(), 'offered', app.crypto_offered(), 'quote', case when q.id is not null then app.crypto_quote_row(q) end,
    'proposal_token', (select pr.link_token from app.proposal pr where pr.id = pj.proposal_id and i.kind = 'deposit'));
end $$;

-- Step 1 of a quote: what the server needs to price it. A Bitcoin wallet with an xpub gives the invoice its own address:
-- the one it already has, or the next index to derive (claimed in step 2).
create function app.crypto_quote_prepare(p_token_sha256 text, p_asset text) returns jsonb language plpgsql stable security definer set search_path = app as $$
declare i app.invoice; a app.crypto_asset; w app.crypto_wallet; ia app.crypto_invoice_address;
begin
  i := app.pay_link_invoice(p_token_sha256);
  if i.status <> 'open' then raise exception 'This invoice is no longer due.' using errcode = 'P0001'; end if;
  select * into a from app.crypto_asset where code = p_asset and enabled;
  select * into w from app.crypto_wallet where chain = a.chain and active;
  if a.code is null or w.id is null then raise exception 'That coin is not offered right now. Pick another one.' using errcode = 'P0001'; end if;
  if exists (select 1 from app.crypto_quote where invoice_id = i.id and status = 'seen') then
    raise exception 'We already see a transfer for this invoice on the chain. Wait for it to confirm before you send anything else.' using errcode = 'P0001';
  end if;
  if w.xpub is not null then select * into ia from app.crypto_invoice_address where invoice_id = i.id and wallet_id = w.id; end if;
  return jsonb_build_object('asset', jsonb_build_object('code', a.code, 'chain', a.chain, 'symbol', a.symbol, 'decimals', a.decimals, 'tag_decimals', a.tag_decimals, 'stable', a.stable, 'rate_id', a.rate_id),
    'currency', i.currency, 'due_cents', i.total_cents - i.paid_cents, 'wallet_id', w.id, 'xpub', w.xpub,
    'derived', case when ia.address is not null then jsonb_build_object('index', ia.derive_index, 'address', ia.address) end,
    'next_index', case when w.xpub is not null and ia.address is null then w.next_index end);
end $$;

-- Step 2: the quote. p: asset_code, wallet_id, rate, rate_source, base_units (the amount at the rate, rounded up to the
-- coin's shown precision, from the server) and, for a derived address, index and address. A shared address gets the
-- first free tag in the last shown digits, so every watched amount on it is unique. The previous open quote of the
-- invoice is replaced (still watched for a late transfer).
create function app.crypto_quote_make(p_token_sha256 text, p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare i app.invoice; a app.crypto_asset; w app.crypto_wallet; ia app.crypto_invoice_address; q app.crypto_quote; v_rate numeric; v_base numeric; v_step numeric; v_due bigint;
  v_tag integer; v_try integer := 0; v_addr text; v_index integer; v_value numeric; v_mins integer := app.setting_int('crypto.quote_minutes', 30);
begin
  i := app.pay_link_invoice(p_token_sha256);
  perform 1 from app.invoice where id = i.id for update;
  select * into i from app.invoice where id = i.id;
  if i.status <> 'open' then raise exception 'This invoice is no longer due.' using errcode = 'P0001'; end if;
  select * into a from app.crypto_asset where code = p ->> 'asset_code' and enabled;
  select * into w from app.crypto_wallet where id = (p ->> 'wallet_id')::uuid and active and chain = a.chain;
  if a.code is null or w.id is null then raise exception 'That coin is not offered right now. Pick another one.' using errcode = 'P0001'; end if;
  if exists (select 1 from app.crypto_quote where invoice_id = i.id and status = 'seen') then
    raise exception 'We already see a transfer for this invoice on the chain. Wait for it to confirm before you send anything else.' using errcode = 'P0001';
  end if;
  v_due := i.total_cents - i.paid_cents;
  begin v_rate := (p ->> 'rate')::numeric; v_base := (p ->> 'base_units')::numeric; exception when others then v_rate := null; end;
  if v_rate is null or v_rate <= 0 or v_base is null or v_base <= 0 or v_base <> trunc(v_base) then raise exception 'The rate could not be read. Try again in a moment.' using errcode = 'P0001'; end if;
  if a.stable = i.currency and (v_rate <> 1 or p ->> 'rate_source' <> 'peg') then raise exception 'A stablecoin in its own currency is priced one to one.' using errcode = 'P0001'; end if;
  -- the server's amount must cover what is due at the rate, and by no more than one shown digit
  v_step := power(10::numeric, a.decimals - a.tag_decimals);
  v_value := v_base * v_rate * 100 / power(10::numeric, a.decimals);
  if v_value < v_due or v_value > v_due + ceil(v_step * v_rate * 100 / power(10::numeric, a.decimals)) + 1 then raise exception 'The amount does not match the rate. Try again.' using errcode = 'P0001'; end if;
  if v_base % v_step <> 0 then raise exception 'The amount does not match the coin''s precision. Try again.' using errcode = 'P0001'; end if;
  update app.crypto_quote set status = 'replaced', closed_at = now() where invoice_id = i.id and status = 'open';
  if w.xpub is not null then
    select * into ia from app.crypto_invoice_address where invoice_id = i.id and wallet_id = w.id;
    if ia.address is null then
      v_index := (p ->> 'index')::integer; v_addr := p ->> 'address';
      if v_index is null or v_index <> w.next_index or not app.crypto_address_ok('bitcoin', coalesce(v_addr, '')) then raise exception 'The address could not be made. Try again.' using errcode = 'P0001'; end if;
      update app.crypto_wallet set next_index = next_index + 1 where id = w.id and next_index = v_index;
      if not found then raise exception 'The address could not be made. Try again.' using errcode = 'P0001'; end if;
      insert into app.crypto_invoice_address (invoice_id, wallet_id, derive_index, address) values (i.id, w.id, v_index, v_addr) returning * into ia;
    end if;
    insert into app.crypto_quote (invoice_id, client_id, asset_code, wallet_id, address, derive_index, currency, due_cents, rate, rate_source, amount_units, expires_at, watch_until)
    values (i.id, i.client_id, a.code, w.id, ia.address, ia.derive_index, i.currency, v_due, v_rate, p ->> 'rate_source', v_base, now() + make_interval(mins => v_mins),
            now() + make_interval(mins => v_mins) + make_interval(hours => app.setting_int('crypto.watch_hours', 48))) returning * into q;
  else
    v_tag := 1 + floor(random() * a.tag_max)::integer;
    loop
      begin
        insert into app.crypto_quote (invoice_id, client_id, asset_code, wallet_id, address, currency, due_cents, rate, rate_source, amount_units, tag_units, expires_at, watch_until)
        values (i.id, i.client_id, a.code, w.id, w.address, i.currency, v_due, v_rate, p ->> 'rate_source', v_base + v_tag * v_step, v_tag * v_step, now() + make_interval(mins => v_mins),
                now() + make_interval(mins => v_mins) + make_interval(hours => app.setting_int('crypto.watch_hours', 48))) returning * into q;
        exit;
      exception when unique_violation then
        v_try := v_try + 1;
        if v_try >= a.tag_max then raise exception 'Too many payments are waiting on this coin right now. Pick another coin or try again in a few minutes.' using errcode = 'P0001'; end if;
        v_tag := v_tag % a.tag_max + 1;
      end;
    end loop;
  end if;
  -- one "how to pay" email per invoice and coin in a while, however often the client switches back and forth
  if not exists (select 1 from app.notice where code = 'crypto_awaiting' and vars ->> 'invoice_id' = i.id::text and vars ->> 'asset_code' = a.code and created_at > now() - interval '6 hours') then
    perform app.notify('crypto_awaiting', 'client', i.client_id, i.project_id, null, jsonb_build_object('invoice_id', i.id, 'invoice', i.number, 'label', i.label, 'amount_cents', v_due,
      'asset_code', a.code, 'coin', a.symbol, 'chain', a.chain, 'amount', app.units_text(q.amount_units, a.decimals), 'address', q.address, 'expires_at', q.expires_at), false, 'crypto_awaiting|' || q.id);
  end if;
  perform app.live_bump(array['payments']);
  return app.crypto_quote_row(q);
end $$;

-- What the watcher should look at: each coin on each address with a quote still watched or a transfer still confirming,
-- and from when (older transfers on a shared address belong to nobody here).
create function app.crypto_watch_list() returns jsonb language sql stable security definer set search_path = app as $$
  select coalesce(jsonb_agg(jsonb_build_object('chain', a.chain, 'asset_code', a.code, 'contract', a.contract, 'decimals', a.decimals, 'address', x.address, 'since', x.since,
    'confirmations', a.confirmations) order by x.since), '[]')
  from (select asset_code, address, min(since) since from (
          select asset_code, address, created_at - interval '10 minutes' since from app.crypto_quote where status in ('open', 'seen', 'underpaid', 'expired', 'replaced') and (watch_until > now() or status = 'seen')
          union all
          select asset_code, to_address, at - interval '10 minutes' from app.crypto_transfer where status = 'seen') w group by asset_code, address limit 300) x
  join app.crypto_asset a on a.code = x.asset_code $$;

-- Credit what a quote has confirmed: in full at or above the under tolerance (over the over tolerance it is flagged);
-- below it, the share received. Credit never exceeds what the invoice still owes: the rest is over-paid for Finance.
create function app.crypto_settle(p_quote uuid, p_transfer uuid) returns void language plpgsql security definer set search_path = app as $$
declare q app.crypto_quote; i app.invoice; a app.crypto_asset; t app.crypto_transfer; v_r numeric; v_target bigint; v_new bigint; v_room bigint; v_status text; v_pending boolean; v_pay uuid;
  v_under integer := app.setting_int('crypto.under_bp', 50); v_over integer := app.setting_int('crypto.over_bp', 100);
begin
  select * into q from app.crypto_quote where id = p_quote for update;
  select * into i from app.invoice where id = q.invoice_id for update;
  select * into a from app.crypto_asset where code = q.asset_code;
  select * into t from app.crypto_transfer where id = p_transfer;
  select coalesce(sum(amount_units), 0) into v_r from app.crypto_transfer where quote_id = q.id and status = 'confirmed';
  v_pending := exists (select 1 from app.crypto_transfer where quote_id = q.id and status = 'seen');
  if v_r * 10000 >= q.amount_units * (10000 - v_under) then
    v_target := q.due_cents;
    v_status := case when v_r * 10000 > q.amount_units * (10000 + v_over) then 'overpaid' else 'paid' end;
  else
    v_target := floor(q.due_cents * v_r / q.amount_units)::bigint;
    v_status := case when v_pending then 'seen' else 'underpaid' end;
  end if;
  v_room := case when i.status = 'open' then greatest(i.total_cents - i.paid_cents, 0) else 0 end;
  v_new := least(greatest(v_target - q.credited_cents, 0), v_room);
  if v_target - q.credited_cents > v_room then v_status := 'overpaid'; end if;
  update app.crypto_quote set received_units = v_r, credited_cents = credited_cents + v_new, status = v_status,
    late = late or t.at > q.expires_at, closed_at = case when v_status in ('paid', 'overpaid') then now() else closed_at end where id = q.id returning * into q;
  if v_new > 0 then
    insert into app.payment (reference, party_id, kind, amount_cents, currency, asset_code, chain, amount_units, tx_hash, quote_id, transfer_id, to_address, note)
    values (i.number, i.client_id, 'crypto', v_new, q.currency, q.asset_code, a.chain, t.amount_units, t.tx_hash, q.id, t.id, t.to_address,
            case when q.late then 'Arrived after the rate lock; credited at the quoted rate' end) returning id into v_pay;
    update app.crypto_transfer set payment_id = v_pay where id = t.id;
  end if;
  if v_status = 'underpaid' then
    perform app.notify('crypto_underpaid', 'client', i.client_id, i.project_id, null, jsonb_build_object('invoice_id', i.id, 'invoice', i.number, 'label', i.label, 'coin', a.symbol, 'chain', a.chain,
      'received', app.units_text(v_r, a.decimals), 'expected', app.units_text(q.amount_units, a.decimals), 'credited_cents', q.credited_cents, 'amount_cents',
      (select total_cents - paid_cents from app.invoice where id = i.id), 'tx_hash', t.tx_hash), false, 'crypto_underpaid|' || q.id || '|' || v_r);
  elsif v_status = 'overpaid' then
    perform app.notify('crypto_overpaid', 'client', i.client_id, i.project_id, null, jsonb_build_object('invoice_id', i.id, 'invoice', i.number, 'label', i.label, 'coin', a.symbol, 'chain', a.chain,
      'received', app.units_text(v_r, a.decimals), 'expected', app.units_text(q.amount_units, a.decimals), 'tx_hash', t.tx_hash), false, 'crypto_overpaid|' || q.id || '|' || v_r);
    perform app.alert_raise('crypto_check', 'Over-paid: ' || i.number, app.units_text(v_r, a.decimals) || ' ' || a.symbol || ' received for ' || app.units_text(q.amount_units, a.decimals), '/staff/payments');
    perform app.todo_open('crypto_overpaid:' || q.id, 'payment', 'Settle the extra paid on ' || i.number || ' (refund it or credit it)', 'finance', '/staff/projects/' || i.project_id, 1);
  end if;
  if q.late and a.stable is distinct from q.currency and v_new > 0 then
    perform app.alert_raise('crypto_check', 'Paid after the rate lock: ' || i.number, 'Credited at the quoted rate. Check the rate on the day and settle any gap with the client.', '/staff/payments');
    perform app.todo_open('crypto_late:' || q.id, 'payment', 'Check the rate on the late payment for ' || i.number, 'finance', '/staff/projects/' || i.project_id, 2);
  end if;
  perform app.live_bump(array['projects', 'payments']);
end $$;

-- The watcher's report. p: {transfers: [{asset_code, tx_hash, idx, to, from, units, block, confirmations, at}]}.
-- A new transfer finds its quote: the invoice's own address; else the exact amount on the shared address; else the only
-- quote watched there. Dust is ignored; anything else unmatched waits for Finance. Confirmations only ever go up.
create function app.crypto_transfers_save(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare x jsonb; a app.crypto_asset; t app.crypto_transfer; q app.crypto_quote; i app.invoice; v_units numeric; v_at timestamptz; v_conf integer; v_match text; v_quote uuid; v_new boolean;
  v_since timestamptz; n_new integer := 0; n_conf integer := 0; n_none integer := 0;
begin
  for x in select * from jsonb_array_elements(coalesce(p -> 'transfers', '[]'::jsonb)) limit 500 loop
    select * into a from app.crypto_asset where code = x ->> 'asset_code';
    if a.code is null then continue; end if;
    begin
      v_units := (x ->> 'units')::numeric; v_at := coalesce((x ->> 'at')::timestamptz, now()); v_conf := greatest(coalesce((x ->> 'confirmations')::integer, 0), 0);
    exception when others then continue; end;
    if v_units is null or v_units <= 0 or v_units <> trunc(v_units) or not app.crypto_tx_ok(a.chain, coalesce(x ->> 'tx_hash', '')) or not app.crypto_address_ok(a.chain, coalesce(x ->> 'to', '')) then continue; end if;
    select * into t from app.crypto_transfer where chain = a.chain and tx_hash = x ->> 'tx_hash' and idx = coalesce((x ->> 'idx')::integer, 0) for update;
    v_new := t.id is null;
    if v_new then
      -- only what arrived while something here was watched on that address
      select min(since) into v_since from (select created_at - interval '10 minutes' since from app.crypto_quote where asset_code = a.code and address = x ->> 'to') s;
      if v_since is null or v_at < v_since then continue; end if;
      v_quote := null; v_match := 'none';
      if v_units < a.min_units then v_match := 'dust';
      else
        select * into q from app.crypto_quote where asset_code = a.code and address = x ->> 'to' and derive_index is not null order by created_at desc limit 1;
        if q.id is not null then v_quote := q.id; v_match := 'address';
        else
          select * into q from app.crypto_quote where asset_code = a.code and address = x ->> 'to' and derive_index is null and amount_units = v_units
            and status in ('open', 'seen', 'underpaid', 'expired', 'replaced') and created_at <= v_at + interval '2 minutes' and watch_until >= v_at order by created_at desc limit 1;
          if q.id is not null then v_quote := q.id; v_match := 'exact';
          elsif (select count(*) from app.crypto_quote where asset_code = a.code and address = x ->> 'to' and derive_index is null and status in ('open', 'seen', 'underpaid', 'expired', 'replaced')
                   and created_at <= v_at + interval '2 minutes' and watch_until >= v_at) = 1 then
            select * into q from app.crypto_quote where asset_code = a.code and address = x ->> 'to' and derive_index is null and status in ('open', 'seen', 'underpaid', 'expired', 'replaced')
              and created_at <= v_at + interval '2 minutes' and watch_until >= v_at;
            v_quote := q.id; v_match := 'single';
          end if;
        end if;
      end if;
      insert into app.crypto_transfer (chain, asset_code, tx_hash, idx, to_address, from_address, amount_units, block_number, confirmations, status, match, quote_id, at, confirmed_at)
      values (a.chain, a.code, x ->> 'tx_hash', coalesce((x ->> 'idx')::integer, 0), x ->> 'to', left(x ->> 'from', 100), v_units, (x ->> 'block')::bigint, v_conf,
              case when v_conf >= a.confirmations then 'confirmed' else 'seen' end, v_match, v_quote, v_at, case when v_conf >= a.confirmations then now() end) returning * into t;
      n_new := n_new + 1;
      if v_match = 'none' then
        n_none := n_none + 1;
        perform app.alert_raise('crypto_check', 'A transfer matched no invoice', app.units_text(v_units, a.decimals) || ' ' || a.symbol || ' on ' || a.chain, '/staff/payments');
        perform app.todo_open('crypto_transfer:' || t.id, 'payment', 'Link or ignore a ' || a.symbol || ' transfer that matched no invoice', 'finance', '/staff/payments', 1);
      end if;
      if t.quote_id is not null then
        select * into q from app.crypto_quote where id = t.quote_id for update;
        select * into i from app.invoice where id = q.invoice_id;
        perform app.notify('crypto_seen', 'client', i.client_id, i.project_id, null, jsonb_build_object('invoice_id', i.id, 'invoice', i.number, 'label', i.label, 'coin', a.symbol, 'chain', a.chain,
          'received', app.units_text(v_units, a.decimals), 'tx_hash', t.tx_hash, 'confirmations', a.confirmations), false, 'crypto_seen|' || t.id);
        if t.status = 'seen' and q.status in ('open', 'expired', 'replaced', 'underpaid') then update app.crypto_quote set status = 'seen' where id = q.id; end if;
      end if;
    else
      if t.status = 'dropped' and v_conf = 0 then continue; end if;
      update app.crypto_transfer set confirmations = greatest(confirmations, v_conf), last_seen_at = now(), block_number = coalesce((x ->> 'block')::bigint, block_number),
        status = case when greatest(confirmations, v_conf) >= a.confirmations then 'confirmed' else 'seen' end,
        confirmed_at = case when greatest(confirmations, v_conf) >= a.confirmations then coalesce(confirmed_at, now()) end
      where id = t.id and status <> 'confirmed' returning * into t;
      if t.id is null or t.status <> 'confirmed' then continue; end if;
    end if;
    if t.status = 'confirmed' and t.quote_id is not null and t.payment_id is null then
      perform app.crypto_settle(t.quote_id, t.id);
      n_conf := n_conf + 1;
    end if;
  end loop;
  if n_new + n_conf > 0 then perform app.live_bump(array['payments', 'projects', 'todos']); end if;
  return jsonb_build_object('new', n_new, 'confirmed', n_conf, 'unmatched', n_none);
end $$;

-- The minute: rate windows that end with nothing seen, watches that end, and transfers that vanished.
create function app.crypto_tick() returns jsonb language plpgsql security definer set search_path = app as $$
declare q app.crypto_quote; i app.invoice; a app.crypto_asset; t app.crypto_transfer; n_exp integer := 0; n_lapsed integer := 0; n_drop integer := 0;
begin
  for q in select * from app.crypto_quote where status = 'open' and expires_at <= now() for update skip locked loop
    select * into i from app.invoice where id = q.invoice_id;
    if i.status <> 'open' then update app.crypto_quote set status = 'cancelled', closed_at = now() where id = q.id; continue; end if;
    update app.crypto_quote set status = 'expired' where id = q.id;
    select * into a from app.crypto_asset where code = q.asset_code;
    perform app.notify('crypto_quote_expired', 'client', i.client_id, i.project_id, null, jsonb_build_object('invoice_id', i.id, 'invoice', i.number, 'label', i.label, 'coin', a.symbol, 'chain', a.chain,
      'amount', app.units_text(q.amount_units, a.decimals), 'amount_cents', i.total_cents - i.paid_cents), false, 'crypto_quote_expired|' || q.id);
    n_exp := n_exp + 1;
  end loop;
  for t in select * from app.crypto_transfer where status = 'seen' and last_seen_at < now() - make_interval(hours => app.setting_int('crypto.stale_hours', 6)) for update skip locked loop
    update app.crypto_transfer set status = 'dropped' where id = t.id;
    if t.quote_id is not null and not exists (select 1 from app.crypto_transfer where quote_id = t.quote_id and status = 'seen') then
      update app.crypto_quote set status = case when credited_cents > 0 then 'underpaid' when expires_at <= now() then 'expired' else 'open' end where id = t.quote_id and status = 'seen';
    end if;
    perform app.todo_done('crypto_transfer:' || t.id);
    n_drop := n_drop + 1;
  end loop;
  update app.crypto_quote set status = 'lapsed', closed_at = now() where status in ('open', 'underpaid', 'expired', 'replaced') and watch_until <= now();
  get diagnostics n_lapsed = row_count;
  if n_exp + n_lapsed + n_drop > 0 then perform app.live_bump(array['payments', 'projects']); end if;
  return jsonb_build_object('expired', n_exp, 'lapsed', n_lapsed, 'dropped', n_drop);
end $$;

-- ---------------------------------------------------------------- staff and Admin
create function app.admin_wallets(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object(
    'assets', (select coalesce(jsonb_agg(jsonb_build_object('code', a.code, 'chain', a.chain, 'symbol', a.symbol, 'name', a.name, 'contract', a.contract, 'stable', a.stable, 'confirmations', a.confirmations,
        'enabled', a.enabled, 'offered', a.enabled and exists (select 1 from app.crypto_wallet w where w.chain = a.chain and w.active)) order by a.sort), '[]') from app.crypto_asset a),
    'wallets', (select coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'chain', w.chain, 'label', w.label, 'address', w.address, 'xpub', w.xpub, 'next_index', w.next_index, 'active', w.active,
        'created_at', w.created_at, 'created_by', (select name from app.staff where id = w.created_by), 'retired_at', w.retired_at) order by w.active desc, w.chain, w.created_at desc), '[]') from app.crypto_wallet w),
    'settings', (select jsonb_object_agg(key, value) from app.setting where grp = 'crypto')) $$;

-- p: chain, address, xpub, label. Replaces the chain's active wallet (the old one is kept, retired, for the record and
-- for transfers still on their way to it).
create function app.admin_wallet_save(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare v_chain text := p ->> 'chain'; v_addr text := nullif(btrim(coalesce(p ->> 'address', '')), ''); v_xpub text := nullif(btrim(coalesce(p ->> 'xpub', '')), '');
  v_label text := nullif(btrim(coalesce(p ->> 'label', '')), ''); v_id uuid;
begin
  if app.crypto_secret_like(v_addr) or app.crypto_secret_like(v_xpub) or app.crypto_secret_like(v_label) then
    raise exception 'That looks like a private key or a recovery phrase. Never put one here: paste the public receiving address only, and move funds out of that wallet if the key was shared.' using errcode = 'P0001';
  end if;
  if not app.crypto_chain_ok(coalesce(v_chain, '')) then raise exception 'Pick a chain from the list.' using errcode = 'P0001'; end if;
  if v_xpub is not null and v_chain <> 'bitcoin' then raise exception 'An extended public key is used on Bitcoin only.' using errcode = 'P0001'; end if;
  if v_xpub is not null and not app.crypto_xpub_ok(v_xpub) then raise exception 'That is not an xpub or zpub. Copy the account public key from your wallet.' using errcode = 'P0001'; end if;
  if v_addr is null and v_xpub is null then raise exception 'Paste the receiving address.' using errcode = 'P0001'; end if;
  if v_addr is not null and not app.crypto_address_ok(v_chain, v_addr) then raise exception 'That is not a % address. Check you copied the whole address for the right network.', initcap(v_chain) using errcode = 'P0001'; end if;
  if v_label is not null and length(v_label) > 80 then raise exception 'Keep the label under 80 characters.' using errcode = 'P0001'; end if;
  update app.crypto_wallet set active = false, retired_at = now(), retired_by = app.me() where chain = v_chain and active;
  insert into app.crypto_wallet (chain, label, address, xpub, created_by) values (v_chain, v_label, v_addr, v_xpub, app.me()) returning id into v_id;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'crypto_wallet_save', v_id::text, jsonb_build_object('chain', v_chain, 'address', v_addr, 'xpub', v_xpub is not null));
  perform app.live_bump(array['payments']);
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

create function app.admin_wallet_retire(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare w app.crypto_wallet;
begin
  update app.crypto_wallet set active = false, retired_at = now(), retired_by = app.me() where id = (p ->> 'id')::uuid and active returning * into w;
  if w.id is null then raise exception 'That wallet is not active.' using errcode = 'P0001'; end if;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'crypto_wallet_retire', w.id::text, jsonb_build_object('chain', w.chain));
  return jsonb_build_object('ok', true);
end $$;

-- p: code, enabled, confirmations
create function app.admin_asset_save(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare v_conf integer;
begin
  begin v_conf := (p ->> 'confirmations')::integer; exception when others then v_conf := null; end;
  if v_conf is null or v_conf < 1 or v_conf > 500 then raise exception 'Confirmations is a whole number from 1 to 500.' using errcode = 'P0001'; end if;
  update app.crypto_asset set enabled = coalesce((p ->> 'enabled')::boolean, false), confirmations = v_conf where code = p ->> 'code';
  if not found then raise exception 'That coin was not found.' using errcode = 'P0001'; end if;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'crypto_asset_save', p ->> 'code', jsonb_build_object('enabled', p ->> 'enabled', 'confirmations', v_conf));
  return jsonb_build_object('ok', true);
end $$;

-- p: transfer_id, invoice_id, amount (credited, in the invoice currency). A confirmed transfer that matched nothing.
create function app.crypto_transfer_link(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare t app.crypto_transfer; i app.invoice; v_cents bigint; v_pay uuid;
begin
  perform app.money_role();
  select * into t from app.crypto_transfer where id = (p ->> 'transfer_id')::uuid for update;
  if t.id is null or t.match <> 'none' then raise exception 'That transfer is already handled.' using errcode = 'P0001'; end if;
  if t.status <> 'confirmed' then raise exception 'Wait until the transfer is confirmed.' using errcode = 'P0001'; end if;
  select * into i from app.invoice where id = (p ->> 'invoice_id')::uuid;
  if i.id is null or i.status <> 'open' then raise exception 'Pick an open invoice.' using errcode = 'P0001'; end if;
  begin v_cents := round(nullif(btrim(p ->> 'amount'), '')::numeric * 100); exception when others then v_cents := null; end;
  if v_cents is null or v_cents <= 0 then raise exception 'Enter what the transfer is worth in %.', upper(i.currency) using errcode = 'P0001'; end if;
  if v_cents > i.total_cents - i.paid_cents then raise exception 'That is more than the % still due.', app.money_text(i.total_cents - i.paid_cents, i.currency) using errcode = 'P0001'; end if;
  perform app.money_limit_check(v_cents);
  insert into app.payment (reference, party_id, kind, amount_cents, currency, asset_code, chain, amount_units, tx_hash, transfer_id, to_address, recorded_by, note)
  values (i.number, i.client_id, 'crypto', v_cents, i.currency, t.asset_code, t.chain, t.amount_units, t.tx_hash, t.id, t.to_address, app.me(), left(nullif(btrim(coalesce(p ->> 'note', '')), ''), 500))
  returning id into v_pay;
  update app.crypto_transfer set match = 'linked', payment_id = v_pay, handled_by = app.me() where id = t.id;
  perform app.todo_done('crypto_transfer:' || t.id);
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'crypto_transfer_link', t.id::text, jsonb_build_object('invoice', i.number, 'amount_cents', v_cents));
  return jsonb_build_object('ok', true);
end $$;

create function app.crypto_transfer_ignore(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare t app.crypto_transfer;
begin
  perform app.money_role();
  if length(btrim(coalesce(p ->> 'note', ''))) < 3 then raise exception 'Write why it is not ours.' using errcode = 'P0001'; end if;
  update app.crypto_transfer set match = 'ignored', note = btrim(left(p ->> 'note', 300)), handled_by = app.me() where id = (p ->> 'transfer_id')::uuid and match = 'none' returning * into t;
  if t.id is null then raise exception 'That transfer is already handled.' using errcode = 'P0001'; end if;
  perform app.todo_done('crypto_transfer:' || t.id);
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'crypto_transfer_ignore', t.id::text, jsonb_build_object('note', t.note));
  return jsonb_build_object('ok', true);
end $$;

-- p: invoice_id, asset_code, tx_hash, amount (credited, invoice currency), units (optional, the coin amount), note.
-- A transfer the watcher could not see (an address no longer watched, a coin switched off), within the role's limit.
create or replace function app.invoice_record_payment(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare i app.invoice; a app.crypto_asset; v_cents bigint; v_units numeric; v_hash text := btrim(coalesce(p ->> 'tx_hash', ''));
begin
  perform app.money_role();
  select * into i from app.invoice where id = (p ->> 'invoice_id')::uuid;
  if i.id is null or i.status <> 'open' then raise exception 'Only an open invoice takes a payment.' using errcode = 'P0001'; end if;
  select * into a from app.crypto_asset where code = p ->> 'asset_code';
  if a.code is null then raise exception 'Pick the coin it was paid in.' using errcode = 'P0001'; end if;
  if a.chain in ('ethereum', 'base', 'bitcoin', 'tron') then v_hash := lower(v_hash); end if;
  if a.chain in ('ethereum', 'base') and v_hash !~ '^0x' then v_hash := '0x' || v_hash; end if;
  if not app.crypto_tx_ok(a.chain, v_hash) then raise exception 'That is not a % transaction hash.', initcap(a.chain) using errcode = 'P0001'; end if;
  if exists (select 1 from app.payment where chain = a.chain and tx_hash = v_hash and kind in ('crypto', 'manual')) then raise exception 'That transaction is already recorded.' using errcode = 'P0001'; end if;
  begin v_cents := round(nullif(btrim(p ->> 'amount'), '')::numeric * 100); exception when others then v_cents := null; end;
  if v_cents is null or v_cents <= 0 then raise exception 'Enter the amount received.' using errcode = 'P0001'; end if;
  if v_cents > i.total_cents - i.paid_cents then raise exception 'That is more than the % still due.', app.money_text(i.total_cents - i.paid_cents, i.currency) using errcode = 'P0001'; end if;
  begin v_units := round(nullif(btrim(coalesce(p ->> 'units', '')), '')::numeric * power(10::numeric, a.decimals)); exception when others then raise exception 'Write the coin amount as a number.' using errcode = 'P0001'; end;
  perform app.money_limit_check(v_cents);
  insert into app.payment (reference, party_id, kind, amount_cents, currency, asset_code, chain, amount_units, tx_hash, recorded_by, note)
  values (i.number, i.client_id, 'manual', v_cents, i.currency, a.code, a.chain, nullif(v_units, 0), v_hash, app.me(), left(nullif(btrim(coalesce(p ->> 'note', '')), ''), 500));
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'payment_manual', i.number, jsonb_build_object('amount_cents', v_cents, 'asset', a.code, 'tx_hash', v_hash));
  return jsonb_build_object('ok', true);
end $$;

-- Refunds. p: payment_id, amount (invoice currency), reason, asset_code (default: the coin paid), to_address (the
-- client's address on that coin's chain). Within the Finance limit it is approved at once; above it, it waits for an
-- Admin other than the person who asked. Approved, it waits for someone to send it from the wallet and record the hash.
create or replace function app.refund_ask_add(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare y app.payment; i app.invoice; a app.refund_ask; ac app.crypto_asset; v_cents bigint; v_left bigint; v_limit integer := app.setting_int('billing.refund_finance_limit_cents', 100000);
  v_to text := btrim(coalesce(p ->> 'to_address', ''));
begin
  perform app.money_role();
  select * into y from app.payment where id = (p ->> 'payment_id')::uuid and kind in ('crypto', 'manual') for update;
  select * into i from app.invoice where number = y.reference;
  if y.id is null or i.id is null then raise exception 'There is no payment like that to refund.' using errcode = 'P0001'; end if;
  select * into ac from app.crypto_asset where code = coalesce(nullif(p ->> 'asset_code', ''), y.asset_code);
  if ac.code is null then raise exception 'Pick the coin to refund in.' using errcode = 'P0001'; end if;
  if not app.crypto_address_ok(ac.chain, v_to) then raise exception 'Paste the client''s % address for the refund (check the network).', initcap(ac.chain) using errcode = 'P0001'; end if;
  if exists (select 1 from app.crypto_wallet where address = v_to) or exists (select 1 from app.crypto_invoice_address where address = v_to) then
    raise exception 'That is one of our own receiving addresses. Ask the client for theirs.' using errcode = 'P0001';
  end if;
  begin v_cents := round((nullif(btrim(p ->> 'amount'), ''))::numeric * 100); exception when others then v_cents := null; end;
  v_left := y.amount_cents - y.refunded_cents - coalesce((select sum(amount_cents) from app.refund_ask where payment_id = y.id and status in ('waiting', 'approved')), 0);
  if v_cents is null or v_cents <= 0 then raise exception 'Enter the amount to refund.' using errcode = 'P0001'; end if;
  if v_cents > v_left then raise exception 'Refund up to %.', app.money_text(v_left, y.currency) using errcode = 'P0001'; end if;
  if length(btrim(coalesce(p ->> 'reason', ''))) < 3 then raise exception 'Write why this refund is made.' using errcode = 'P0001'; end if;
  insert into app.refund_ask (project_id, payment_id, amount_cents, reason, asked_by, status, decided_by, decided_at, asset_code, to_address)
    values (i.project_id, y.id, v_cents, btrim(left(p ->> 'reason', 500)), app.me(), case when v_cents <= v_limit then 'approved' else 'waiting' end,
      case when v_cents <= v_limit then app.me() end, case when v_cents <= v_limit then now() end, ac.code, v_to)
    returning * into a;
  perform app.note_activity('refund_ask', 'Refund asked on ' || i.number, '/staff/projects/' || i.project_id, app.me()::text, 'project', i.project_id::text);
  if a.status = 'waiting' then
    perform app.alert_raise('refund_approval', 'Refund waits for approval: ' || i.number, app.money_text(v_cents, y.currency), '/staff/approvals');
    perform app.notify('staff_approval_needed', 'staff', i.client_id, i.project_id, null, jsonb_build_object('amount_cents', v_cents, 'reason', a.reason, 'invoice', i.number, 'coin', ac.symbol, 'chain', ac.chain), false, 'approval|' || a.id);
    perform app.todo_open('refund_approval:' || a.id, 'approval', 'Approve or decline a refund on ' || i.number, 'admin', '/staff/approvals', 1);
  else
    perform app.alert_raise('refund_to_send', 'Refund to send: ' || i.number, app.money_text(v_cents, y.currency) || ' in ' || ac.symbol || ' on ' || ac.chain, '/staff/approvals');
    perform app.todo_open('refund_send:' || a.id, 'approval', 'Send the approved refund on ' || i.number || ' and record its hash', 'finance', '/staff/approvals', 1);
  end if;
  perform app.live_bump(array['projects', 'payments']);
  return jsonb_build_object('ok', true, 'waiting', a.status = 'waiting');
end $$;

create or replace function app.refund_decide(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare a app.refund_ask; v_approve boolean := coalesce((p ->> 'approve')::boolean, false); v_number text; ac app.crypto_asset;
begin
  if app.my_role() <> 'admin' and not coalesce((select owner from app.staff where id = app.me()), false) then raise exception 'An Admin decides refunds above the Finance limit.' using errcode = '42501'; end if;
  select * into a from app.refund_ask where id = (p ->> 'id')::uuid for update;
  if a.id is null or a.status <> 'waiting' then raise exception 'That refund is not waiting for a decision.' using errcode = 'P0001'; end if;
  if a.asked_by = app.me() then raise exception 'You asked for this refund, so another Admin approves it.' using errcode = '42501'; end if;
  update app.refund_ask set status = case when v_approve then 'approved' else 'declined' end, decided_by = app.me(), decided_at = now() where id = a.id returning * into a;
  perform app.todo_done('refund_approval:' || a.id);
  if v_approve then
    select y.reference into v_number from app.payment y where y.id = a.payment_id;
    select * into ac from app.crypto_asset where code = a.asset_code;
    perform app.alert_raise('refund_to_send', 'Refund to send: ' || v_number, ac.symbol || ' on ' || ac.chain, '/staff/approvals');
    perform app.todo_open('refund_send:' || a.id, 'approval', 'Send the approved refund on ' || v_number || ' and record its hash', 'finance', '/staff/approvals', 1);
  end if;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'refund_decide', a.id::text, jsonb_build_object('approve', v_approve));
  perform app.live_bump(array['projects', 'payments']);
  return jsonb_build_object('ok', true);
end $$;

-- p: id, tx_hash, units (the coin amount sent, optional). The person who sent it from the wallet records it; the client
-- is told with the hash.
create function app.refund_sent(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare a app.refund_ask; y app.payment; ac app.crypto_asset; i app.invoice; v_hash text := btrim(coalesce(p ->> 'tx_hash', '')); v_units numeric;
begin
  perform app.money_role();
  select * into a from app.refund_ask where id = (p ->> 'id')::uuid for update;
  if a.id is null or a.status <> 'approved' then raise exception 'Only an approved refund can be marked sent.' using errcode = 'P0001'; end if;
  select * into ac from app.crypto_asset where code = a.asset_code;
  if ac.chain in ('ethereum', 'base', 'bitcoin', 'tron') then v_hash := lower(v_hash); end if;
  if ac.chain in ('ethereum', 'base') and v_hash !~ '^0x' then v_hash := '0x' || v_hash; end if;
  if not app.crypto_tx_ok(ac.chain, v_hash) then raise exception 'That is not a % transaction hash.', initcap(ac.chain) using errcode = 'P0001'; end if;
  begin v_units := round(nullif(btrim(coalesce(p ->> 'units', '')), '')::numeric * power(10::numeric, ac.decimals)); exception when others then raise exception 'Write the coin amount as a number.' using errcode = 'P0001'; end;
  select * into y from app.payment where id = a.payment_id for update;
  select * into i from app.invoice where number = y.reference;
  insert into app.payment (reference, party_id, kind, amount_cents, currency, asset_code, chain, amount_units, tx_hash, to_address, parent_id, recorded_by, note)
  values (y.reference, y.party_id, 'refund', a.amount_cents, y.currency, ac.code, ac.chain, nullif(v_units, 0), v_hash, a.to_address, y.id, app.me(), left(a.reason, 500));
  update app.payment set refunded_cents = refunded_cents + a.amount_cents, updated_at = now() where id = y.id;
  update app.refund_ask set status = 'done', tx_hash = v_hash, sent_by = app.me(), sent_at = now() where id = a.id;
  perform app.todo_done('refund_send:' || a.id);
  perform app.notify('refund_issued', 'client', i.client_id, i.project_id, null, jsonb_build_object('invoice', i.number, 'amount_cents', a.amount_cents, 'coin', ac.symbol, 'chain', ac.chain,
    'amount', case when v_units > 0 then app.units_text(v_units, ac.decimals) end, 'to_address', a.to_address, 'tx_hash', v_hash), false, 'refund_issued|' || a.id);
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'refund_sent', a.id::text, jsonb_build_object('tx_hash', v_hash, 'amount_cents', a.amount_cents));
  perform app.live_bump(array['projects', 'payments']);
  return jsonb_build_object('ok', true);
end $$;

create or replace function app.approvals_list(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'project_id', a.project_id, 'number', pj.number, 'client_name', c.name, 'amount_cents', a.amount_cents, 'currency', y.currency,
    'reason', a.reason, 'status', a.status, 'asked_by', s.name, 'mine', a.asked_by = app.me(), 'decided_by', d.name, 'created_at', a.created_at, 'asset_code', a.asset_code, 'coin', ac.symbol, 'chain', ac.chain,
    'to_address', a.to_address, 'tx_hash', a.tx_hash, 'sent_by', (select name from app.staff where id = a.sent_by), 'sent_at', a.sent_at) order by (a.status in ('waiting', 'approved')) desc, a.created_at desc), '[]'))
  from (select * from app.refund_ask order by (status in ('waiting', 'approved')) desc, created_at desc limit 100) a join app.project pj on pj.id = a.project_id join app.client c on c.id = pj.client_id
    join app.payment y on y.id = a.payment_id join app.crypto_asset ac on ac.code = a.asset_code left join app.staff s on s.id = a.asked_by left join app.staff d on d.id = a.decided_by $$;

create or replace function app.payments_list(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app as $$
begin
  perform app.money_role();
  return jsonb_build_object(
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', y.id, 'created_at', y.created_at, 'reference', y.reference, 'kind', y.kind, 'amount_cents', y.amount_cents, 'refunded_cents', y.refunded_cents,
        'currency', y.currency, 'asset_code', y.asset_code, 'chain', y.chain, 'coin_amount', case when y.amount_units is not null then app.crypto_amount_text(y.amount_units, y.asset_code) end, 'tx_hash', y.tx_hash,
        'project_id', i.project_id, 'client_name', c.name, 'note', y.note, 'recorded_by', (select name from app.staff where id = y.recorded_by)) order by y.created_at desc), '[]')
      from (select * from app.payment order by created_at desc limit app.lim(p) offset app.off(p)) y
      left join app.invoice i on i.number = y.reference left join app.client c on c.id = i.client_id),
    'open', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'number', i.number, 'label', i.label, 'project_id', i.project_id, 'client_name', c.name, 'total_cents', i.total_cents, 'paid_cents', i.paid_cents,
        'currency', i.currency, 'due_on', i.due_on, 'overdue', i.due_on < (now() at time zone 'America/Toronto')::date, 'chase_count', i.chase_count) order by i.due_on), '[]')
      from app.invoice i join app.client c on c.id = i.client_id where i.status = 'open'),
    'unmatched', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'chain', t.chain, 'asset_code', t.asset_code, 'amount', app.crypto_amount_text(t.amount_units, t.asset_code), 'tx_hash', t.tx_hash,
        'to_address', t.to_address, 'from_address', t.from_address, 'status', t.status, 'at', t.at) order by t.at desc), '[]') from app.crypto_transfer t where t.match = 'none'),
    'watching', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'invoice', i.number, 'project_id', i.project_id, 'client_name', c.name, 'asset_code', q.asset_code,
        'amount', app.crypto_amount_text(q.amount_units, q.asset_code), 'received', app.crypto_amount_text(q.received_units, q.asset_code), 'status', q.status, 'late', q.late, 'address', q.address,
        'expires_at', q.expires_at, 'watch_until', q.watch_until) order by q.created_at desc), '[]')
      from (select * from app.crypto_quote where status in ('open', 'seen', 'underpaid', 'expired', 'overpaid') and (status <> 'overpaid' or closed_at > now() - interval '30 days') order by created_at desc limit 100) q
      join app.invoice i on i.id = q.invoice_id join app.client c on c.id = q.client_id),
    'wallets', (select coalesce(jsonb_agg(jsonb_build_object('chain', w.chain, 'label', w.label, 'address', w.address, 'xpub', w.xpub is not null) order by w.chain), '[]') from app.crypto_wallet w where w.active),
    'assets', (select coalesce(jsonb_agg(jsonb_build_object('code', a.code, 'symbol', a.symbol, 'chain', a.chain) order by a.sort), '[]') from app.crypto_asset a),
    'totals', (select jsonb_object_agg(currency, cents) from (select currency, sum(case when kind = 'refund' then -amount_cents else amount_cents end) cents from app.payment
        where created_at >= date_trunc('month', now()) group by currency) t));
end $$;

-- ---------------------------------------------------------------- the rest of R2 reads the new ledger
select pg_temp.patch_fn('app.project_get(jsonb)'::regprocedure,
  $o$'payments', (select coalesce(jsonb_agg(jsonb_build_object('id', y.id, 'reference', y.reference, 'kind', y.kind, 'method', y.method, 'status', y.status, 'amount_cents', y.amount_cents,
        'captured_cents', y.captured_cents, 'refunded_cents', y.refunded_cents, 'currency', y.currency, 'card_last4', y.card_last4, 'created_at', y.created_at, 'disputed', y.disputed, 'error', y.error,
        'recorded_by', (select name from app.staff where id = y.recorded_by)) order by y.created_at desc), '[]')
      from app.payment y where y.reference in (select number from app.invoice where project_id = pj.id) and y.kind in ('charge', 'manual', 'refund')),$o$,
  $n$'payments', (select coalesce(jsonb_agg(jsonb_build_object('id', y.id, 'reference', y.reference, 'kind', y.kind, 'amount_cents', y.amount_cents, 'refunded_cents', y.refunded_cents, 'currency', y.currency,
        'asset_code', y.asset_code, 'chain', y.chain, 'coin_amount', case when y.amount_units is not null then app.crypto_amount_text(y.amount_units, y.asset_code) end, 'tx_hash', y.tx_hash,
        'created_at', y.created_at, 'note', y.note, 'recorded_by', (select name from app.staff where id = y.recorded_by)) order by y.created_at desc), '[]')
      from app.payment y where y.reference in (select number from app.invoice where project_id = pj.id)),
    'quotes', (select coalesce(jsonb_agg(app.crypto_quote_row(q) || jsonb_build_object('invoice', (select number from app.invoice where id = q.invoice_id)) order by q.created_at desc), '[]')
      from (select * from app.crypto_quote where invoice_id in (select id from app.invoice where project_id = pj.id) order by created_at desc limit 20) q),
    'assets', (select coalesce(jsonb_agg(jsonb_build_object('code', a.code, 'symbol', a.symbol, 'chain', a.chain) order by a.sort), '[]') from app.crypto_asset a),$n$);
select pg_temp.patch_fn('app.project_get(jsonb)'::regprocedure,
  $o$'refunds', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'amount_cents', a.amount_cents, 'reason', a.reason, 'status', a.status, 'asked_by', (select name from app.staff where id = a.asked_by),
        'decided_by', (select name from app.staff where id = a.decided_by), 'created_at', a.created_at, 'error', a.error) order by a.created_at desc), '[]') from app.refund_ask a where a.project_id = pj.id),$o$,
  $n$'refunds', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'amount_cents', a.amount_cents, 'reason', a.reason, 'status', a.status, 'asked_by', (select name from app.staff where id = a.asked_by),
        'decided_by', (select name from app.staff where id = a.decided_by), 'created_at', a.created_at, 'asset_code', a.asset_code, 'to_address', a.to_address, 'tx_hash', a.tx_hash) order by a.created_at desc), '[]')
      from app.refund_ask a where a.project_id = pj.id),$n$);
select pg_temp.patch_fn('app.project_get(jsonb)'::regprocedure,
  $o$jsonb_build_object('code', n.code, 'at', n.created_at, 'audience', n.audience, 'text_state', n.text_state)$o$,
  $n$jsonb_build_object('code', n.code, 'at', n.created_at, 'audience', n.audience)$n$);
select pg_temp.patch_fn('app.project_set_status(jsonb)'::regprocedure,
  $o$    update app.payment_request set status = 'canceled' where reference in (select number from app.invoice where project_id = pj.id) and status = 'open';
$o$, '');
select pg_temp.patch_fn('app.invoice_void(jsonb)'::regprocedure,
  $o$  update app.payment_request set status = 'canceled' where reference = i.number and status = 'open';
$o$, $n$  update app.crypto_quote set status = 'cancelled', closed_at = now() where invoice_id = i.id and status = 'open';
$n$);
select pg_temp.patch_fn('app.data_health(boolean)'::regprocedure,
  $o$y.kind in ('charge', 'manual') and y.status = 'succeeded');$o$, $n$y.kind in ('crypto', 'manual'));$n$);
select pg_temp.patch_fn('app.data_health(boolean)'::regprocedure,
  $o$  select count(*) into n from app.payment_unlinked where resolved_at is null;
  if n > 0 then v := v || jsonb_build_array(n || ' processor payment(s) not linked to an invoice'); end if;$o$,
  $n$  select count(*) into n from app.crypto_transfer where match = 'none' and first_seen_at < now() - interval '1 day';
  if n > 0 then v := v || jsonb_build_array(n || ' crypto transfer(s) matched to no invoice for over a day'); end if;
  select count(*) into n from app.refund_ask where status = 'approved' and decided_at < now() - interval '2 days';
  if n > 0 then v := v || jsonb_build_array(n || ' approved refund(s) not sent after two days'); end if;
  select count(*) into n from app.crypto_quote q where q.status in ('paid', 'overpaid') and q.credited_cents > 0 and not exists (select 1 from app.payment y where y.quote_id = q.id);
  if n > 0 then v := v || jsonb_build_array(n || ' paid crypto quote(s) with no payment on record'); end if;$n$);
create or replace function app.int_money(p_from date, p_to date) returns jsonb language sql stable security definer set search_path = app as $$
  with y as (select * from app.payment where kind in ('crypto', 'manual', 'refund') and (created_at at time zone 'America/Toronto')::date between p_from and p_to),
       usd as (select coalesce(sum(case when kind <> 'refund' then amount_cents end), 0) g, coalesce(sum(case when kind = 'refund' then amount_cents end), 0) r, count(*) filter (where kind <> 'refund') n from y where currency = 'usd')
  -- the summary is in USD (most clients); CAD is listed beside it in by_currency; by_method is by coin and chain
  select jsonb_build_object('currency', 'USD', 'gross_cents', usd.g, 'refunds_cents', usd.r, 'fees_cents', 0, 'net_cents', usd.g - usd.r, 'payouts_cents', 0, 'orders_count', usd.n,
    'average_order_cents', case when usd.n > 0 then usd.g / usd.n else 0 end,
    'outstanding_cents', (select coalesce(sum(total_cents - paid_cents), 0) from app.invoice where status = 'open' and currency = 'usd'),
    'by_method', coalesce((select jsonb_object_agg(asset_code, cents) from (select asset_code, sum(amount_cents) cents from y where kind <> 'refund' and currency = 'usd' group by asset_code) m), '{}'::jsonb),
    'by_currency', coalesce((select jsonb_object_agg(upper(currency), jsonb_build_object('gross_cents', g, 'refunds_cents', r, 'net_cents', g - r)) from (
        select currency, sum(case when kind <> 'refund' then amount_cents else 0 end) g, sum(case when kind = 'refund' then amount_cents else 0 end) r from y group by currency) t), '{}'::jsonb))
  from usd $$;
select pg_temp.patch_fn('app.int_money_days(date, date)'::regprocedure,
  $o$where status = 'succeeded' and kind in ('charge', 'manual', 'refund') and$o$, $n$where kind in ('crypto', 'manual', 'refund') and$n$);
select pg_temp.patch_fn('app.r2_jobs()'::regprocedure,
  $o$  -- overdue invoices: a reminder every few days up to the most set; from the second one it is urgent (email and text)$o$,
  $n$  -- overdue invoices: a reminder every few days up to the most set (email and the client's account; never a text)$n$);

-- the columns the texts and the card processor used, now that nothing reads them
drop index app.notice_text_due;
drop index app.notice_texted;
alter table app.notice drop column text_state, drop column text_note, drop column texted_to, drop column texted_at;
alter table app.refund_ask drop column error;

-- ---------------------------------------------------------------- the door's allow-list
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure,
  $o$    when 'staff_do:refund_ask' then return app.refund_ask_add(p);$o$,
  $n$    when 'staff_do:refund_ask' then return app.refund_ask_add(p);
    when 'staff_do:refund_sent' then return app.refund_sent(p);
    when 'staff_do:crypto_transfer_link' then return app.crypto_transfer_link(p);
    when 'staff_do:crypto_transfer_ignore' then return app.crypto_transfer_ignore(p);
    when 'admin_read:wallets' then return app.admin_wallets(p);
    when 'admin_do:wallet_save' then return app.admin_wallet_save(p);
    when 'admin_do:wallet_retire' then return app.admin_wallet_retire(p);
    when 'admin_do:asset_save' then return app.admin_asset_save(p);$n$);

-- Nothing is callable by a browser role; the server role gets the payment page, the watcher and the tick only.
do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'app'::regnamespace loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'app'::regnamespace
             and p.proname in ('crypto_chain_ok', 'crypto_address_ok', 'crypto_tx_ok', 'crypto_secret_like', 'crypto_xpub_ok', 'units_text', 'crypto_amount_text', 'money_limit_check', 'invoice_sync',
               'payment_sync', 'pay_link_invoice', 'crypto_quote_row', 'crypto_offered', 'crypto_settle', 'admin_wallets', 'admin_wallet_save', 'admin_wallet_retire', 'admin_asset_save',
               'crypto_transfer_link', 'crypto_transfer_ignore', 'invoice_record_payment', 'refund_ask_add', 'refund_decide', 'refund_sent', 'approvals_list', 'payments_list') loop
    execute format('revoke all on function %s from service_role', f);
  end loop;
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'app'::regnamespace
             and p.proname in ('crypto_pay_begin', 'crypto_pay_view', 'crypto_quote_prepare', 'crypto_quote_make', 'crypto_watch_list', 'crypto_transfers_save', 'crypto_tick') loop
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

update app.schema_marker set version = 27, applied_at = now();
