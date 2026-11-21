create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;


-- ------------------------------------------------------------------------------------------------ TokenRocket's accounts and rules
insert into app.ledger_account (code, name, type, cra_line, note) values
  ('1100', 'Crypto held (valued at receipt)', 'asset', null, 'Coin received for invoices, at the value of the invoice when it arrived'),
  ('4010', 'Project and growth revenue', 'revenue', '101', 'Invoices for projects and retainers, before tax')
on conflict (code) do nothing;

-- A payment (crypto 10, by hand 10) and a refund sent (20). The payment pays for its invoice in proportion: tax to 2100,
-- the rest to 4010. A payment for no invoice waits in 2400 (unallocated).
create or replace function app.ledger_parts(p_ref text, p_kind text) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select case when i.id is null then null else jsonb_build_array(
    jsonb_build_object('a', '4010', 'cents', i.subtotal_cents), jsonb_build_object('a', '2100', 'cents', i.tax_cents)) end
  from (select 1) d left join app.invoice i on i.number = p_ref $$;

create or replace function app.ledger_extra_due(p_limit integer) returns table (k text, o integer, i text) language sql stable security definer set search_path = app, pg_temp as $$
  select * from (
    select 'pay:' || x.id, 10, x.id::text from app.payment x where x.kind in ('crypto', 'manual') and not exists (select 1 from app.journal j where j.source_key = 'pay:' || x.id)
    union all select 'refund:' || x.id, 20, x.id::text from app.payment x where x.kind = 'refund' and not exists (select 1 from app.journal j where j.source_key = 'refund:' || x.id)
      and exists (select 1 from app.journal j where j.source_key = 'pay:' || x.parent_id)
  ) d order by 2, 1 limit p_limit $$;

create or replace function app.ledger_extra_post(p_key text, p_o integer, p_i text) returns void language plpgsql security definer set search_path = app, pg_temp as $$
declare x app.payment; v_day date; v_amt bigint; v_parts jsonb; v_cash text;
begin
  select * into x from app.payment where id = p_i::uuid;
  v_day := (x.created_at at time zone 'America/Toronto')::date;
  v_amt := app.ledger_base(x.amount_cents, x.currency, v_day);
  if p_o = 10 then
    v_parts := coalesce(app.ledger_parts(x.reference, x.kind), jsonb_build_array(jsonb_build_object('a', '2400', 'cents', 1)));
    perform app.ledger_post(p_key, 'payment', v_day, x.reference, case x.kind when 'manual' then 'Payment recorded by hand for ' else 'Crypto payment for ' end || x.reference,
      jsonb_build_array(jsonb_build_object('a', case x.kind when 'manual' then '1010' else '1100' end, 'cents', v_amt)) || app.ledger_alloc(v_amt, v_parts, -1));
  elsif p_o = 20 then
    -- a refund gives back, in proportion, what the payment paid for (revenue shows as refunded fees)
    select coalesce(jsonb_agg(jsonb_build_object('a', case when l.account_code like '40%' then '4900' else l.account_code end, 'party', l.party_id, 'cents', l.credit_cents)), '[]'),
           (select max(d.account_code) from app.journal_line d where d.journal_id = max(j.id) and d.debit_cents > 0)
      into v_parts, v_cash from app.journal j join app.journal_line l on l.journal_id = j.id where j.source_key = 'pay:' || x.parent_id and l.credit_cents > 0;
    if jsonb_array_length(v_parts) = 0 then return; end if;
    perform app.ledger_post(p_key, 'refund', v_day, x.reference, 'Refund on ' || x.reference, app.ledger_alloc(v_amt, v_parts) || jsonb_build_array(jsonb_build_object('a', coalesce(v_cash, '1100'), 'cents', -v_amt)));
  else raise exception 'No posting rule for %.', p_key using errcode = 'P0001';
  end if;
end $$;

-- ------------------------------------------------------------------------------------------------ the minute job
-- Posts every event that has no entry yet, once; a failure becomes one to-do per event; the monthly statement is queued once.
create function app.ledger_sweep(p_limit integer default 500) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare r record; v_n integer := 0; v_err integer := 0; v_key text; v_lim integer := least(greatest(coalesce(p_limit, 500), 1), 2000);
  v_month date := date_trunc('month', (now() at time zone 'America/Toronto') - interval '1 month')::date; v_s jsonb; v_to date; v_addr text;
begin
  if not app.setting_bool('ledger_on') then return jsonb_build_object('posted', 0, 'failed', 0); end if;
  for r in select k, o, i from app.ledger_extra_due(v_lim) loop
    begin
      v_key := r.k;
      perform app.ledger_extra_post(r.k, r.o, r.i);
      if exists (select 1 from app.journal where source_key = v_key) then v_n := v_n + 1; end if;
    exception when others then
      v_err := v_err + 1;
      insert into app.todo (title, priority, source, kind, role, url, subject, detail)
        values ('The books could not post ' || v_key || ': check it on the Accounting page', 2, 'system', 'ledger_failed', 'finance', '/staff/accounting', 'ledger:' || v_key, left(sqlerrm, 300))
        on conflict (subject) where done_at is null and subject is not null do nothing;
    end;
  end loop;
  if app.setting_bool('ledger_statement_on') and exists (select 1 from app.journal where posted_on < v_month + interval '1 month')
     and not exists (select 1 from app.ledger_period where month = v_month and statement_at is not null) then
    insert into app.ledger_period (month, statement_at) values (v_month, now()) on conflict (month) do update set statement_at = now();
    v_to := (v_month + interval '1 month' - interval '1 day')::date;
    v_s := app.ledger_report(jsonb_build_object('view', 'pl', 'from', v_month, 'to', v_to));
    for v_addr in select email from app.staff where active and (role in ('finance', 'admin') or owner) loop
      insert into app.email_job (code, to_address, category, data, dedupe_key)
      values ('staff_ledger_statement', v_addr, 'staff', jsonb_build_object('month', to_char(v_month, 'FMMonth YYYY'),
        'revenue', trim(to_char((v_s ->> 'revenue_cents')::numeric / 100, 'FM999999990.00')), 'expenses', trim(to_char((v_s ->> 'expense_cents')::numeric / 100, 'FM999999990.00')),
        'net', trim(to_char((v_s ->> 'net_cents')::numeric / 100, 'FM999999990.00')), 'currency', app.ledger_currency()), 'ledger_statement|' || v_month || '|' || v_addr)
      on conflict (dedupe_key) do nothing;
    end loop;
  end if;
  return jsonb_build_object('posted', v_n, 'failed', v_err);
end $$;

-- ------------------------------------------------------------------------------------------------ Finance and Admin reach the books through the door
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure,
  $o$    when 'staff_do:refund_ask' then return app.refund_ask_add(p);$o$,
  $n$    when 'staff_do:refund_ask' then return app.refund_ask_add(p);
    when 'staff_read:accounting' then return app.d_accounting(p);
    when 'staff_do:ledger_entry' then return app.d_ledger_entry(p);
    when 'staff_do:ledger_period' then return app.d_ledger_period(p);$n$);

-- nothing for anon, authenticated or PUBLIC: row security on, no grants; only the minute job is callable by the server role
alter table app.ledger_account enable row level security;
alter table app.ledger_period enable row level security;
alter table app.journal enable row level security;
alter table app.journal_line enable row level security;
revoke all on app.ledger_account, app.ledger_period, app.journal, app.journal_line from public, anon, authenticated, service_role;
do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'app'::regnamespace
            and (p.proname like 'ledger\_%' or p.proname like 'journal\_%' or p.proname in ('d_accounting', 'd_ledger_entry', 'd_ledger_period', 'need_role', 'setting_bool', 'setting_int')) loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f);
  end loop;
  grant execute on function app.ledger_sweep(integer) to service_role;
  revoke all on function app.ledger_sweep(integer) from public, anon, authenticated;
end $$;

update app.schema_marker set version = 32, applied_at = now();
