-- 0114: every page a person can open is offered to search (platform REQ-134; owner, Dec 26: "offering every single page").
-- A page is no longer held back for a missing price, old figures or too few facts: what is missing is left out of the page, and Admin >
-- Search pages lists it. A chain that is switched off still has no page, and a synonym still redirects. "indexable" stays in the answers,
-- always true, for the release before this one.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

create or replace function app.seo_score(p_family text, p_service text, p_chain text) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare c app.seo_chain; pr app.seo_price; n integer; v_live integer; v_fresh boolean; v_missing text[] := '{}'; v_max integer := app.setting_int('seo.chain_feed_max_age_h', 48);
begin
  select * into c from app.seo_chain where slug = p_chain;
  pr := app.seo_price_for(p_service, p_chain);
  n := (c.vm is not null)::integer + (c.token_standard is not null)::integer + (cardinality(c.explorers) > 0)::integer + (cardinality(c.wallets) > 0)::integer + (c.delivered_count is not null and c.delivered_count > 0)::integer;
  select count(*), coalesce(bool_and(fetched_at > now() - make_interval(hours => v_max)), false) into v_live, v_fresh from app.seo_chain_fact where chain = p_chain;
  if pr.id is null then v_missing := v_missing || 'Our price and timeline for this service are not entered.'::text; end if;
  if v_live = 0 then v_missing := v_missing || 'The chain has no live data yet.'::text;
  elsif p_family = 'tr4' and not exists (select 1 from app.seo_chain_fact where chain = p_chain and key = 'median_fee_usd') then v_missing := v_missing || 'The live transaction fee is missing.'::text; end if;
  if v_live > 0 and not v_fresh then v_missing := v_missing || ('The chain data is older than ' || v_max || ' hours.')::text; end if;
  return jsonb_build_object('facts', n + v_live + case when pr.id is not null then 2 else 0 end, 'fresh', v_live > 0 and v_fresh, 'priced', pr.id is not null, 'reasons', to_jsonb(v_missing), 'indexable', true);
end $$;

select pg_temp.patch_fn('app.admin_seo_pages(jsonb)'::regprocedure, $o$order by indexable desc, path)$o$, $n$order by cardinality(reasons) desc, path)$n$);
select pg_temp.patch_fn('app.admin_seo_pages(jsonb)'::regprocedure, $o$(select count(*) from app.seo_page_state where indexable))$o$, $n$(select count(*) from app.seo_page_state where indexable), 'complete', (select count(*) from app.seo_page_state where cardinality(reasons) = 0))$n$);
select pg_temp.patch_fn('app.admin_seo_pages(jsonb)'::regprocedure, $o$'gate', coalesce((app.setting('seo.quality_gate'))::text, 'true') = 'true', 'min_facts', app.setting_int('seo.min_facts', 8), $o$, '');
select pg_temp.patch_fn('app.seo_feed_save(jsonb)'::regprocedure, $o$Chain pages turn noindex when their data is older than the limit in Settings. The reason is on Admin > Search pages.$o$, $n$Chain pages keep the last figures with their date. Admin > Search pages lists the chains whose figures are old.$n$);
delete from app.setting where key in ('seo.quality_gate', 'seo.min_facts', 'seo.index_tr1', 'seo.index_tr4');
update app.setting set value = '"full"' where key = 'seo.search_scope'; -- shown on Admin > SEO: every page is offered
select app.seo_refresh();

update app.schema_marker set version = 114, applied_at = now();
