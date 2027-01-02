-- 0164 Sales tools (platform REQ-158, the ledger's quote-builder-flow, discount-codes, sales-portal-tools, customer-agreement-esign, lead-routing-waves).
-- 1. The client's page of a proposal before it is sent. 2. Discount codes, and a value for the prize code of the game. 3. Sales: the pay link
-- of an open invoice and one reminder. 4. A statement of work signed another way. 5. A new lead offered to one person after another.
-- Nothing here switches itself on: no code exists and no lead is offered until an Admin says so.
-- locks-ok: proposal, project and lead hold a few thousand rows at most; every new column is empty or has a constant default
-- Test: db/tests/66_sales_tools.sql
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void
language plpgsql as $$
declare
  d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then
    raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120);
  end if;
  execute replace(d, p_old, p_new);
end $$;

-- ================================================================ 1. see the proposal as the client will
-- a draft has no client account yet: the name comes from the lead, as app.proposal_send makes the account from it
select pg_temp.patch_fn('app.sow_fields_sent(uuid)'::regprocedure, $o$from pr, dep, app.enquiry e, app.client c where e.id = pr.enquiry_id and c.id = pr.client_id$o$,
  $n$from pr cross join dep join app.enquiry e on e.id = pr.enquiry_id left join app.lead ld on ld.id = e.lead_id
    left join app.client c on c.id = coalesce(pr.client_id, (select k.id from app.client k where k.email = lower(ld.email)))$n$);
select pg_temp.patch_fn('app.sow_fields_sent(uuid)'::regprocedure, $o$'client_name', c.name, 'client_company', coalesce(nullif(c.company, ''), e.project_name)$o$,
  $n$'client_name', coalesce(c.name, nullif(btrim(ld.name), ''), e.project_name), 'client_company', coalesce(nullif(c.company, ''), e.project_name)$n$);

-- What app.proposal_view gives for the link, before there is a link. It reads only: nothing is sent, counted or opened.
create function app.proposal_preview(p jsonb) returns jsonb language plpgsql stable security definer set search_path to 'app', 'pg_temp' as $$
declare e app.enquiry; pr app.proposal; l app.lead; c app.client; v_was text;
begin
  select * into e from app.enquiry where id = (p ->> 'enquiry_id')::uuid;
  if e.id is null then raise exception 'That enquiry was not found.' using errcode = 'P0002'; end if;
  if not app.enquiry_mine(e) then raise exception 'The person in Sales who holds the enquiry, or an Admin, sees the preview.' using errcode = '42501'; end if;
  select * into pr from app.proposal where enquiry_id = e.id and status in ('draft', 'sent', 'accepted');
  if pr.id is null then return null; end if;
  if pr.status <> 'draft' and pr.token_sha256 is not null then return app.proposal_view(pr.token_sha256) || jsonb_build_object('preview', pr.status); end if;
  select * into l from app.lead where id = e.lead_id;
  select * into c from app.client where email = lower(l.email);
  v_was := pr.status;
  if v_was = 'draft' then pr.status := 'sent'; pr.sent_at := now(); pr.expires_at := now() + make_interval(days => app.setting_int('proposals.valid_days', 7)); end if;
  return app.proposal_row(pr) || jsonb_build_object('number', e.number, 'project_name', e.project_name, 'live', v_was <> 'accepted', 'preview', v_was,   -- accepted with no link of its own: shown from the row
    'client', jsonb_build_object('name', coalesce(c.name, nullif(btrim(l.name), ''), e.project_name)),
    'sow', app.sow_fields(pr.id), 'terms_version', app.setting_text('billing.terms_version'), 'newer', null, 'asked', false, 'project', null);
end $$;

-- ================================================================ 2. discount codes
insert into app.setting (key, value, grp, label, is_public) values
  ('game.code_percent', '0', 'game', 'What a prize code takes off a proposal, in percent', false),
  ('game.code_usd_cents', '0', 'game', 'What a prize code takes off a proposal in USD', false),
  ('game.code_cad_cents', '0', 'game', 'What a prize code takes off a proposal in CAD', false);

create table app.discount_code (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9][A-Z0-9-]{2,23}$'),
  source text not null default 'admin' check (source in ('admin', 'prize')),
  game_play_id uuid unique references app.game_play (id) on delete set null,
  percent_bp integer check (percent_bp between 1 and 9000),
  usd_cents bigint check (usd_cents > 0), cad_cents bigint check (cad_cents > 0),
  min_usd_cents bigint check (min_usd_cents > 0), min_cad_cents bigint check (min_cad_cents > 0),
  ends_at timestamptz,
  max_uses integer check (max_uses > 0), max_per_client integer check (max_per_client > 0),
  note text check (length(note) <= 200),
  created_by uuid references app.staff (id) on delete set null, created_at timestamptz not null default now(),
  stopped_at timestamptz, stopped_by uuid references app.staff (id) on delete set null,
  check ((percent_bp is not null) <> (usd_cents is not null or cad_cents is not null))
);
create index discount_code_created_by on app.discount_code (created_by);
create index discount_code_stopped_by on app.discount_code (stopped_by);
-- one row each time a code is put on a proposal; given back is marked, never removed
create table app.discount_use (
  id uuid primary key default gen_random_uuid(),
  code_id uuid not null references app.discount_code (id),
  proposal_id uuid not null references app.proposal (id) on delete cascade,
  cents bigint not null check (cents > 0), currency text not null check (currency in ('usd', 'cad')),
  applied_at timestamptz not null default now(), applied_by uuid references app.staff (id) on delete set null,   -- null: the client typed it
  by_client boolean not null default false,
  released_at timestamptz, release_why text
);
create unique index discount_use_one on app.discount_use (proposal_id) where released_at is null;
create index discount_use_proposal on app.discount_use (proposal_id);
create index discount_use_code on app.discount_use (code_id, applied_at desc);
create index discount_use_applied_by on app.discount_use (applied_by);
alter table app.discount_code enable row level security;
alter table app.discount_use enable row level security;
revoke all on app.discount_code, app.discount_use from public, anon, authenticated, service_role;
-- the lines keep their price; the discount is a line of its own, and subtotal_cents is what is left, so the deposit, the tax, the
-- statement of work and the balance follow by themselves
alter table app.proposal add column discount_cents bigint not null default 0 check (discount_cents >= 0), add column discount_code text;

create function app.discount_words(d app.discount_code) returns text language sql stable security definer set search_path to 'app', 'pg_temp' as $$
  select case when d.percent_bp is not null then trim_scale(round(d.percent_bp / 100.0, 2)) || '% off'
    else concat_ws(' or ', case when d.usd_cents is not null then app.money_text(d.usd_cents, 'usd') end, case when d.cad_cents is not null then app.money_text(d.cad_cents, 'cad') end) || ' off' end $$;
create function app.discount_day(p timestamptz) returns date language sql immutable security definer set search_path to 'pg_catalog', 'pg_temp' as $$
  select ((p - interval '1 second') at time zone 'America/Toronto')::date $$;
create function app.discount_used(p_code uuid) returns integer language sql stable security definer set search_path to 'app', 'pg_temp' as $$
  select count(*)::integer from app.discount_use where code_id = p_code and released_at is null $$;
create function app.discount_state(d app.discount_code) returns text language sql stable security definer set search_path to 'app', 'pg_temp' as $$
  select case when d.stopped_at is not null then 'stopped' when d.ends_at <= now() then 'ended' when app.discount_used(d.id) >= d.max_uses then 'used' else 'open' end $$;

-- What the code takes off this price, or the refusal in plain words.
create function app.discount_off(d app.discount_code, p_sub bigint, p_currency text) returns bigint language plpgsql stable security definer set search_path to 'app', 'pg_temp' as $$
declare v_off bigint; v_min bigint := case p_currency when 'cad' then d.min_cad_cents else d.min_usd_cents end;
begin
  v_off := case when d.percent_bp is not null then round(p_sub * d.percent_bp / 10000.0)::bigint when p_currency = 'cad' then d.cad_cents else d.usd_cents end;
  if v_off is null then raise exception 'The code % works on proposals in %. This one is in %.', d.code, case p_currency when 'cad' then 'USD' else 'CAD' end, upper(p_currency) using errcode = 'P0001'; end if;
  if p_sub < v_min then raise exception 'The code % is for a project price of % or more, before tax.', d.code, app.money_text(v_min, p_currency) using errcode = 'P0001'; end if;
  if v_off >= p_sub or v_off < 1 then raise exception 'The code % does not fit this price: it would take off all of it, or nothing.', d.code using errcode = 'P0001'; end if;
  return v_off;
end $$;

-- The prize of the game becomes a code that takes money off: once an Admin wrote what a prize code is worth, and only for the prize as it is
-- written now. One proposal, one person, until the end of the day the player was told.
create function app.discount_prize(p_play uuid) returns app.discount_code language plpgsql security definer set search_path to 'app', 'pg_temp' as $$
declare g app.game_play; d app.discount_code; v_pct integer := app.setting_int('game.code_percent', 0); v_usd bigint := app.setting_int('game.code_usd_cents', 0); v_cad bigint := app.setting_int('game.code_cad_cents', 0);
begin
  select * into d from app.discount_code where game_play_id = p_play;
  if d.id is not null then return d; end if;
  select * into g from app.game_play where id = p_play and code is not null;
  if g.id is null or g.prize is distinct from btrim(coalesce(app.setting_text('game.prize'), '')) or greatest(v_pct, v_usd, v_cad) <= 0 then return null; end if;
  insert into app.discount_code (code, source, game_play_id, percent_bp, usd_cents, cad_cents, ends_at, max_uses, max_per_client)
  values (g.code, 'prize', g.id, case when v_pct > 0 then v_pct * 100 end, case when v_pct <= 0 then nullif(greatest(v_usd, 0), 0) end, case when v_pct <= 0 then nullif(greatest(v_cad, 0), 0) end,
    (((g.valid_until at time zone 'America/Toronto')::date + 1)::timestamp at time zone 'America/Toronto'), 1, 1)
  on conflict (code) do nothing returning * into d;
  return d;
end $$;

-- Lines minus the code: the one place that writes a proposal's price outside app.proposal_write.
create function app.proposal_price(p_id uuid, p_off bigint, p_code text) returns void language sql security definer set search_path to 'app', 'pg_temp' as $$
  update app.proposal pr set discount_cents = p_off, discount_code = p_code, subtotal_cents = x.s - p_off, tax_cents = app.with_tax(x.s - p_off, pr.tax_bp) - (x.s - p_off), total_cents = app.with_tax(x.s - p_off, pr.tax_bp), updated_at = now()
    from (select coalesce(sum(amount_cents), 0)::bigint s from app.proposal_line where proposal_id = p_id) x where pr.id = p_id $$;

-- Puts a code on a proposal. p_by null: the client typed it.
create function app.discount_apply(p_id uuid, p_code text, p_by uuid) returns app.discount_code language plpgsql security definer set search_path to 'app', 'pg_temp' as $$
declare pr app.proposal; d app.discount_code; g app.game_play; v_code text := upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g')); v_email text; v_off bigint; v_admin boolean := p_by is not null and app.my_role() = 'admin';
begin
  if v_code = '' then raise exception 'Type the code first.' using errcode = 'P0001'; end if;
  select * into pr from app.proposal where id = p_id for update;
  if exists (select 1 from app.discount_use where proposal_id = pr.id and released_at is null) then
    raise exception 'This proposal already has the code %. One proposal takes one code.', pr.discount_code using errcode = 'P0001'; end if;
  select lower(btrim(l.email)) into v_email from app.enquiry e join app.lead l on l.id = e.lead_id where e.id = pr.enquiry_id;
  select * into g from app.game_play where code = v_code order by claimed_at desc limit 1;
  if g.id is not null then
    if g.valid_until is not null and ((g.valid_until at time zone 'America/Toronto')::date + 1)::timestamp at time zone 'America/Toronto' <= now() then
      raise exception 'The code % ended on %.', v_code, to_char(g.valid_until at time zone 'America/Toronto', 'FMMonth FMDD, YYYY') using errcode = 'P0001'; end if;
    d := app.discount_prize(g.id);
    if d.id is null and not exists (select 1 from app.discount_code where code = v_code) then
      raise exception '%', case when p_by is null then 'The code ' || v_code || ' is right, but we set its value by hand. Reply to our email and we put it on your proposal.'
        else 'The prize code ' || v_code || ' has no value yet. An Admin writes it in Settings, Prize game.' end using errcode = 'P0001'; end if;
    -- a prize belongs to who won it; an Admin may put it on for a person who writes from another address
    if not v_admin and v_email is distinct from (select lower(btrim(l.email)) from app.lead l where l.id = g.lead_id) then
      raise exception 'The code % was won with another email address. Ask us to put it on.', v_code using errcode = 'P0001'; end if;
  end if;
  -- two people with the last use of a code: the second waits here and is refused
  select * into d from app.discount_code where code = v_code for update;
  if d.id is null then raise exception 'We do not know the code %. Check the letters and try again.', left(v_code, 30) using errcode = 'P0001'; end if;
  if d.stopped_at is not null then raise exception 'The code % is not in use any more.', d.code using errcode = 'P0001'; end if;
  if d.ends_at <= now() then raise exception 'The code % ended on %.', d.code, to_char(app.discount_day(d.ends_at), 'FMMonth FMDD, YYYY') using errcode = 'P0001'; end if;
  if app.discount_used(d.id) >= d.max_uses then raise exception '%', case when d.max_uses = 1 then 'The code ' || d.code || ' was already used.' else 'The code ' || d.code || ' was used as often as it can be.' end using errcode = 'P0001'; end if;
  if (select count(*) from app.discount_use u join app.proposal x on x.id = u.proposal_id join app.enquiry e on e.id = x.enquiry_id join app.lead l on l.id = e.lead_id
       where u.code_id = d.id and u.released_at is null and lower(btrim(l.email)) = v_email) >= d.max_per_client then
    raise exception 'The code % was already used %.', d.code, case when p_by is null then 'on a proposal of yours' else 'by this client' end using errcode = 'P0001'; end if;
  v_off := app.discount_off(d, (select coalesce(sum(amount_cents), 0)::bigint from app.proposal_line where proposal_id = pr.id), pr.currency);
  insert into app.discount_use (code_id, proposal_id, cents, currency, applied_by, by_client) values (d.id, pr.id, v_off, pr.currency, p_by, p_by is null);
  perform app.proposal_price(pr.id, v_off, d.code);
  insert into app.audit_log (actor, action, subject, detail) values (coalesce(p_by::text, 'client'), 'discount_applied', pr.id::text, jsonb_build_object('code', d.code, 'cents', v_off, 'currency', pr.currency));
  perform app.live_bump(array['proposals']);
  return d;
end $$;

-- A proposal written again keeps its code: the amount follows the new lines, and a code that no longer fits is named.
create function app.discount_again(p_id uuid, p_sub bigint, p_currency text) returns bigint language plpgsql security definer set search_path to 'app', 'pg_temp' as $$
declare u app.discount_use; d app.discount_code; v_off bigint;
begin
  select * into u from app.discount_use where proposal_id = p_id and released_at is null for update;
  if u.id is null then return 0; end if;
  select * into d from app.discount_code where id = u.code_id;
  begin v_off := app.discount_off(d, p_sub, p_currency);
  exception when raise_exception then raise exception '% Take the code off first, or change the price.', sqlerrm using errcode = 'P0001'; end;
  update app.discount_use set cents = v_off, currency = p_currency where id = u.id;
  return v_off;
end $$;
select pg_temp.patch_fn('app.proposal_write(jsonb, boolean)'::regprocedure, 'v_old jsonb; k jsonb;', 'v_old jsonb; k jsonb; v_disc bigint;');
select pg_temp.patch_fn('app.proposal_write(jsonb, boolean)'::regprocedure, $o$raise exception 'That total is too large. Check the amounts.' using errcode = 'P0001'; end if;$o$,
  $n$raise exception 'That total is too large. Check the amounts.' using errcode = 'P0001'; end if;
  v_disc := app.discount_again(pr.id, v_sub, v_cur);
  v_sub := v_sub - v_disc;$n$);
select pg_temp.patch_fn('app.proposal_write(jsonb, boolean)'::regprocedure, 'subtotal_cents = v_sub, tax_bp', 'discount_cents = v_disc, subtotal_cents = v_sub, tax_bp');
-- how much Sales may take off alone is measured against the lines, not against what a code left of them
select pg_temp.patch_fn('app.proposal_update(jsonb)'::regprocedure, 'v_low + (select subtotal_cents from', 'v_low + (select subtotal_cents + discount_cents from');
select pg_temp.patch_fn('app.proposal_shown(uuid)'::regprocedure, $o$'total_cents', pr.total_cents,$o$, $n$'total_cents', pr.total_cents, 'discount_cents', pr.discount_cents,$n$);
select pg_temp.patch_fn('app.sow_fields_sent(uuid)'::regprocedure, $o$from app.proposal_line l where l.proposal_id = pr.id),$o$,
  $n$from app.proposal_line l where l.proposal_id = pr.id) || case when pr.discount_cents > 0 then E'\n- Discount, code ' || pr.discount_code || ': minus ' || app.money_text(pr.discount_cents, pr.currency) else '' end,$n$);
-- a reopened proposal starts without a code: the first one was given back when it closed
select pg_temp.patch_fn('app.proposal_reopen(jsonb)'::regprocedure, $o$select v_id, title, week, sort from app.proposal_milestone where proposal_id = pr.id;$o$,
  $n$select v_id, title, week, sort from app.proposal_milestone where proposal_id = pr.id;
  if pr.discount_cents > 0 then perform app.proposal_price(v_id, 0, null); end if;$n$);

-- A proposal or a project that ended gives its code back.
create function app.discount_release_t() returns trigger language plpgsql security definer set search_path to 'app', 'pg_temp' as $$
declare v_id uuid := case tg_table_name when 'project' then (to_jsonb(new) ->> 'proposal_id')::uuid else new.id end;
begin
  update app.discount_use set released_at = now(), release_why = case tg_table_name when 'project' then 'The project was cancelled' else 'The proposal is ' || new.status end where proposal_id = v_id and released_at is null;
  return null;
end $$;
create trigger proposal_discount_back after update of status on app.proposal for each row when (new.status in ('withdrawn', 'expired') and old.status is distinct from new.status) execute function app.discount_release_t();
create trigger project_discount_back after update of status on app.project for each row when (new.status = 'cancelled' and old.status is distinct from new.status) execute function app.discount_release_t();

-- Sales puts a code on a draft or a sent proposal, or takes it off. On a sent one the same link shows the new total.
create function app.proposal_code(p jsonb) returns jsonb language plpgsql security definer set search_path to 'app', 'pg_temp' as $$
declare pr app.proposal; e app.enquiry; d app.discount_code; v_tell boolean := coalesce((nullif(p ->> 'tell', ''))::boolean, true); v_was jsonb; v_msg text;
begin
  select * into e from app.enquiry where id = (select enquiry_id from app.proposal where id = (p ->> 'id')::uuid) for update;
  select * into pr from app.proposal where id = (p ->> 'id')::uuid for update;
  if pr.id is null then raise exception 'That proposal was not found.' using errcode = 'P0001'; end if;
  perform app.proposal_may_edit(e, pr);
  if pr.status <> 'draft' and not (pr.status = 'sent' and pr.expires_at > now()) then raise exception 'This proposal is not open any more, so its price stays.' using errcode = 'P0001'; end if;
  v_was := app.proposal_shown(pr.id);
  if p ->> 'do' = 'off' then
    update app.discount_use set released_at = now(), release_why = 'Taken off by staff' where proposal_id = pr.id and released_at is null;
    if not found then raise exception 'There is no code on this proposal.' using errcode = 'P0001'; end if;
    perform app.proposal_price(pr.id, 0, null);
    insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'discount_removed', pr.id::text, jsonb_build_object('code', pr.discount_code));
    v_msg := 'The code ' || pr.discount_code || ' is off this proposal.';
  else
    d := app.discount_apply(pr.id, p ->> 'code', app.me());
    v_msg := 'The code ' || d.code || ' takes ' || app.money_text((select discount_cents from app.proposal where id = pr.id), pr.currency) || ' off.';
  end if;
  if pr.status = 'sent' then
    update app.proposal set version = version + 1, told_cents = case when v_tell then total_cents else coalesce(told_cents, pr.total_cents) end where id = pr.id;
    perform app.quiet_set(p);
    perform app.notify('proposal_updated', 'client', pr.client_id, null, pr.id, jsonb_build_object('version', pr.version + 1, 'was_cents', coalesce(pr.told_cents, pr.total_cents), 'was_currency', pr.currency, 'message', v_msg), false, 'proposal_updated|' || pr.id || '|' || (pr.version + 1));
    perform app.quiet_set('{}');
    insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'proposal_update', pr.id::text, jsonb_build_object('version', pr.version + 1, 'emailed', v_tell, 'before', v_was));
  end if;
  perform app.note_activity('proposal_changed', v_msg || ' ' || e.number, '/staff/proposals/' || e.id, app.me()::text, 'proposal', pr.id::text);
  perform app.live_bump(array['proposals', 'enquiries']);
  return jsonb_build_object('ok', true, 'note', v_msg);
end $$;

-- The client types a code on the proposal, before accepting it. The link is the key.
create function app.proposal_code_apply(p_token_sha256 text, p_code text, p_rate_key text) returns jsonb language plpgsql security definer set search_path to 'app', 'pg_temp' as $$
declare pr app.proposal; d app.discount_code; v_number text;
begin
  if not app.rate_check('proposal_code:' || coalesce(p_rate_key, 'none'), 10, '1 hour') then return jsonb_build_object('ok', false, 'message', 'That is a lot of tries in a short time. Wait an hour and try again.'); end if;
  select * into pr from app.proposal where token_sha256 = p_token_sha256 and length(p_token_sha256) = 64 for update;
  if pr.id is null then return jsonb_build_object('ok', false, 'message', 'This proposal link is not valid.'); end if;
  if pr.status <> 'sent' or pr.expires_at <= now() then return jsonb_build_object('ok', false, 'message', 'A code goes on before you accept the proposal. This one is not open any more.'); end if;
  -- a refusal is an answer, not an error: the count of tries stays
  begin d := app.discount_apply(pr.id, left(p_code, 60), null);
  exception when raise_exception then return jsonb_build_object('ok', false, 'message', sqlerrm); end;
  update app.proposal set version = version + 1, told_cents = total_cents where id = pr.id returning * into pr;
  select number into v_number from app.enquiry where id = pr.enquiry_id;
  perform app.note_activity('proposal_changed', 'The client used the code ' || d.code || ' on ' || v_number, '/staff/proposals/' || pr.enquiry_id, 'client', 'proposal', pr.id::text);
  perform app.live_bump(array['proposals', 'activity']);
  return jsonb_build_object('ok', true, 'message', 'The code ' || d.code || ' takes ' || app.money_text(pr.discount_cents, pr.currency) || ' off. The new total is ' || app.money_text(pr.total_cents, pr.currency) || '.');
end $$;

create function app.cents_typed(p text) returns bigint language plpgsql immutable security definer set search_path to 'pg_catalog', 'pg_temp' as $$
begin
  return round(nullif(replace(btrim(coalesce(p, '')), ',', ''), '')::numeric * 100)::bigint;
exception when others then raise exception 'Write the amounts as numbers, for example 250 or 250.50.' using errcode = 'P0001';
end $$;
-- An Admin makes a code. What it takes off never changes later: stop it and make a new one.
create function app.discount_code_make(p jsonb) returns jsonb language plpgsql security definer set search_path to 'app', 'pg_temp' as $$
declare v_code text := upper(regexp_replace(coalesce(p ->> 'code', ''), '\s', '', 'g')); v_pct numeric; v_usd bigint := app.cents_typed(p ->> 'usd'); v_cad bigint := app.cents_typed(p ->> 'cad'); v_min_usd bigint := app.cents_typed(p ->> 'min_usd'); v_min_cad bigint := app.cents_typed(p ->> 'min_cad');
  v_day date; v_max integer; v_each integer; d app.discount_code;
begin
  perform app.need_role('admin');
  if v_code !~ '^[A-Z0-9][A-Z0-9-]{2,23}$' then raise exception 'A code is 3 to 24 letters, digits or dashes, for example LAUNCH10.' using errcode = 'P0001'; end if;
  if exists (select 1 from app.discount_code where code = v_code) or exists (select 1 from app.game_play where code = v_code) then raise exception 'The code % was used before. Pick another one, so the record stays clear.', v_code using errcode = 'P0001'; end if;
  v_pct := app.cents_typed(p ->> 'percent');
  if v_pct is null and v_usd is null and v_cad is null then raise exception 'Write what the code takes off: a percent, or an amount in USD, CAD or both.' using errcode = 'P0001'; end if;
  if v_pct is not null and (v_usd is not null or v_cad is not null) then raise exception 'A code takes off a percent or an amount, not both.' using errcode = 'P0001'; end if;
  if v_pct is not null and (v_pct < 1 or v_pct > 9000) then raise exception 'The percent is above 0 and at most 90.' using errcode = 'P0001'; end if;
  if least(v_usd, v_cad, v_min_usd, v_min_cad) <= 0 then raise exception 'Every amount is above zero. Leave it empty when there is none.' using errcode = 'P0001'; end if;
  begin v_day := nullif(p ->> 'last_day', '')::date; v_max := nullif(btrim(p ->> 'max_uses'), '')::integer; v_each := nullif(btrim(p ->> 'max_per_client'), '')::integer;
  exception when others then raise exception 'Check the last day and the two limits: a date and whole numbers.' using errcode = 'P0001'; end;
  if v_day < (now() at time zone 'America/Toronto')::date then raise exception 'The last day has passed already.' using errcode = 'P0001'; end if;
  if least(v_max, v_each) < 1 then raise exception 'A limit is 1 or more. Leave it empty for no limit.' using errcode = 'P0001'; end if;
  insert into app.discount_code (code, percent_bp, usd_cents, cad_cents, min_usd_cents, min_cad_cents, ends_at, max_uses, max_per_client, note, created_by)
  values (v_code, v_pct::integer, v_usd, v_cad, v_min_usd, v_min_cad, (v_day + 1)::timestamp at time zone 'America/Toronto', v_max, v_each, nullif(btrim(left(p ->> 'note', 200)), ''), app.me()) returning * into d;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'discount_code_make', d.code, to_jsonb(d) - 'id' - 'created_by' - 'game_play_id');
  return jsonb_build_object('ok', true, 'note', 'The code ' || d.code || ' works from now: ' || app.discount_words(d) || '.');
end $$;
-- Stop a code, or let it work again. A proposal that has it already keeps it.
create function app.discount_code_stop(p jsonb) returns jsonb language plpgsql security definer set search_path to 'app', 'pg_temp' as $$
declare d app.discount_code; v_stop boolean := coalesce((p ->> 'stop')::boolean, true);
begin
  perform app.need_role('admin');
  update app.discount_code set stopped_at = case when v_stop then coalesce(stopped_at, now()) end, stopped_by = case when v_stop then app.me() end where id = (p ->> 'id')::uuid returning * into d;
  if d.id is null then raise exception 'That code was not found.' using errcode = 'P0001'; end if;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, case when v_stop then 'discount_code_stop' else 'discount_code_again' end, d.code, '{}');
  return jsonb_build_object('ok', true, 'note', case when v_stop then 'The code ' || d.code || ' is stopped. Proposals that have it keep it.' else 'The code ' || d.code || ' works again.' end);
end $$;

-- Every code with its state and where it was used, and the prizes that still wait for a value.
create function app.discount_codes(p jsonb) returns jsonb language plpgsql stable security definer set search_path to 'app', 'pg_temp' as $$
begin
  perform app.need_role('admin', 'sales');
  return jsonb_build_object(
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'code', d.code, 'source', d.source, 'words', app.discount_words(d), 'state', app.discount_state(d), 'last_day', app.discount_day(d.ends_at),
        'used', app.discount_used(d.id), 'max_uses', d.max_uses, 'max_per_client', d.max_per_client, 'min_usd_cents', d.min_usd_cents, 'min_cad_cents', d.min_cad_cents, 'note', d.note, 'created_at', d.created_at,
        'by', (select name from app.staff where id = d.created_by), 'lead_id', (select app._lead_open(g.lead_id) from app.game_play g where g.id = d.game_play_id),
        'uses', (select coalesce(jsonb_agg(jsonb_build_object('enquiry_id', e.id, 'number', e.number, 'project_name', e.project_name, 'cents', u.cents, 'currency', u.currency, 'at', u.applied_at, 'by_client', u.by_client,
            'by', (select name from app.staff where id = u.applied_by), 'released_at', u.released_at, 'why', u.release_why) order by u.applied_at desc), '[]')
          from app.discount_use u join app.proposal pr on pr.id = u.proposal_id join app.enquiry e on e.id = pr.enquiry_id where u.code_id = d.id)) order by (app.discount_state(d) = 'open') desc, d.created_at desc), '[]')
      from (select * from app.discount_code order by created_at desc limit 200) d),
    'waiting', (select count(*) from app.game_play g where g.code is not null and g.valid_until > now() and not exists (select 1 from app.discount_code d where d.game_play_id = g.id)),
    'prize', jsonb_build_object('on', app.setting('game.on') = 'true'::jsonb, 'prize', nullif(btrim(coalesce(app.setting_text('game.prize'), '')), ''), 'percent', app.setting_int('game.code_percent', 0), 'usd_cents', app.setting_int('game.code_usd_cents', 0), 'cad_cents', app.setting_int('game.code_cad_cents', 0)));
end $$;
-- What the client reads in the account: the prizes won with this address and the codes used on their proposals.
create function app.client_codes(p_client uuid) returns jsonb language sql stable security definer set search_path to 'app', 'pg_temp' as $$
  with c as (select lower(btrim(email)) as email from app.client where id = p_client),
  x as (
    select g.code, coalesce(app.discount_words(d), g.prize) as words, coalesce(app.discount_day(d.ends_at), (g.valid_until at time zone 'America/Toronto')::date) as last_day,
           case when d.id is not null then app.discount_state(d) when ((g.valid_until at time zone 'America/Toronto')::date + 1)::timestamp at time zone 'America/Toronto' <= now() then 'ended' else 'open' end as state,
           (select jsonb_build_object('project_name', e.project_name, 'cents', u.cents, 'currency', u.currency) from app.discount_use u join app.proposal pr on pr.id = u.proposal_id join app.enquiry e on e.id = pr.enquiry_id where u.code_id = d.id and u.released_at is null limit 1) as used, g.claimed_at as at
      from c join app.lead l on lower(btrim(l.email)) = c.email join app.game_play g on g.lead_id = l.id and g.code is not null left join app.discount_code d on d.game_play_id = g.id
    union all
    select d.code, app.discount_words(d), app.discount_day(d.ends_at), 'used', jsonb_build_object('project_name', e.project_name, 'cents', u.cents, 'currency', u.currency), u.applied_at
      from app.discount_use u join app.proposal pr on pr.id = u.proposal_id join app.enquiry e on e.id = pr.enquiry_id join app.discount_code d on d.id = u.code_id where pr.client_id = p_client and u.released_at is null and d.source = 'admin')
  select coalesce(jsonb_agg(to_jsonb(x) - 'at' order by x.at desc), '[]') from x $$;
select pg_temp.patch_fn('app.client_home(uuid)'::regprocedure, $o$'owed', app.client_owed(p_client),$o$, $n$'owed', app.client_owed(p_client), 'codes', app.client_codes(p_client),$n$);
select pg_temp.patch_fn('app.client_project(uuid, uuid)'::regprocedure, $o$'subtotal_cents', pr.subtotal_cents,$o$, $n$'discount_cents', pr.discount_cents, 'discount_code', pr.discount_code, 'subtotal_cents', pr.subtotal_cents,$n$);
-- the winner's email names what the code is worth; a code that is used is not reminded
select pg_temp.patch_fn('app.game_claim(jsonb, text)'::regprocedure, $o$valid_until = now() + make_interval(days => v_days) where id = g.id;$o$, $n$valid_until = now() + make_interval(days => v_days) where id = g.id;
  perform app.discount_prize(g.id);$n$);
select pg_temp.patch_fn('app.game_claim(jsonb, text)'::regprocedure, $o$jsonb_build_object('prize', g.prize, 'code', v_code, 'valid_until', now() + make_interval(days => v_days)), 'game_code|'$o$,
  $n$jsonb_strip_nulls(jsonb_build_object('prize', g.prize, 'code', v_code, 'worth', (select app.discount_words(d) from app.discount_code d where d.game_play_id = g.id), 'valid_until', now() + make_interval(days => v_days))), 'game_code|'$n$);
select pg_temp.patch_fn('app.offers_run(timestamp with time zone)'::regprocedure, $o$if not app.greeting_may(r.email) or exists (select 1 from app.lead n$o$,
  $n$if not app.greeting_may(r.email) or exists (select 1 from app.discount_code d where d.game_play_id = r.id and app.discount_state(d) <> 'open') or exists (select 1 from app.lead n$n$);
select pg_temp.patch_fn('app.admin_setting_set(jsonb)'::regprocedure, $o$  if p ->> 'key' = 'game.prize' and$o$, $n$  if p ->> 'key' = 'game.code_percent' and (p ->> 'value')::numeric not between 0 and 90 then raise exception 'The percent is from 0 to 90.'; end if;
  if p ->> 'key' in ('game.code_usd_cents', 'game.code_cad_cents') and (p ->> 'value')::numeric not between 0 and 100000000 then raise exception 'Write an amount from 0 to 1,000,000.'; end if;
  if p ->> 'key' in ('leads.wave_minutes', 'leads.wave_people') and (p ->> 'value')::numeric not between 1 and 240 then raise exception 'Write a number from 1 to 240.'; end if;
  if p ->> 'key' = 'game.prize' and$n$);

-- ================================================================ 3. Sales: the pay link and one reminder
insert into app.setting (key, value, grp, label, is_public) values ('billing.reminders_per_person', '20', 'billing', 'Most payment reminders one person sends in a day', false);
insert into app.notice_topic (code, audience, topic, label, locked) values ('payment_reminder', 'client', 'payments', 'A reminder about an invoice', true);
-- who reminded whom, and when: the limits are counted from it
create table app.invoice_reminder (
  id uuid primary key default gen_random_uuid(), at timestamptz not null default now(),
  invoice_id uuid not null references app.invoice (id), client_id uuid not null references app.client (id), staff_id uuid references app.staff (id) on delete set null
);
create index invoice_reminder_invoice on app.invoice_reminder (invoice_id, at desc);
create index invoice_reminder_client on app.invoice_reminder (client_id, at desc);
create index invoice_reminder_staff on app.invoice_reminder (staff_id, at desc);
-- the client refuses to pay, or disputes the invoice: no reminder goes out, by hand or by itself, until Finance or an Admin ends it
create table app.invoice_stop (
  id uuid primary key default gen_random_uuid(), at timestamptz not null default now(),
  invoice_id uuid not null references app.invoice (id), kind text not null check (kind in ('refused', 'disputed')), why text not null check (length(btrim(why)) between 3 and 300),
  by_staff uuid references app.staff (id) on delete set null, ended_at timestamptz, ended_by uuid references app.staff (id) on delete set null, end_why text
);
create unique index invoice_stop_one on app.invoice_stop (invoice_id) where ended_at is null;
create index invoice_stop_invoice on app.invoice_stop (invoice_id);
create index invoice_stop_by on app.invoice_stop (by_staff);
create index invoice_stop_ended_by on app.invoice_stop (ended_by);
alter table app.invoice_reminder enable row level security;
alter table app.invoice_stop enable row level security;
revoke all on app.invoice_reminder, app.invoice_stop from public, anon, authenticated, service_role;

-- The invoice, when this person may collect on it: Finance and Admins on every project, Sales on their own.
create function app.invoice_to_collect(p_id uuid) returns app.invoice language plpgsql security definer set search_path to 'app', 'pg_temp' as $$
declare i app.invoice; pj app.project;
begin
  select * into i from app.invoice where id = p_id for update;
  if i.id is null then raise exception 'That invoice was not found.' using errcode = 'P0001'; end if;
  select * into pj from app.project where id = i.project_id;
  if app.my_role() not in ('admin', 'finance') and not (app.my_role() = 'sales' and pj.sales_id is not distinct from app.me()) then
    raise exception 'Only the person in Sales whose project this is, Finance or an Admin can do this.' using errcode = '42501'; end if;
  if i.status <> 'open' or i.total_cents <= i.paid_cents or pj.status = 'cancelled' then raise exception 'Nothing is due on this invoice any more.' using errcode = 'P0001'; end if;
  if i.kind = 'deposit' and pj.signed_at is null then raise exception 'The client signs the statement of work first, then pays the deposit.' using errcode = 'P0001'; end if;
  return i;
end $$;
create function app.invoice_link(p jsonb) returns jsonb language plpgsql security definer set search_path to 'app', 'pg_temp' as $$
declare i app.invoice;
begin
  i := app.invoice_to_collect((p ->> 'invoice_id')::uuid);
  if not app.rate_check('pay_link_by:' || app.me(), 40, '1 day') then raise exception 'You made 40 pay links today. Try again tomorrow.' using errcode = 'P0001'; end if;
  perform app.crypto_pay_begin(jsonb_build_object('invoice_id', i.id, 'client_id', i.client_id, 'token_sha256', p ->> 'token_sha256'));
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'pay_link_made', i.number, '{}');
  return jsonb_build_object('ok', true, 'days', app.setting_int('crypto.link_days', 30));
end $$;
-- One reminder by hand. The day and the hour are Toronto's.
create function app.invoice_remind(p jsonb, p_at timestamptz default now()) returns jsonb language plpgsql security definer set search_path to 'app', 'pg_temp' as $$
declare i app.invoice; c app.client; v_day timestamptz := date_trunc('day', p_at at time zone 'America/Toronto') at time zone 'America/Toronto'; v_max integer := app.setting_int('billing.reminders_per_person', 20); v_stop text;
begin
  i := app.invoice_to_collect((p ->> 'invoice_id')::uuid);
  select * into c from app.client where id = i.client_id for update;   -- two people at the same moment: the second is refused below
  select kind into v_stop from app.invoice_stop where invoice_id = i.id and ended_at is null;
  if v_stop is not null then raise exception '%', case v_stop when 'refused' then 'The client said they will not pay this invoice. Talk to Finance: no reminder goes out.' else 'The client disputes this invoice. Talk to Finance: no reminder goes out.' end using errcode = 'P0001'; end if;
  if app.invoice_seen(i.id) is not null then raise exception 'A payment for this invoice is on its way. Wait until it is confirmed.' using errcode = 'P0001'; end if;
  if not app._client_hours(p_at) then raise exception 'Reminders go out between 9:00 and 19:00, Toronto time. Try again then.' using errcode = 'P0001'; end if;
  if c.closed_at is not null or not app.email_may_send(c.email, 'transactional') then raise exception 'Email to this client does not arrive. Ask them for another address first.' using errcode = 'P0001'; end if;
  if exists (select 1 from app.notice n where n.code = 'invoice_ready' and n.client_id = i.client_id and n.vars ->> 'invoice_id' = i.id::text and n.quiet and n.dedupe not like '%|emailed later') then
    raise exception 'The client was not told about this invoice yet. Finance emails it first, on the page of the invoice.' using errcode = 'P0001'; end if;
  if exists (select 1 from app.invoice_reminder where client_id = c.id and at >= v_day) or exists (select 1 from app.invoice where client_id = c.id and chased_at >= v_day) then
    raise exception 'This client already got a reminder today. One a day is the most.' using errcode = 'P0001'; end if;
  if (select count(*) from app.invoice_reminder where staff_id = app.me() and at >= v_day) >= v_max then raise exception 'You sent % reminders today, the most in one day.', v_max using errcode = 'P0001'; end if;
  insert into app.invoice_reminder (at, invoice_id, client_id, staff_id) values (p_at, i.id, c.id, app.me());
  -- it counts as one of the reminders that go out by themselves, so the client is not written to twice
  update app.invoice set chased_at = p_at, chase_count = chase_count + 1 where id = i.id;
  perform app.notify('payment_reminder', 'client', c.id, i.project_id, null, jsonb_build_object('invoice_id', i.id, 'invoice', i.number, 'label', i.label, 'amount_cents', i.total_cents - i.paid_cents, 'due_on', i.due_on,
    'overdue', i.due_on < (p_at at time zone 'America/Toronto')::date), false, 'payment_reminder|' || i.id || '|' || (v_day at time zone 'America/Toronto')::date);
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'payment_reminder', i.number, '{}');
  perform app.note_activity('payment_reminder', 'Reminder sent for invoice ' || i.number, app.invoice_url(i), app.me()::text, case when i.project_id is null then 'invoice' else 'project' end, coalesce(i.project_id, i.id)::text);
  perform app.live_bump(array['projects']);
  return jsonb_build_object('ok', true, 'note', 'Reminder sent for invoice ' || i.number || '.');
end $$;
-- The client refuses or disputes: reminders stop. Who may collect says so; only Finance or an Admin ends it.
create function app.invoice_stop_set(p jsonb) returns jsonb language plpgsql security definer set search_path to 'app', 'pg_temp' as $$
declare i app.invoice; v_why text := btrim(left(coalesce(p ->> 'why', ''), 300)); v_kind text := p ->> 'kind'; v_note text;
begin
  i := app.invoice_to_collect((p ->> 'invoice_id')::uuid);
  if length(v_why) < 3 then raise exception 'Write what the client said, or what changed.' using errcode = 'P0001'; end if;
  if v_kind = 'end' then
    perform app.money_role();
    update app.invoice_stop set ended_at = now(), ended_by = app.me(), end_why = v_why where invoice_id = i.id and ended_at is null;
    if not found then raise exception 'Reminders for this invoice are not stopped.' using errcode = 'P0001'; end if;
    perform app.todo_done('invoice_stop:' || i.id);
    v_note := 'Reminders for invoice ' || i.number || ' may go out again.';
  else
    if v_kind is null or v_kind not in ('refused', 'disputed') then raise exception 'Pick what happened: the client refuses to pay, or disputes the invoice.' using errcode = 'P0001'; end if;
    if exists (select 1 from app.invoice_stop where invoice_id = i.id and ended_at is null) then raise exception 'Reminders for this invoice are stopped already.' using errcode = 'P0001'; end if;
    insert into app.invoice_stop (invoice_id, kind, why, by_staff) values (i.id, v_kind, v_why, app.me());
    perform app.todo_open('invoice_stop:' || i.id, 'invoice', case v_kind when 'refused' then 'A client refuses to pay ' else 'A client disputes ' end || i.number, 'finance', app.invoice_url(i), 1, v_why);
    v_note := 'No reminder goes out for invoice ' || i.number || ' any more. Finance has a To do.';
  end if;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'invoice_stop', i.number, jsonb_build_object('kind', v_kind, 'why', v_why));
  perform app.note_activity('invoice_stop', v_note, app.invoice_url(i), app.me()::text, case when i.project_id is null then 'invoice' else 'project' end, coalesce(i.project_id, i.id)::text);
  perform app.live_bump(array['projects', 'todos']);
  return jsonb_build_object('ok', true, 'note', v_note);
end $$;
select pg_temp.patch_fn('app.invoices_desk(jsonb)'::regprocedure, $o$'takes', app.invoice_takes_money(i),$o$, $n$'takes', app.invoice_takes_money(i),
        'stop', (select jsonb_build_object('kind', s.kind, 'why', s.why, 'at', s.at, 'by', (select name from app.staff where id = s.by_staff)) from app.invoice_stop s where s.invoice_id = i.id and s.ended_at is null),$n$);
-- an invoice that is paid, void or cancelled needs no such To do any more
create function app.invoice_stop_over_t() returns trigger language plpgsql security definer set search_path to 'app', 'pg_temp' as $$
begin
  update app.invoice_stop set ended_at = now(), end_why = 'The invoice is ' || new.status where invoice_id = new.id and ended_at is null;
  if found then perform app.todo_done('invoice_stop:' || new.id); end if;
  return null;
end $$;
create trigger invoice_stop_over after update of status on app.invoice for each row when (new.status <> 'open' and old.status = 'open') execute function app.invoice_stop_over_t();
select pg_temp.patch_fn('app.r2_jobs()'::regprocedure, $o$             and (chased_at is null or chased_at <=$o$, $n$             and not exists (select 1 from app.invoice_stop st where st.invoice_id = invoice.id and st.ended_at is null)
             and (chased_at is null or chased_at <=$n$);

-- ================================================================ 4. a statement of work signed another way
alter table app.project add column signed_outside_on date, add column signed_outside_why text check (length(signed_outside_why) <= 500), add column signed_outside_by uuid references app.staff (id) on delete set null,
  add column signed_outside_doc uuid references app.document (id);
create index project_signed_outside_by on app.project (signed_outside_by);
create index project_signed_outside_doc on app.project (signed_outside_doc);
-- An Admin has the signed copy on paper or from another service: the project counts as signed from that day.
create function app.sow_signed_outside(p jsonb) returns jsonb language plpgsql security definer set search_path to 'app', 'pg_temp' as $$
declare pr app.proposal; pj app.project; v_day date; v_why text := btrim(left(coalesce(p ->> 'why', ''), 500)); v_doc uuid;
begin
  perform app.need_role('admin');
  begin v_day := nullif(p ->> 'signed_on', '')::date; exception when others then v_day := null; end;
  select * into pr from app.proposal where id = (p ->> 'proposal_id')::uuid for update;
  if pr.id is null or pr.status not in ('sent', 'accepted', 'expired') then raise exception 'Only a proposal that is with the client can be marked as signed.' using errcode = 'P0001'; end if;
  if v_day is null then raise exception 'Write the day it was signed.' using errcode = 'P0001'; end if;
  if v_day > (now() at time zone 'America/Toronto')::date then raise exception 'The day it was signed is in the future.' using errcode = 'P0001'; end if;
  if v_day < (pr.created_at at time zone 'America/Toronto')::date then raise exception 'The day it was signed is before the proposal was written.' using errcode = 'P0001'; end if;
  if pr.status <> 'accepted' and v_day > (pr.expires_at at time zone 'America/Toronto')::date then raise exception 'The proposal was over on the day it was signed. Send the client a fresh one.' using errcode = 'P0001'; end if;
  if length(v_why) < 5 then raise exception 'Write why it was signed another way.' using errcode = 'P0001'; end if;
  if coalesce(p ->> 'storage_key', '') !~ '^signed-copies/[0-9a-f-]{36}\.pdf$' or coalesce(p ->> 'sha256', '') !~ '^[0-9a-f]{64}$' or coalesce((p ->> 'bytes')::bigint, 0) not between 1 and 20971520 then
    raise exception 'Add the signed copy as a PDF of up to 20 MB.' using errcode = 'P0001'; end if;
  -- signed while it was open, written down later: it counts from the day on the paper
  if pr.status <> 'accepted' and pr.expires_at <= now() then update app.proposal set status = 'sent', expires_at = now() + interval '1 minute' where id = pr.id; end if;
  if pr.status <> 'accepted' then perform app.proposal_accept(pr.token_sha256, jsonb_build_object('terms', true, 'version', pr.version)); end if;
  select * into pj from app.project where proposal_id = pr.id for update;
  if pj.status = 'cancelled' then raise exception 'This project was cancelled.' using errcode = 'P0001'; end if;
  if pj.signed_at is not null then raise exception 'The statement of work is signed already.' using errcode = 'P0001'; end if;
  insert into app.document (kind, subject, party_id, storage_key, sha256, bytes, content_type, filename)
  values ('signed_sow_other', 'project:' || pj.id, pj.client_id, p ->> 'storage_key', p ->> 'sha256', (p ->> 'bytes')::bigint, 'application/pdf', pj.number || '-signed.pdf') returning id into v_doc;
  -- the link to sign online stops: one agreement is signed once
  update app.sign_request set status = 'void', closed_at = now(), closed_reason = 'signed another way' where subject = 'project:' || pj.id and status = 'open';
  update app.project set signed_at = least(now(), (v_day + time '12:00') at time zone 'America/Toronto'), signed_outside_on = v_day, signed_outside_why = v_why, signed_outside_by = app.me(), signed_outside_doc = v_doc,
    status = case when status = 'accepted' then 'signed' else status end where id = pj.id;
  if not exists (select 1 from app.invoice where project_id = pj.id and kind = 'deposit' and total_cents > 0) then perform app.project_begin(pj.id); end if;
  perform app.notify('sow_signed', 'client', pj.client_id, pj.id, null, jsonb_build_object('outside_on', v_day), false, 'sow_signed|' || pj.id);
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'sow_signed_outside', pj.number, jsonb_build_object('project', pj.id, 'signed_on', v_day, 'why', v_why, 'document', v_doc, 'sha256', p ->> 'sha256'));
  perform app.note_activity('sow_signed', 'Statement of work for ' || pj.number || ' marked as signed another way', '/staff/projects/' || pj.id, app.me()::text, 'project', pj.id::text);
  perform app.live_bump(array['projects', 'proposals']);
  return jsonb_build_object('ok', true, 'project_id', pj.id);
end $$;
create function app.signed_outside(pj app.project, p_staff boolean) returns jsonb language sql stable security definer set search_path to 'app', 'pg_temp' as $$
  select case when pj.signed_outside_on is null then null else jsonb_build_object('on', pj.signed_outside_on, 'document_id', pj.signed_outside_doc) || case when p_staff then jsonb_build_object('why', pj.signed_outside_why, 'by', (select name from app.staff where id = pj.signed_outside_by)) else '{}'::jsonb end end $$;
select pg_temp.patch_fn('app.proposal_view(text)'::regprocedure, $o$'signed', pj.signed_at is not null,$o$, $n$'signed', pj.signed_at is not null, 'signed_outside', app.signed_outside(pj, false),$n$);
select pg_temp.patch_fn('app.proposal_view(text)'::regprocedure, $o$(select q.document_id from app.sign_request q where q.id = pj.sow_request_id)$o$, $n$coalesce(pj.signed_outside_doc, (select q.document_id from app.sign_request q where q.id = pj.sow_request_id))$n$);
select pg_temp.patch_fn('app.client_project(uuid, uuid)'::regprocedure, $o$'signed_at', pj.signed_at,$o$, $n$'signed_at', pj.signed_at, 'signed_outside', app.signed_outside(pj, false),$n$);
select pg_temp.patch_fn('app.project_get(jsonb)'::regprocedure, $o$'signed_at', pj.signed_at,$o$, $n$'signed_at', pj.signed_at, 'signed_outside', app.signed_outside(pj, true), 'proposal_id', pj.proposal_id,
    'may_collect', app.my_role() in ('admin', 'finance') or (app.my_role() = 'sales' and pj.sales_id is not distinct from app.me()),
    'stops', (select coalesce(jsonb_object_agg(s.invoice_id, jsonb_build_object('kind', s.kind, 'why', s.why, 'at', s.at, 'by', (select name from app.staff where id = s.by_staff))), '{}') from app.invoice_stop s join app.invoice i on i.id = s.invoice_id where i.project_id = pj.id and s.ended_at is null),$n$);
select pg_temp.patch_fn('app.document_verify(text)'::regprocedure, $o$q.status = 'signed'))$o$, $n$q.status = 'signed') or exists (select 1 from app.project pj where pj.signed_outside_doc = d.id))$n$);

-- ================================================================ 5. a new lead is offered to one person after another
insert into app.setting (key, value, grp, label, is_public) values
  ('leads.waves_on', 'false', 'leads', 'Offer a new lead to one person at a time', false),
  ('leads.wave_minutes', '10', 'leads', 'Minutes each person has to take it', false),
  ('leads.wave_people', '2', 'leads', 'People it is offered to before everyone', false);
insert into app.alert_rule (rule, label, grp, who, tier, topic, enabled, fixed, hint) values
  ('lead_offered', 'A new lead is offered to you', 'leads', '{sales}', 'urgent', 'leads', true, true, 'Goes to one person at a time, when Settings offer new leads that way. Always on.');
create table app.lead_offer (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references app.lead (id) on delete cascade, staff_id uuid not null references app.staff (id) on delete cascade,
  offered_at timestamptz not null default now(), until timestamptz not null, ended_at timestamptz,
  result text check (result in ('claimed', 'taken', 'timed_out', 'closed')), check ((ended_at is null) = (result is null)), unique (lead_id, staff_id)
);
create unique index lead_offer_one on app.lead_offer (lead_id) where ended_at is null;
create index lead_offer_staff on app.lead_offer (staff_id, offered_at desc);
create index lead_offer_open on app.lead_offer (until) where ended_at is null;
-- the days a person is away: no lead is offered to them
create table app.staff_off (staff_id uuid primary key references app.staff (id) on delete cascade, last_day date not null, set_by uuid references app.staff (id) on delete set null, at timestamptz not null default now());
create index staff_off_set_by on app.staff_off (set_by);
alter table app.lead_offer enable row level security;
alter table app.staff_off enable row level security;
revoke all on app.lead_offer, app.staff_off from public, anon, authenticated, service_role;
alter table app.lead add column waves_done_at timestamptz;   -- the waves are over: everyone in Sales sees it as open

-- Can take a lead now: in Sales, a person, not away, and outside their quiet hours (21:00 to 8:00 when they chose none).
create function app.lead_free(p_staff uuid) returns boolean language sql stable security definer set search_path to 'app', 'pg_temp' as $$
  select exists (select 1 from app.staff s where s.id = p_staff and s.active and s.role = 'sales' and not app._agent_is(s.id)
    and not exists (select 1 from app.staff_off o where o.staff_id = s.id and o.last_day >= (now() at time zone 'America/Toronto')::date)
    and case when exists (select 1 from app.alert_prefs where staff_id = s.id) then app.quiet_now(s.id) is null else extract(hour from now() at time zone 'America/Toronto') between 8 and 20 end) $$;
-- Offers the lead to the next person in turn and tells only them. Null: nobody, so everyone is told as before.
create function app.lead_wave_next(p_lead uuid, p_at timestamptz default now()) returns uuid language plpgsql security definer set search_path to 'app', 'pg_temp' as $$
declare l app.lead; v_staff uuid; v_until timestamptz := p_at + make_interval(mins => greatest(1, app.setting_int('leads.wave_minutes', 10))); v_number text;
begin
  if app.setting('leads.waves_on') is distinct from 'true'::jsonb then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended('lead_waves', 0));   -- two leads at the same moment go to two people
  select * into l from app.lead where id = p_lead for update;
  if l.id is null or l.owner_id is not null or l.status <> 'new' or l.merged_into is not null or l.waves_done_at is not null then return null; end if;
  select staff_id into v_staff from app.lead_offer where lead_id = l.id and ended_at is null;
  if v_staff is not null then return v_staff; end if;
  if (select count(*) from app.lead_offer where lead_id = l.id) < greatest(1, app.setting_int('leads.wave_people', 2)) then
    -- whose last offer is the longest ago
    select s.id into v_staff from app.staff s where app.lead_free(s.id) and not exists (select 1 from app.lead_offer o where o.lead_id = l.id and o.staff_id = s.id)
      order by (select max(o.offered_at) from app.lead_offer o where o.staff_id = s.id) nulls first, s.name, s.id limit 1;
  end if;
  if v_staff is null then update app.lead set waves_done_at = p_at where id = l.id; return null; end if;
  insert into app.lead_offer (lead_id, staff_id, offered_at, until) values (l.id, v_staff, p_at, v_until);
  select number into v_number from app.enquiry where lead_id = l.id order by created_at desc limit 1;
  perform app.alert_raise('lead_offered', case when l.intent_level = 'hot' then 'A hot lead is yours to take' else 'A new lead is yours to take' end, coalesce('Enquiry ' || v_number, 'A new lead') || ' is offered to you until '
    || to_char(v_until at time zone coalesce(nullif(app.setting_text('brand.timezone'), ''), 'America/Toronto'), 'FMHH12:MI am') || '. Claim it, or it goes to the next person.', '/staff/leads/' || l.id, v_staff);
  perform app.live_bump(array['leads', 'alerts']);
  return v_staff;
end $$;
-- An offer ends: its alert is no longer new, whatever the end was.
create function app.lead_offer_end(p_lead uuid, p_result text, p_at timestamptz) returns boolean language plpgsql security definer set search_path to 'app', 'pg_temp' as $$
declare o app.lead_offer;
begin
  update app.lead_offer set ended_at = p_at, result = p_result where lead_id = p_lead and ended_at is null returning * into o;
  if o.id is null then return false; end if;
  update app.alert set read_at = now() where code = 'lead_offered' and staff_id = o.staff_id and url = '/staff/leads/' || p_lead and read_at is null;
  return true;
end $$;
-- a claim by anybody, a lead that was closed or merged: the offer is over, and a lead that comes back is open to everyone
create function app.lead_offer_over_t() returns trigger language plpgsql security definer set search_path to 'app', 'pg_temp' as $$
begin
  perform app.lead_offer_end(new.id, case when new.owner_id is null then 'closed' when exists (select 1 from app.lead_offer where lead_id = new.id and ended_at is null and staff_id = new.owner_id) then 'claimed' else 'taken' end, now());
  new.waves_done_at := coalesce(new.waves_done_at, now());
  return new;
end $$;
create trigger lead_offer_over before update of owner_id, status, merged_into on app.lead for each row
  when ((new.owner_id is not null and old.owner_id is null) or (new.status <> 'new' and old.status = 'new') or (new.merged_into is not null and old.merged_into is null)) execute function app.lead_offer_over_t();
-- Each minute: an offer whose time is up, or whose person left, goes to the next one.
create function app.lead_waves(p_at timestamptz default now()) returns integer language plpgsql security definer set search_path to 'app', 'pg_temp' as $$
declare o record; n integer := 0;
begin
  for o in select x.lead_id from app.lead_offer x join app.lead l on l.id = x.lead_id where x.ended_at is null and (l.hold_until is null or l.hold_until <= p_at)
            and (x.until <= p_at or app.setting('leads.waves_on') is distinct from 'true'::jsonb or not exists (select 1 from app.staff s where s.id = x.staff_id and s.active and s.role = 'sales')
              or exists (select 1 from app.staff_off f where f.staff_id = x.staff_id and f.last_day >= (p_at at time zone 'America/Toronto')::date)) order by x.until for update of l skip locked loop
    if app.lead_offer_end(o.lead_id, 'timed_out', p_at) and app.lead_wave_next(o.lead_id, p_at) is null then update app.lead set waves_done_at = coalesce(waves_done_at, p_at) where id = o.lead_id; end if;
    n := n + 1;
  end loop;
  -- a lead that came in another way than the form (the chat, the prize game): offered too, while it is fresh
  if app.setting('leads.waves_on') = 'true'::jsonb then
    for o in select l.id as lead_id from app.lead l where l.status = 'new' and l.owner_id is null and l.merged_into is null and l.waves_done_at is null and l.source is distinct from 'unfinished_form' and (l.hold_until is null or l.hold_until <= p_at)
              and l.created_at > p_at - make_interval(mins => app.setting_int('leads.unassigned_alert_minutes', 10)) and not exists (select 1 from app.lead_offer x where x.lead_id = l.id) order by l.created_at loop
      if app.lead_wave_next(o.lead_id, p_at) is not null then n := n + 1; end if;
    end loop;
  end if;
  if n > 0 then perform app.live_bump(array['leads']); end if;
  return n;
end $$;
-- the minute tick: first the waves, then the alert for a lead nobody has. A lead whose waves are over is told at once, one being offered waits
select pg_temp.patch_fn('app.tick_minute()'::regprocedure, $o$begin
  for l in select ld.id, e.number$o$, $n$begin
  perform app.lead_waves();
  for l in select ld.id, e.number$n$);
select pg_temp.patch_fn('app.tick_minute()'::regprocedure, $o$and ld.source <> 'unfinished_form' and ld.created_at <= now() - make_interval(mins => app.setting_int('leads.unassigned_alert_minutes', 10)) loop$o$,
  $n$and ld.source <> 'unfinished_form' and not exists (select 1 from app.lead_offer o where o.lead_id = ld.id and o.ended_at is null)
              and (ld.created_at <= now() - make_interval(mins => app.setting_int('leads.unassigned_alert_minutes', 10)) or (ld.waves_done_at is not null and exists (select 1 from app.lead_offer o where o.lead_id = ld.id))) loop$n$);
select pg_temp.patch_fn('app.capture_enquiry(jsonb,text,text)'::regprocedure, $o$  perform app.alert_raise(case when v_score >= app.setting_int('intent.hot_at', 60) and exists (select 1 from app.alert_rule where rule = 'lead_hot' and enabled) then 'lead_hot' else 'lead_new' end,
                          'New enquiry ' || v_number, case when v_score >= app.setting_int('intent.hot_at', 60) then 'Hot lead, score ' || v_score || '. ' else '' end || case when v_page is null then 'From the ' || v_form || ' form. Claim it in Leads.' else 'It came through your page, so the lead is yours.' end,
                          '/staff/leads/' || v_lead, (v_page ->> 'subject')::uuid);$o$, $n$  -- with waves on, only the person it is offered to is told (lead_offered)
  if v_page is not null or app.lead_wave_next(v_lead) is null then
    perform app.alert_raise(case when v_score >= app.setting_int('intent.hot_at', 60) and exists (select 1 from app.alert_rule where rule = 'lead_hot' and enabled) then 'lead_hot' else 'lead_new' end,
                          'New enquiry ' || v_number, case when v_score >= app.setting_int('intent.hot_at', 60) then 'Hot lead, score ' || v_score || '. ' else '' end || case when v_page is null then 'From the ' || v_form || ' form. Claim it in Leads.' else 'It came through your page, so the lead is yours.' end,
                          '/staff/leads/' || v_lead, (v_page ->> 'subject')::uuid);
  end if;$n$);
select pg_temp.patch_fn('app._mail_lead(text, text, text, text)'::regprocedure, $o$  perform app.alert_raise('lead_new', 'New email at the desk', 'Open the lead to read it.', '/staff/leads/' || v, null);$o$,
  $n$  if app.lead_wave_next(v) is null then perform app.alert_raise('lead_new', 'New email at the desk', 'Open the lead to read it.', '/staff/leads/' || v, null); end if;$n$);
create function app.lead_offer_of(p_lead uuid) returns jsonb language sql stable security definer set search_path to 'app', 'pg_temp' as $$
  select jsonb_build_object('name', s.name, 'mine', o.staff_id = app.me(), 'until', o.until) from app.lead_offer o join app.staff s on s.id = o.staff_id where o.lead_id = p_lead and o.ended_at is null $$;
select pg_temp.patch_fn('app.lead_row(app.lead)'::regprocedure, $o$'mine', l.owner_id = app.me(),$o$, $n$'mine', l.owner_id = app.me(), 'offer', app.lead_offer_of(l.id),$n$);
-- Away until a day: a person says it for themselves, an Admin for anybody in Sales. An empty day: back.
create function app.lead_away(p jsonb) returns jsonb language plpgsql security definer set search_path to 'app', 'pg_temp' as $$
declare v_who uuid := coalesce(nullif(p ->> 'staff_id', '')::uuid, app.me()); v_day date; v_name text;
begin
  perform app.need_role('admin', 'sales');
  if v_who <> app.me() and app.my_role() <> 'admin' then raise exception 'Only an Admin can say that a colleague is away.' using errcode = '42501'; end if;
  select name into v_name from app.staff where id = v_who and active and role = 'sales' and not app._agent_is(id);
  if v_name is null then raise exception 'Pick a person in Sales.' using errcode = 'P0001'; end if;
  begin v_day := nullif(p ->> 'last_day', '')::date; exception when others then raise exception 'Pick the last day away.' using errcode = 'P0001'; end;
  if v_day is null then delete from app.staff_off where staff_id = v_who;
  elsif v_day < (now() at time zone 'America/Toronto')::date or v_day > (now() at time zone 'America/Toronto')::date + 365 then raise exception 'Pick a day from today to a year from now.' using errcode = 'P0001';
  else insert into app.staff_off (staff_id, last_day, set_by) values (v_who, v_day, app.me()) on conflict (staff_id) do update set last_day = excluded.last_day, set_by = excluded.set_by, at = now(); end if;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'lead_away', v_who::text, jsonb_build_object('last_day', v_day));
  perform app.live_bump(array['leads']);
  return jsonb_build_object('ok', true, 'note', case when v_day is null then v_name || ' is offered new leads again.' else 'No lead is offered to ' || v_name || ' until ' || to_char(v_day, 'FMMonth FMDD') || ' has passed.' end);
end $$;
select pg_temp.patch_fn('app.leads_list(jsonb)'::regprocedure, $o$select jsonb_build_object('rows',$o$, $n$select jsonb_build_object('waves', case when app.setting('leads.waves_on') = 'true'::jsonb and app.my_role() in ('admin', 'sales') then jsonb_build_object('minutes', app.setting_int('leads.wave_minutes', 10), 'people',
      (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'me', s.id = app.me(), 'away_until', (select o.last_day from app.staff_off o where o.staff_id = s.id and o.last_day >= (now() at time zone 'America/Toronto')::date)) order by s.name), '[]')
        from app.staff s where s.active and s.role = 'sales' and not app._agent_is(s.id) and (app.my_role() = 'admin' or s.id = app.me()))) end, 'rows',$n$);

-- ================================================================ the door
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$    when 'staff_do:proposal_reopen' then return app.proposal_reopen(p);$o$, $n$    when 'staff_do:proposal_reopen' then return app.proposal_reopen(p);
    when 'staff_read:proposal_preview' then return app.proposal_preview(p);
    when 'staff_do:proposal_code' then return app.proposal_code(p);
    when 'staff_read:discount_codes' then return app.discount_codes(p);
    when 'admin_do:discount_code_make' then return app.discount_code_make(p);
    when 'admin_do:discount_code_stop' then return app.discount_code_stop(p);
    when 'staff_do:invoice_link' then return app.invoice_link(p);
    when 'staff_do:invoice_remind' then return app.invoice_remind(p);
    when 'staff_do:invoice_stop' then return app.invoice_stop_set(p);
    when 'admin_do:sow_signed_outside' then return app.sow_signed_outside(p);
    when 'staff_do:lead_away' then return app.lead_away(p);$n$);

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' and p.proname in ('proposal_preview', 'discount_words', 'discount_day', 'discount_used', 'discount_state', 'discount_off',
      'discount_prize', 'proposal_price', 'discount_apply', 'discount_again', 'discount_release_t', 'proposal_code', 'proposal_code_apply', 'cents_typed', 'discount_code_make', 'discount_code_stop', 'discount_codes', 'client_codes', 'invoice_to_collect',
      'invoice_link', 'invoice_remind', 'invoice_stop_set', 'invoice_stop_over_t', 'sow_signed_outside', 'signed_outside', 'lead_free', 'lead_wave_next', 'lead_offer_end', 'lead_offer_over_t', 'lead_waves', 'lead_offer_of', 'lead_away') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
  end loop;
end $$;
-- the one the public proposal page calls (db/tests/02_security.sql)
grant execute on function app.proposal_code_apply(text, text, text) to service_role;

update app.schema_marker set version = 164, applied_at = now();
