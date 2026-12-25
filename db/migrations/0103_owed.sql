-- What the client owes: one list of open amounts, a sent proposal that can change, a price that goes up or down after acceptance,
-- a change saved without an email, and no dead ends (almash REQ-112). See docs/changes/0103_owed.md
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

-- told_cents: the total the client was last emailed (null: the one it was sent with, before this migration).
alter table app.proposal add column told_cents bigint;
-- credit_cents: what accepted lower prices took off, before tax: on the project what the balance invoice will be lower by, on an
-- invoice what was taken off it (its amounts are already the lower ones). An invoice can go down to zero.
alter table app.project add column credit_cents bigint not null default 0 check (credit_cents >= 0);
alter table app.invoice add column credit_cents bigint not null default 0 check (credit_cents >= 0);
alter table app.invoice drop constraint invoice_subtotal_cents_check, drop constraint invoice_total_cents_check;
alter table app.invoice add constraint invoice_subtotal_cents_check check (subtotal_cents > 0 or (subtotal_cents = 0 and credit_cents > 0)),
  add constraint invoice_total_cents_check check (total_cents > 0 or (total_cents = 0 and credit_cents > 0));
-- a change may lower the price
alter table app.scope_change drop constraint scope_change_amount_cents_check;
-- quiet: staff saved the change without telling the client. It is not emailed, pushed or listed in the client's account.
alter table app.notice add column quiet boolean not null default false;
insert into app.notice_topic (code, audience, topic, label, locked) values
  ('proposal_updated', 'client', 'proposals', 'Proposal Updated', true), ('project_price_changed', 'client', 'payments', 'Project Price Changed', true);

-- ---------------------------------------------------------------- a change without an email
select pg_temp.patch_fn('app.notify(text,text,uuid,uuid,uuid,jsonb,boolean,text)'::regprocedure, '  if v_id is null then return null; end if;', $x$  if v_id is null then return null; end if;
  if p_audience = 'client' and current_setting('app.quiet', true) = 'on' then
    update app.notice set quiet = true, pushed_at = now() where id = v_id;
    return v_id;
  end if;$x$);
create function app.quiet_set(p jsonb) returns void language sql security definer set search_path = app, pg_temp as $$
  select set_config('app.quiet', case when coalesce((nullif(p ->> 'tell', ''))::boolean, true) then '' else 'on' end, true) $$;
-- Can this quiet notice still be emailed: it is the last word on a thing that is still open.
create function app.notice_can_email(n app.notice) returns boolean language sql stable security definer set search_path = app, pg_temp as $$
  select n.quiet and coalesce(n.dedupe, '') not like '%|emailed later' and case n.code
    when 'proposal_updated' then exists (select 1 from app.proposal where id = n.proposal_id and status = 'sent' and expires_at > now() and version = (n.vars ->> 'version')::integer)
    when 'scope_change_quoted' then exists (select 1 from app.scope_change where id = (n.vars ->> 'change_id')::uuid and status = 'quoted' and quoted_at = n.created_at)
    when 'invoice_ready' then exists (select 1 from app.invoice i where i.id = (n.vars ->> 'invoice_id')::uuid and app.invoice_takes_money(i))
    else false end $$;
-- an invoice the client was never emailed about gets no overdue email either: Finance has the To do
select pg_temp.patch_fn('app.r2_jobs()'::regprocedure, $x$    perform app.notify('balance_overdue', 'client', i.client_id, i.project_id, null, jsonb_build_object('invoice_id', i.id, 'invoice', i.number, 'amount_cents', i.total_cents - i.paid_cents,
      'due_on', i.due_on, 'label', i.label), i.chase_count >= 1, 'overdue|' || i.id || '|' || i.chase_count);$x$, $x$    if not exists (select 1 from app.notice n where n.code = 'invoice_ready' and n.client_id = i.client_id and n.vars ->> 'invoice_id' = i.id::text and n.quiet and n.dedupe not like '%|emailed later') then
      perform app.notify('balance_overdue', 'client', i.client_id, i.project_id, null, jsonb_build_object('invoice_id', i.id, 'invoice', i.number, 'amount_cents', i.total_cents - i.paid_cents,
      'due_on', i.due_on, 'label', i.label), i.chase_count >= 1, 'overdue|' || i.id || '|' || i.chase_count);
    end if;$x$);
-- p: id. Emails a change that was saved without one, with today's amounts.
create function app.notice_email(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare n app.notice; pr app.proposal; e app.enquiry; i app.invoice; v_vars jsonb;
begin
  select * into n from app.notice where id = (p ->> 'id')::uuid for update;
  if n.id is null or not app.notice_can_email(n) then raise exception 'There is nothing to email any more: it was sent, or it changed since.' using errcode = 'P0001'; end if;
  v_vars := n.vars;
  if n.code = 'proposal_updated' then
    select * into pr from app.proposal where id = n.proposal_id for update;
    select * into e from app.enquiry where id = pr.enquiry_id;
    perform app.proposal_may_edit(e, pr);
    update app.proposal set told_cents = total_cents where id = pr.id;
  elsif n.code = 'invoice_ready' then
    perform app.money_role();
    -- a client told today does not get a day that already passed
    update app.invoice set due_on = greatest(due_on, (now() at time zone 'America/Toronto')::date + app.setting_int('billing.balance_due_days', 14)) where id = (n.vars ->> 'invoice_id')::uuid returning * into i;
    v_vars := v_vars || jsonb_build_object('amount_cents', i.total_cents - i.paid_cents);
  elsif app.my_role() not in ('admin', 'sales', 'delivery') then
    raise exception 'Sales, Delivery or an Admin price a change.' using errcode = '42501';
  end if;
  update app.notice set dedupe = dedupe || '|emailed later' where id = n.id;
  perform app.notify(n.code, 'client', n.client_id, n.project_id, n.proposal_id, v_vars - array['expires_at', 'total_cents', 'deposit_cents'], n.urgent, n.dedupe);
  return jsonb_build_object('ok', true);
end $$;
select pg_temp.patch_fn('app.client_home(uuid)'::regprocedure, $x$where audience = 'client' and client_id = p_client order by$x$, $x$where audience = 'client' and client_id = p_client and not quiet order by$x$);
select pg_temp.patch_fn('app.project_get(jsonb)'::regprocedure, $x$jsonb_build_object('code', n.code, 'at', n.created_at, 'audience', n.audience)$x$,
  $x$jsonb_build_object('id', n.id, 'code', n.code, 'at', n.created_at, 'audience', n.audience, 'quiet', n.quiet, 'can_email', app.notice_can_email(n))$x$);

-- ---------------------------------------------------------------- a sent proposal changes: its next version, on the same link
-- The one writer of a proposal's lines and totals. p_live: the proposal is with the client, so a line that stays keeps the price,
-- name and tax rate the client was shown, also when the price list moved.
do $$
declare d text := pg_get_functiondef('app.proposal_save(jsonb)'::regprocedure);
  o text[] := array[
    'FUNCTION app.proposal_save(p jsonb)', 'FUNCTION app.proposal_write(p jsonb, p_live boolean)',
    'v_tax integer;', 'v_tax integer; v_old jsonb; k jsonb;',
    $x$if pr.id is not null and pr.status <> 'draft' then raise exception 'This enquiry already has a proposal that was sent. Withdraw it first to write a new one.' using errcode = 'P0001'; end if;$x$,
    $x$if not p_live and pr.id is not null and pr.status <> 'draft' then raise exception 'This enquiry already has a proposal with the client. Open it and change it there.' using errcode = 'P0001'; end if;
  if p_live and pr.status is distinct from 'sent' then raise exception 'This proposal is not open any more, so nothing changed. Load the page again.' using errcode = 'P0001'; end if;$x$,
    $x$else 0 end;
  if pr.id is null then$x$, $x$else 0 end;
  if p_live and v_canadian = pr.canadian then v_tax := pr.tax_bp; end if;
  if p_live and v_cur = pr.currency then select jsonb_agg(to_jsonb(x)) into v_old from app.proposal_line x where x.proposal_id = pr.id and x.price_item_id is not null; end if;
  if pr.id is null then$x$,
    $x$select * into i from app.price_item where id = (l ->> 'item_id')::uuid and active;$x$,
    $x$k := (select x from jsonb_array_elements(v_old) x where x ->> 'price_item_id' = l ->> 'item_id' limit 1);
      select * into i from app.price_item where id = (l ->> 'item_id')::uuid and (active or k is not null);$x$,
    $x$v_amount := case v_cur when 'cad' then i.cad_cents else i.usd_cents end;$x$,
    $x$if k is not null then i.name := k ->> 'name'; i.detail := k ->> 'detail'; end if;
      v_amount := coalesce((k ->> 'unit_cents')::bigint, case v_cur when 'cad' then i.cad_cents else i.usd_cents end);$x$,
    $x$perform app.note_activity('proposal_saved'$x$, $x$if not p_live then perform app.note_activity('proposal_saved'$x$,
    $x$'proposal', pr.id::text);$x$, $x$'proposal', pr.id::text); end if;$x$];
begin
  for n in 1 .. array_length(o, 1) / 2 loop
    if position(o[n * 2 - 1] in d) = 0 then raise exception 'the text to change was not found in proposal_save: %', left(o[n * 2 - 1], 120); end if;
    d := replace(d, o[n * 2 - 1], o[n * 2]);
  end loop;
  execute d;
end $$;
create or replace function app.proposal_save(p jsonb) returns jsonb language sql security definer set search_path = app, pg_temp as $$ select app.proposal_write(p, false) $$;

create function app.proposal_shown(p_id uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('summary', pr.summary, 'weeks', pr.weeks, 'deposit_pct', pr.deposit_pct, 'currency', pr.currency, 'tax_bp', pr.tax_bp, 'total_cents', pr.total_cents,
    'lines', (select jsonb_agg(jsonb_build_object('name', l.name, 'detail', l.detail, 'qty', l.qty, 'unit_cents', l.unit_cents) order by l.sort) from app.proposal_line l where l.proposal_id = pr.id),
    'milestones', (select jsonb_agg(jsonb_build_object('title', m.title, 'week', m.week) order by m.sort) from app.proposal_milestone m where m.proposal_id = pr.id))
  from app.proposal pr where pr.id = p_id $$;

-- p: as proposal_save, with message (goes in the email) and tell (false: no email). The link stays; it shows the new version at once.
create function app.proposal_update(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare pr app.proposal; e app.enquiry; v_was jsonb; v_msg text := nullif(btrim(left(p ->> 'message', 2000)), ''); v_tell boolean := coalesce((nullif(p ->> 'tell', ''))::boolean, true);
begin
  select * into e from app.enquiry where id = (p ->> 'enquiry_id')::uuid for update;
  select * into pr from app.proposal where enquiry_id = e.id and status = 'sent' for update;
  v_was := app.proposal_shown(pr.id);
  perform app.proposal_write(p, true);
  if app.proposal_shown(pr.id) = v_was then raise exception 'Nothing changed, so nothing was sent.' using errcode = 'P0001'; end if;
  update app.proposal set version = version + 1, reminded_at = null, expires_at = greatest(expires_at, now() + make_interval(days => app.setting_int('proposals.valid_days', 7))),
    told_cents = case when v_tell then total_cents else coalesce(told_cents, pr.total_cents) end where id = pr.id;
  perform app.quiet_set(p);
  perform app.notify('proposal_updated', 'client', pr.client_id, null, pr.id, jsonb_strip_nulls(jsonb_build_object('version', pr.version + 1, 'was_cents', coalesce(pr.told_cents, pr.total_cents),
    'was_currency', pr.currency, 'message', v_msg)), false, 'proposal_updated|' || pr.id || '|' || (pr.version + 1));
  perform app.quiet_set('{}');
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'proposal_update', pr.id::text, jsonb_build_object('version', pr.version + 1, 'emailed', v_tell, 'before', v_was));
  perform app.note_activity('proposal_changed', 'Proposal changed for ' || e.number || case when v_tell then '' else ' (not emailed)' end, '/staff/proposals/' || e.id, app.me()::text, 'proposal', pr.id::text);
  perform app.live_bump(array['proposals', 'enquiries']);
  return jsonb_build_object('ok', true, 'id', pr.id);
end $$;
-- the client's page does not show what staff did about emails
select pg_temp.patch_fn('app.proposal_row(app.proposal)'::regprocedure, $x$- 'link_token'$x$, $x$- 'link_token' - 'told_cents'$x$);
select pg_temp.patch_fn('app.r2_jobs()'::regprocedure, $x$'proposal_reminder|' || pr.id)$x$, $x$'proposal_reminder|' || pr.id || case when pr.version > 1 then '|' || pr.version else '' end)$x$);
select pg_temp.patch_fn('app.proposal_editor(jsonb)'::regprocedure, 'jsonb_agg(app.proposal_row(x) order by', $x$jsonb_agg(app.proposal_row(x) || jsonb_build_object(
      'quiet', (select n.quiet from app.notice n where n.proposal_id = x.id and n.code = 'proposal_updated' order by n.created_at desc limit 1),
      'email_id', (select n.id from app.notice n where n.proposal_id = x.id and n.code = 'proposal_updated' and app.notice_can_email(n) order by n.created_at desc limit 1)) order by$x$);

-- Accepting names the version that was read, so a page left open cannot accept another price.
select pg_temp.patch_fn('app.proposal_accept(text,jsonb)'::regprocedure, $x$    if not coalesce((p ->> 'terms')::boolean, false)$x$, $x$    if (p ->> 'version')::integer <> pr.version then raise exception 'This proposal changed while the page was open. It now shows the new version: read it again and sign.' using errcode = 'P0001'; end if;
    if not coalesce((p ->> 'terms')::boolean, false)$x$);
select pg_temp.patch_fn('app.proposal_accept(text,jsonb)'::regprocedure, 'This proposal is no longer open. Reply to the proposal email and we send a fresh one.', 'This proposal is no longer open. Load the page again to ask for a fresh one.');
select pg_temp.patch_fn('app.proposal_accept(text,jsonb)'::regprocedure, 'This proposal has expired. Reply to the proposal email and we send a fresh one.', 'This proposal has expired. Load the page again to ask for a fresh one.');

-- A closed proposal: the client asks for a fresh one with one press. One To do for Sales, however often they press.
create function app.proposal_ask_again(p_token_sha256 text, p_rate_key text) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare pr app.proposal; e app.enquiry;
begin
  if not app.rate_check('proposal_ask:' || coalesce(p_rate_key, 'none'), 6, '1 hour') then raise exception 'That is a lot of tries in a short time. Wait a little and try again.' using errcode = 'P0001'; end if;
  select * into pr from app.proposal where token_sha256 = p_token_sha256 and length(p_token_sha256) = 64;
  if pr.id is null then raise exception 'This proposal link is not valid.' using errcode = 'P0001'; end if;
  select * into e from app.enquiry where id = pr.enquiry_id;
  if pr.status in ('expired', 'withdrawn') or (pr.status = 'sent' and pr.expires_at <= now()) then
    if not exists (select 1 from app.todo where subject = 'proposal_asked:' || e.id and done_at is null) then
      perform app.todo_open('proposal_asked:' || e.id, 'proposal', 'A client asks for a fresh proposal: ' || e.number, 'sales', '/staff/proposals/' || e.id, 1);
      update app.todo set assignee_id = e.assignee_id where subject = 'proposal_asked:' || e.id and done_at is null and exists (select 1 from app.staff where id = e.assignee_id and active);
      perform app.alert_raise('client_message', 'Fresh proposal asked: ' || e.number, e.project_name, '/staff/proposals/' || e.id);
      perform app.note_activity('proposal_asked', 'A client asks for a fresh proposal for ' || e.number, '/staff/proposals/' || e.id, 'client', 'proposal', pr.id::text);
      perform app.live_bump(array['proposals', 'todos']);
    end if;
  end if;
  return jsonb_build_object('ok', true);
end $$;
select pg_temp.patch_fn('app.proposal_send(jsonb)'::regprocedure, $x$  perform app.notify('proposal_ready'$x$, $x$  perform app.todo_done('proposal_asked:' || e.id);
  perform app.notify('proposal_ready'$x$);

-- ---------------------------------------------------------------- the price after acceptance
-- The part of the price that is not invoiced yet, before tax: the balance on delivery, less what accepted lower prices took off.
create function app.project_later_cents(pj app.project) returns bigint language sql stable security definer set search_path = app, pg_temp as $$
  select case when pj.status in ('accepted', 'signed', 'deposit_paid', 'live') and not exists (select 1 from app.invoice where project_id = pj.id and kind = 'balance' and status <> 'void')
    then (select greatest(pr.subtotal_cents - round(pr.subtotal_cents * pr.deposit_pct / 100.0)::bigint - pj.credit_cents, 0) from app.proposal pr where pr.id = pj.proposal_id) else 0 end $$;
create function app.with_tax(p_cents bigint, p_bp integer) returns bigint language sql immutable set search_path = '' as $$ select p_cents + round(p_cents * p_bp / 10000.0)::bigint $$;
-- The agreed price with tax: the proposal, every change and extra invoice, less what lower prices took off.
create function app.project_total_cents(pj app.project) returns bigint language sql stable security definer set search_path = app, pg_temp as $$
  select (select total_cents from app.proposal where id = pj.proposal_id) - app.with_tax(pj.credit_cents, pj.tax_bp)
    + (select coalesce(sum(case when kind in ('change', 'other') then total_cents else -app.with_tax(credit_cents, pj.tax_bp) end), 0) from app.invoice where project_id = pj.id and status <> 'void')::bigint $$;
-- What was paid above an invoice's lower price and that nobody asked back yet.
create function app.invoice_back_cents(i app.invoice) returns bigint language sql stable security definer set search_path = app, pg_temp as $$
  select case when i.status = 'void' then 0 else greatest(i.paid_cents - i.total_cents - coalesce((select sum(a.amount_cents) from app.refund_ask a join app.payment y on y.id = a.payment_id
    where y.reference = i.number and a.status in ('waiting', 'approved')), 0), 0)::bigint end $$;

-- The deposit is settled, or there is none: the project starts and its milestone dates count from today.
create function app.project_begin(p_project uuid) returns void language plpgsql security definer set search_path = app, pg_temp as $$
declare v_today date := (now() at time zone 'America/Toronto')::date; pj app.project;
begin
  update app.project set status = 'deposit_paid', starts_on = v_today where id = p_project and status = 'signed'
    and not exists (select 1 from app.invoice where project_id = p_project and kind = 'deposit' and status = 'open') returning * into pj;
  if pj.id is null then return; end if;
  update app.milestone m set due_on = v_today + 7 * pm.week from app.proposal_milestone pm where m.project_id = pj.id and pm.proposal_id = pj.proposal_id and pm.title = m.title and m.due_on is null;
end $$;
select pg_temp.patch_fn('app.invoice_sync(text)'::regprocedure, $x$    select * into pj from app.project where id = i.project_id for update;
    if i.kind = 'deposit' and pj.status = 'signed' then
      update app.project set status = 'deposit_paid', starts_on = (now() at time zone 'America/Toronto')::date where id = pj.id;
      update app.milestone m set due_on = (now() at time zone 'America/Toronto')::date + 7 * pm.week
        from app.proposal_milestone pm where m.project_id = pj.id and pm.proposal_id = pj.proposal_id and pm.title = m.title and m.due_on is null;
    end if;$x$, $x$    if i.kind = 'deposit' then perform app.project_begin(i.project_id); end if;$x$);
select pg_temp.patch_fn('app.invoice_sync(text)'::regprocedure, '; pj app.project;', ';');
-- a proposal with no deposit: signing is all that was missing
select pg_temp.patch_fn('app.project_sow_signed()'::regprocedure, $x$    perform app.notify('sow_signed'$x$, $x$    if not exists (select 1 from app.invoice where project_id = pj.id and kind = 'deposit') then perform app.project_begin(pj.id); end if;
    perform app.notify('sow_signed'$x$);
select pg_temp.patch_fn('app.project_set_status(jsonb)'::regprocedure, $x$  perform set_config('app.status_reason'$x$, $x$  if v_to = 'live' and pj.status = 'signed' then
    perform app.project_begin(pj.id);
    if (select status from app.project where id = pj.id) = 'signed' then raise exception 'The deposit is not paid yet.' using errcode = 'P0001'; end if;
  end if;
  perform set_config('app.status_reason'$x$);
select pg_temp.patch_fn('app.project_set_status(jsonb)'::regprocedure, 'v_balance := pr.subtotal_cents - v_dep;', 'v_balance := pr.subtotal_cents - v_dep - pj.credit_cents;');
do $$ declare r record; begin
  for r in select id from app.project pj where status = 'signed' and not exists (select 1 from app.invoice where project_id = pj.id and kind = 'deposit') loop perform app.project_begin(r.id); end loop;
end $$;

-- One invoice goes down (p_off above zero) or back up. An open one that what was paid now covers is settled, without a receipt:
-- the email about the change says it.
create function app.invoice_lower(p_id uuid, p_off bigint) returns void language plpgsql security definer set search_path = app, pg_temp as $$
declare i app.invoice; v_bp integer;
begin
  select pj.tax_bp into v_bp from app.invoice x join app.project pj on pj.id = x.project_id where x.id = p_id;
  update app.invoice set subtotal_cents = subtotal_cents - p_off, tax_cents = round((subtotal_cents - p_off) * v_bp / 10000.0)::bigint, total_cents = app.with_tax(subtotal_cents - p_off, v_bp),
    credit_cents = credit_cents + p_off where id = p_id returning * into i;
  if i.status = 'open' and i.paid_cents >= i.total_cents then
    update app.invoice set status = 'paid', paid_at = now() where id = i.id;
    perform app.todo_done('invoice_overdue:' || i.id);
    if i.kind = 'deposit' then perform app.project_begin(i.project_id); end if;
  end if;
end $$;

-- What goes back to the client because the price went down: one To do for Finance, at the amount it is now. The refund itself is
-- asked and approved like every other refund.
create function app.project_credit_todo(p_project uuid) returns void language plpgsql security definer set search_path = app, pg_temp as $$
declare pj app.project; v_back bigint; v_title text;
begin
  select * into pj from app.project where id = p_project;
  select coalesce(sum(app.invoice_back_cents(i)), 0) into v_back from app.invoice i where i.project_id = pj.id;
  if v_back = 0 then perform app.todo_done('credit_back:' || pj.id); return; end if;
  v_title := 'Send back ' || app.money_text(v_back, pj.currency) || ' on ' || pj.number || ': the price went down';
  perform app.todo_open('credit_back:' || pj.id, 'payment', v_title, 'finance', '/staff/projects/' || pj.id, 1, 'Ask the client for their address, then ask for the refund beside the payment. It is approved like every refund.');
  update app.todo set title = v_title where subject = 'credit_back:' || pj.id and done_at is null;
end $$;
create function app.refund_ask_credit() returns trigger language plpgsql security definer set search_path = app, pg_temp as $$
begin
  perform app.project_credit_todo(new.project_id);
  return new;
end $$;
create trigger refund_ask_credit after insert or update of status on app.refund_ask for each row execute function app.refund_ask_credit();

-- A refund asked while a change is being accepted: one waits for the other, so the same money is not given back and netted too.
create function app.refund_ask_lock() returns trigger language plpgsql security definer set search_path = app, pg_temp as $$
begin
  perform 1 from app.project where id = new.project_id for update;
  return new;
end $$;
create trigger refund_ask_lock before insert on app.refund_ask for each row execute function app.refund_ask_lock();

-- An accepted change moves the price once. Lower: first off the balance that is not invoiced yet, then off open invoices, then off
-- paid ones, and what was paid above the new price goes back. Higher: first it uses up what still
-- has to go back, and only the rest is a new invoice.
create function app.scope_change_apply(p_id uuid) returns void language plpgsql security definer set search_path = app, pg_temp as $$
declare s app.scope_change; pj app.project; i app.invoice; v_left bigint; v_take bigint;
begin
  select * into s from app.scope_change where id = p_id;
  select * into pj from app.project where id = s.project_id for update;
  v_left := abs(s.amount_cents);
  if s.amount_cents < 0 then
    v_take := least(v_left, app.project_later_cents(pj));
    update app.project set credit_cents = credit_cents + v_take where id = pj.id;
    v_left := v_left - v_take;
    for i in select * from app.invoice where project_id = pj.id and status <> 'void' and subtotal_cents > 0 order by (status = 'open') desc, issued_at desc, number desc for update loop
      exit when v_left = 0;
      v_take := least(v_left, i.subtotal_cents);
      perform app.invoice_lower(i.id, v_take);
      v_left := v_left - v_take;
    end loop;
    if v_left > 0 then raise exception 'This takes off more than the project costs. Write to us and we correct it.' using errcode = 'P0001'; end if;
  else
    for i in select * from app.invoice where project_id = pj.id and status <> 'void' and paid_cents > total_cents order by issued_at, number for update loop
      v_take := least(v_left, i.credit_cents, floor(app.invoice_back_cents(i) * 10000.0 / (10000 + pj.tax_bp))::bigint);
      if v_take > 0 then
        perform app.invoice_lower(i.id, -v_take);
        v_left := v_left - v_take;
      end if;
    end loop;
    if v_left > 0 then update app.scope_change set invoice_id = app.invoice_add(pj.id, 'change', 'Change: ' || left(s.body, 120), v_left) where id = s.id; end if;
  end if;
  perform app.project_credit_todo(pj.id);
  -- one email for a change: the new invoice, or what happened to the price
  if s.amount_cents < 0 or v_left = 0 then
    select * into pj from app.project where id = pj.id;
    perform app.notify('project_price_changed', 'client', pj.client_id, pj.id, null, jsonb_build_object('change', left(s.body, 300), 'change_cents', s.amount_cents, 'price_cents', app.project_total_cents(pj),
      'due_cents', (select coalesce(sum(x.total_cents - x.paid_cents), 0) from app.invoice x where x.project_id = pj.id and app.invoice_takes_money(x)),
      'back_cents', (select coalesce(sum(greatest(x.paid_cents - x.total_cents, 0)), 0) from app.invoice x where x.project_id = pj.id and x.status <> 'void'),
      'later_cents', app.with_tax(app.project_later_cents(pj), pj.tax_bp)), false, 'price_changed|' || s.id);
  end if;
end $$;

-- p gets tell (false: no email). A price below zero lowers what the project costs.
select pg_temp.patch_fn('app.change_quote(jsonb)'::regprocedure, $x$if v_cents is null or v_cents < 0 then raise exception 'Enter the price of the change before tax (0 for no charge).' using errcode = 'P0001'; end if;$x$,
  $x$if v_cents is null then raise exception 'Enter the price of the change before tax: 0 for no charge, a minus for a lower price.' using errcode = 'P0001'; end if;$x$);
select pg_temp.patch_fn('app.change_quote(jsonb)'::regprocedure, $x$  update app.scope_change set status = 'quoted'$x$, $x$  if -v_cents > app.project_later_cents(pj) + (select coalesce(sum(subtotal_cents), 0) from app.invoice where project_id = pj.id and status <> 'void') then
    raise exception 'That takes off more than the project costs.' using errcode = 'P0001';
  end if;
  perform app.quiet_set(p);
  update app.scope_change set status = 'quoted'$x$);
select pg_temp.patch_fn('app.change_quote(jsonb)'::regprocedure, $x$jsonb_build_object('change', left(s.body, 300),$x$, $x$jsonb_build_object('change_id', s.id, 'change', left(s.body, 300),$x$);
select pg_temp.patch_fn('app.change_quote(jsonb)'::regprocedure, $x$  perform app.live_bump($x$, $x$  perform app.quiet_set('{}');
  perform app.live_bump($x$);
-- the client answers the price they saw
select pg_temp.patch_fn('app.client_post(uuid,jsonb)'::regprocedure, $x$    if coalesce((p ->> 'accept')::boolean, false) then
      update app.scope_change$x$, $x$    if coalesce((p ->> 'accept')::boolean, false) and (p ->> 'amount_cents')::bigint <> s.amount_cents then
      raise exception 'The price changed while the page was open. It now shows the new price: read it and answer again.' using errcode = 'P0001';
    end if;
    if coalesce((p ->> 'accept')::boolean, false) then
      update app.scope_change$x$);
select pg_temp.patch_fn('app.client_post(uuid,jsonb)'::regprocedure, $x$if s.amount_cents > 0 then update app.scope_change set invoice_id = app.invoice_add(pj.id, 'change', 'Change: ' || left(s.body, 120), s.amount_cents) where id = s.id; end if;$x$,
  $x$if s.amount_cents <> 0 then perform app.scope_change_apply(s.id); end if;$x$);
select pg_temp.patch_fn('app.invoice_other(jsonb)'::regprocedure, '  return jsonb_build_object(', $x$  perform app.quiet_set(p);
  return jsonb_build_object($x$);
-- a balance that is voided gives its lower price back to the project, so the next balance has it again
select pg_temp.patch_fn('app.invoice_void(jsonb)'::regprocedure, $x$where id = i.id;$x$, $x$where id = i.id;
  if i.kind = 'balance' then update app.project set credit_cents = credit_cents + i.credit_cents where id = i.project_id; end if;$x$);
select pg_temp.patch_fn('app.project_card(app.project)'::regprocedure, $x$(select total_cents from app.proposal where id = pj.proposal_id)
       + (select coalesce(sum(total_cents), 0) from app.invoice where project_id = pj.id and kind in ('change', 'other') and status <> 'void')$x$, 'app.project_total_cents(pj)');
select pg_temp.patch_fn('app.project_get(jsonb)'::regprocedure, $x$    'refund_limit_cents',$x$, $x$    'later_cents', app.with_tax(app.project_later_cents(pj), pj.tax_bp), 'back_cents', (select coalesce(sum(app.invoice_back_cents(i)), 0) from app.invoice i where i.project_id = pj.id),
    'can_start', pj.status = 'deposit_paid' or (pj.status = 'signed' and not exists (select 1 from app.invoice where project_id = pj.id and kind = 'deposit' and status = 'open')),
    'refund_limit_cents',$x$);
-- an invoice a lower price took to zero has no payment, and nothing to split in the books
select pg_temp.patch_fn('app.data_health(boolean)'::regprocedure, $x$from app.invoice i where i.status = 'paid'$x$, $x$from app.invoice i where i.status = 'paid' and i.total_cents > 0$x$);
select pg_temp.patch_fn('app.ledger_parts(text,text)'::regprocedure, 'case when i.id is null then null', 'case when i.id is null or i.total_cents = 0 then null');

-- ---------------------------------------------------------------- one list: still to pay
-- A transfer of this invoice that is on the chain and not confirmed yet.
create function app.invoice_seen(p_invoice uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('amount', app.crypto_amount_text(sum(t.amount_units), a.code), 'chain', a.chain, 'confirmations', least(min(t.confirmations), a.confirmations), 'needed', a.confirmations)
  from app.crypto_quote q join app.crypto_transfer t on t.quote_id = q.id and t.status = 'seen' join app.crypto_asset a on a.code = q.asset_code
  where q.invoice_id = p_invoice group by q.id, a.code order by q.created_at desc limit 1 $$;
-- Every open amount of one client, or of one project of theirs: the oldest due day first. A deposit waits for the signature, so it
-- opens the proposal page and has no due day yet.
create function app.client_owed(p_client uuid, p_project uuid default null) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select coalesce(jsonb_agg(x.r order by x.due_on nulls last, x.issued_at), '[]') from (
    select d.due_on, i.issued_at, jsonb_build_object('invoice_id', i.id, 'project_id', pj.id, 'number', i.number, 'label', i.label, 'project_name', pj.project_name, 'currency', i.currency,
      'cents', i.total_cents - i.paid_cents, 'paid_cents', i.paid_cents, 'due_on', d.due_on, 'overdue', coalesce(d.due_on < (now() at time zone 'America/Toronto')::date, false),
      'sign_token', case when pj.signed_at is null and i.kind = 'deposit' then pr.link_token end, 'seen', app.invoice_seen(i.id), 'offered', jsonb_array_length(app.crypto_offered()) > 0,
      'asked', exists (select 1 from app.todo where subject = 'payment_help:' || i.id and done_at is null)) r
    from app.invoice i join app.project pj on pj.id = i.project_id join app.proposal pr on pr.id = pj.proposal_id
    cross join lateral (select case when pj.signed_at is null and i.kind = 'deposit' then null else i.due_on end due_on) d
    where i.client_id = p_client and (p_project is null or i.project_id = p_project) and i.total_cents > i.paid_cents
      and (app.invoice_takes_money(i) or (i.status = 'open' and i.kind = 'deposit' and pj.status = 'accepted'))) x $$;
-- The money of one project for its client: agreed, paid, sent back, on its way back, still to be invoiced, and extra they sent.
create function app.client_money(pj app.project) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('total_cents', app.project_total_cents(pj), 'later_cents', app.with_tax(app.project_later_cents(pj), pj.tax_bp),
    'paid_cents', (select coalesce(sum(y.amount_cents), 0) from app.payment y join app.invoice i on i.number = y.reference where i.project_id = pj.id and y.kind in ('crypto', 'manual')),
    'refunded_cents', (select coalesce(sum(y.refunded_cents), 0) from app.payment y join app.invoice i on i.number = y.reference where i.project_id = pj.id and y.kind in ('crypto', 'manual')),
    'back_cents', (select coalesce(sum(greatest(i.paid_cents - i.total_cents, 0, (select sum(a.amount_cents) from app.refund_ask a join app.payment y on y.id = a.payment_id where y.reference = i.number and a.status = 'approved'))), 0)
      from app.invoice i where i.project_id = pj.id and i.status <> 'void'),
    'extras', (select coalesce(jsonb_agg(app.crypto_amount_text(app.crypto_extra_units(q), q.asset_code) order by q.created_at), '[]') from app.crypto_quote q join app.invoice i on i.id = q.invoice_id
      where i.project_id = pj.id and q.status = 'overpaid' and app.crypto_extra_units(q) > 0)) $$;
select pg_temp.patch_fn('app.client_home(uuid)'::regprocedure, $x$    'proposals', (select$x$, $x$    'owed', app.client_owed(p_client),
    'proposals', (select$x$);
select pg_temp.patch_fn('app.client_project(uuid,uuid)'::regprocedure, $x$    'milestones', (select$x$, $x$    'owed', app.client_owed(p_client, pj.id), 'money', app.client_money(pj),
    'milestones', (select$x$);
-- the account cannot be deleted while money goes back; an open invoice of a cancelled project is not due and stops nobody
select pg_temp.patch_fn('app.client_delete_blocker(uuid)'::regprocedure, $x$and r.status in ('waiting', 'approved'))
$x$, $x$and r.status in ('waiting', 'approved'))
        or exists (select 1 from app.invoice i where i.client_id = p_client and app.invoice_back_cents(i) > 0)
$x$);
select pg_temp.patch_fn('app.client_delete_blocker(uuid)'::regprocedure, $x$from app.invoice where client_id = p_client and status = 'open'$x$, $x$from app.invoice i join app.project pj on pj.id = i.project_id where i.client_id = p_client and i.status = 'open' and pj.status <> 'cancelled'$x$);

-- ---------------------------------------------------------------- the payment page
-- A held amount is for what was due then. When the amount due moves (a payment by hand, a lower price) it is taken off the page; it is
-- still watched, so money already sent is found.
create function app.invoice_quotes() returns trigger language plpgsql security definer set search_path = app, pg_temp as $$
begin
  update app.crypto_quote set status = 'replaced', closed_at = now() where invoice_id = new.id and status = 'open' and new.status <> 'void' and (new.status <> 'open' or due_cents <> new.total_cents - new.paid_cents);
  return new;
end $$;
create trigger invoice_quotes after update of total_cents, paid_cents, status on app.invoice for each row execute function app.invoice_quotes();
-- a transfer seen for one amount takes another held amount of the same invoice off the page: nobody is asked twice
select pg_temp.patch_fn('app.crypto_transfers_save(jsonb)'::regprocedure, $x$then update app.crypto_quote set status = 'seen' where id = q.id; end if;$x$, $x$then
          update app.crypto_quote set status = 'seen' where id = q.id;
          update app.crypto_quote set status = 'replaced', closed_at = now() where invoice_id = q.invoice_id and status = 'open';
        end if;$x$);
-- an amount that fits no held amount exactly still finds its invoice when every amount watched on that address is for one invoice: a
-- client who took a fresh amount and sent too little is not left to Finance
select pg_temp.patch_fn('app.crypto_transfers_save(jsonb)'::regprocedure, $x$elsif (select count(*) from app.crypto_quote$x$, $x$elsif (select count(distinct invoice_id) from app.crypto_quote$x$);
select pg_temp.patch_fn('app.crypto_transfers_save(jsonb)'::regprocedure, $x$and created_at <= v_at + interval '2 minutes' and watch_until >= v_at;
            v_quote$x$, $x$and created_at <= v_at + interval '2 minutes' and watch_until >= v_at
              order by status = 'replaced', created_at desc limit 1;
            v_quote$x$);
-- paid meanwhile, in another tab or by hand: the page opens and shows it as paid
select pg_temp.patch_fn('app.crypto_pay_begin(jsonb)'::regprocedure, $x$  if i.status = 'paid' then raise exception 'This invoice is already paid. Thank you.' using errcode = 'P0001'; end if;
  if i.status <> 'open' then$x$, $x$  if i.status not in ('open', 'paid') then$x$);
select pg_temp.patch_fn('app.crypto_pay_view(text)'::regprocedure, $x$    'proposal_token', (select$x$, $x$    -- the coin of a held amount that no longer fits, for one press to a fresh one
    'moved', (select case when x.status in ('replaced', 'expired') and x.due_cents <> i.total_cents - i.paid_cents then x.asset_code end from app.crypto_quote x where x.invoice_id = i.id order by x.created_at desc limit 1),
    'extras', (select coalesce(jsonb_agg(jsonb_build_object('extra', app.crypto_amount_text(app.crypto_extra_units(x), x.asset_code), 'received', app.crypto_amount_text(x.received_units, x.asset_code),
        'asked', app.crypto_amount_text(x.amount_units, x.asset_code)) order by x.created_at), '[]') from app.crypto_quote x where x.invoice_id = i.id and x.status = 'overpaid' and app.crypto_extra_units(x) > 0),
    'proposal_token', (select$x$);
-- an open invoice of a cancelled project is not due: its page says so, before a coin is picked
select pg_temp.patch_fn('app.crypto_pay_view(text)'::regprocedure, $x$'status', i.status,$x$, $x$'status', case when i.status = 'open' and pj.status = 'cancelled' then 'cancelled' else i.status end,$x$);
select pg_temp.patch_fn('app.proposal_view(text)'::regprocedure, $x$'total_cents', i.total_cents, 'currency', i.currency)$x$, $x$'total_cents', i.total_cents, 'paid_cents', i.paid_cents, 'seen', app.invoice_seen(i.id), 'currency', i.currency)$x$);
select pg_temp.patch_fn('app.proposal_view(text)'::regprocedure, $x$    'project', (select$x$, $x$    'newer', (select y.link_token from app.proposal y where y.enquiry_id = pr.enquiry_id and y.client_id = pr.client_id and y.id <> pr.id and (y.status = 'accepted' or (y.status = 'sent' and y.expires_at > now())) limit 1),
    'asked', exists (select 1 from app.todo where subject = 'proposal_asked:' || e.id and done_at is null),
    'project', (select$x$);

-- ---------------------------------------------------------------- the door and the grants
select pg_temp.patch_fn('app.door_route(uuid,text,boolean,text,text,jsonb)'::regprocedure, $x$    when 'staff_do:proposal_send' then$x$, $x$    when 'staff_do:proposal_update' then return app.proposal_update(p);
    when 'staff_do:notice_email' then return app.notice_email(p);
    when 'staff_do:proposal_send' then$x$);
do $$ declare f text; begin
  foreach f in array array['quiet_set(jsonb)', 'notice_can_email(app.notice)', 'notice_email(jsonb)', 'proposal_write(jsonb,boolean)', 'proposal_shown(uuid)', 'proposal_update(jsonb)', 'proposal_ask_again(text,text)',
    'project_later_cents(app.project)', 'with_tax(bigint,integer)', 'project_total_cents(app.project)', 'invoice_back_cents(app.invoice)', 'project_begin(uuid)', 'invoice_lower(uuid,bigint)', 'project_credit_todo(uuid)',
    'refund_ask_credit()', 'refund_ask_lock()', 'scope_change_apply(uuid)', 'invoice_seen(uuid)', 'client_owed(uuid,uuid)', 'client_money(app.project)', 'invoice_quotes()'] loop
    execute 'revoke all on function app.' || f || ' from public, anon, authenticated, service_role';
  end loop;
end $$;
grant execute on function app.proposal_ask_again(text, text) to service_role;

update app.schema_marker set version = 103, applied_at = now();
