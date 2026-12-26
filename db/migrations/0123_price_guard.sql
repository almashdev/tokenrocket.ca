-- 0123 A price that goes down is checked before the client sees it (REQ-112).
-- Fault: Sales or Delivery could type 5000 for 50 as the price of a change, and the client got a project at almost nothing.
--   All lower prices of a project together above discount_max_pct of its price need an Admin.
-- Test: db/tests/99_zzz_price_guard.sql.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

insert into app.setting (key, value, grp, label, is_public) values
  ('billing.discount_max_pct', '30', 'billing', 'Largest price cut of a project that Sales and Delivery give alone, in percent of its price', false);

-- p_off: everything taken off, this change included; p_of: the price before
create function app.discount_check(p_off bigint, p_of bigint, p_currency text) returns void language plpgsql stable security definer set search_path = app, pg_temp as $$
declare v_pct integer := coalesce(app.setting_int('billing.discount_max_pct'), 30);
begin
  if p_off * 100 > p_of * v_pct and app.my_role() is distinct from 'admin' then
    raise exception 'That takes % off a price of %. More than % percent needs an Admin. Check the amount or ask one.', app.money_text(p_off, p_currency), app.money_text(p_of, p_currency), v_pct using errcode = 'P0001';
  end if;
end $$;
revoke execute on function app.discount_check(bigint, bigint, text) from public, anon, authenticated, service_role;

select pg_temp.patch_fn('app.change_quote(jsonb)'::regprocedure, $o$pj app.project; v_cents bigint;$o$,
  $n$pj app.project; v_cents bigint; v_of bigint; v_off bigint;$n$);
select pg_temp.patch_fn('app.change_quote(jsonb)'::regprocedure, $o$  perform app.quiet_set(p);
$o$,
  $n$  if s.status = 'quoted' and s.amount_cents > 0 and v_cents between 0 and s.amount_cents then perform app.discount_check(s.amount_cents - v_cents, s.amount_cents, pj.currency); end if;
  -- the project price is what was agreed with every dearer change; the cuts already offered or accepted count too
  if v_cents < 0 and v_cents < coalesce(case when s.status = 'quoted' then s.amount_cents end, 0) then
    perform 1 from app.project where id = pj.id for no key update;   -- two cuts at the same moment count together
    select coalesce((select pr.subtotal_cents from app.proposal pr where pr.id = pj.proposal_id), 0) + coalesce(sum(c.amount_cents) filter (where c.status = 'accepted' and c.amount_cents > 0), 0),
      -v_cents - coalesce(sum(c.amount_cents) filter (where c.status in ('quoted', 'accepted') and c.amount_cents < 0 and c.id <> s.id), 0)
      into v_of, v_off from app.scope_change c where c.project_id = pj.id;
    perform app.discount_check(v_off, v_of, pj.currency);
  end if;
  perform app.quiet_set(p);
$n$);

-- a sent proposal: a lower price on the same line is a cut; a line taken off is less work
select pg_temp.patch_fn('app.proposal_update(jsonb)'::regprocedure, $o$v_was jsonb; v_msg$o$,
  $n$v_was jsonb; v_lines jsonb; v_low bigint; v_msg$n$);
select pg_temp.patch_fn('app.proposal_update(jsonb)'::regprocedure, $o$  perform app.proposal_write(p, true);
$o$,
  $n$  select jsonb_agg(to_jsonb(x)) into v_lines from app.proposal_line x where x.proposal_id = pr.id;
  perform app.proposal_write(p, true);
  select coalesce(sum((o.unit - n.unit_cents) * n.qty), 0)::bigint into v_low from app.proposal_line n
    join lateral (select (x ->> 'unit_cents')::bigint as unit from jsonb_array_elements(v_lines) x where lower(x ->> 'name') = lower(n.name)
      and not exists (select 1 from app.proposal_line k where k.proposal_id = pr.id and lower(k.name) = lower(n.name) and k.unit_cents = (x ->> 'unit_cents')::bigint) order by 1 desc limit 1) o on o.unit > n.unit_cents
    where n.proposal_id = pr.id and n.price_item_id is null and not exists (select 1 from jsonb_array_elements(v_lines) x where lower(x ->> 'name') = lower(n.name) and (x ->> 'unit_cents')::bigint = n.unit_cents);
  if v_low > 0 and exists (select 1 from app.proposal where id = pr.id and currency = pr.currency) then
    perform app.discount_check(v_low, v_low + (select subtotal_cents from app.proposal where id = pr.id), pr.currency);
  end if;
$n$);

update app.schema_marker set version = 123, applied_at = now();
