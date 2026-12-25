-- 0077 REQ-028: the staff portal is easy to move around in. One quick find over leads, enquiries, projects, clients and
-- invoices with the same role rules as their lists; a section of settings saved in one go; the late projects list; the
-- money desk counts the transfers the payments page lists; the books no longer offer card accounts (crypto only).
-- Tests: db/tests/51_portal_ease.sql.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

-- Quick find: at most six of a kind, newest first. Leads as in the leads list (Sales: their own and the open pool, an email
-- only when they may read it), invoices for Admin and Finance as in Payments; enquiries and projects are every role's.
create function app.staff_find(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = app, pg_temp as $$
declare
  v_q text := btrim(left(coalesce(p ->> 'q', ''), 60));
  v_like text := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  v_role text := app.my_role();
  v jsonb := '[]'::jsonb; r jsonb;
begin
  if length(v_q) < 2 then return jsonb_build_object('groups', v); end if;
  select jsonb_agg(jsonb_build_object('title', pj.number || ' ' || pj.project_name, 'sub', pj.client || ', ' || replace(pj.status, '_', ' '), 'href', '/staff/projects/' || pj.id)) into r
    from (select j.id, j.number, j.project_name, j.status, c.name as client from app.project j join app.client c on c.id = j.client_id
           where j.number ilike v_like or j.project_name ilike v_like or c.name ilike v_like or c.company ilike v_like order by j.created_at desc limit 6) pj;
  if r is not null then v := v || jsonb_build_object('key', 'projects', 'label', 'Projects', 'rows', r); end if;
  if v_role in ('admin', 'sales') then
    select jsonb_agg(jsonb_build_object('title', coalesce(l.project_name, l.name, 'Lead'), 'sub', concat_ws(', ', l.name, l.status), 'href', '/staff/leads/' || l.id)) into r
      from (select * from app.lead x where x.merged_into is null and app.lead_seen(x.owner_id)
              and (x.project_name ilike v_like or x.name ilike v_like or ((v_role = 'admin' or x.owner_id = app.me()) and x.email ilike v_like)) order by x.created_at desc limit 6) l;
    if r is not null then v := v || jsonb_build_object('key', 'leads', 'label', 'Leads', 'rows', r); end if;
  end if;
  select jsonb_agg(jsonb_build_object('title', e.number || ' ' || e.project_name, 'sub', e.status, 'href', '/staff/proposals/' || e.id)) into r
    from (select * from app.enquiry x where (x.number ilike v_like or x.project_name ilike v_like) and not exists (select 1 from app.project j where j.enquiry_id = x.id) order by x.created_at desc limit 6) e;
  if r is not null then v := v || jsonb_build_object('key', 'enquiries', 'label', 'Enquiries', 'rows', r); end if;
  if v_role in ('admin', 'finance') then
    select jsonb_agg(jsonb_build_object('title', i.number, 'sub', concat_ws(', ', i.client, i.label, i.status), 'href', '/staff/projects/' || i.project_id || '#' || i.number)) into r
      from (select x.number, x.label, x.status, x.project_id, c.name as client from app.invoice x join app.client c on c.id = x.client_id where x.number ilike v_like order by x.due_on desc, x.number desc limit 6) i;
    if r is not null then v := v || jsonb_build_object('key', 'invoices', 'label', 'Invoices', 'rows', r); end if;
  end if;
  if v_role = 'admin' then
    select jsonb_agg(jsonb_build_object('title', c.name, 'sub', concat_ws(', ', c.company, c.email), 'href', '/admin/clients?q=' || replace(c.email::text, '+', '%2B'))) into r
      from (select * from app.client x where x.name ilike v_like or x.company ilike v_like or x.email ilike v_like order by x.created_at desc limit 6) c;
    if r is not null then v := v || jsonb_build_object('key', 'clients', 'label', 'Clients', 'rows', r); end if;
  end if;
  return jsonb_build_object('groups', v);
end $$;

-- One save for a section of settings: only the values that changed are written, each by the same rule and audit line as a
-- single save, all of them or none. A refusal names the setting. The game goes off before its prize is emptied and on after
-- the prize is written.
create function app.admin_settings_save(p jsonb) returns jsonb
language plpgsql security definer set search_path = app, pg_temp as $$
declare s record; n integer := 0;
begin
  if jsonb_typeof(p -> 'values') is distinct from 'object' then raise exception 'There is nothing to save.'; end if;
  for s in select e.key, e.value, coalesce(t.label, e.key) as label, t.value as old from jsonb_each(p -> 'values') e left join app.setting t on t.key = e.key
            order by case when e.key <> 'game.on' then 1 when e.value = 'true'::jsonb then 2 else 0 end, e.key loop
    continue when s.old = s.value;
    begin
      perform app.admin_setting_set(jsonb_build_object('key', s.key, 'value', s.value));
    exception when raise_exception then raise exception '%: %', s.label, sqlerrm using errcode = 'P0001';
    end;
    n := n + 1;
  end loop;
  return jsonb_build_object('ok', true, 'changed', n);
end $$;
revoke all on function app.staff_find(jsonb), app.admin_settings_save(jsonb) from public, anon, authenticated, service_role; -- through the door only

select pg_temp.patch_fn('app.door_route(uuid,text,boolean,text,text,jsonb)'::regprocedure, $o$    when 'staff_read:enquiries' then$o$, $n$    when 'staff_read:find' then return app.staff_find(p);
    when 'staff_read:enquiries' then$n$);
select pg_temp.patch_fn('app.door_route(uuid,text,boolean,text,text,jsonb)'::regprocedure, $o$    when 'admin_do:stat_save' then$o$, $n$    when 'admin_do:settings_save' then return app.admin_settings_save(p);
    when 'admin_do:stat_save' then$n$);

-- Projects with a milestone past its date (the number on Today and Live now opens this list).
select pg_temp.patch_fn('app.projects_list(jsonb)'::regprocedure, $o$'deposit_paid', 'live', 'delivered')))$o$, $n$'deposit_paid', 'live', 'delivered'))
             or (p ->> 'status' = 'late' and pj.status in ('deposit_paid', 'live') and exists (select 1 from app.milestone m where m.project_id = pj.id and m.done_at is null and m.due_on < current_date)))$n$);

-- The money desk counted a transfer that was still arriving and matched, and missed a confirmed one with no invoice.
select pg_temp.patch_fn('app.d_money(jsonb)'::regprocedure, $o$from app.crypto_transfer where status = 'seen' and payment_id is null$o$, $n$from app.crypto_transfer where match = 'none'$n$);

-- The books: TokenRocket is paid in crypto only. The three card accounts are switched off (an entry on one, if there ever was
-- one, keeps its code and still shows); the fee account now holds what moving coins costs.
update app.ledger_account set active = false, name = 'Card payments (not used)', note = 'Switched off: TokenRocket takes no cards.' where code = '1000';
update app.ledger_account set active = false, name = 'Card disputes (not used)', note = 'Switched off: TokenRocket takes no cards.' where code = '1200';
update app.ledger_account set active = false, name = 'Card chargebacks (not used)', note = 'Switched off: TokenRocket takes no cards.' where code = '5010';
update app.ledger_account set name = 'Wallet and network fees', note = 'What a wallet or a network charges to move coins, entered by hand' where code = '5000';
update app.ledger_account set note = 'Money moved to or from the bank, and payments recorded by hand' where code = '1010';
-- the profit and loss and the balance sheet leave out a switched off account with nothing on it, as the trial balance does
select pg_temp.patch_fn('app.ledger_report(jsonb)'::regprocedure, $o$where a.type in ('revenue', 'expense') group by a.code, a.name, a.type) s;$o$,
  $n$where a.type in ('revenue', 'expense') group by a.code, a.name, a.type having a.active or count(l.account_code) > 0) s;$n$);
select pg_temp.patch_fn('app.ledger_report(jsonb)'::regprocedure, $o$and j.posted_on <= v_to) group by a.code, a.name, a.type) s);$o$,
  $n$and j.posted_on <= v_to) group by a.code, a.name, a.type having a.active or count(l.account_code) > 0) s);$n$);

update app.schema_marker set version = 77, applied_at = now();
