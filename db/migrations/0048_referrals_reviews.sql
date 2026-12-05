-- 0048 REQ-068 parity: referrals (a client or a partner recommends us and earns a reward on the first paid project) and reviews
-- (a client rates a delivered project from an emailed link; an Admin publishes or hides it).
-- ported from carmacars web/src/features/referral and web/src/features/reviews (supabase referral partners and review requests),
-- re-written over this business's tables. Rewards are only recorded here: money out is sent by Finance outside the site and marked paid.
-- docs/changes/0048_referrals_reviews.md.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

insert into app.setting (key, value, grp, label, is_public) values
  ('referral.client_reward_bp', '0', 'referral', 'Reward for a client who refers a project, in basis points of what the new client pays (0 = no reward yet)', false),
  ('referral.cookie_days', '30', 'referral', 'How many days a referral link is remembered', false),
  ('reviews.minimum_to_show', '3', 'reviews', 'Published reviews needed before ratings are shown on the site', false)
on conflict (key) do nothing;

insert into app.notice_topic (code, audience, topic, label, locked) values
  ('review_request', 'client', 'reviews', 'Review request', false),
  ('referral_reward_owed', 'client', 'rewards', 'Referral reward recorded', false),
  ('referral_reward_paid', 'client', 'rewards', 'Referral reward sent', false),
  ('staff_review_received', 'staff', 'projects', 'Review received', false);

-- ---------------------------------------------------------------- referrals
create table app.referral_partner (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique check (code ~ '^[A-Z0-9]{6,12}$'),
  kind       text not null check (kind in ('client', 'partner')),
  name       text not null check (length(btrim(name)) between 2 and 120),
  email      text check (email is null or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  client_id  uuid unique references app.client (id) on delete cascade,
  reward_bp  integer not null default 0 check (reward_bp between 0 and 3000),
  active     boolean not null default true,
  note       text check (note is null or length(note) <= 500),
  created_by uuid references app.staff (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((kind = 'client') = (client_id is not null))
);
create index referral_partner_created_by on app.referral_partner (created_by);
alter table app.lead add column ref_code text;
create index lead_ref_code on app.lead (ref_code) where ref_code is not null;

create table app.referral_reward (
  id           uuid primary key default gen_random_uuid(),
  partner_id   uuid not null references app.referral_partner (id),
  project_id   uuid not null unique references app.project (id),
  lead_id      uuid references app.lead (id) on delete set null,
  currency     text not null check (currency in ('usd', 'cad')),
  base_cents   bigint not null check (base_cents >= 0),
  reward_bp    integer not null check (reward_bp between 0 and 3000),
  amount_cents bigint not null check (amount_cents >= 0),
  status       text not null default 'owed' check (status in ('owed', 'paid', 'void')),
  created_by   uuid references app.staff (id) on delete set null,
  created_at   timestamptz not null default now(),
  paid_at      timestamptz,
  paid_by      uuid references app.staff (id) on delete set null,
  pay_note     text check (pay_note is null or length(pay_note) <= 500)
);
create index referral_reward_partner on app.referral_reward (partner_id, created_at desc);
create index referral_reward_lead on app.referral_reward (lead_id);
create index referral_reward_created_by on app.referral_reward (created_by);
create index referral_reward_paid_by on app.referral_reward (paid_by);

-- ---------------------------------------------------------------- reviews
create table app.review (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null unique references app.project (id) on delete cascade,
  client_id    uuid not null references app.client (id) on delete cascade,
  token_sha256 text not null unique check (token_sha256 ~ '^[0-9a-f]{64}$'),
  status       text not null default 'asked' check (status in ('asked', 'received', 'published', 'hidden')),
  rating       smallint check (rating between 1 and 5),
  body         text check (body is null or length(body) <= 2000),
  show_name    boolean not null default false,
  asked_by     uuid references app.staff (id) on delete set null,
  asked_at     timestamptz not null default now(),
  received_at  timestamptz,
  decided_at   timestamptz,
  decided_by   uuid references app.staff (id) on delete set null,
  check (status = 'asked' or rating is not null)
);
create index review_client on app.review (client_id);
create index review_asked_by on app.review (asked_by);
create index review_decided_by on app.review (decided_by);
create index review_status on app.review (status, asked_at desc);

do $$ declare t text; begin
  foreach t in array array['referral_partner', 'referral_reward', 'review'] loop
    execute format('alter table app.%I enable row level security', t);
    execute format('revoke all on app.%I from public, anon, authenticated, service_role', t);
  end loop;
end $$;

-- the lead remembers who sent it, only when the code is a live partner's and not the lead's own
select pg_temp.patch_fn('app.capture_enquiry(jsonb, text, text)'::regprocedure,
  $o$dedupe_key, brand_id)$o$, $n$dedupe_key, brand_id, ref_code)$n$);
select pg_temp.patch_fn('app.capture_enquiry(jsonb, text, text)'::regprocedure,
  $o$v_key, 'tokenrocket')$o$,
  $n$v_key, 'tokenrocket',
          (select rp.code from app.referral_partner rp where rp.active and rp.code = upper(left(p ->> 'ref', 12))
             and lower(coalesce(rp.email, (select c.email from app.client c where c.id = rp.client_id))) is distinct from v_email))$n$);

-- one mail to a partner who is not a client (a client is mailed through app.notify)
create function app._referral_mail(p_partner uuid, p_code text, p_vars jsonb) returns void language plpgsql security definer set search_path = app, pg_temp as $$
declare rp app.referral_partner; v_to text; v_name text;
begin
  select * into rp from app.referral_partner where id = p_partner;
  select coalesce(rp.email, c.email), coalesce(c.name, rp.name) into v_to, v_name from (select 1) one left join app.client c on c.id = rp.client_id and c.closed_at is null;
  if v_to is null then return; end if;
  insert into app.email_job (code, to_address, category, data, dedupe_key)
  values (p_code, v_to, 'transactional', jsonb_build_object('name', v_name) || p_vars, 'referral|' || p_code || '|' || coalesce(p_vars ->> 'reward_id', p_partner::text))
  on conflict (dedupe_key) do nothing;
end $$;

-- A client's own referral page: a code made the first time they open it, their numbers and rewards.
create function app.client_referral(p_client uuid) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare c app.client; rp app.referral_partner; v_code text;
begin
  select * into c from app.client where id = p_client and closed_at is null;
  if c.id is null then raise exception 'You do not have access to this account.' using errcode = '42501'; end if;
  select * into rp from app.referral_partner where client_id = c.id;
  if rp.id is null then
    loop
      v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
      exit when not exists (select 1 from app.referral_partner where code = v_code);
    end loop;
    insert into app.referral_partner (code, kind, name, email, client_id, reward_bp) values (v_code, 'client', coalesce(nullif(btrim(c.name), ''), 'Client'), c.email, c.id, app.setting_int('referral.client_reward_bp', 0))
    returning * into rp;
  end if;
  return jsonb_build_object('code', rp.code, 'active', rp.active, 'reward_bp', rp.reward_bp,
    'sent', (select count(*) from app.lead l where l.ref_code = rp.code),
    'won', (select count(*) from app.lead l where l.ref_code = rp.code and l.status = 'won'),
    'rewards', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'project', pj.project_name, 'currency', r.currency, 'amount_cents', r.amount_cents, 'status', r.status, 'created_at', r.created_at, 'paid_at', r.paid_at) order by r.created_at desc)
      from app.referral_reward r join app.project pj on pj.id = r.project_id where r.partner_id = rp.id and r.status <> 'void'), '[]'));
end $$;

-- Referrals desk (Admin, Sales, Finance). Sales sees partners and leads, never the money.
create function app.d_referrals(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare v_money boolean := app.my_role() in ('admin', 'finance');
begin
  if app.my_role() not in ('admin', 'sales', 'finance') then raise exception 'Referrals are for Admin, Sales and Finance.' using errcode = '42501'; end if;
  return jsonb_build_object('money', v_money, 'default_client_bp', app.setting_int('referral.client_reward_bp', 0),
    'partners', coalesce((select jsonb_agg(jsonb_build_object('id', rp.id, 'code', rp.code, 'kind', rp.kind, 'name', rp.name, 'email', case when app.my_role() = 'finance' then null else coalesce(rp.email, c.email) end, 'reward_bp', rp.reward_bp, 'active', rp.active,
        'sent', (select count(*) from app.lead l where l.ref_code = rp.code), 'won', (select count(*) from app.lead l where l.ref_code = rp.code and l.status = 'won'),
        'owed_cents', case when v_money then (select coalesce(sum(r.amount_cents), 0) from app.referral_reward r where r.partner_id = rp.id and r.status = 'owed') end,
        'paid_cents', case when v_money then (select coalesce(sum(r.amount_cents), 0) from app.referral_reward r where r.partner_id = rp.id and r.status = 'paid') end) order by rp.created_at desc)
      from app.referral_partner rp left join app.client c on c.id = rp.client_id), '[]'),
    'ready', case when v_money then coalesce((select jsonb_agg(jsonb_build_object('project_id', pj.id, 'number', pj.number, 'project', pj.project_name, 'partner', rp.name, 'partner_id', rp.id, 'reward_bp', rp.reward_bp,
        'paid_cents', (select coalesce(sum(i.paid_cents), 0) from app.invoice i where i.project_id = pj.id and i.status <> 'void'), 'currency', pj.currency) order by pj.created_at desc)
      from app.project pj join app.enquiry e on e.id = pj.enquiry_id join app.lead l on l.id = e.lead_id join app.referral_partner rp on rp.code = l.ref_code
      where pj.status in ('deposit_paid', 'live', 'delivered', 'closed') and not exists (select 1 from app.referral_reward r where r.project_id = pj.id)), '[]') else '[]'::jsonb end,
    'rewards', case when v_money then coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'partner', rp.name, 'project', pj.project_name, 'number', pj.number, 'currency', r.currency, 'base_cents', r.base_cents, 'reward_bp', r.reward_bp,
        'amount_cents', r.amount_cents, 'status', r.status, 'created_at', r.created_at, 'paid_at', r.paid_at, 'pay_note', r.pay_note) order by r.created_at desc)
      from (select * from app.referral_reward order by created_at desc limit 100) r join app.referral_partner rp on rp.id = r.partner_id join app.project pj on pj.id = r.project_id), '[]') else '[]'::jsonb end);
end $$;

create function app.d_referral_partner_add(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_code text; v_id uuid; v_bp integer := coalesce(nullif(p ->> 'reward_bp', '')::int, 0);
begin
  if app.my_role() not in ('admin', 'sales') then raise exception 'Sales or an Admin adds a referral partner.' using errcode = '42501'; end if;
  if length(btrim(coalesce(p ->> 'name', ''))) < 2 then raise exception 'Write the partner''s name.'; end if;
  if nullif(btrim(p ->> 'email'), '') is not null and btrim(p ->> 'email') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'That email address does not look right.'; end if;
  if v_bp not between 0 and 3000 then raise exception 'The reward is between 0 and 30 percent.'; end if;
  if v_bp > 0 and app.my_role() <> 'admin' then raise exception 'Only an Admin sets a reward.' using errcode = '42501'; end if;
  loop v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)); exit when not exists (select 1 from app.referral_partner where code = v_code); end loop;
  insert into app.referral_partner (code, kind, name, email, reward_bp, note, created_by) values (v_code, 'partner', btrim(p ->> 'name'), lower(nullif(btrim(p ->> 'email'), '')), v_bp, nullif(left(btrim(coalesce(p ->> 'note', '')), 500), ''), app.me())
  returning id into v_id;
  insert into app.audit_log (actor, action, subject) values (app.me()::text, 'referral_partner_add', v_id::text);
  return jsonb_build_object('ok', true, 'code', v_code);
end $$;

create function app.d_referral_partner_set(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
begin
  if app.my_role() <> 'admin' then raise exception 'Only an Admin changes a referral partner.' using errcode = '42501'; end if;
  if coalesce((p ->> 'reward_bp')::int, 0) not between 0 and 3000 then raise exception 'The reward is between 0 and 30 percent.'; end if;
  update app.referral_partner set active = coalesce((p ->> 'active')::boolean, active), reward_bp = coalesce(nullif(p ->> 'reward_bp', '')::int, reward_bp) where id = (p ->> 'id')::uuid;
  if not found then raise exception 'That partner was not found.'; end if;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'referral_partner_set', p ->> 'id', jsonb_build_object('active', p -> 'active', 'reward_bp', p -> 'reward_bp'));
  return jsonb_build_object('ok', true);
end $$;

-- Records what a referred project earns: the rate at this moment times what the client has paid so far. One reward a project.
create function app.d_referral_reward_add(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare pj app.project; rp app.referral_partner; l app.lead; v_base bigint; v_amt bigint; v_id uuid;
begin
  if app.my_role() not in ('admin', 'finance') then raise exception 'Finance or an Admin records a reward.' using errcode = '42501'; end if;
  select * into pj from app.project where id = (p ->> 'project_id')::uuid;
  if pj.id is null then raise exception 'That project was not found.'; end if;
  select l2.* into l from app.enquiry e join app.lead l2 on l2.id = e.lead_id where e.id = pj.enquiry_id;
  select * into rp from app.referral_partner where code = l.ref_code;
  if rp.id is null then raise exception 'This project did not come from a referral.'; end if;
  if pj.status not in ('deposit_paid', 'live', 'delivered', 'closed') then raise exception 'A reward is recorded once the client has paid the deposit.'; end if;
  select coalesce(sum(paid_cents), 0) into v_base from app.invoice where project_id = pj.id and status <> 'void';
  if v_base <= 0 then raise exception 'The client has not paid anything yet.'; end if;
  if rp.reward_bp = 0 then raise exception 'This partner has no reward rate. An Admin sets it first.'; end if;
  v_amt := round(v_base * rp.reward_bp / 10000.0);
  insert into app.referral_reward (partner_id, project_id, lead_id, currency, base_cents, reward_bp, amount_cents, created_by) values (rp.id, pj.id, l.id, pj.currency, v_base, rp.reward_bp, v_amt, app.me())
  on conflict (project_id) do nothing returning id into v_id;
  if v_id is null then raise exception 'A reward is already recorded for this project.'; end if;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'referral_reward_add', v_id::text, jsonb_build_object('amount_cents', v_amt, 'base_cents', v_base));
  if rp.kind = 'client' then
    perform app.notify('referral_reward_owed', 'client', rp.client_id, null, null, jsonb_build_object('amount_cents', v_amt, 'currency', pj.currency, 'referred', pj.project_name, 'reward_id', v_id), false, 'refrew|' || v_id);
  else
    perform app._referral_mail(rp.id, 'referral_reward_owed', jsonb_build_object('amount_cents', v_amt, 'currency', pj.currency, 'referred', pj.project_name, 'reward_id', v_id));
  end if;
  return jsonb_build_object('ok', true);
end $$;

create function app.d_referral_reward_decide(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare r app.referral_reward; rp app.referral_partner; v_to text := coalesce(p ->> 'to', '');
begin
  if app.my_role() not in ('admin', 'finance') then raise exception 'Finance or an Admin decides a reward.' using errcode = '42501'; end if;
  if v_to not in ('paid', 'void') then raise exception 'Mark a reward paid or void.'; end if;
  if v_to = 'paid' and length(btrim(coalesce(p ->> 'note', ''))) < 3 then raise exception 'Write how it was sent (the method and the date).'; end if;
  select * into r from app.referral_reward where id = (p ->> 'id')::uuid for update;
  if r.id is null or r.status <> 'owed' then raise exception 'That reward is not waiting to be paid.'; end if;
  update app.referral_reward set status = v_to, paid_at = case when v_to = 'paid' then now() end, paid_by = app.me(), pay_note = nullif(left(btrim(coalesce(p ->> 'note', '')), 500), '') where id = r.id;
  insert into app.audit_log (actor, action, subject) values (app.me()::text, 'referral_reward_' || v_to, r.id::text);
  if v_to = 'paid' then
    select * into rp from app.referral_partner where id = r.partner_id;
    if rp.kind = 'client' then perform app.notify('referral_reward_paid', 'client', rp.client_id, null, null, jsonb_build_object('amount_cents', r.amount_cents, 'currency', r.currency, 'reward_id', r.id), false, 'refpaid|' || r.id);
    else perform app._referral_mail(rp.id, 'referral_reward_paid', jsonb_build_object('amount_cents', r.amount_cents, 'currency', r.currency, 'reward_id', r.id)); end if;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- reviews
-- Asking: Admin, Sales or Delivery, once the project is delivered or closed. The link is emailed; only its hash is kept.
create function app.d_review_ask(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare pj app.project; v_token text; v_id uuid;
begin
  if app.my_role() not in ('admin', 'sales', 'delivery') then raise exception 'Sales, Delivery or an Admin asks for a review.' using errcode = '42501'; end if;
  select * into pj from app.project where id = (p ->> 'project_id')::uuid;
  if pj.id is null then raise exception 'That project was not found.'; end if;
  if pj.status not in ('delivered', 'closed') then raise exception 'Ask for a review once the project is delivered.'; end if;
  if exists (select 1 from app.review where project_id = pj.id) then raise exception 'A review was already asked for on this project.'; end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into app.review (project_id, client_id, token_sha256, asked_by) values (pj.id, pj.client_id, app.sha256_hex(v_token), app.me()) returning id into v_id;
  perform app.notify('review_request', 'client', pj.client_id, pj.id, null, jsonb_build_object('review_token', v_token), false, 'review|' || v_id);
  insert into app.audit_log (actor, action, subject) values (app.me()::text, 'review_ask', v_id::text);
  return jsonb_build_object('ok', true);
end $$;

-- The public page: what the link is for (no name, no email).
create function app.review_view(p_token_sha256 text) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare r app.review;
begin
  if coalesce(p_token_sha256, '') !~ '^[0-9a-f]{64}$' then return jsonb_build_object('ok', false); end if;
  select * into r from app.review where token_sha256 = p_token_sha256;
  if r.id is null then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true, 'done', r.status <> 'asked', 'project', (select project_name from app.project where id = r.project_id));
end $$;

create function app.review_submit(p_token_sha256 text, p jsonb, p_rate_key text) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare r app.review; pj app.project; v_rating int := nullif(p ->> 'rating', '')::int; v_body text := nullif(left(btrim(coalesce(p ->> 'body', '')), 2000), '');
begin
  if not app.rate_check('review:' || coalesce(p_rate_key, 'none'), 10, '1 hour') then raise exception 'That is a lot of tries in a short time. Wait a little and try again.' using errcode = 'P0001'; end if;
  if coalesce(p_token_sha256, '') !~ '^[0-9a-f]{64}$' then raise exception 'This link does not work. Ask us for a new one.' using errcode = 'P0001'; end if;
  if v_rating is null or v_rating not between 1 and 5 then raise exception 'Choose a rating from 1 to 5.' using errcode = 'P0001'; end if;
  select * into r from app.review where token_sha256 = p_token_sha256 for update;
  if r.id is null then raise exception 'This link does not work. Ask us for a new one.' using errcode = 'P0001'; end if;
  if r.status <> 'asked' then raise exception 'Thank you, your review is already with us.' using errcode = 'P0001'; end if;
  update app.review set status = 'received', rating = v_rating, body = v_body, show_name = coalesce((p ->> 'show_name')::boolean, false), received_at = now() where id = r.id;
  select * into pj from app.project where id = r.project_id;
  perform app.notify('staff_review_received', 'staff', r.client_id, pj.id, null, jsonb_build_object('rating', v_rating), false, 'revrec|' || r.id);
  perform app.todo_open('review:' || r.id, 'review', case when v_rating <= 3 then 'Follow up: ' || v_rating || ' star review on ' || pj.number else 'Review received on ' || pj.number end, 'admin', '/staff/reviews', case when v_rating <= 3 then 1 else 3 end, null);
  perform app.live_bump(array['projects']);
  return jsonb_build_object('ok', true);
end $$;

create function app.d_reviews(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
begin
  if app.my_role() not in ('admin', 'sales', 'delivery') then raise exception 'Reviews are for Admin, Sales and Delivery.' using errcode = '42501'; end if;
  return jsonb_build_object('admin', app.my_role() = 'admin',
    'average', (select round(avg(rating)::numeric, 2) from app.review where status in ('received', 'published')),
    'counts', (select jsonb_build_object('asked', count(*) filter (where status = 'asked'), 'received', count(*) filter (where status = 'received'),
                  'published', count(*) filter (where status = 'published'), 'hidden', count(*) filter (where status = 'hidden')) from app.review),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'project', pj.project_name, 'number', pj.number, 'client', c.name, 'status', r.status, 'rating', r.rating, 'body', r.body, 'show_name', r.show_name,
        'asked_at', r.asked_at, 'received_at', r.received_at) order by coalesce(r.received_at, r.asked_at) desc)
      from (select * from app.review order by coalesce(received_at, asked_at) desc limit 100) r join app.project pj on pj.id = r.project_id join app.client c on c.id = r.client_id), '[]'),
    'ready', coalesce((select jsonb_agg(jsonb_build_object('project_id', pj.id, 'number', pj.number, 'project', pj.project_name, 'client', c.name, 'delivered_at', pj.delivered_at) order by pj.delivered_at desc nulls last)
      from app.project pj join app.client c on c.id = pj.client_id where pj.status in ('delivered', 'closed') and not exists (select 1 from app.review r where r.project_id = pj.id)
        and (app.my_role() = 'admin' or pj.delivery_id = app.me() or pj.sales_id = app.me())), '[]'));
end $$;

create function app.d_review_decide(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare r app.review; v_to text := coalesce(p ->> 'to', '');
begin
  if app.my_role() <> 'admin' then raise exception 'Only an Admin publishes or hides a review.' using errcode = '42501'; end if;
  if v_to not in ('published', 'hidden') then raise exception 'Publish or hide the review.'; end if;
  select * into r from app.review where id = (p ->> 'id')::uuid for update;
  if r.id is null or r.status = 'asked' then raise exception 'That review has not been written yet.'; end if;
  update app.review set status = v_to, decided_at = now(), decided_by = app.me() where id = r.id;
  update app.todo set done_at = now() where subject = 'review:' || r.id and done_at is null;
  insert into app.audit_log (actor, action, subject) values (app.me()::text, 'review_' || v_to, r.id::text);
  perform app.live_bump(array['todos']);
  return jsonb_build_object('ok', true);
end $$;

select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure,
  $o$    when 'staff_do:task_add' then return app.d_task_add(p);$o$,
  $n$    when 'staff_do:task_add' then return app.d_task_add(p);
    when 'staff_read:referrals' then return app.d_referrals(p);
    when 'staff_do:referral_partner_add' then return app.d_referral_partner_add(p);
    when 'admin_do:referral_partner_set' then return app.d_referral_partner_set(p);
    when 'staff_do:referral_reward_add' then return app.d_referral_reward_add(p);
    when 'staff_do:referral_reward_decide' then return app.d_referral_reward_decide(p);
    when 'staff_read:reviews' then return app.d_reviews(p);
    when 'staff_do:review_ask' then return app.d_review_ask(p);
    when 'admin_do:review_decide' then return app.d_review_decide(p);$n$);

do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app'
           and p.proname in ('d_referrals', 'd_referral_partner_add', 'd_referral_partner_set', 'd_referral_reward_add', 'd_referral_reward_decide', 'd_review_ask', 'd_reviews', 'd_review_decide', '_referral_mail') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
  end loop;
  -- the visitor and client functions: the server only
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' and p.proname in ('client_referral', 'review_view', 'review_submit') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

update app.schema_marker set version = 48, applied_at = now();
