select test.suite('seo pages');
\set admin '''00000000-0000-4000-8000-0000000000a1'''
-- a new database: every chain is off, there is no price, no page exists
select test.eq('no chain is switched on at the start', (select count(*) from app.seo_chain where delivers), 0::bigint);
select test.eq('no price is seeded', (select count(*) from app.seo_price), 0::bigint);
select test.ok('a page on a switched-off chain does not exist', app.seo_page('tr1', 'token-launch-strategy', 'solana') is null);
select test.ok('an unknown service or chain does not exist', app.seo_page('tr1', 'nope', 'solana') is null and app.seo_page('tr1', 'token-launch-strategy', 'nope') is null and app.seo_page('tr9', 'token-launch-strategy', 'solana') is null);
select test.eq('the sitemap has no programmatic page', app.seo_sitemap(), '[]'::jsonb);

-- switched on: the page exists for people, below the gate
select app.door(:admin, 'aal2', 'admin_do', 'seo_chain_save', '{"slug":"solana","delivers":"on"}');
create temp table t_p as select app.seo_page('tr1', 'token-launch-strategy', 'solana') d;
select test.ok('the page exists and is not indexable', (select d #>> '{score,indexable}' = 'false' and d ->> 'path' = '/services/token-launch-strategy/solana' from t_p));
select test.ok('it says why in plain words', (select d #> '{score,reasons}' @> '["Our price and timeline for this service are not entered.", "The chain has no live data yet."]' from t_p));
select test.ok('no price appears before one is typed', (select d -> 'price' = 'null'::jsonb and d -> 'facts' = '{}'::jsonb from t_p));
select test.eq('twelve pages are tracked, none indexable', (select count(*) || '/' || count(*) filter (where indexable) from app.seo_page_state), '12/0');
select test.eq('below the gate: not in the sitemap, not queued for IndexNow', app.seo_sitemap()::text || (select count(*) from app.indexnow_queue where path like '/services/%/%' or path like '/cost/%'), '[]0');

-- synonyms answer with a redirect in one hop
select test.eq('a chain synonym redirects to the group page', app.seo_page('tr1', 'token-launch-strategy', 'sol') ->> 'redirect', '/services/token-launch-strategy/solana');
select test.eq('a service synonym too, both at once', app.seo_page('tr4', 'token-launch', 'sol') ->> 'redirect', '/cost/token-launch-strategy/solana');
select test.ok('a synonym of a switched-off chain is a 404', app.seo_page('tr1', 'token-launch-strategy', 'bsc') is null);
select test.throws('a synonym cannot shadow a real chain', $$insert into app.seo_alias (kind, alias, slug, label) values ('chain', 'base', 'solana', 'x')$$, '%cannot be a chain itself%');
select test.throws('or point at another synonym', $$insert into app.seo_alias (kind, alias, slug, label) values ('chain', 'solami', 'sol', 'x')$$);
select test.ok('the page lists what it is also searched as', (select d -> 'also_searched' @> '["SOL", "token launch"]' from t_p));

-- the feed: only known keys, sane values, a source and a date, for switched-on chains
select test.eq('the feed stores what is valid and refuses the rest', app.seo_feed_save(('{"chains":[
  {"slug":"solana","facts":{"median_fee_usd":{"value":0.0012,"source":"Test RPC sample","as_of":"' || current_date || '"},"block_time_s":{"value":0.4,"source":"Test RPC sample","as_of":"' || current_date || '"},
    "tvl_usd":{"value":9100000000,"source":"Test data set","as_of":"' || current_date || '"},"dex_volume_30d_usd":{"value":88000000000,"source":"Test data set","as_of":"' || current_date || '"},
    "top_dexes":{"value":[{"name":"Dex One","volume_30d_usd":30000000000},{"name":"Dex Two"}],"source":"Test data set","as_of":"' || current_date || '"},
    "price_target":{"value":100,"source":"x source","as_of":"' || current_date || '"},"tvl_usd_2":{"value":1,"source":"abc","as_of":"2020-01-01"}}},
  {"slug":"base","facts":{"tvl_usd":{"value":1,"source":"Test data set","as_of":"' || current_date || '"}}},
  {"slug":"solana","facts":{"median_fee_usd":{"value":-1,"source":"Test","as_of":"' || current_date || '"},"block_time_s":{"value":0.4,"as_of":"' || current_date || '"},"tvl_usd":{"value":5,"source":"Old source","as_of":"2020-01-01"}}}]}')::jsonb)::text,
  '{"stored": 5, "refused": 5}');
select test.eq('a switched-off chain takes no data', (select count(*) from app.seo_chain_fact where chain = 'base'), 0::bigint);
select test.ok('still not indexable without our price', not (app.seo_page('tr1', 'token-launch-strategy', 'solana') #>> '{score,indexable}')::boolean);

-- our price: typed by an Admin, never seeded
select test.throws('a price needs sane weeks', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'seo_price_save', '{"service":"token-launch-strategy","price_from":"15000","weeks_min":"8","weeks_max":"4"}')$$, '%shortest and the longest%');
select test.throws('Sales cannot set a price', $$select app.door('00000000-0000-4000-8000-0000000000a2', 'aal2', 'admin_do', 'seo_price_save', '{"service":"token-launch-strategy","price_from":"15000","weeks_min":"4","weeks_max":"8"}')$$, '%administrators%');
select test.lives('an Admin types the price and timeline', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'seo_price_save', '{"service":"token-launch-strategy","price_from":"15000","weeks_min":"4","weeks_max":"8"}')$$);
create temp table t_q as select app.seo_page('tr1', 'token-launch-strategy', 'solana') d;
select test.ok('now the page passes: 11 facts, fresh, priced', (select d #>> '{score,indexable}' = 'true' and (d #>> '{score,facts}')::int = 11 and d #> '{score,reasons}' = '[]'::jsonb from t_q));
select test.ok('every live fact carries its source and date', (select bool_and(f.value ? 'source' and f.value ? 'as_of') and count(*) = 5 from t_q, jsonb_each(d -> 'facts') f));
select test.eq('the price is the one typed', (select (d #>> '{price,from_cents}') || ' ' || (d #>> '{price,currency}') || ' ' || (d #>> '{price,weeks_min}') || '-' || (d #>> '{price,weeks_max}') from t_q), '1500000 USD 4-8');
select test.eq('the service page and its cost page pass; the other services wait for their prices', (select string_agg(path, ',' order by path) from app.seo_page_state where indexable), '/cost/token-launch-strategy/solana,/services/token-launch-strategy/solana');
select test.ok('both are in the sitemap and queued for IndexNow', jsonb_array_length(app.seo_sitemap()) = 2 and (select count(*) from app.indexnow_queue where path in ('/cost/token-launch-strategy/solana', '/services/token-launch-strategy/solana') and sent_at is null) = 2);
select test.ok('Search Console knows them as wanted pages', '/cost/token-launch-strategy/solana' in (select app.seo_paths()));
select test.ok('links go only to pages that pass', (select d -> 'related' = '[{"path": "/cost/token-launch-strategy/solana", "label": "Cost of token launch strategy on Solana"}]'::jsonb from t_q));
select test.ok('the service hub lists its passing chain pages', jsonb_array_length(app.seo_spokes('token-launch-strategy')) = 2 and app.seo_spokes('community-growth') = '[]'::jsonb);
select test.ok('a page below the gate is linked from nowhere', not exists (select 1 from app.seo_page_state st, jsonb_array_elements(app.seo_page(st.family, st.service, st.chain) -> 'related') r where r ->> 'path' in (select path from app.seo_page_state where not indexable)));

-- a chain-specific price wins over the general one
select app.door(:admin, 'aal2', 'admin_do', 'seo_price_save', '{"service":"token-launch-strategy","chain":"solana","price_from":"12000","weeks_min":"3","weeks_max":"6"}');
select test.eq('the chain price is used on that chain', app.seo_page('tr1', 'token-launch-strategy', 'solana') #>> '{price,from_cents}', '1200000');

-- stale data: 49 hours without a refresh turns the chain's pages noindex and takes them out of the sitemap
update app.seo_chain_fact set fetched_at = now() - interval '49 hours' where chain = 'solana' and key = 'tvl_usd';
select app.seo_refresh();
select test.ok('stale chain data turns the pages noindex', not (app.seo_page('tr1', 'token-launch-strategy', 'solana') #>> '{score,indexable}')::boolean and app.seo_sitemap() = '[]'::jsonb);
select test.ok('and the reason is given', app.seo_page('tr1', 'token-launch-strategy', 'solana') #> '{score,reasons}' @> '["The chain data is older than 48 hours."]');
select test.eq('the waiting IndexNow pings are withdrawn', (select count(*) from app.indexnow_queue where path like '%/solana' and sent_at is null), 0::bigint);
-- an Admin may type a figure, with its source and date
select test.throws('a typed figure needs its source', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'seo_fact_save', jsonb_build_object('chain', 'solana', 'key', 'tvl_usd', 'value', '9200000000', 'source', '', 'as_of', current_date))$$, '%where the figure comes from%');
select test.throws('and a recent date', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'seo_fact_save', jsonb_build_object('chain', 'solana', 'key', 'tvl_usd', 'value', '9200000000', 'source', 'Chain explorer', 'as_of', '2020-01-01'))$$, '%date the figure describes%');
select test.throws('a price forecast is not a fact this table takes', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'seo_fact_save', jsonb_build_object('chain', 'solana', 'key', 'token_price', 'value', '5', 'source', 'Chain explorer', 'as_of', current_date))$$, '%from the list%');
select test.lives('a typed figure refreshes the page', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'seo_fact_save', jsonb_build_object('chain', 'solana', 'key', 'tvl_usd', 'value', '9200000000', 'source', 'Chain explorer', 'as_of', current_date))$$);
select test.ok('the page passes again', (app.seo_page('tr1', 'token-launch-strategy', 'solana') #>> '{score,indexable}')::boolean);

-- the gate's numbers are settings; the cost page needs the fee
select app.door(:admin, 'aal2', 'admin_do', 'setting_set', '{"key":"seo.min_facts","value":12}');
select test.eq('raising the fewest facts takes effect at once', app.seo_sitemap(), '[]'::jsonb);
select app.door(:admin, 'aal2', 'admin_do', 'setting_set', '{"key":"seo.min_facts","value":8}');
delete from app.seo_chain_fact where chain = 'solana' and key = 'median_fee_usd';
select app.seo_refresh();
select test.eq('without the live fee the cost page waits; the service page still passes', (select string_agg(path, ',' order by path) from app.seo_page_state where indexable), '/services/token-launch-strategy/solana');
select app.door(:admin, 'aal2', 'admin_do', 'setting_set', '{"key":"seo.index_tr1","value":false}');
select test.eq('a family switch turns its pages noindex', app.seo_sitemap(), '[]'::jsonb);
select app.door(:admin, 'aal2', 'admin_do', 'setting_set', '{"key":"seo.quality_gate","value":false}');
select test.ok('with the gate off a page still needs its price and data, and a switched-off family stays off', app.seo_sitemap() = '[]'::jsonb and not (app.seo_page('tr1', 'community-growth', 'solana') #>> '{score,indexable}')::boolean);
select app.door(:admin, 'aal2', 'admin_do', 'setting_set', '{"key":"seo.quality_gate","value":true}'), app.door(:admin, 'aal2', 'admin_do', 'setting_set', '{"key":"seo.index_tr1","value":true}');
select test.throws('the feed address must be https', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'setting_set', '{"key":"seo.chain_feed_url","value":"http://feed.example.test/x"}')$$, '%https%');
select app.seo_feed_save('{"ok":false}'), app.seo_feed_save('{"ok":false}');
select test.eq('a failed feed raises one site alert', (select count(*) from app.site_alert where code = 'chain_feed' and cleared_at is null), 1::bigint);
-- switching the chain off removes its pages
select app.door(:admin, 'aal2', 'admin_do', 'seo_chain_save', '{"slug":"solana"}');
select test.ok('a chain switched off: its pages are gone', (select count(*) from app.seo_page_state) = 0 and app.seo_page('tr1', 'token-launch-strategy', 'solana') is null);
select test.ok('every change was audited', (select count(*) from app.audit_log where action in ('seo_chain_save', 'seo_price_save', 'seo_fact_save')) >= 5);
update app.site_alert set cleared_at = now() where code = 'chain_feed';
