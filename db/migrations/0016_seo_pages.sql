-- Programmatic search pages, first families: TR1 service on chain (/services/<service>/<chain>) and TR4 cost
-- (/cost/<service>/<chain>). Every page is generated on demand from one read (app.seo_page) and stays noindex until it
-- passes the quality gate: the chain is one we deliver on, its data is fresh, our own price is on file and the page
-- carries enough facts of its own. Nothing here invents a figure: chain data arrives from the feed or is typed by an
-- Admin with its source and date; prices are typed by an Admin. A new database has no page that passes.
-- ported from carmacars 0095 (terms, page read, quality gate), 0115 and 2402 section D (synonyms), 1100 (facts with a
-- source or no sentence), 0097 and 1101 (IndexNow on change), 2350 and 2402 (set and scope switches): rewritten.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void
language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

insert into app.setting (key, value, grp, label, is_public) values
  ('seo.quality_gate', 'true', 'seo', 'Quality gate for programmatic pages: only pages that pass are indexable, in the sitemap and linked', false),
  ('seo.min_facts', '8', 'seo', 'Fewest page-specific facts a programmatic page needs to be indexable', false),
  ('seo.chain_feed_max_age_h', '48', 'seo', 'Hours after which chain data counts as stale (the chain''s pages turn noindex)', false),
  ('seo.index_tr1', 'true', 'seo', 'Family switch: service on chain pages may be indexed when they pass the gate', false),
  ('seo.index_tr4', 'true', 'seo', 'Family switch: cost pages may be indexed when they pass the gate', false),
  ('seo.chain_feed_url', '""', 'seo', 'Chain data feed: an https address that answers the documented JSON shape (empty turns the feed off)', false),
  ('seo.price_currency', '"USD"', 'seo', 'Currency of the prices shown on programmatic pages', false);

-- ---------------------------------------------------------------- chains (the set switch: delivers on or off)
create table app.seo_chain (
  slug            text primary key check (slug ~ '^[a-z][a-z0-9-]{1,30}$'),
  name            text not null,
  delivers        boolean not null default false,          -- switched on only for chains TokenRocket really delivers on
  vm              text,
  token_standard  text,
  explorers       text[] not null default '{}',
  wallets         text[] not null default '{}',
  delivered_count integer check (delivered_count is null or delivered_count >= 0),   -- projects delivered on this chain (typed, never guessed)
  sort            integer not null default 0,
  updated_at      timestamptz not null default now()
);
-- Reference facts from each chain's own documentation. All start switched off: an Admin turns on the chains we deliver on.
insert into app.seo_chain (slug, name, vm, token_standard, explorers, wallets, sort) values
  ('solana', 'Solana', 'Solana Virtual Machine', 'SPL Token', '{Solscan,Solana Explorer}', '{Phantom,Solflare}', 1),
  ('base', 'Base', 'EVM (OP Stack layer 2)', 'ERC-20', '{BaseScan}', '{MetaMask,Coinbase Wallet}', 2),
  ('ethereum', 'Ethereum', 'EVM', 'ERC-20', '{Etherscan}', '{MetaMask,Rabby}', 3),
  ('bnb-chain', 'BNB Chain', 'EVM', 'BEP-20', '{BscScan}', '{MetaMask,Trust Wallet}', 4),
  ('arbitrum', 'Arbitrum', 'EVM (layer 2)', 'ERC-20', '{Arbiscan}', '{MetaMask,Rabby}', 5),
  ('ton', 'TON', 'TON Virtual Machine', 'Jetton', '{Tonviewer,Tonscan}', '{Tonkeeper}', 6),
  ('sui', 'Sui', 'Move', 'Sui Coin', '{Suiscan,SuiVision}', '{Suiet}', 7),
  ('polygon', 'Polygon', 'EVM', 'ERC-20', '{PolygonScan}', '{MetaMask}', 8),
  ('avalanche', 'Avalanche', 'EVM (C-Chain)', 'ERC-20', '{SnowScan}', '{Core,MetaMask}', 9);

-- Live facts: one row per chain and key, always with where it came from and the date it describes.
create table app.seo_chain_fact (
  chain      text not null references app.seo_chain (slug) on delete cascade,
  key        text not null check (key in ('median_fee_usd', 'block_time_s', 'tvl_usd', 'dex_volume_30d_usd', 'top_dexes')),
  value      jsonb not null,
  source     text not null check (length(btrim(source)) between 3 and 120),
  as_of      date not null,
  origin     text not null check (origin in ('feed', 'manual')),
  fetched_at timestamptz not null default now(),
  primary key (chain, key)
);

-- Our own price and timeline for a service, for every chain (chain null) or one chain. Typed by an Admin only.
create table app.seo_price (
  id              bigint generated always as identity primary key,
  service         text not null references app.service (slug) on delete cascade,
  chain           text references app.seo_chain (slug) on delete cascade,
  price_from_cents bigint not null check (price_from_cents > 0),
  weeks_min       integer not null check (weeks_min between 1 and 104),
  weeks_max       integer not null check (weeks_max between 1 and 104),
  updated_by      uuid references app.staff (id) on delete set null,
  updated_at      timestamptz not null default now(),
  check (weeks_max >= weeks_min),
  unique nulls not distinct (service, chain)
);
create index seo_price_chain on app.seo_price (chain);
create index seo_price_updated_by on app.seo_price (updated_by);

-- Synonyms: an alias address answers 301 to its group page in one hop and is in no sitemap.
create table app.seo_alias (
  kind  text not null check (kind in ('chain', 'service')),
  alias text not null check (alias ~ '^[a-z][a-z0-9-]{1,40}$'),
  slug  text not null,
  label text not null,
  primary key (kind, alias)
);
insert into app.seo_alias (kind, alias, slug, label) values
  ('chain', 'bsc', 'bnb-chain', 'BSC'), ('chain', 'bnb-smart-chain', 'bnb-chain', 'BNB Smart Chain'), ('chain', 'binance-smart-chain', 'bnb-chain', 'Binance Smart Chain'),
  ('chain', 'eth', 'ethereum', 'ETH'), ('chain', 'sol', 'solana', 'SOL'), ('chain', 'matic', 'polygon', 'Matic'), ('chain', 'avax', 'avalanche', 'AVAX'),
  ('chain', 'arbitrum-one', 'arbitrum', 'Arbitrum One'), ('chain', 'the-open-network', 'ton', 'The Open Network'),
  ('service', 'token-launch', 'token-launch-strategy', 'token launch'), ('service', 'community-management', 'community-growth', 'community management'),
  ('service', 'kol-campaigns', 'kol-influencer-distribution', 'KOL campaigns'), ('service', 'influencer-marketing', 'kol-influencer-distribution', 'influencer marketing'),
  ('service', 'quest-campaigns', 'zealy-galxe-campaigns', 'quest campaigns'), ('service', 'crypto-marketing', 'crypto-marketing-campaigns', 'crypto marketing'),
  ('service', 'retention', 'post-launch-retention', 'retention');
-- a synonym never shadows a real term, and never points at another synonym
create function app.seo_alias_check() returns trigger language plpgsql set search_path = app, pg_temp as $$
begin
  if new.kind = 'chain' and (exists (select 1 from app.seo_chain where slug = new.alias) or not exists (select 1 from app.seo_chain where slug = new.slug)) then raise exception 'A chain synonym must point at a chain and cannot be a chain itself.'; end if;
  if new.kind = 'service' and (exists (select 1 from app.service where slug = new.alias) or not exists (select 1 from app.service where slug = new.slug)) then raise exception 'A service synonym must point at a service and cannot be a service itself.'; end if;
  return new;
end $$;
create trigger seo_alias_check before insert or update on app.seo_alias for each row execute function app.seo_alias_check();

-- What each page was when last looked at: the sitemap, IndexNow and the links between pages read this, not the live rules.
create table app.seo_page_state (
  path       text primary key check (path ~ '^/[a-z0-9/-]+$'),
  family     text not null check (family in ('tr1', 'tr4')),
  service    text not null,
  chain      text not null,
  indexable  boolean not null,
  facts      integer not null,
  reasons    text[] not null default '{}',
  digest     text not null,
  changed_at timestamptz not null default now()
);
create index seo_page_state_indexable on app.seo_page_state (family, chain) where indexable;

do $$
declare t text;
begin
  foreach t in array array['seo_chain', 'seo_chain_fact', 'seo_price', 'seo_alias', 'seo_page_state'] loop
    execute format('alter table app.%I enable row level security', t);
    execute format('revoke all on app.%I from public, anon, authenticated, service_role', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- the quality gate
create function app.seo_price_for(p_service text, p_chain text) returns app.seo_price language sql stable security definer set search_path = app, pg_temp as $$
  select * from app.seo_price where service = p_service and (chain = p_chain or chain is null) order by chain nulls last limit 1 $$;

-- Facts that belong to this page: the chain's reference facts and live facts, our price and timeline for this service
-- on this chain, and the projects we delivered there. A fact with no value is not counted and gets no sentence.
create function app.seo_score(p_family text, p_service text, p_chain text) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare c app.seo_chain; pr app.seo_price; n integer := 0; v_live integer; v_fresh boolean; v_reasons text[] := '{}'; v_core boolean;
  v_family boolean := coalesce((app.setting('seo.index_' || p_family))::text, 'false') = 'true';
  v_max integer := app.setting_int('seo.chain_feed_max_age_h', 48); v_min integer := app.setting_int('seo.min_facts', 8);
begin
  select * into c from app.seo_chain where slug = p_chain;
  pr := app.seo_price_for(p_service, p_chain);
  n := (c.vm is not null)::integer + (c.token_standard is not null)::integer + (cardinality(c.explorers) > 0)::integer + (cardinality(c.wallets) > 0)::integer + (c.delivered_count is not null and c.delivered_count > 0)::integer;
  select count(*), coalesce(bool_and(fetched_at > now() - make_interval(hours => v_max)), false) into v_live, v_fresh from app.seo_chain_fact where chain = p_chain;
  n := n + v_live + case when pr.id is not null then 2 else 0 end;
  -- the cost page stands on a fee figure and our price: without the live fee there is no cost table
  if p_family = 'tr4' and not exists (select 1 from app.seo_chain_fact where chain = p_chain and key = 'median_fee_usd') then v_reasons := v_reasons || 'The live transaction fee is missing.'::text; end if;
  if pr.id is null then v_reasons := v_reasons || 'Our price and timeline for this service are not entered.'::text; end if;
  if v_live = 0 then v_reasons := v_reasons || 'The chain has no live data yet.'::text; end if;
  v_core := cardinality(v_reasons) = 0;      -- the page has what it states: a price, live data, and for a cost page the fee
  if v_live > 0 and not v_fresh then v_reasons := v_reasons || ('The chain data is older than ' || v_max || ' hours.')::text; end if;
  if n < v_min then v_reasons := v_reasons || ('The page has ' || n || ' facts of its own; it needs ' || v_min || '.')::text; end if;
  if not v_family then v_reasons := v_reasons || 'This page family is switched off for indexing.'::text; end if;
  -- With the gate off a page still never claims a price or data it does not have, and a switched-off family stays off.
  return jsonb_build_object('facts', n, 'fresh', v_live > 0 and v_fresh, 'priced', pr.id is not null, 'reasons', to_jsonb(v_reasons),
    'indexable', v_family and v_core and (cardinality(v_reasons) = 0 or coalesce((app.setting('seo.quality_gate'))::text, 'true') = 'false'));
end $$;

create function app.seo_path(p_family text, p_service text, p_chain text) returns text language sql immutable as $$
  select case p_family when 'tr1' then '/services/' || p_service || '/' || p_chain else '/cost/' || p_service || '/' || p_chain end $$;

-- Recomputes every page of the switched-on chains. A page that became indexable or whose facts changed is queued for
-- IndexNow; a page that stopped passing leaves the sitemap at once. Runs in the tick and after every Admin change.
create function app.seo_refresh() returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare r record; s jsonb; v_digest text; v_path text; old app.seo_page_state; n_on integer := 0; n_changed integer := 0;
begin
  delete from app.seo_page_state st where not exists (select 1 from app.seo_chain c join app.service v on v.active and v.slug = st.service where c.delivers and c.slug = st.chain);
  for r in select f.family, v.slug as service, c.slug as chain, v.updated_at as service_at, c.updated_at as chain_at
             from app.seo_chain c cross join app.service v cross join (values ('tr1'), ('tr4')) f(family) where c.delivers and v.active loop
    s := app.seo_score(r.family, r.service, r.chain);
    v_path := app.seo_path(r.family, r.service, r.chain);
    v_digest := app.sha(coalesce((select jsonb_agg(jsonb_build_array(key, value, source, as_of) order by key)::text from app.seo_chain_fact where chain = r.chain), '') || '|' ||
                        coalesce((select to_jsonb(p)::text from app.seo_price_for(r.service, r.chain) p), '') || '|' || r.service_at || '|' || r.chain_at);
    select * into old from app.seo_page_state where path = v_path;
    insert into app.seo_page_state (path, family, service, chain, indexable, facts, reasons, digest)
    values (v_path, r.family, r.service, r.chain, (s ->> 'indexable')::boolean, (s ->> 'facts')::integer, array(select jsonb_array_elements_text(s -> 'reasons')), v_digest)
    on conflict (path) do update set indexable = excluded.indexable, facts = excluded.facts, reasons = excluded.reasons, digest = excluded.digest,
      changed_at = case when app.seo_page_state.digest <> excluded.digest or app.seo_page_state.indexable <> excluded.indexable then now() else app.seo_page_state.changed_at end;
    if (s ->> 'indexable')::boolean then
      n_on := n_on + 1;
      if old.path is null or not old.indexable or old.digest <> v_digest then
        insert into app.indexnow_queue (path) values (v_path) on conflict (path) do update set queued_at = now(), sent_at = null, attempts = 0;
        n_changed := n_changed + 1;
      end if;
    elsif old.indexable then
      delete from app.indexnow_queue where path = v_path and sent_at is null;
    end if;
  end loop;
  return jsonb_build_object('indexable', n_on, 'queued', n_changed);
end $$;

-- ---------------------------------------------------------------- the page read (one read per page)
create function app.seo_page(p_family text, p_service text, p_chain text) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare c app.seo_chain; v app.service; pr app.seo_price; s jsonb; v_service text := p_service; v_chain text := p_chain; v_moved boolean := false;
begin
  if p_family not in ('tr1', 'tr4') or p_service !~ '^[a-z][a-z0-9-]{1,60}$' or p_chain !~ '^[a-z][a-z0-9-]{1,40}$' then return null; end if;
  if not exists (select 1 from app.service where slug = v_service and active) then
    select slug into v_service from app.seo_alias where kind = 'service' and alias = p_service; v_moved := true;
  end if;
  if not exists (select 1 from app.seo_chain where slug = v_chain) then
    select slug into v_chain from app.seo_alias where kind = 'chain' and alias = p_chain; v_moved := true;
  end if;
  select * into v from app.service where slug = v_service and active;
  select * into c from app.seo_chain where slug = v_chain and delivers;
  if v.slug is null or c.slug is null then return null; end if;                     -- unknown term or a switched-off chain: 404
  if v_moved then return jsonb_build_object('redirect', app.seo_path(p_family, v.slug, c.slug)); end if;   -- a synonym: 301 in one hop
  pr := app.seo_price_for(v.slug, c.slug);
  s := app.seo_score(p_family, v.slug, c.slug);
  return jsonb_build_object(
    'family', p_family, 'path', app.seo_path(p_family, v.slug, c.slug), 'score', s,
    'service', jsonb_build_object('slug', v.slug, 'title', v.title, 'summary', v.summary, 'outcome', v.outcome, 'includes', v.includes, 'steps', v.steps),
    'chain', jsonb_build_object('slug', c.slug, 'name', c.name, 'vm', c.vm, 'token_standard', c.token_standard, 'explorers', to_jsonb(c.explorers), 'wallets', to_jsonb(c.wallets), 'delivered_count', c.delivered_count),
    'facts', (select coalesce(jsonb_object_agg(f.key, jsonb_build_object('value', f.value, 'source', f.source, 'as_of', f.as_of)), '{}') from app.seo_chain_fact f where f.chain = c.slug),
    'price', case when pr.id is not null then jsonb_build_object('from_cents', pr.price_from_cents, 'currency', coalesce(nullif(app.setting_text('seo.price_currency'), ''), 'USD'), 'weeks_min', pr.weeks_min, 'weeks_max', pr.weeks_max, 'updated_at', pr.updated_at) end,
    'lastmod', (select changed_at from app.seo_page_state where path = app.seo_path(p_family, v.slug, c.slug)),
    'also_searched', (select coalesce(jsonb_agg(label order by label), '[]') from app.seo_alias where (kind = 'chain' and slug = c.slug) or (kind = 'service' and slug = v.slug)),
    -- links go only to pages that pass the gate: the same service on other chains, then this chain's other services, then the twin page
    'related', (select coalesce(jsonb_agg(jsonb_build_object('path', x.path, 'label', x.label) order by x.ord, x.label), '[]') from (
        (select st.path, case st.family when 'tr1' then sv.title || ' on ' || ch.name else 'Cost of ' || lower(sv.title) || ' on ' || ch.name end as label,
                case when st.service = v.slug and st.chain = c.slug then 0 when st.service = v.slug then 1 else 2 end as ord
           from app.seo_page_state st join app.service sv on sv.slug = st.service join app.seo_chain ch on ch.slug = st.chain
          where st.indexable and st.path <> app.seo_path(p_family, v.slug, c.slug)
            and ((st.service = v.slug and st.chain = c.slug) or (st.family = p_family and (st.service = v.slug or st.chain = c.slug)))
          order by 3, 2 limit 8)) x));
end $$;

-- The service page lists its chain pages that pass the gate (the hub's spokes).
create function app.seo_spokes(p_service text) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('path', st.path, 'label', case st.family when 'tr1' then v.title || ' on ' || c.name else 'Cost of ' || lower(v.title) || ' on ' || c.name end, 'family', st.family) order by st.family, c.sort), '[]')
  from app.seo_page_state st join app.seo_chain c on c.slug = st.chain join app.service v on v.slug = st.service where st.indexable and st.service = p_service $$;

create function app.seo_sitemap() returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('path', path, 'lastmod', changed_at) order by path), '[]') from app.seo_page_state where indexable $$;
-- Search Console and the rewrite queue now know the programmatic pages that pass.
create or replace function app.seo_paths() returns setof text language sql stable security definer set search_path = app, pg_temp as $$
  select unnest(array['/', '/services', '/contact', '/careers', '/privacy', '/terms'])
  union all select '/services/' || slug from app.service where active
  union all select path from app.seo_page_state where indexable $$;

-- ---------------------------------------------------------------- the chain data feed (settings driven)
create function app.seo_fact_ok(p_key text, p_value jsonb) returns boolean language sql immutable as $$
  select case
    when p_key in ('median_fee_usd', 'block_time_s') then jsonb_typeof(p_value) = 'number' and (p_value::text)::numeric > 0 and (p_value::text)::numeric < 100000
    when p_key in ('tvl_usd', 'dex_volume_30d_usd') then jsonb_typeof(p_value) = 'number' and (p_value::text)::numeric >= 0 and (p_value::text)::numeric < 1e13
    when p_key = 'top_dexes' then jsonb_typeof(p_value) = 'array' and jsonb_array_length(p_value) between 1 and 5
      and not exists (select 1 from jsonb_array_elements(p_value) d where jsonb_typeof(d) <> 'object' or coalesce(d ->> 'name', '') !~ '^[A-Za-z0-9][A-Za-z0-9 .+-]{1,39}$'
                       or (d ? 'volume_30d_usd' and (jsonb_typeof(d -> 'volume_30d_usd') <> 'number' or (d ->> 'volume_30d_usd')::numeric < 0)))
    else false end $$;

create function app.seo_feed_begin() returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('url', app.setting_text('seo.chain_feed_url'), 'chains', (select coalesce(jsonb_agg(slug order by sort), '[]') from app.seo_chain where delivers)) $$;

-- The feed's answer: { chains: [{ slug, facts: { <key>: { value, source, as_of } } }] }. Only switched-on chains and
-- known keys with a sane value, a source and a date are stored; everything else is counted as refused.
create function app.seo_feed_save(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare c jsonb; k text; f jsonb; n_ok integer := 0; n_bad integer := 0; d date;
begin
  if coalesce((p ->> 'ok')::boolean, true) is false then
    insert into app.site_alert (code, severity, title, detail, role, url)
    values ('chain_feed', 'warning', 'The chain data feed failed', 'Chain pages turn noindex when their data is older than the limit in Settings. The reason is on Admin > Search pages.', 'admin', '/admin/seo/pages')
    on conflict (code) where cleared_at is null do nothing;
    return jsonb_build_object('stored', 0, 'refused', 0);
  end if;
  for c in select * from jsonb_array_elements(case when jsonb_typeof(p -> 'chains') = 'array' then p -> 'chains' else '[]'::jsonb end) loop
    continue when not exists (select 1 from app.seo_chain where slug = c ->> 'slug' and delivers) or jsonb_typeof(c -> 'facts') <> 'object';
    for k, f in select * from jsonb_each(c -> 'facts') loop
      begin d := (f ->> 'as_of')::date; exception when others then d := null; end;
      if jsonb_typeof(f) = 'object' and app.seo_fact_ok(k, f -> 'value') and length(btrim(coalesce(f ->> 'source', ''))) between 3 and 120 and d is not null and d between current_date - 45 and current_date + 1 then
        insert into app.seo_chain_fact (chain, key, value, source, as_of, origin) values (c ->> 'slug', k, f -> 'value', btrim(f ->> 'source'), d, 'feed')
        on conflict (chain, key) do update set value = excluded.value, source = excluded.source, as_of = excluded.as_of, origin = 'feed', fetched_at = now();
        n_ok := n_ok + 1;
      else n_bad := n_bad + 1; end if;
    end loop;
  end loop;
  if n_ok > 0 then update app.site_alert set cleared_at = now() where code = 'chain_feed' and cleared_at is null; end if;
  perform app.seo_refresh();
  return jsonb_build_object('stored', n_ok, 'refused', n_bad);
end $$;
select pg_temp.patch_fn('app.tick_minute()'::regprocedure, $o$perform app.outbox_watch();$o$, $n$perform app.outbox_watch();
  if extract(minute from now())::integer % 15 = 0 then perform app.seo_refresh(); end if;$n$);

-- ---------------------------------------------------------------- Admin: chains, facts, prices
create function app.admin_seo_pages(p jsonb) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object(
    'chains', (select coalesce(jsonb_agg(to_jsonb(c) || jsonb_build_object(
        'facts', (select coalesce(jsonb_agg(jsonb_build_object('key', f.key, 'value', f.value, 'source', f.source, 'as_of', f.as_of, 'origin', f.origin, 'fetched_at', f.fetched_at,
                    'stale', f.fetched_at <= now() - make_interval(hours => app.setting_int('seo.chain_feed_max_age_h', 48))) order by f.key), '[]') from app.seo_chain_fact f where f.chain = c.slug)) order by c.sort), '[]') from app.seo_chain c),
    'services', (select coalesce(jsonb_agg(jsonb_build_object('slug', slug, 'title', title) order by sort), '[]') from app.service where active),
    'prices', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'service', p.service, 'chain', p.chain, 'price_from_cents', p.price_from_cents, 'weeks_min', p.weeks_min, 'weeks_max', p.weeks_max, 'updated_at', p.updated_at) order by p.service, p.chain nulls first), '[]') from app.seo_price p),
    'pages', (select coalesce(jsonb_agg(jsonb_build_object('path', path, 'indexable', indexable, 'facts', facts, 'reasons', to_jsonb(reasons), 'changed_at', changed_at) order by indexable desc, path), '[]') from app.seo_page_state),
    'totals', jsonb_build_object('pages', (select count(*) from app.seo_page_state), 'indexable', (select count(*) from app.seo_page_state where indexable)),
    'feed_url', app.setting_text('seo.chain_feed_url'), 'currency', coalesce(nullif(app.setting_text('seo.price_currency'), ''), 'USD'),
    'gate', coalesce((app.setting('seo.quality_gate'))::text, 'true') = 'true', 'min_facts', app.setting_int('seo.min_facts', 8), 'max_age_h', app.setting_int('seo.chain_feed_max_age_h', 48)) $$;

create function app.admin_seo_chain_save(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_on boolean := coalesce(p ->> 'delivers', '') in ('true', 'on', '1'); v_count integer := nullif(btrim(coalesce(p ->> 'delivered_count', '')), '')::integer;
begin
  if v_count is not null and (v_count < 0 or v_count > 100000) then raise exception 'The number of delivered projects is not valid.'; end if;
  update app.seo_chain set delivers = v_on, delivered_count = v_count, updated_at = now() where slug = p ->> 'slug';
  if not found then raise exception 'That chain does not exist.'; end if;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'seo_chain_save', p ->> 'slug', jsonb_build_object('delivers', v_on, 'delivered_count', v_count));
  perform app.seo_refresh();
  return jsonb_build_object('ok', true);
end $$;
-- A figure typed by an Admin: it needs where it came from and the date it describes, and it ages like feed data.
create function app.admin_seo_fact_save(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_key text := p ->> 'key'; v_val jsonb; d date; v_src text := btrim(coalesce(p ->> 'source', ''));
begin
  if not exists (select 1 from app.seo_chain where slug = p ->> 'chain') then raise exception 'That chain does not exist.'; end if;
  if v_key not in ('median_fee_usd', 'block_time_s', 'tvl_usd', 'dex_volume_30d_usd') then raise exception 'Pick the figure from the list.'; end if;
  begin v_val := to_jsonb((p ->> 'value')::numeric); exception when others then raise exception 'Type the figure as a plain number.'; end;
  if not app.seo_fact_ok(v_key, v_val) then raise exception 'That figure is out of range for this kind of fact.'; end if;
  if length(v_src) < 3 or length(v_src) > 120 then raise exception 'Say where the figure comes from (the source name).'; end if;
  begin d := (p ->> 'as_of')::date; exception when others then d := null; end;
  if d is null or d > current_date or d < current_date - 45 then raise exception 'Give the date the figure describes: today or within the last 45 days.'; end if;
  insert into app.seo_chain_fact (chain, key, value, source, as_of, origin) values (p ->> 'chain', v_key, v_val, v_src, d, 'manual')
  on conflict (chain, key) do update set value = excluded.value, source = excluded.source, as_of = excluded.as_of, origin = 'manual', fetched_at = now();
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'seo_fact_save', (p ->> 'chain') || ':' || v_key, jsonb_build_object('source', v_src, 'as_of', d));
  perform app.seo_refresh();
  return jsonb_build_object('ok', true);
end $$;
create function app.admin_seo_price_save(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_price numeric; v_min integer; v_max integer; v_chain text := nullif(p ->> 'chain', '');
begin
  if not exists (select 1 from app.service where slug = p ->> 'service' and active) then raise exception 'Pick the service from the list.'; end if;
  if v_chain is not null and not exists (select 1 from app.seo_chain where slug = v_chain) then raise exception 'Pick the chain from the list.'; end if;
  begin v_price := (p ->> 'price_from')::numeric; v_min := (p ->> 'weeks_min')::integer; v_max := (p ->> 'weeks_max')::integer;
  exception when others then raise exception 'Type the price and the weeks as plain numbers.'; end;
  if v_price is null or v_price < 1 or v_price > 10000000 then raise exception 'Type the starting price as a whole amount, without a currency sign.'; end if;
  if v_min is null or v_max is null or v_min < 1 or v_max > 104 or v_max < v_min then raise exception 'The timeline is the shortest and the longest number of weeks, 1 to 104.'; end if;
  insert into app.seo_price (service, chain, price_from_cents, weeks_min, weeks_max, updated_by) values (p ->> 'service', v_chain, round(v_price * 100), v_min, v_max, app.me())
  on conflict (service, chain) do update set price_from_cents = excluded.price_from_cents, weeks_min = excluded.weeks_min, weeks_max = excluded.weeks_max, updated_by = excluded.updated_by, updated_at = now();
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'seo_price_save', (p ->> 'service') || ':' || coalesce(v_chain, 'all'), jsonb_build_object('price_from_cents', round(v_price * 100), 'weeks', array[v_min, v_max]));
  perform app.seo_refresh();
  return jsonb_build_object('ok', true);
end $$;
create function app.admin_seo_price_delete(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
begin
  delete from app.seo_price where id = (p ->> 'id')::bigint;
  if not found then raise exception 'That price does not exist.'; end if;
  insert into app.audit_log (actor, action, subject) values (app.me()::text, 'seo_price_delete', p ->> 'id');
  perform app.seo_refresh();
  return jsonb_build_object('ok', true);
end $$;
-- a changed gate setting takes effect at once, not at the next quarter hour
select pg_temp.patch_fn('app.admin_setting_set(jsonb)'::regprocedure,
  $o$return jsonb_build_object('ok', true);$o$,
  $n$if p ->> 'key' like 'seo.%' then perform app.seo_refresh(); end if;
  return jsonb_build_object('ok', true);$n$);
select pg_temp.patch_fn('app.admin_setting_set(jsonb)'::regprocedure,
  $o$if p ->> 'key' = 'phone.shared_number' then$o$,
  $n$if p ->> 'key' = 'seo.chain_feed_url' and p ->> 'value' <> '' and p ->> 'value' !~ '^https://[a-z0-9.-]+(:[0-9]+)?(/[^\s]*)?$' then raise exception 'The feed address must start with https://.'; end if;
  if p ->> 'key' = 'phone.shared_number' then$n$);

select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure,
  $o$else raise exception 'That action is not available.' using errcode = '42883';$o$,
  $n$when 'admin_read:seo_pages' then return app.admin_seo_pages(p);
    when 'admin_do:seo_chain_save' then return app.admin_seo_chain_save(p);
    when 'admin_do:seo_fact_save' then return app.admin_seo_fact_save(p);
    when 'admin_do:seo_price_save' then return app.admin_seo_price_save(p);
    when 'admin_do:seo_price_delete' then return app.admin_seo_price_delete(p);
    else raise exception 'That action is not available.' using errcode = '42883';$n$);

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'app' and p.proname like any (array['seo\_%', 'admin\_seo\_%']) loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
  end loop;
end $$;
grant execute on function app.seo_page(text, text, text), app.seo_spokes(text), app.seo_sitemap(), app.seo_feed_begin(), app.seo_feed_save(jsonb) to service_role;

update app.schema_marker set version = 16, applied_at = now();
