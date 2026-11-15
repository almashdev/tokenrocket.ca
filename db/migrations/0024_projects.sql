-- 0024 R2 core: price list, one proposal per enquiry, the statement of work signed on the proposal page, projects with
-- status flows and history, milestones, invoices paid by card or recorded by hand, refunds with an Admin approval above
-- the Finance limit, disputes, scope changes, project messages, client accounts by email link, notices (email always,
-- the same update in the client's account, a text on the shared line only when urgent, capped, STOP respected), staff
-- digests, the follow-up jobs and the nightly data health check.
-- ported from carmacars 0129_offers_and_rentals 0177_one_offer_per_request 0250_choices_drive_charges 0260_pay_link_confirms
-- ported from carmacars 0540_booked_when_accepted 0741_r33h_expired_offers_become_leads 0750_r33i_sign_pay_deposits (sign and pay)
-- ported from carmacars 0011_status_flows 1108 invoices 0441_data_health 0721_updated_terms_acceptance (in shape; TokenRocket nouns)
-- Rules held here: one live proposal per enquiry; only its writer, the enquiry's owner or an Admin sends it; a proposal
-- is accepted once, before it expires, and books the project at once; the deposit is paid only after the statement of
-- work is signed; an invoice is paid when what was taken covers it; a refund is never above what was taken; a refund
-- above the Finance limit waits for an Admin who did not ask for it; a client reads only their own projects.

create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

-- ---------------------------------------------------------------- settings (Admin > Settings)
insert into app.setting (key, value, grp, label, is_public) values
  ('proposals.valid_days', '7', 'proposals', 'Days a client has to accept a proposal before it expires', false),
  ('proposals.reminder_days', '2', 'proposals', 'Days before a proposal expires when the client gets one reminder', false),
  ('billing.deposit_pct', '50', 'billing', 'Deposit taken when a proposal is accepted, in percent of the project price', true),
  ('billing.tax_bp_ca', '1300', 'billing', 'HST on Canadian clients, in hundredths of a percent (1300 is 13 percent). Other clients pay no Canadian tax', true),
  ('billing.balance_due_days', '14', 'billing', 'Days a client has to pay an invoice after it is issued', true),
  ('billing.chase_every_days', '7', 'billing', 'Days between reminders for an overdue invoice', false),
  ('billing.chase_max', '3', 'billing', 'Most reminders sent for one overdue invoice', false),
  ('billing.refund_finance_limit_cents', '100000', 'billing', 'Refunds above this amount (cents) wait for an Admin approval', false),
  ('billing.cancel_refund_pct', '80', 'billing', 'Part of the deposit refunded when a client cancels before work starts, in percent', true),
  ('billing.terms_version', '"2026-11-15"', 'billing', 'Version of the client terms; a client accepts a newer version at their next sign-in', true),
  ('notices.texts_on', 'true', 'notices', 'Text clients on the shared line when a notice is urgent (a failed payment, an overdue invoice)', false),
  ('notices.text_daily_cap', '2', 'notices', 'Most texts one phone number gets from these notices in 24 hours', false),
  ('digest.hour', '8', 'notices', 'Hour of the day (staff time zone) when each role gets its daily digest email', false),
  ('portal.link_minutes', '20', 'portal', 'Minutes a client sign-in link works (once)', false)
on conflict (key) do nothing;

insert into app.alert_rule (rule, label, grp, who, tier, topic, enabled, fixed, hint) values
  ('proposal_accepted', 'A client accepted a proposal', 'projects', '{admin,sales,delivery}', 'normal', 'projects', true, false, null),
  ('payment_received', 'A client paid an invoice', 'projects', '{admin,sales,finance}', 'normal', 'projects', true, false, null),
  ('payment_failed', 'A card payment did not go through', 'projects', '{admin,finance}', 'normal', 'projects', true, false, 'The client was emailed (and texted when allowed) a way to try again.'),
  ('dispute_opened', 'A client disputed a card payment', 'projects', '{admin,finance}', 'urgent', 'projects', true, true, 'Answer it in the payment provider before the evidence date.'),
  ('refund_approval', 'A refund waits for an Admin', 'projects', '{admin}', 'urgent', 'projects', true, true, null),
  ('client_message', 'A client wrote on a project', 'projects', '{admin,sales,delivery}', 'normal', 'projects', true, false, null),
  ('change_asked', 'A client asked for a scope change', 'projects', '{admin,sales,delivery}', 'normal', 'projects', true, false, null),
  ('milestone_answered', 'A client answered a deliverable', 'projects', '{admin,delivery}', 'normal', 'projects', true, false, null),
  ('milestone_late', 'A milestone is past its date', 'projects', '{admin,delivery}', 'normal', 'projects', true, false, null)
on conflict (rule) do nothing;

-- Every role may record e-Transfers and wires up to its limit (no row: the role cannot). Owners always can.
insert into app.manual_payment_limit (role, max_cents) values ('admin', 10000000), ('finance', 2500000) on conflict (role) do nothing;

create function app.money_text(p_cents bigint, p_currency text) returns text language sql immutable set search_path = app as $$
  select upper(coalesce(p_currency, 'usd')) || ' ' || to_char(coalesce(p_cents, 0) / 100.0, 'FM999,999,999,990.00') $$;
create function app.setting_bool(p_key text, p_default boolean) returns boolean language sql stable security definer set search_path = app as $$
  select coalesce((select case when jsonb_typeof(value) = 'boolean' then (value #>> '{}')::boolean end from app.setting where key = p_key), p_default) $$;

-- ---------------------------------------------------------------- price list (packages and add-ons per service)
-- Never seeded: an Admin types our real prices. A proposal line is one of these or a line written for the project.
create table app.price_item (
  id           uuid primary key default gen_random_uuid(),
  service_slug text references app.service (slug) on delete set null,
  kind         text not null check (kind in ('package', 'addon')),
  name         text not null check (length(btrim(name)) between 2 and 120),
  detail       text check (detail is null or length(detail) <= 600),
  usd_cents    bigint check (usd_cents is null or usd_cents > 0),
  cad_cents    bigint check (cad_cents is null or cad_cents > 0),
  weeks        integer check (weeks is null or weeks between 1 and 104),
  active       boolean not null default true,
  sort         integer not null default 100,
  updated_at   timestamptz not null default now(),
  updated_by   uuid references app.staff (id) on delete set null,
  check (usd_cents is not null or cad_cents is not null)
);
create index price_item_service on app.price_item (service_slug, sort);
create index price_item_updated_by on app.price_item (updated_by);

-- ---------------------------------------------------------------- clients (customer accounts)
create table app.client (
  id                uuid primary key default gen_random_uuid(),
  email             text not null unique check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  name              text not null check (length(btrim(name)) >= 2),
  company           text,
  phone             text check (phone is null or phone ~ '^\+[0-9]{8,15}$'),
  country           text,
  lead_id           uuid references app.lead (id) on delete set null,
  second_name       text,
  second_email      text check (second_email is null or second_email = lower(second_email)),
  terms_version     text,
  terms_accepted_at timestamptz,
  created_at        timestamptz not null default now(),
  activated_at      timestamptz,
  last_sign_in_at   timestamptz,
  delete_asked_at   timestamptz,
  closed_at         timestamptz
);
create index client_lead on app.client (lead_id);
create index client_phone on app.client (phone);

create table app.client_link (
  token_sha256 text primary key check (token_sha256 ~ '^[0-9a-f]{64}$'),
  client_id    uuid not null references app.client (id) on delete cascade,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null,
  used_at      timestamptz
);
create index client_link_client on app.client_link (client_id, created_at desc);

-- ---------------------------------------------------------------- proposals
create table app.proposal (
  id            uuid primary key default gen_random_uuid(),
  enquiry_id    uuid not null references app.enquiry (id) on delete cascade,
  client_id     uuid references app.client (id) on delete set null,
  created_by    uuid references app.staff (id) on delete set null,
  status        text not null default 'draft' check (status in ('draft', 'sent', 'accepted', 'expired', 'withdrawn')),
  version       integer not null default 1,
  canadian      boolean not null default false,
  currency      text not null default 'usd' check (currency in ('usd', 'cad')),
  summary       text check (summary is null or length(summary) <= 4000),
  weeks         integer check (weeks is null or weeks between 1 and 104),
  deposit_pct   integer not null check (deposit_pct between 0 and 100),
  subtotal_cents bigint not null default 0 check (subtotal_cents >= 0),
  tax_bp        integer not null default 0 check (tax_bp between 0 and 3000),
  tax_cents     bigint not null default 0 check (tax_cents >= 0),
  total_cents   bigint not null default 0 check (total_cents >= 0),
  token_sha256  text unique check (token_sha256 ~ '^[0-9a-f]{64}$'),
  link_token    text,
  sent_at       timestamptz,
  expires_at    timestamptz,
  reminded_at   timestamptz,
  accepted_at   timestamptz,
  terms_version text,
  closed_reason text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
-- one live proposal per enquiry: a second one is refused while the first is a draft, sent or accepted
create unique index proposal_one_live on app.proposal (enquiry_id) where status in ('draft', 'sent', 'accepted');
create index proposal_enquiry on app.proposal (enquiry_id, created_at desc);
create index proposal_client on app.proposal (client_id);
create index proposal_created_by on app.proposal (created_by);
create index proposal_due on app.proposal (expires_at) where status = 'sent';

create table app.proposal_line (
  id            uuid primary key default gen_random_uuid(),
  proposal_id   uuid not null references app.proposal (id) on delete cascade,
  price_item_id uuid references app.price_item (id) on delete set null,
  name          text not null check (length(btrim(name)) between 2 and 120),
  detail        text check (detail is null or length(detail) <= 600),
  qty           integer not null default 1 check (qty between 1 and 100),
  unit_cents    bigint not null check (unit_cents > 0),
  amount_cents  bigint not null check (amount_cents > 0),
  sort          integer not null default 0
);
create index proposal_line_proposal on app.proposal_line (proposal_id, sort);
create index proposal_line_item on app.proposal_line (price_item_id);

create table app.proposal_milestone (
  id          uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references app.proposal (id) on delete cascade,
  title       text not null check (length(btrim(title)) between 2 and 160),
  week        integer not null check (week between 0 and 104),
  sort        integer not null default 0
);
create index proposal_milestone_proposal on app.proposal_milestone (proposal_id, sort);

-- ---------------------------------------------------------------- projects
create table app.project (
  id            uuid primary key default gen_random_uuid(),
  number        text not null unique,
  proposal_id   uuid not null unique references app.proposal (id),
  enquiry_id    uuid not null references app.enquiry (id),
  client_id     uuid not null references app.client (id),
  sales_id      uuid references app.staff (id) on delete set null,
  delivery_id   uuid references app.staff (id) on delete set null,
  status        text not null default 'accepted' check (status in ('accepted', 'signed', 'deposit_paid', 'live', 'delivered', 'closed', 'cancelled')),
  project_name  text not null,
  currency      text not null check (currency in ('usd', 'cad')),
  tax_bp        integer not null default 0,
  sow_request_id uuid references app.sign_request (id),
  starts_on     date,
  signed_at     timestamptz,
  started_at    timestamptz,
  delivered_at  timestamptz,
  closed_at     timestamptz,
  cancel_reason text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index project_enquiry on app.project (enquiry_id);
create index project_client on app.project (client_id, created_at desc);
create index project_sales on app.project (sales_id);
create index project_delivery on app.project (delivery_id);
create index project_status on app.project (status, created_at desc);
create index project_sow on app.project (sow_request_id);

create table app.status_flow (
  entity      text not null,
  from_status text not null,
  to_status   text not null,
  primary key (entity, from_status, to_status)
);
insert into app.status_flow (entity, from_status, to_status) values
  ('project', 'accepted', 'signed'), ('project', 'signed', 'deposit_paid'), ('project', 'deposit_paid', 'live'), ('project', 'live', 'delivered'),
  ('project', 'delivered', 'closed'), ('project', 'delivered', 'live'),
  ('project', 'accepted', 'cancelled'), ('project', 'signed', 'cancelled'), ('project', 'deposit_paid', 'cancelled'), ('project', 'live', 'cancelled');

create table app.status_log (
  id         bigint generated always as identity primary key,
  entity     text not null,
  entity_id  uuid not null,
  from_status text,
  to_status  text not null,
  actor      text,
  reason     text,
  at         timestamptz not null default now()
);
create index status_log_entity on app.status_log (entity, entity_id, at desc);

-- A project moves only along app.status_flow, and every move is written to the history.
create function app.project_status_guard() returns trigger language plpgsql security definer set search_path = app as $$
begin
  if tg_op = 'INSERT' then
    insert into app.status_log (entity, entity_id, from_status, to_status, actor) values ('project', new.id, null, new.status, coalesce(nullif(current_setting('app.staff_id', true), ''), 'client'));
    return new;
  end if;
  if new.status is distinct from old.status then
    if not exists (select 1 from app.status_flow where entity = 'project' and from_status = old.status and to_status = new.status) then
      raise exception 'A project cannot go from % to %.', replace(old.status, '_', ' '), replace(new.status, '_', ' ') using errcode = 'P0001';
    end if;
    insert into app.status_log (entity, entity_id, from_status, to_status, actor, reason)
    values ('project', new.id, old.status, new.status, coalesce(nullif(current_setting('app.staff_id', true), ''), 'system'), nullif(current_setting('app.status_reason', true), ''));
    new.updated_at := now();
  end if;
  return new;
end $$;
create trigger project_status_guard before insert or update of status on app.project for each row execute function app.project_status_guard();

create table app.milestone (
  id             uuid primary key default gen_random_uuid(),
  project_id     uuid not null references app.project (id) on delete cascade,
  title          text not null check (length(btrim(title)) between 2 and 160),
  due_on         date,
  needs_approval boolean not null default true,
  status         text not null default 'open' check (status in ('open', 'review', 'done')),
  note           text check (note is null or length(note) <= 1000),
  client_note    text check (client_note is null or length(client_note) <= 1000),
  sent_at        timestamptz,
  done_at        timestamptz,
  late_alerted_at timestamptz,
  sort           integer not null default 0
);
create index milestone_project on app.milestone (project_id, sort);
create index milestone_due on app.milestone (due_on) where status <> 'done';

create sequence app.invoice_seq start 1;
create table app.invoice (
  id             uuid primary key default gen_random_uuid(),
  number         text not null unique,
  project_id     uuid not null references app.project (id),
  client_id      uuid not null references app.client (id),
  kind           text not null check (kind in ('deposit', 'balance', 'change', 'other')),
  label          text not null check (length(btrim(label)) between 2 and 160),
  currency       text not null check (currency in ('usd', 'cad')),
  subtotal_cents bigint not null check (subtotal_cents > 0),
  tax_cents      bigint not null default 0 check (tax_cents >= 0),
  total_cents    bigint not null check (total_cents > 0),
  paid_cents     bigint not null default 0 check (paid_cents >= 0),
  status         text not null default 'open' check (status in ('open', 'paid', 'void')),
  issued_at      timestamptz not null default now(),
  due_on         date not null,
  paid_at        timestamptz,
  chased_at      timestamptz,
  chase_count    integer not null default 0,
  void_reason    text,
  created_by     uuid references app.staff (id) on delete set null,
  check (total_cents = subtotal_cents + tax_cents)
);
create index invoice_project on app.invoice (project_id, issued_at);
create index invoice_client on app.invoice (client_id, issued_at desc);
create index invoice_open on app.invoice (due_on) where status = 'open';
create index invoice_created_by on app.invoice (created_by);
revoke all on sequence app.invoice_seq from public, anon, authenticated;

create table app.scope_change (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references app.project (id) on delete cascade,
  asked_by    text not null check (asked_by in ('client', 'staff')),
  body        text not null check (length(btrim(body)) between 3 and 4000),
  status      text not null default 'asked' check (status in ('asked', 'quoted', 'accepted', 'declined', 'withdrawn')),
  amount_cents bigint check (amount_cents is null or amount_cents >= 0),
  weeks       integer check (weeks is null or weeks between 0 and 52),
  answer      text check (answer is null or length(answer) <= 2000),
  quoted_by   uuid references app.staff (id) on delete set null,
  quoted_at   timestamptz,
  answered_at timestamptz,
  invoice_id  uuid references app.invoice (id),
  created_at  timestamptz not null default now()
);
create index scope_change_project on app.scope_change (project_id, created_at desc);
create index scope_change_quoted_by on app.scope_change (quoted_by);
create index scope_change_invoice on app.scope_change (invoice_id);

create table app.project_message (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references app.project (id) on delete cascade,
  author     text not null check (author in ('client', 'staff')),
  staff_id   uuid references app.staff (id) on delete set null,
  body       text not null check (length(btrim(body)) between 1 and 4000),
  at         timestamptz not null default now()
);
create index project_message_project on app.project_message (project_id, at desc);
create index project_message_staff on app.project_message (staff_id);

create table app.refund_ask (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references app.project (id),
  payment_id   uuid not null references app.payment (id),
  amount_cents bigint not null check (amount_cents > 0),
  reason       text not null check (length(reason) between 3 and 500),
  asked_by     uuid not null references app.staff (id),
  status       text not null default 'waiting' check (status in ('waiting', 'approved', 'declined', 'done', 'failed')),
  decided_by   uuid references app.staff (id),
  decided_at   timestamptz,
  error        text,
  created_at   timestamptz not null default now()
);
create index refund_ask_project on app.refund_ask (project_id, created_at desc);
create index refund_ask_payment on app.refund_ask (payment_id);
create index refund_ask_asked_by on app.refund_ask (asked_by);
create index refund_ask_decided_by on app.refund_ask (decided_by);

-- ---------------------------------------------------------------- notices
-- One row per moment. Email always (the job is written here, in TokenRocket's look by the tick); the client sees the same
-- update in their account; an urgent one is also texted on the shared line (app.notice_texts_due).
create table app.notice (
  id          uuid primary key default gen_random_uuid(),
  audience    text not null check (audience in ('client', 'staff')),
  client_id   uuid references app.client (id) on delete cascade,
  project_id  uuid references app.project (id) on delete cascade,
  proposal_id uuid references app.proposal (id) on delete cascade,
  code        text not null check (code ~ '^[a-z][a-z_]{2,59}$'),
  vars        jsonb not null default '{}'::jsonb,
  urgent      boolean not null default false,
  dedupe      text unique,
  text_state  text not null default 'none' check (text_state in ('none', 'due', 'sent', 'skipped')),
  text_note   text,
  texted_to   text,
  texted_at   timestamptz,
  created_at  timestamptz not null default now(),
  check (audience = 'staff' or client_id is not null)
);
create index notice_client on app.notice (client_id, created_at desc);
create index notice_project on app.notice (project_id, created_at desc);
create index notice_proposal on app.notice (proposal_id);
create index notice_text_due on app.notice (created_at) where text_state = 'due';
create index notice_texted on app.notice (texted_to, texted_at) where text_state = 'sent';

create table app.job_mark (
  name     text primary key,
  last_day date not null
);

do $$
declare t text;
begin
  foreach t in array array['price_item', 'client', 'client_link', 'proposal', 'proposal_line', 'proposal_milestone', 'project', 'status_flow', 'status_log', 'milestone',
                           'invoice', 'scope_change', 'project_message', 'refund_ask', 'notice', 'job_mark'] loop
    execute format('alter table app.%I enable row level security', t);
    execute format('revoke all on app.%I from public, anon, authenticated, service_role', t);
  end loop;
end $$;

-- The facts every template reads, for one moment.
create function app.notice_facts(p_client uuid, p_project uuid, p_proposal uuid) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'name', c.name, 'email', c.email,
    'project_id', pj.id, 'number', coalesce(pj.number, e.number), 'project_name', coalesce(pj.project_name, e.project_name), 'status', pj.status,
    'proposal_id', pr.id, 'token', pr.link_token, 'expires_at', pr.expires_at, 'currency', coalesce(pj.currency, pr.currency),
    'total_cents', pr.total_cents, 'deposit_cents', round(pr.subtotal_cents * pr.deposit_pct / 100.0)::bigint
      + round(round(pr.subtotal_cents * pr.deposit_pct / 100.0) * pr.tax_bp / 10000.0)::bigint,
    'owner', (select split_part(s.name, ' ', 1) from app.staff s where s.id = coalesce(pj.delivery_id, pj.sales_id, pr.created_by))))
  from (select 1) one
  left join app.client c on c.id = p_client
  left join app.project pj on pj.id = p_project
  left join app.proposal pr on pr.id = coalesce(p_proposal, pj.proposal_id)
  left join app.enquiry e on e.id = pr.enquiry_id $$;

-- Write a notice and its emails. Client: one email to the client. Staff: one email to each desk address.
create function app.notify(p_code text, p_audience text, p_client uuid, p_project uuid, p_proposal uuid, p_vars jsonb default '{}'::jsonb, p_urgent boolean default false, p_dedupe text default null)
returns uuid language plpgsql security definer set search_path = app as $$
declare v_id uuid; v_facts jsonb; v_to text; a text;
begin
  v_facts := app.notice_facts(p_client, p_project, p_proposal) || coalesce(p_vars, '{}'::jsonb);
  insert into app.notice (audience, client_id, project_id, proposal_id, code, vars, urgent, dedupe, text_state)
  values (p_audience, p_client, p_project, p_proposal, p_code, v_facts, p_urgent, p_dedupe,
          case when p_audience = 'client' and p_urgent then 'due' else 'none' end)
  on conflict (dedupe) do nothing returning id into v_id;
  if v_id is null then return null; end if;
  if p_audience = 'client' then
    select email into v_to from app.client where id = p_client and closed_at is null;
    if v_to is not null then
      insert into app.email_job (code, to_address, category, data, dedupe_key) values (p_code, v_to, 'transactional', v_facts, 'notice|' || v_id) on conflict (dedupe_key) do nothing;
    end if;
  else
    for a in select lower(x) from jsonb_array_elements_text(coalesce(app.setting('email.staff_notify'), '[]'::jsonb)) x loop
      insert into app.email_job (code, to_address, category, data, dedupe_key) values (p_code, a, 'staff', v_facts, 'notice|' || v_id || '|' || a) on conflict (dedupe_key) do nothing;
    end loop;
  end if;
  perform app.live_bump(array['projects']);
  return v_id;
end $$;

-- ---------------------------------------------------------------- the statement of work (agreement kind 'sow')
insert into app.agreement_version (kind, version, title, body, body_sha256) select 'sow', 1, 'Statement of work', b, app.sha256_hex(b) from (select $sow$# Statement of work {{number}}

This statement of work is between {{provider}} ("TokenRocket", "we") and {{client_name}} ({{client_company}}, "you") for the project {{project_name}}. It is dated {{date}}.

## What we will do

{{summary}}

## What is included

{{lines}}

## Milestones

{{milestones}}

Dates count from the day your deposit is paid. We tell you at once if a date has to move, and why.

## Price and payment

- Project price: {{subtotal}}
- Tax: {{tax}}
- Total: {{total}}
- Deposit due now: {{deposit}} ({{deposit_pct}} percent of the project price, with its tax)
- The rest is invoiced when the work is delivered and is due within {{balance_days}} days of the invoice.

You pay by card through our payment provider, or by bank transfer when an invoice says so. Card numbers never reach TokenRocket.

## Changes

A change to the scope is agreed in writing in your client account before work on it starts. Each change shows its price and any change to the dates, and you accept it there. Work outside this statement is not started without your acceptance.

## Your part

You give us accurate information about your project, timely answers and approvals, and access to the accounts and materials the work needs. You are responsible for your project's legal and regulatory position, including any token, sale or listing, in every place you operate.

## No financial advice and no promised results

We provide marketing, community and launch services. Nothing we do or say is financial, investment, legal or tax advice. We do not promise token prices, exchange listings, trading volume, returns or any market result, and no payment depends on one.

## If you cancel

You may cancel by writing to us. If you cancel before work starts, we refund {{cancel_pct}} percent of the deposit. After work starts, the deposit is kept and you pay for milestones already delivered. We may end this statement if an invoice is unpaid 30 days after its due date, or if continuing would break the law.

## Ownership and confidentiality

The deliverables become yours when every invoice under this statement is paid. We may keep working copies for our records. Each of us keeps the other's private information confidential, during the project and after it.

## Liability

Our total liability under this statement is limited to the fees you paid under it. Neither of us is liable for lost profits or indirect losses.

## The rest

The TokenRocket terms at tokenrocket.ca/terms apply where this statement says nothing. The laws of Ontario, Canada govern this statement. You sign it electronically on your proposal page, and a certified copy is kept in your client account.$sow$ as b) x;

-- The values the statement of work is filled with, from the proposal (the page shows exactly this, and the signature
-- is accepted only for it).
create function app.sow_fields(p_proposal uuid) returns jsonb language sql stable security definer set search_path = app as $$
  with pr as (select * from app.proposal where id = p_proposal),
       dep as (select round(pr.subtotal_cents * pr.deposit_pct / 100.0)::bigint d from pr)
  select jsonb_build_object(
    'number', e.number, 'provider', coalesce(nullif(app.setting_text('brand.legal_name'), ''), 'TokenRocket'),
    'client_name', c.name, 'client_company', coalesce(nullif(c.company, ''), e.project_name), 'project_name', e.project_name,
    'date', to_char(coalesce(pr.sent_at, now()) at time zone 'America/Toronto', 'FMMonth FMDD, YYYY'),
    'summary', coalesce(nullif(btrim(pr.summary), ''), 'The services listed below, run as one plan for ' || e.project_name || '.'),
    'lines', (select string_agg('- ' || l.name || case when l.qty > 1 then ' x ' || l.qty else '' end || ': ' || app.money_text(l.amount_cents, pr.currency)
                 || coalesce('. ' || nullif(btrim(l.detail), ''), ''), E'\n' order by l.sort, l.name) from app.proposal_line l where l.proposal_id = pr.id),
    'milestones', coalesce((select string_agg('- Week ' || m.week || ': ' || m.title, E'\n' order by m.week, m.sort) from app.proposal_milestone m where m.proposal_id = pr.id),
                  '- One delivery at the end of the project'),
    'subtotal', app.money_text(pr.subtotal_cents, pr.currency),
    'tax', case when pr.tax_cents > 0 then app.money_text(pr.tax_cents, pr.currency) || ' HST' else 'None (outside Canada)' end,
    'total', app.money_text(pr.total_cents, pr.currency),
    'deposit', app.money_text(dep.d + round(dep.d * pr.tax_bp / 10000.0)::bigint, pr.currency),
    'deposit_pct', pr.deposit_pct::text,
    'balance_days', app.setting_int('billing.balance_due_days', 14)::text,
    'cancel_pct', app.setting_int('billing.cancel_refund_pct', 80)::text)
  from pr, dep, app.enquiry e, app.client c where e.id = pr.enquiry_id and c.id = pr.client_id $$;

-- ---------------------------------------------------------------- staff: price list (Admin)
create function app.admin_prices(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('items', coalesce((select jsonb_agg(to_jsonb(i) order by i.service_slug nulls last, i.sort, i.name) from app.price_item i), '[]'),
    'services', (select coalesce(jsonb_agg(jsonb_build_object('slug', slug, 'title', title) order by sort), '[]') from app.service)) $$;
create function app.admin_price_save(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare v_id uuid := nullif(p ->> 'id', '')::uuid; v_usd bigint; v_cad bigint; v_weeks integer;
begin
  begin
    v_usd := round(nullif(btrim(p ->> 'usd'), '')::numeric * 100); v_cad := round(nullif(btrim(p ->> 'cad'), '')::numeric * 100); v_weeks := nullif(btrim(p ->> 'weeks'), '')::integer;
  exception when others then raise exception 'Prices are amounts like 4500 or 4500.00, and weeks a whole number.' using errcode = 'P0001'; end;
  if v_usd is null and v_cad is null then raise exception 'Enter the price in USD, CAD or both.' using errcode = 'P0001'; end if;
  if coalesce(p ->> 'kind', '') not in ('package', 'addon') then raise exception 'Pick package or add-on.' using errcode = 'P0001'; end if;
  if v_id is null then
    insert into app.price_item (service_slug, kind, name, detail, usd_cents, cad_cents, weeks, active, sort, updated_by)
    values (nullif(p ->> 'service', ''), p ->> 'kind', btrim(p ->> 'name'), nullif(btrim(p ->> 'detail'), ''), v_usd, v_cad, v_weeks, coalesce((p ->> 'active')::boolean, true), coalesce(nullif(p ->> 'sort', '')::integer, 100), app.me())
    returning id into v_id;
  else
    update app.price_item set service_slug = nullif(p ->> 'service', ''), kind = p ->> 'kind', name = btrim(p ->> 'name'), detail = nullif(btrim(p ->> 'detail'), ''), usd_cents = v_usd, cad_cents = v_cad,
      weeks = v_weeks, active = coalesce((p ->> 'active')::boolean, active), sort = coalesce(nullif(p ->> 'sort', '')::integer, sort), updated_at = now(), updated_by = app.me() where id = v_id;
    if not found then raise exception 'That price was not found.' using errcode = 'P0001'; end if;
  end if;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'price_save', v_id::text, jsonb_build_object('usd_cents', v_usd, 'cad_cents', v_cad));
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- An Admin publishes a new wording of the statement of work (a new version; signed ones keep theirs).
create function app.admin_sow(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select coalesce(app.agreement_current('sow'), '{}'::jsonb) || jsonb_build_object('versions', (select coalesce(jsonb_agg(jsonb_build_object('version', version, 'published_at', published_at) order by version desc), '[]') from app.agreement_version where kind = 'sow')) $$;
create function app.admin_sow_publish(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
begin
  if position('{{number}}' in coalesce(p ->> 'body', '')) = 0 or position('{{total}}' in coalesce(p ->> 'body', '')) = 0 then
    raise exception 'Keep the {{number}} and {{total}} fields in the text.' using errcode = 'P0001';
  end if;
  return app.agreement_publish(app.me(), jsonb_build_object('kind', 'sow', 'title', coalesce(nullif(btrim(p ->> 'title'), ''), 'Statement of work'), 'body', p ->> 'body'));
end $$;

-- ---------------------------------------------------------------- staff: proposals
create function app.proposal_row(pr app.proposal) returns jsonb language sql stable security definer set search_path = app as $$
  select to_jsonb(pr) - 'token_sha256' - 'link_token' || jsonb_build_object(
    'lines', (select coalesce(jsonb_agg(to_jsonb(l) order by l.sort), '[]') from app.proposal_line l where l.proposal_id = pr.id),
    'milestones', (select coalesce(jsonb_agg(to_jsonb(m) order by m.week, m.sort), '[]') from app.proposal_milestone m where m.proposal_id = pr.id),
    'created_by_name', (select name from app.staff where id = pr.created_by),
    'project_id', (select id from app.project where proposal_id = pr.id)) $$;

create function app.proposal_editor(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('enquiry', jsonb_build_object('id', e.id, 'number', e.number, 'status', e.status, 'project_name', e.project_name, 'services', e.services, 'budget_band', e.budget_band,
      'chain', e.chain, 'timeline', e.timeline, 'lead_id', e.lead_id, 'assignee_id', e.assignee_id, 'assignee_name', (select name from app.staff where id = e.assignee_id)),
    'client', jsonb_build_object('name', l.name, 'country', l.country,
      'email', case when app.my_role() = 'admin' or l.owner_id = app.me() then l.email else app.mask(l.email) end),
    'proposals', (select coalesce(jsonb_agg(app.proposal_row(x) order by x.created_at desc), '[]') from app.proposal x where x.enquiry_id = e.id),
    'prices', (select coalesce(jsonb_agg(to_jsonb(i) order by i.service_slug = any (e.services) desc, i.kind, i.sort, i.name), '[]') from app.price_item i where i.active),
    'defaults', jsonb_build_object('deposit_pct', app.setting_int('billing.deposit_pct', 50), 'canadian', coalesce(l.country = 'CA', false),
      'tax_bp_ca', app.setting_int('billing.tax_bp_ca', 1300), 'valid_days', app.setting_int('proposals.valid_days', 7)))
  from app.enquiry e join app.lead l on l.id = e.lead_id where e.id = (p ->> 'enquiry_id')::uuid $$;

create function app.proposal_may_edit(e app.enquiry, pr app.proposal) returns void language plpgsql stable security definer set search_path = app as $$
begin
  if app.my_role() not in ('admin', 'sales') then raise exception 'Proposals are written by Sales or an Admin.' using errcode = '42501'; end if;
  if app.my_role() <> 'admin' and e.assignee_id is not null and e.assignee_id <> app.me() and (pr.id is null or pr.created_by is distinct from app.me()) then
    raise exception 'This enquiry belongs to a colleague. Ask them, or an Admin, to send the proposal.' using errcode = '42501';
  end if;
end $$;

-- p: enquiry_id, summary, weeks, deposit_pct, canadian, currency, lines [{item_id?, name?, detail?, qty, amount?}], milestones [{title, week}]
create function app.proposal_save(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare e app.enquiry; pr app.proposal; l jsonb; i app.price_item; m jsonb; v_amount bigint; v_qty integer; v_sub bigint := 0; v_sort integer := 0;
  v_canadian boolean := coalesce((p ->> 'canadian')::boolean, false); v_cur text := coalesce(nullif(p ->> 'currency', ''), case when coalesce((p ->> 'canadian')::boolean, false) then 'cad' else 'usd' end);
  v_dep integer := coalesce(nullif(p ->> 'deposit_pct', '')::integer, app.setting_int('billing.deposit_pct', 50)); v_tax integer;
begin
  select * into e from app.enquiry where id = (p ->> 'enquiry_id')::uuid for update;
  if e.id is null then raise exception 'That enquiry was not found.' using errcode = 'P0001'; end if;
  select * into pr from app.proposal where enquiry_id = e.id and status in ('draft', 'sent', 'accepted') for update;
  perform app.proposal_may_edit(e, pr);
  if pr.id is not null and pr.status <> 'draft' then raise exception 'This enquiry already has a proposal that was sent. Withdraw it first to write a new one.' using errcode = 'P0001'; end if;
  if v_cur not in ('usd', 'cad') then raise exception 'Pick USD or CAD.' using errcode = 'P0001'; end if;
  if v_dep < 0 or v_dep > 100 then raise exception 'The deposit is a percent from 0 to 100.' using errcode = 'P0001'; end if;
  if jsonb_typeof(p -> 'lines') <> 'array' or jsonb_array_length(p -> 'lines') = 0 then raise exception 'Add at least one line from the price list or one written for this project.' using errcode = 'P0001'; end if;
  v_tax := case when v_canadian then app.setting_int('billing.tax_bp_ca', 1300) else 0 end;
  if pr.id is null then
    insert into app.proposal (enquiry_id, created_by, deposit_pct, currency) values (e.id, app.me(), v_dep, v_cur) returning * into pr;
  end if;
  delete from app.proposal_line where proposal_id = pr.id;
  delete from app.proposal_milestone where proposal_id = pr.id;
  for l in select * from jsonb_array_elements(p -> 'lines') loop
    v_sort := v_sort + 1;
    v_qty := coalesce(nullif(l ->> 'qty', '')::integer, 1);
    if v_qty < 1 or v_qty > 100 then raise exception 'A quantity is a whole number from 1 to 100.' using errcode = 'P0001'; end if;
    i := null;
    if nullif(l ->> 'item_id', '') is not null then
      select * into i from app.price_item where id = (l ->> 'item_id')::uuid and active;
      if i.id is null then raise exception 'A price on this proposal is no longer on the price list.' using errcode = 'P0001'; end if;
      v_amount := case v_cur when 'cad' then i.cad_cents else i.usd_cents end;
      if v_amount is null then raise exception '% has no % price on the price list.', i.name, upper(v_cur) using errcode = 'P0001'; end if;
    else
      begin v_amount := round(nullif(btrim(l ->> 'amount'), '')::numeric * 100); exception when others then v_amount := null; end;
      if v_amount is null or v_amount <= 0 then raise exception 'Give each written line a name and a price above zero.' using errcode = 'P0001'; end if;
      if length(btrim(coalesce(l ->> 'name', ''))) < 2 then raise exception 'Give each written line a name.' using errcode = 'P0001'; end if;
    end if;
    insert into app.proposal_line (proposal_id, price_item_id, name, detail, qty, unit_cents, amount_cents, sort)
    values (pr.id, i.id, coalesce(i.name, btrim(l ->> 'name')), coalesce(nullif(btrim(l ->> 'detail'), ''), i.detail), v_qty, v_amount, v_amount * v_qty, v_sort);
    v_sub := v_sub + v_amount * v_qty;
  end loop;
  v_sort := 0;
  if jsonb_typeof(p -> 'milestones') = 'array' then
    for m in select * from jsonb_array_elements(p -> 'milestones') loop
      continue when length(btrim(coalesce(m ->> 'title', ''))) = 0;
      v_sort := v_sort + 1;
      insert into app.proposal_milestone (proposal_id, title, week, sort) values (pr.id, btrim(m ->> 'title'), greatest(0, least(104, coalesce(nullif(m ->> 'week', '')::integer, 0))), v_sort);
    end loop;
  end if;
  if v_sub > 100000000000 then raise exception 'That total is too large. Check the amounts.' using errcode = 'P0001'; end if;
  update app.proposal set summary = nullif(btrim(left(p ->> 'summary', 4000)), ''), weeks = nullif(p ->> 'weeks', '')::integer, deposit_pct = v_dep, canadian = v_canadian, currency = v_cur,
    subtotal_cents = v_sub, tax_bp = v_tax, tax_cents = round(v_sub * v_tax / 10000.0)::bigint, total_cents = v_sub + round(v_sub * v_tax / 10000.0)::bigint, updated_at = now()
  where id = pr.id;
  perform app.note_activity('proposal_saved', 'Proposal draft saved for ' || e.number, '/staff/proposals/' || e.id, app.me()::text, 'proposal', pr.id::text);
  perform app.live_bump(array['proposals', 'enquiries']);
  return jsonb_build_object('ok', true, 'id', pr.id);
end $$;

-- p: id, token, token_sha256. The token is kept for the client's emails (reminders); the page finds it by its hash.
create function app.proposal_send(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare pr app.proposal; e app.enquiry; l app.lead; v_client uuid;
begin
  select * into pr from app.proposal where id = (p ->> 'id')::uuid for update;
  if pr.id is null then raise exception 'That proposal was not found.' using errcode = 'P0001'; end if;
  select * into e from app.enquiry where id = pr.enquiry_id for update;
  perform app.proposal_may_edit(e, pr);
  if pr.status <> 'draft' then raise exception 'This proposal was already sent.' using errcode = 'P0001'; end if;
  if pr.total_cents <= 0 or not exists (select 1 from app.proposal_line where proposal_id = pr.id) then raise exception 'Add a line with a price before sending.' using errcode = 'P0001'; end if;
  if coalesce(p ->> 'token_sha256', '') !~ '^[0-9a-f]{64}$' or coalesce(p ->> 'token', '') !~ '^[A-Za-z0-9_-]{20,64}$' then raise exception 'That did not work. Try again.' using errcode = 'P0001'; end if;
  select * into l from app.lead where id = e.lead_id;
  if coalesce(l.email, '') = '' then raise exception 'This lead has no email address, so the proposal cannot be sent.' using errcode = 'P0001'; end if;
  insert into app.client (email, name, phone, country, lead_id) values (lower(l.email), coalesce(nullif(btrim(l.name), ''), e.project_name), l.phone, l.country, l.id)
  on conflict (email) do update set phone = coalesce(app.client.phone, excluded.phone), country = coalesce(app.client.country, excluded.country), lead_id = coalesce(app.client.lead_id, excluded.lead_id)
  returning id into v_client;
  update app.proposal set status = 'sent', client_id = v_client, token_sha256 = p ->> 'token_sha256', link_token = p ->> 'token', sent_at = now(), reminded_at = null,
    expires_at = now() + make_interval(days => app.setting_int('proposals.valid_days', 7)), updated_at = now() where id = pr.id;
  update app.enquiry set status = 'proposal', assignee_id = coalesce(assignee_id, app.me()), updated_at = now() where id = e.id;
  update app.lead set status = 'quoted', last_contact_at = now(), first_reply_at = coalesce(first_reply_at, now()), updated_at = now() where id = e.lead_id and status in ('new', 'contacted', 'qualified');
  perform app.notify('proposal_ready', 'client', v_client, null, pr.id, '{}'::jsonb, false, 'proposal_ready|' || pr.id);
  perform app.note_activity('proposal_sent', 'Proposal sent for ' || e.number, '/staff/proposals/' || e.id, app.me()::text, 'proposal', pr.id::text);
  perform app.live_bump(array['proposals', 'enquiries', 'leads']);
  return jsonb_build_object('ok', true);
end $$;

create function app.proposal_withdraw(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare pr app.proposal; e app.enquiry;
begin
  select * into pr from app.proposal where id = (p ->> 'id')::uuid for update;
  if pr.id is null then raise exception 'That proposal was not found.' using errcode = 'P0001'; end if;
  select * into e from app.enquiry where id = pr.enquiry_id;
  perform app.proposal_may_edit(e, pr);
  if pr.status not in ('draft', 'sent') then raise exception 'Only a draft or a sent proposal can be withdrawn.' using errcode = 'P0001'; end if;
  update app.proposal set status = 'withdrawn', closed_reason = nullif(btrim(left(p ->> 'reason', 300)), ''), updated_at = now() where id = pr.id;
  update app.enquiry set status = 'reviewing', updated_at = now() where id = e.id and status = 'proposal';
  if pr.status = 'sent' then perform app.notify('proposal_withdrawn', 'client', pr.client_id, null, pr.id, jsonb_build_object('reason', nullif(btrim(left(p ->> 'reason', 300)), '')), false, 'proposal_withdrawn|' || pr.id); end if;
  perform app.note_activity('proposal_withdrawn', 'Proposal withdrawn for ' || e.number, '/staff/proposals/' || e.id, app.me()::text, 'proposal', pr.id::text);
  perform app.live_bump(array['proposals', 'enquiries']);
  return jsonb_build_object('ok', true);
end $$;

-- Reopen: a new draft copied from an expired or withdrawn proposal (the old one stays as it was).
create function app.proposal_reopen(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare pr app.proposal; e app.enquiry; v_id uuid;
begin
  select * into pr from app.proposal where id = (p ->> 'id')::uuid;
  if pr.id is null or pr.status not in ('expired', 'withdrawn') then raise exception 'Only an expired or withdrawn proposal can be reopened.' using errcode = 'P0001'; end if;
  select * into e from app.enquiry where id = pr.enquiry_id for update;
  perform app.proposal_may_edit(e, pr);
  if exists (select 1 from app.proposal where enquiry_id = e.id and status in ('draft', 'sent', 'accepted')) then raise exception 'This enquiry already has a live proposal.' using errcode = 'P0001'; end if;
  insert into app.proposal (enquiry_id, created_by, version, canadian, currency, summary, weeks, deposit_pct, subtotal_cents, tax_bp, tax_cents, total_cents)
  values (e.id, app.me(), pr.version + 1, pr.canadian, pr.currency, pr.summary, pr.weeks, pr.deposit_pct, pr.subtotal_cents, pr.tax_bp, pr.tax_cents, pr.total_cents) returning id into v_id;
  insert into app.proposal_line (proposal_id, price_item_id, name, detail, qty, unit_cents, amount_cents, sort) select v_id, price_item_id, name, detail, qty, unit_cents, amount_cents, sort from app.proposal_line where proposal_id = pr.id;
  insert into app.proposal_milestone (proposal_id, title, week, sort) select v_id, title, week, sort from app.proposal_milestone where proposal_id = pr.id;
  update app.enquiry set status = 'reviewing', updated_at = now() where id = e.id;
  perform app.live_bump(array['proposals', 'enquiries']);
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- ---------------------------------------------------------------- the client's proposal page (the link is the key)
create function app.proposal_view(p_token_sha256 text) returns jsonb language sql stable security definer set search_path = app as $$
  select app.proposal_row(pr) || jsonb_build_object(
    'number', e.number, 'project_name', e.project_name, 'live', pr.status = 'sent' and pr.expires_at > now(),
    'client', jsonb_build_object('id', c.id, 'name', c.name, 'email', c.email),
    'sow', case when pr.status in ('sent', 'accepted') then app.sow_fields(pr.id) end,
    'terms_version', app.setting_text('billing.terms_version'),
    'project', (select jsonb_build_object('id', pj.id, 'status', pj.status, 'signed', pj.signed_at is not null,
        'deposit', (select jsonb_build_object('id', i.id, 'number', i.number, 'status', i.status, 'total_cents', i.total_cents, 'currency', i.currency) from app.invoice i where i.project_id = pj.id and i.kind = 'deposit' and i.status <> 'void' order by i.issued_at limit 1),
        'document_id', (select q.document_id from app.sign_request q where q.id = pj.sow_request_id))
      from app.project pj where pj.proposal_id = pr.id))
  from app.proposal pr join app.enquiry e on e.id = pr.enquiry_id join app.client c on c.id = pr.client_id
  where pr.token_sha256 = p_token_sha256 and length(p_token_sha256) = 64 $$;

-- The next invoice number of a project: its number, a dash and a count.
create function app.invoice_add(p_project uuid, p_kind text, p_label text, p_subtotal bigint, p_staff uuid default null) returns uuid language plpgsql security definer set search_path = app as $$
declare pj app.project; v_id uuid; v_tax bigint;
begin
  select * into pj from app.project where id = p_project;
  if p_subtotal is null or p_subtotal <= 0 then raise exception 'An invoice needs an amount above zero.' using errcode = 'P0001'; end if;
  v_tax := round(p_subtotal * pj.tax_bp / 10000.0)::bigint;
  insert into app.invoice (number, project_id, client_id, kind, label, currency, subtotal_cents, tax_cents, total_cents, due_on, created_by)
  values (pj.number || '-' || ((select count(*) from app.invoice where project_id = pj.id) + 1), pj.id, pj.client_id, p_kind, p_label, pj.currency, p_subtotal, v_tax, p_subtotal + v_tax,
          case when p_kind = 'deposit' then (now() at time zone 'America/Toronto')::date else (now() at time zone 'America/Toronto')::date + app.setting_int('billing.balance_due_days', 14) end, p_staff)
  returning id into v_id;
  if p_kind <> 'deposit' then perform app.notify('invoice_ready', 'client', pj.client_id, pj.id, null, jsonb_build_object('invoice_id', v_id, 'invoice', (select number from app.invoice where id = v_id),
    'amount_cents', p_subtotal + v_tax, 'label', p_label), false, 'invoice_ready|' || v_id); end if;
  perform app.live_bump(array['projects', 'payments']);
  return v_id;
end $$;

-- Accept: once, before it expires. Books the project at once (status accepted), with its milestones and the deposit
-- invoice; the client account is ready; the enquiry and lead are won. Returns what the signature step needs.
create function app.proposal_accept(p_token_sha256 text, p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare pr app.proposal; e app.enquiry; c app.client; v_project uuid; v_dep bigint; v_first boolean := false;
begin
  select * into pr from app.proposal where token_sha256 = p_token_sha256 and length(p_token_sha256) = 64 for update;
  if pr.id is null then raise exception 'This proposal link is not valid.' using errcode = 'P0001'; end if;
  if pr.status = 'accepted' then
    select id into v_project from app.project where proposal_id = pr.id;
  else
    if pr.status <> 'sent' then raise exception 'This proposal is no longer open. Reply to the proposal email and we send a fresh one.' using errcode = 'P0001'; end if;
    if pr.expires_at <= now() then raise exception 'This proposal has expired. Reply to the proposal email and we send a fresh one.' using errcode = 'P0001'; end if;
    if not coalesce((p ->> 'terms')::boolean, false) then raise exception 'Tick the box to accept the statement of work and the terms.' using errcode = 'P0001'; end if;
    select * into e from app.enquiry where id = pr.enquiry_id for update;
    update app.proposal set status = 'accepted', accepted_at = now(), terms_version = app.setting_text('billing.terms_version'), updated_at = now() where id = pr.id;
    insert into app.project (number, proposal_id, enquiry_id, client_id, sales_id, project_name, currency, tax_bp)
    values (e.number, pr.id, e.id, pr.client_id, coalesce(pr.created_by, e.assignee_id), e.project_name, pr.currency, pr.tax_bp) returning id into v_project;
    insert into app.milestone (project_id, title, sort) select v_project, m.title, row_number() over (order by m.week, m.sort) from app.proposal_milestone m where m.proposal_id = pr.id;
    v_dep := round(pr.subtotal_cents * pr.deposit_pct / 100.0)::bigint;
    if v_dep > 0 then perform app.invoice_add(v_project, 'deposit', 'Deposit (' || pr.deposit_pct || ' percent)', v_dep); end if;
    update app.enquiry set status = 'won', updated_at = now() where id = e.id;
    update app.lead set status = 'won', closed_at = now(), updated_at = now() where id = e.lead_id;
    select activated_at is null into v_first from app.client where id = pr.client_id;
    update app.client set activated_at = coalesce(activated_at, now()), terms_version = app.setting_text('billing.terms_version'), terms_accepted_at = now() where id = pr.client_id;
    perform app.notify('proposal_accepted', 'client', pr.client_id, v_project, pr.id, jsonb_build_object('new_account', v_first), false, 'proposal_accepted|' || pr.id);
    perform app.notify('staff_proposal_accepted', 'staff', pr.client_id, v_project, pr.id, '{}'::jsonb, false, 'staff_proposal_accepted|' || pr.id);
    perform app.alert_raise('proposal_accepted', 'Proposal accepted: ' || e.number, e.project_name, '/staff/projects/' || v_project);
    perform app.todo_open('project_kickoff:' || v_project, 'project_kickoff', 'Assign a delivery lead for ' || e.number, 'admin', '/staff/projects/' || v_project, 2);
    perform app.note_activity('proposal_accepted', 'Proposal accepted for ' || e.number, '/staff/projects/' || v_project, 'client', 'project', v_project::text);
    perform app.live_bump(array['projects', 'proposals', 'enquiries', 'leads', 'todos']);
  end if;
  select * into c from app.client where id = pr.client_id;
  return jsonb_build_object('project_id', v_project, 'client_id', c.id, 'signer_name', c.name, 'signer_email', c.email, 'fields', app.sow_fields(pr.id),
    'signed', (select signed_at is not null from app.project where id = v_project));
end $$;

-- A signed statement of work moves its project to signed (whichever page or job completed the signature).
create function app.project_sow_signed() returns trigger language plpgsql security definer set search_path = app as $$
declare pj app.project;
begin
  if new.status = 'signed' and old.status is distinct from 'signed' and new.subject like 'project:%' then
    select * into pj from app.project where id = substr(new.subject, 9)::uuid for update;
    if pj.id is null then return new; end if;
    update app.project set sow_request_id = new.id, signed_at = coalesce(signed_at, now()), status = case when status = 'accepted' then 'signed' else status end where id = pj.id;
    perform app.notify('sow_signed', 'client', pj.client_id, pj.id, null, '{}'::jsonb, false, 'sow_signed|' || pj.id);
    perform app.note_activity('sow_signed', 'Statement of work signed for ' || pj.number, '/staff/projects/' || pj.id, 'client', 'project', pj.id::text);
  end if;
  return new;
end $$;
create trigger sign_request_project after update of status on app.sign_request for each row execute function app.project_sow_signed();

-- ---------------------------------------------------------------- paying an invoice
-- p: invoice_id, token_sha256 (the new pay link), and either client_id (signed in) or proposal_token_sha256 (the
-- proposal page). The deposit is paid only after the statement of work is signed.
create function app.invoice_pay_begin(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare i app.invoice; pj app.project; c app.client; v_id uuid; v_client uuid := nullif(p ->> 'client_id', '')::uuid;
begin
  if v_client is null and p ->> 'proposal_token_sha256' is not null then
    select pr.client_id into v_client from app.proposal pr where pr.token_sha256 = p ->> 'proposal_token_sha256' and pr.status = 'accepted';
  end if;
  select * into i from app.invoice where id = (p ->> 'invoice_id')::uuid for update;
  if i.id is null or v_client is null or i.client_id <> v_client then raise exception 'That invoice was not found.' using errcode = 'P0001'; end if;
  if i.status = 'paid' then raise exception 'This invoice is already paid. Thank you.' using errcode = 'P0001'; end if;
  if i.status <> 'open' then raise exception 'This invoice is no longer due.' using errcode = 'P0001'; end if;
  select * into pj from app.project where id = i.project_id;
  if pj.status = 'cancelled' then raise exception 'This project was cancelled, so the invoice is not due.' using errcode = 'P0001'; end if;
  if i.kind = 'deposit' and pj.signed_at is null then raise exception 'Sign the statement of work first, then pay the deposit.' using errcode = 'P0001'; end if;
  if coalesce(p ->> 'token_sha256', '') !~ '^[0-9a-f]{64}$' then raise exception 'That did not work. Try again.' using errcode = 'P0001'; end if;
  select * into c from app.client where id = i.client_id;
  if c.closed_at is not null then raise exception 'This account is closed. Write to us to pay.' using errcode = 'P0001'; end if;
  update app.payment_request set status = 'canceled' where reference = i.number and status = 'open';
  insert into app.payment_request (token_sha256, reference, party_id, kind, amount_cents, reason, expires_at)
  values (p ->> 'token_sha256', i.number, c.id, 'charge', i.total_cents - i.paid_cents, i.label || ', ' || pj.number, now() + interval '2 hours') returning id into v_id;
  return jsonb_build_object('payreq_id', v_id, 'reference', i.number, 'amount_cents', i.total_cents - i.paid_cents, 'currency', i.currency,
    'party', jsonb_build_object('id', c.id, 'email', c.email, 'name', c.name), 'customer_id', (select customer_id from app.payment_customer where party_id = c.id));
end $$;

-- What the pay page shows for a pay link (the link is the key).
create function app.invoice_pay_view(p_token_sha256 text) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('invoice_id', i.id, 'number', i.number, 'label', i.label, 'project', pj.number, 'project_name', pj.project_name, 'project_id', pj.id, 'currency', i.currency,
    'subtotal_cents', i.subtotal_cents, 'tax_cents', i.tax_cents, 'total_cents', i.total_cents, 'paid_cents', i.paid_cents, 'due_cents', f.amount_cents, 'status', i.status,
    'proposal_token', (select pr.link_token from app.proposal pr where pr.id = pj.proposal_id and i.kind = 'deposit'))
  from app.payment_request f join app.invoice i on i.number = f.reference join app.project pj on pj.id = i.project_id where f.token_sha256 = p_token_sha256 $$;

-- What was taken for an invoice: card charges (captured less refunded) and payments recorded by hand.
create function app.invoice_sync(p_reference text) returns void language plpgsql security definer set search_path = app as $$
declare i app.invoice; v_paid bigint; pj app.project;
begin
  select * into i from app.invoice where number = p_reference for update;
  if i.id is null then return; end if;
  select coalesce(sum(case when kind = 'charge' then captured_cents - refunded_cents else amount_cents - refunded_cents end), 0) into v_paid
    from app.payment where reference = p_reference and kind in ('charge', 'manual') and status = 'succeeded';
  update app.invoice set paid_cents = greatest(v_paid, 0) where id = i.id;
  if i.status = 'open' and v_paid >= i.total_cents then
    update app.invoice set status = 'paid', paid_at = now() where id = i.id;
    select * into pj from app.project where id = i.project_id for update;
    if i.kind = 'deposit' and pj.status = 'signed' then
      update app.project set status = 'deposit_paid', starts_on = (now() at time zone 'America/Toronto')::date where id = pj.id;
      update app.milestone m set due_on = (now() at time zone 'America/Toronto')::date + 7 * pm.week
        from app.proposal_milestone pm where m.project_id = pj.id and pm.proposal_id = pj.proposal_id and pm.title = m.title and m.due_on is null;
    end if;
    perform app.notify('payment_receipt', 'client', i.client_id, i.project_id, null, jsonb_build_object('invoice_id', i.id, 'invoice', i.number, 'amount_cents', i.total_cents, 'label', i.label, 'kind', i.kind), false, 'payment_receipt|' || i.id);
    perform app.notify('staff_payment_received', 'staff', i.client_id, i.project_id, null, jsonb_build_object('invoice', i.number, 'amount_cents', i.total_cents, 'label', i.label), false, 'staff_payment_received|' || i.id);
    perform app.alert_raise('payment_received', 'Paid: ' || i.number, app.money_text(i.total_cents, i.currency), '/staff/projects/' || i.project_id);
    perform app.todo_done('invoice_overdue:' || i.id);
    perform app.note_activity('invoice_paid', 'Invoice ' || i.number || ' was paid', '/staff/projects/' || i.project_id, 'system', 'invoice', i.id::text);
  end if;
  perform app.live_bump(array['projects', 'payments']);
end $$;

create function app.payment_project_notice() returns trigger language plpgsql security definer set search_path = app as $$
declare i app.invoice;
begin
  select * into i from app.invoice where number = new.reference;
  if i.id is null then return new; end if;
  if new.kind in ('charge', 'manual') then perform app.invoice_sync(new.reference); end if;
  if new.kind = 'charge' and new.status = 'failed' and (tg_op = 'INSERT' or old.status is distinct from 'failed') then
    perform app.notify('payment_failed', 'client', i.client_id, i.project_id, null, jsonb_build_object('invoice_id', i.id, 'invoice', i.number, 'amount_cents', new.amount_cents, 'error', left(new.error, 200)), true, 'payment_failed|' || new.id);
    perform app.notify('staff_payment_failed', 'staff', i.client_id, i.project_id, null, jsonb_build_object('invoice', i.number, 'amount_cents', new.amount_cents), false, 'staff_payment_failed|' || new.id);
    perform app.alert_raise('payment_failed', 'Card did not go through: ' || i.number, null, '/staff/projects/' || i.project_id);
  end if;
  if tg_op = 'UPDATE' and new.kind in ('charge', 'manual') and new.refunded_cents > old.refunded_cents then
    perform app.notify('refund_issued', 'client', i.client_id, i.project_id, null, jsonb_build_object('invoice', i.number, 'amount_cents', new.refunded_cents - old.refunded_cents, 'card', new.card_last4), false,
      'refund_issued|' || new.id || '|' || new.refunded_cents);
    update app.refund_ask set status = 'done' where payment_id = new.id and status = 'approved';
  end if;
  return new;
end $$;
create trigger payment_project_notice after insert or update of status, refunded_cents, captured_cents on app.payment for each row execute function app.payment_project_notice();

create function app.dispute_project_notice() returns trigger language plpgsql security definer set search_path = app as $$
declare i app.invoice;
begin
  select inv.* into i from app.payment y join app.invoice inv on inv.number = y.reference where y.id = new.payment_id;
  if i.id is null then return new; end if;
  perform app.notify('staff_dispute_opened', 'staff', i.client_id, i.project_id, null, jsonb_build_object('invoice', i.number, 'amount_cents', new.amount_cents, 'reason', new.reason,
    'evidence_due_at', new.evidence_due_at), false, 'staff_dispute_opened|' || new.dispute_id);
  perform app.alert_raise('dispute_opened', 'Card payment disputed: ' || i.number, coalesce(new.reason, ''), '/staff/projects/' || i.project_id);
  perform app.todo_open('dispute:' || new.dispute_id, 'dispute', 'Answer the dispute on ' || i.number, 'finance', '/staff/projects/' || i.project_id, 1);
  return new;
end $$;
create trigger payment_dispute_project after insert on app.payment_dispute for each row execute function app.dispute_project_notice();

-- ---------------------------------------------------------------- staff: projects
create function app.project_card(pj app.project) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('id', pj.id, 'number', pj.number, 'status', pj.status, 'project_name', pj.project_name, 'currency', pj.currency, 'created_at', pj.created_at,
    'client_name', c.name, 'sales_name', (select name from app.staff where id = pj.sales_id), 'delivery_name', (select name from app.staff where id = pj.delivery_id),
    'total_cents', (select total_cents from app.proposal where id = pj.proposal_id)
       + (select coalesce(sum(total_cents), 0) from app.invoice where project_id = pj.id and kind in ('change', 'other') and status <> 'void'),
    'paid_cents', (select coalesce(sum(paid_cents), 0) from app.invoice where project_id = pj.id and status <> 'void'),
    'open_cents', (select coalesce(sum(total_cents - paid_cents), 0) from app.invoice where project_id = pj.id and status = 'open'),
    'overdue', exists (select 1 from app.invoice where project_id = pj.id and status = 'open' and due_on < (now() at time zone 'America/Toronto')::date),
    'next_milestone', (select jsonb_build_object('title', m.title, 'due_on', m.due_on, 'status', m.status) from app.milestone m where m.project_id = pj.id and m.status <> 'done' order by m.sort limit 1),
    'waiting_client', (select count(*) from app.milestone m where m.project_id = pj.id and m.status = 'review') + (select count(*) from app.scope_change s where s.project_id = pj.id and s.status = 'quoted'),
    'asks', (select count(*) from app.scope_change s where s.project_id = pj.id and s.status = 'asked'))
  from app.client c where c.id = pj.client_id $$;

create function app.projects_list(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(app.project_card(pj) order by pj.created_at desc), '[]'),
    'counts', (select jsonb_object_agg(status, n) from (select status, count(*) n from app.project group by status) x))
  from (select * from app.project pj
         where (p ->> 'status' is null or pj.status = p ->> 'status' or (p ->> 'status' = 'now' and pj.status in ('accepted', 'signed', 'deposit_paid', 'live', 'delivered')))
           and (coalesce((p ->> 'mine')::boolean, false) is false or app.me() in (pj.sales_id, pj.delivery_id))
           and (coalesce(p ->> 'q', '') = '' or pj.number ilike '%' || (p ->> 'q') || '%' or pj.project_name ilike '%' || (p ->> 'q') || '%')
         order by pj.created_at desc limit app.lim(p) offset app.off(p)) pj $$;

create function app.project_get(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select app.project_card(pj) || jsonb_build_object(
    'proposal', app.proposal_row(pr), 'enquiry_id', pj.enquiry_id, 'lead_id', (select lead_id from app.enquiry where id = pj.enquiry_id),
    'sales_id', pj.sales_id, 'delivery_id', pj.delivery_id, 'signed_at', pj.signed_at, 'starts_on', pj.starts_on, 'delivered_at', pj.delivered_at, 'cancel_reason', pj.cancel_reason,
    'client', jsonb_build_object('id', c.id, 'name', c.name, 'company', c.company, 'country', c.country, 'activated', c.activated_at is not null, 'last_sign_in_at', c.last_sign_in_at,
      'email', case when pj.status in ('closed', 'cancelled') and app.my_role() <> 'admin' then app.mask(c.email) else c.email end,
      'phone', case when pj.status in ('closed', 'cancelled') and app.my_role() <> 'admin' then app.mask(c.phone) else c.phone end,
      'second_name', c.second_name, 'second_email', c.second_email),
    'milestones', (select coalesce(jsonb_agg(to_jsonb(m) order by m.sort), '[]') from app.milestone m where m.project_id = pj.id),
    'invoices', (select coalesce(jsonb_agg(to_jsonb(i) order by i.issued_at), '[]') from app.invoice i where i.project_id = pj.id),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object('id', y.id, 'reference', y.reference, 'kind', y.kind, 'method', y.method, 'status', y.status, 'amount_cents', y.amount_cents,
        'captured_cents', y.captured_cents, 'refunded_cents', y.refunded_cents, 'currency', y.currency, 'card_last4', y.card_last4, 'created_at', y.created_at, 'disputed', y.disputed, 'error', y.error,
        'recorded_by', (select name from app.staff where id = y.recorded_by)) order by y.created_at desc), '[]')
      from app.payment y where y.reference in (select number from app.invoice where project_id = pj.id) and y.kind in ('charge', 'manual', 'refund')),
    'refunds', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'amount_cents', a.amount_cents, 'reason', a.reason, 'status', a.status, 'asked_by', (select name from app.staff where id = a.asked_by),
        'decided_by', (select name from app.staff where id = a.decided_by), 'created_at', a.created_at, 'error', a.error) order by a.created_at desc), '[]') from app.refund_ask a where a.project_id = pj.id),
    'changes', (select coalesce(jsonb_agg(to_jsonb(s) order by s.created_at desc), '[]') from app.scope_change s where s.project_id = pj.id),
    'messages', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'author', m.author, 'staff_name', (select name from app.staff where id = m.staff_id), 'body', m.body, 'at', m.at) order by m.at desc), '[]')
      from (select * from app.project_message where project_id = pj.id order by at desc limit 100) m),
    'documents', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'kind', d.kind, 'filename', d.filename, 'created_at', d.created_at, 'sha256', d.sha256) order by d.created_at desc), '[]')
      from app.document d where d.subject = 'project:' || pj.id),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('from', l.from_status, 'to', l.to_status, 'at', l.at, 'reason', l.reason,
        'by', coalesce((select name from app.staff where id::text = l.actor), l.actor)) order by l.at desc), '[]') from app.status_log l where l.entity = 'project' and l.entity_id = pj.id),
    'notices', (select coalesce(jsonb_agg(jsonb_build_object('code', n.code, 'at', n.created_at, 'audience', n.audience, 'text_state', n.text_state) order by n.created_at desc), '[]')
      from (select * from app.notice where project_id = pj.id order by created_at desc limit 40) n),
    'refund_limit_cents', app.setting_int('billing.refund_finance_limit_cents', 100000),
    'cancel_refund_pct', app.setting_int('billing.cancel_refund_pct', 80),
    'staff', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'role', s.role) order by s.name), '[]') from app.staff s where s.active and s.role in ('admin', 'delivery')))
  from app.project pj join app.proposal pr on pr.id = pj.proposal_id join app.client c on c.id = pj.client_id where pj.id = (p ->> 'id')::uuid $$;

-- p: id, status (live, delivered, closed, cancelled), reason
create function app.project_set_status(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare pj app.project; v_to text := p ->> 'status'; v_role text := app.my_role(); v_balance bigint; pr app.proposal; v_dep bigint;
begin
  select * into pj from app.project where id = (p ->> 'id')::uuid for update;
  if pj.id is null then raise exception 'That project was not found.' using errcode = 'P0001'; end if;
  if v_to = 'live' and v_role not in ('admin', 'delivery') then raise exception 'Delivery or an Admin starts the work.' using errcode = '42501'; end if;
  if v_to = 'delivered' and v_role not in ('admin', 'delivery') then raise exception 'Delivery or an Admin marks the work delivered.' using errcode = '42501'; end if;
  if v_to = 'closed' and v_role not in ('admin', 'finance') then raise exception 'Finance or an Admin closes a project.' using errcode = '42501'; end if;
  if v_to = 'cancelled' and v_role <> 'admin' then raise exception 'Only an Admin cancels a project.' using errcode = '42501'; end if;
  if v_to not in ('live', 'delivered', 'closed', 'cancelled') then raise exception 'Pick a status from the list.' using errcode = 'P0001'; end if;
  if v_to = 'delivered' and exists (select 1 from app.milestone where project_id = pj.id and status <> 'done') then raise exception 'Finish or remove the open milestones first.' using errcode = 'P0001'; end if;
  if v_to = 'closed' and exists (select 1 from app.invoice where project_id = pj.id and status = 'open') then raise exception 'An invoice is still open. Record the payment or void it first.' using errcode = 'P0001'; end if;
  if v_to = 'cancelled' and length(btrim(coalesce(p ->> 'reason', ''))) < 3 then raise exception 'Write why the project is cancelled.' using errcode = 'P0001'; end if;
  perform set_config('app.status_reason', left(coalesce(p ->> 'reason', ''), 300), true);
  update app.project set status = v_to, started_at = case when v_to = 'live' then coalesce(started_at, now()) else started_at end,
    delivered_at = case when v_to = 'delivered' then now() else delivered_at end, closed_at = case when v_to in ('closed', 'cancelled') then now() else closed_at end,
    cancel_reason = case when v_to = 'cancelled' then btrim(left(p ->> 'reason', 300)) else cancel_reason end where id = pj.id;
  if v_to = 'delivered' then
    select * into pr from app.proposal where id = pj.proposal_id;
    v_dep := round(pr.subtotal_cents * pr.deposit_pct / 100.0)::bigint;
    v_balance := pr.subtotal_cents - v_dep;
    if v_balance > 0 and not exists (select 1 from app.invoice where project_id = pj.id and kind = 'balance' and status <> 'void') then
      perform app.invoice_add(pj.id, 'balance', 'Balance on delivery', v_balance, app.me());
    end if;
    perform app.notify('project_delivered', 'client', pj.client_id, pj.id, null, '{}'::jsonb, false, 'project_delivered|' || pj.id);
  elsif v_to = 'live' then
    perform app.notify('project_started', 'client', pj.client_id, pj.id, null, '{}'::jsonb, false, 'project_started|' || pj.id);
  elsif v_to = 'cancelled' then
    update app.invoice set status = 'void', void_reason = 'Project cancelled' where project_id = pj.id and status = 'open' and paid_cents = 0;
    update app.payment_request set status = 'canceled' where reference in (select number from app.invoice where project_id = pj.id) and status = 'open';
    perform app.notify('project_cancelled', 'client', pj.client_id, pj.id, null, jsonb_build_object('reason', btrim(left(p ->> 'reason', 300))), false, 'project_cancelled|' || pj.id);
  end if;
  perform app.note_activity('project_status', 'Project ' || pj.number || ' is now ' || replace(v_to, '_', ' '), '/staff/projects/' || pj.id, app.me()::text, 'project', pj.id::text);
  perform app.live_bump(array['projects', 'activity']);
  return jsonb_build_object('ok', true);
end $$;

create function app.project_assign(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
begin
  if app.my_role() <> 'admin' then raise exception 'Only an Admin assigns the delivery lead.' using errcode = '42501'; end if;
  if not exists (select 1 from app.staff where id = (p ->> 'staff_id')::uuid and active and role in ('admin', 'delivery')) then raise exception 'Pick someone from Delivery or an Admin.' using errcode = 'P0001'; end if;
  update app.project set delivery_id = (p ->> 'staff_id')::uuid, updated_at = now() where id = (p ->> 'id')::uuid;
  if not found then raise exception 'That project was not found.' using errcode = 'P0001'; end if;
  perform app.todo_done('project_kickoff:' || (p ->> 'id'));
  perform app.alert_raise('proposal_accepted', 'You lead a new project', 'Open it to plan the milestones.', '/staff/projects/' || (p ->> 'id'), (p ->> 'staff_id')::uuid);
  perform app.live_bump(array['projects', 'todos']);
  return jsonb_build_object('ok', true);
end $$;

-- p: project_id, id?, title, due_on, needs_approval
create function app.milestone_save(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare pj app.project; v_due date;
begin
  if app.my_role() not in ('admin', 'delivery') then raise exception 'Delivery or an Admin plans milestones.' using errcode = '42501'; end if;
  select * into pj from app.project where id = (p ->> 'project_id')::uuid;
  if pj.id is null or pj.status in ('closed', 'cancelled') then raise exception 'That project is closed.' using errcode = 'P0001'; end if;
  begin v_due := nullif(p ->> 'due_on', '')::date; exception when others then raise exception 'Write the date as YYYY-MM-DD.' using errcode = 'P0001'; end;
  if length(btrim(coalesce(p ->> 'title', ''))) < 2 then raise exception 'Give the milestone a title.' using errcode = 'P0001'; end if;
  if nullif(p ->> 'id', '') is null then
    insert into app.milestone (project_id, title, due_on, needs_approval, sort) values (pj.id, btrim(left(p ->> 'title', 160)), v_due, coalesce((p ->> 'needs_approval')::boolean, false),
      (select coalesce(max(sort), 0) + 1 from app.milestone where project_id = pj.id));
  else
    update app.milestone set title = btrim(left(p ->> 'title', 160)), due_on = v_due, needs_approval = coalesce((p ->> 'needs_approval')::boolean, needs_approval), late_alerted_at = null
     where id = (p ->> 'id')::uuid and project_id = pj.id and status <> 'done';
    if not found then raise exception 'That milestone is done or was not found.' using errcode = 'P0001'; end if;
  end if;
  perform app.live_bump(array['projects']);
  return jsonb_build_object('ok', true);
end $$;

-- Delivery marks a milestone delivered: one that needs the client's approval waits for it; the rest are done.
create function app.milestone_deliver(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare m app.milestone; pj app.project;
begin
  if app.my_role() not in ('admin', 'delivery') then raise exception 'Delivery or an Admin delivers milestones.' using errcode = '42501'; end if;
  select * into m from app.milestone where id = (p ->> 'id')::uuid for update;
  if m.id is null or m.status = 'done' then raise exception 'That milestone is done or was not found.' using errcode = 'P0001'; end if;
  select * into pj from app.project where id = m.project_id;
  if pj.status not in ('deposit_paid', 'live') then raise exception 'Milestones are delivered while the project is live.' using errcode = 'P0001'; end if;
  if pj.status = 'deposit_paid' then update app.project set status = 'live', started_at = coalesce(started_at, now()) where id = pj.id; end if;
  update app.milestone set note = nullif(btrim(left(p ->> 'note', 1000)), ''), sent_at = now(),
    status = case when needs_approval then 'review' else 'done' end, done_at = case when needs_approval then null else now() end where id = m.id;
  perform app.notify(case when m.needs_approval then 'deliverable_ready' else 'milestone_done' end, 'client', pj.client_id, pj.id, null,
    jsonb_build_object('milestone', m.title, 'note', nullif(btrim(left(p ->> 'note', 1000)), '')), false, 'milestone|' || m.id || '|' || floor(extract(epoch from clock_timestamp())));
  perform app.note_activity('milestone', m.title || ' delivered on ' || pj.number, '/staff/projects/' || pj.id, app.me()::text, 'project', pj.id::text);
  perform app.live_bump(array['projects', 'activity']);
  return jsonb_build_object('ok', true);
end $$;

create function app.project_message_send(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare pj app.project;
begin
  select * into pj from app.project where id = (p ->> 'project_id')::uuid;
  if pj.id is null then raise exception 'That project was not found.' using errcode = 'P0001'; end if;
  if length(btrim(coalesce(p ->> 'body', ''))) < 1 then raise exception 'Write the message first.' using errcode = 'P0001'; end if;
  insert into app.project_message (project_id, author, staff_id, body) values (pj.id, 'staff', app.me(), btrim(left(p ->> 'body', 4000)));
  perform app.notify('client_staff_message', 'client', pj.client_id, pj.id, null, jsonb_build_object('message', btrim(left(p ->> 'body', 4000)), 'from', (select split_part(name, ' ', 1) from app.staff where id = app.me())),
    false, 'msg|' || pj.id || '|' || floor(extract(epoch from clock_timestamp()) * 1000));
  perform app.live_bump(array['projects']);
  return jsonb_build_object('ok', true);
end $$;

-- p: id (an asked change) or project_id + body (a change staff propose), amount (before tax), weeks, answer
create function app.change_quote(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare s app.scope_change; pj app.project; v_cents bigint;
begin
  if app.my_role() not in ('admin', 'sales', 'delivery') then raise exception 'Sales, Delivery or an Admin price a change.' using errcode = '42501'; end if;
  begin v_cents := round(nullif(btrim(p ->> 'amount'), '')::numeric * 100); exception when others then v_cents := null; end;
  if v_cents is null or v_cents < 0 then raise exception 'Enter the price of the change before tax (0 for no charge).' using errcode = 'P0001'; end if;
  if nullif(p ->> 'id', '') is null then
    select * into pj from app.project where id = (p ->> 'project_id')::uuid;
    if pj.id is null then raise exception 'That project was not found.' using errcode = 'P0001'; end if;
    if length(btrim(coalesce(p ->> 'body', ''))) < 3 then raise exception 'Describe the change.' using errcode = 'P0001'; end if;
    insert into app.scope_change (project_id, asked_by, body, status) values (pj.id, 'staff', btrim(left(p ->> 'body', 4000)), 'asked') returning * into s;
  else
    select * into s from app.scope_change where id = (p ->> 'id')::uuid for update;
    select * into pj from app.project where id = s.project_id;
  end if;
  if s.id is null or s.status not in ('asked', 'quoted') then raise exception 'That change is not open.' using errcode = 'P0001'; end if;
  if pj.status in ('closed', 'cancelled') then raise exception 'That project is closed.' using errcode = 'P0001'; end if;
  update app.scope_change set status = 'quoted', amount_cents = v_cents, weeks = nullif(p ->> 'weeks', '')::integer, answer = nullif(btrim(left(p ->> 'answer', 2000)), ''), quoted_by = app.me(), quoted_at = now() where id = s.id;
  perform app.todo_done('change_asked:' || s.id);
  perform app.notify('scope_change_quoted', 'client', pj.client_id, pj.id, null, jsonb_build_object('change', left(s.body, 300), 'amount_cents', v_cents, 'weeks', nullif(p ->> 'weeks', '')::integer,
    'answer', nullif(btrim(left(p ->> 'answer', 2000)), '')), false, 'change_quoted|' || s.id || '|' || floor(extract(epoch from clock_timestamp())));
  perform app.live_bump(array['projects']);
  return jsonb_build_object('ok', true, 'id', s.id);
end $$;

create function app.money_role() returns void language plpgsql stable security definer set search_path = app as $$
begin
  if app.my_role() not in ('admin', 'finance') and not coalesce((select owner from app.staff where id = app.me()), false) then raise exception 'Money is handled by Finance or an Admin.' using errcode = '42501'; end if;
end $$;

-- p: project_id, label, amount (before tax)
create function app.invoice_other(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare pj app.project; v_cents bigint;
begin
  perform app.money_role();
  select * into pj from app.project where id = (p ->> 'project_id')::uuid;
  if pj.id is null or pj.status in ('closed', 'cancelled') then raise exception 'That project is closed.' using errcode = 'P0001'; end if;
  begin v_cents := round(nullif(btrim(p ->> 'amount'), '')::numeric * 100); exception when others then v_cents := null; end;
  if v_cents is null or v_cents <= 0 then raise exception 'Enter the amount before tax.' using errcode = 'P0001'; end if;
  if length(btrim(coalesce(p ->> 'label', ''))) < 2 then raise exception 'Say what the invoice is for.' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true, 'id', app.invoice_add(pj.id, 'other', btrim(left(p ->> 'label', 160)), v_cents, app.me()));
end $$;

create function app.invoice_void(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare i app.invoice;
begin
  perform app.money_role();
  select * into i from app.invoice where id = (p ->> 'id')::uuid for update;
  if i.id is null or i.status <> 'open' then raise exception 'Only an open invoice can be voided.' using errcode = 'P0001'; end if;
  if i.paid_cents > 0 then raise exception 'Part of this invoice is paid. Refund it first.' using errcode = 'P0001'; end if;
  if length(btrim(coalesce(p ->> 'reason', ''))) < 3 then raise exception 'Write why the invoice is voided.' using errcode = 'P0001'; end if;
  update app.invoice set status = 'void', void_reason = btrim(left(p ->> 'reason', 300)) where id = i.id;
  update app.payment_request set status = 'canceled' where reference = i.number and status = 'open';
  perform app.todo_done('invoice_overdue:' || i.id);
  perform app.note_activity('invoice_void', 'Invoice ' || i.number || ' voided', '/staff/projects/' || i.project_id, app.me()::text, 'invoice', i.id::text);
  perform app.live_bump(array['projects', 'payments']);
  return jsonb_build_object('ok', true);
end $$;

-- p: invoice_id, amount, method, note. Within the role's limit (kit app.manual_payment_record).
create function app.invoice_record_payment(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare i app.invoice; v_cents bigint;
begin
  perform app.money_role();
  select * into i from app.invoice where id = (p ->> 'invoice_id')::uuid;
  if i.id is null or i.status <> 'open' then raise exception 'Only an open invoice takes a payment.' using errcode = 'P0001'; end if;
  begin v_cents := round(nullif(btrim(p ->> 'amount'), '')::numeric * 100); exception when others then v_cents := null; end;
  if v_cents is null or v_cents <= 0 then raise exception 'Enter the amount received.' using errcode = 'P0001'; end if;
  if v_cents > i.total_cents - i.paid_cents then raise exception 'That is more than the % still due.', app.money_text(i.total_cents - i.paid_cents, i.currency) using errcode = 'P0001'; end if;
  perform app.manual_payment_record(app.me(), jsonb_build_object('reference', i.number, 'party_id', i.client_id, 'amount_cents', v_cents, 'method', p ->> 'method', 'note', p ->> 'note'));
  return jsonb_build_object('ok', true);
end $$;

-- Refunds: Finance or an Admin asks. Within the Finance limit it is ready at once; above it, it waits for an Admin
-- other than the person who asked.
create function app.refund_ready(a app.refund_ask) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('ready', true, 'ask_id', a.id, 'intent_id', y.intent_id, 'charge_id', y.charge_id, 'amount_cents', a.amount_cents, 'number', y.reference, 'key', 'refund:' || a.id, 'kind', y.kind)
  from app.payment y where y.id = a.payment_id $$;

-- p: payment_id, amount, reason
create function app.refund_ask_add(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare y app.payment; i app.invoice; a app.refund_ask; v_cents bigint; v_left bigint; v_limit integer := app.setting_int('billing.refund_finance_limit_cents', 100000);
begin
  perform app.money_role();
  select * into y from app.payment where id = (p ->> 'payment_id')::uuid and kind in ('charge', 'manual') and status = 'succeeded' for update;
  select * into i from app.invoice where number = y.reference;
  if y.id is null or i.id is null then raise exception 'There is no payment like that to refund.' using errcode = 'P0001'; end if;
  begin v_cents := round((nullif(btrim(p ->> 'amount'), ''))::numeric * 100); exception when others then v_cents := null; end;
  v_left := (case when y.kind = 'charge' then y.captured_cents else y.amount_cents end) - y.refunded_cents
            - coalesce((select sum(amount_cents) from app.refund_ask where payment_id = y.id and status in ('waiting', 'approved')), 0);
  if v_cents is null or v_cents <= 0 then raise exception 'Enter the amount to refund.' using errcode = 'P0001'; end if;
  if v_cents > v_left then raise exception 'Refund up to %.', app.money_text(v_left, y.currency) using errcode = 'P0001'; end if;
  if length(btrim(coalesce(p ->> 'reason', ''))) < 3 then raise exception 'Write why this refund is made.' using errcode = 'P0001'; end if;
  insert into app.refund_ask (project_id, payment_id, amount_cents, reason, asked_by, status, decided_by, decided_at)
    values (i.project_id, y.id, v_cents, btrim(left(p ->> 'reason', 500)), app.me(), case when v_cents <= v_limit then 'approved' else 'waiting' end,
      case when v_cents <= v_limit then app.me() end, case when v_cents <= v_limit then now() end)
    returning * into a;
  perform app.note_activity('refund_ask', 'Refund asked on ' || i.number, '/staff/projects/' || i.project_id, app.me()::text, 'project', i.project_id::text);
  if a.status = 'waiting' then
    perform app.alert_raise('refund_approval', 'Refund waits for approval: ' || i.number, app.money_text(v_cents, y.currency), '/staff/approvals');
    perform app.notify('staff_approval_needed', 'staff', i.client_id, i.project_id, null, jsonb_build_object('amount_cents', v_cents, 'reason', a.reason, 'invoice', i.number), false, 'approval|' || a.id);
    perform app.todo_open('refund_approval:' || a.id, 'approval', 'Approve or decline a refund on ' || i.number, 'admin', '/staff/approvals', 1);
    perform app.live_bump(array['projects', 'payments']);
    return jsonb_build_object('ready', false, 'ask_id', a.id);
  end if;
  return app.refund_ready(a);
end $$;

create function app.refund_decide(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare a app.refund_ask; v_approve boolean := coalesce((p ->> 'approve')::boolean, false);
begin
  if app.my_role() <> 'admin' and not coalesce((select owner from app.staff where id = app.me()), false) then raise exception 'An Admin decides refunds above the Finance limit.' using errcode = '42501'; end if;
  select * into a from app.refund_ask where id = (p ->> 'id')::uuid for update;
  if a.id is null or a.status <> 'waiting' then raise exception 'That refund is not waiting for a decision.' using errcode = 'P0001'; end if;
  if a.asked_by = app.me() then raise exception 'You asked for this refund, so another Admin approves it.' using errcode = '42501'; end if;
  update app.refund_ask set status = case when v_approve then 'approved' else 'declined' end, decided_by = app.me(), decided_at = now() where id = a.id returning * into a;
  perform app.todo_done('refund_approval:' || a.id);
  perform app.live_bump(array['projects', 'payments']);
  if not v_approve then return jsonb_build_object('ready', false, 'declined', true); end if;
  return app.refund_ready(a);
end $$;

-- What the processor said about a refund the server asked for. A refund of a payment recorded by hand is money sent
-- back outside the processor: Finance confirms it and it is recorded here.
create function app.refund_result(p jsonb) returns void language plpgsql security definer set search_path = app as $$
declare a app.refund_ask; y app.payment;
begin
  select * into a from app.refund_ask where id = (p ->> 'id')::uuid and status = 'approved' for update;
  if a.id is null then return; end if;
  select * into y from app.payment where id = a.payment_id for update;
  if (p ->> 'ok')::boolean and y.kind = 'manual' then
    insert into app.payment (reference, party_id, kind, method, status, amount_cents, currency, refund_id, parent_id, recorded_by, note)
    values (y.reference, y.party_id, 'refund', y.method, 'succeeded', a.amount_cents, y.currency, 'manual:' || a.id, y.id, a.asked_by, 'Sent back outside the card processor');
    update app.payment set refunded_cents = refunded_cents + a.amount_cents, updated_at = now() where id = y.id;
  end if;
  update app.refund_ask set status = case when (p ->> 'ok')::boolean then 'done' else 'failed' end, error = left(p ->> 'error', 300) where id = a.id and status = 'approved';
  perform app.live_bump(array['projects', 'payments']);
end $$;

create function app.approvals_list(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'project_id', a.project_id, 'number', pj.number, 'client_name', c.name, 'amount_cents', a.amount_cents, 'currency', y.currency,
    'reason', a.reason, 'status', a.status, 'asked_by', s.name, 'mine', a.asked_by = app.me(), 'decided_by', d.name, 'created_at', a.created_at, 'error', a.error) order by (a.status = 'waiting') desc, a.created_at desc), '[]'))
  from (select * from app.refund_ask order by (status = 'waiting') desc, created_at desc limit 100) a join app.project pj on pj.id = a.project_id join app.client c on c.id = pj.client_id
    join app.payment y on y.id = a.payment_id left join app.staff s on s.id = a.asked_by left join app.staff d on d.id = a.decided_by $$;

create function app.payments_list(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app as $$
begin
  perform app.money_role();
  return jsonb_build_object(
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', y.id, 'created_at', y.created_at, 'reference', y.reference, 'kind', y.kind, 'method', y.method, 'status', y.status, 'amount_cents', y.amount_cents,
        'refunded_cents', y.refunded_cents, 'currency', y.currency, 'card_last4', y.card_last4, 'disputed', y.disputed, 'project_id', i.project_id, 'client_name', c.name, 'note', y.note) order by y.created_at desc), '[]')
      from (select * from app.payment where kind in ('charge', 'manual', 'refund') order by created_at desc limit app.lim(p) offset app.off(p)) y
      left join app.invoice i on i.number = y.reference left join app.client c on c.id = i.client_id),
    'open', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'number', i.number, 'label', i.label, 'project_id', i.project_id, 'client_name', c.name, 'total_cents', i.total_cents, 'paid_cents', i.paid_cents,
        'currency', i.currency, 'due_on', i.due_on, 'overdue', i.due_on < (now() at time zone 'America/Toronto')::date, 'chase_count', i.chase_count) order by i.due_on), '[]')
      from app.invoice i join app.client c on c.id = i.client_id where i.status = 'open'),
    'unlinked', app.payment_unlinked_list(),
    'disputes', (select coalesce(jsonb_agg(jsonb_build_object('id', d.dispute_id, 'status', d.status, 'amount_cents', d.amount_cents, 'reason', d.reason, 'evidence_due_at', d.evidence_due_at,
        'reference', y.reference) order by d.updated_at desc), '[]') from app.payment_dispute d left join app.payment y on y.id = d.payment_id),
    'totals', (select jsonb_object_agg(currency, cents) from (select currency, sum(case when kind = 'refund' then -amount_cents else amount_cents end) cents from app.payment
        where status = 'succeeded' and kind in ('charge', 'manual', 'refund') and created_at >= date_trunc('month', now()) group by currency) t));
end $$;

-- ---------------------------------------------------------------- the client portal
create function app.client_link_begin(p_email text, p_token text, p_token_sha256 text, p_rate_key text) returns jsonb language plpgsql security definer set search_path = app as $$
declare c app.client;
begin
  if not app.rate_check('client_link:' || coalesce(p_rate_key, 'none'), 8, '1 hour') or not app.rate_check('client_link_email:' || lower(coalesce(p_email, '')), 4, '1 hour') then
    raise exception 'That is a lot of tries in a short time. Wait a little and try again.' using errcode = 'P0001';
  end if;
  if coalesce(p_token_sha256, '') !~ '^[0-9a-f]{64}$' then raise exception 'That did not work. Try again.' using errcode = 'P0001'; end if;
  select * into c from app.client where email = lower(btrim(p_email)) and closed_at is null and activated_at is not null;
  if c.id is null then return jsonb_build_object('ok', true); end if;
  insert into app.client_link (token_sha256, client_id, expires_at) values (p_token_sha256, c.id, now() + make_interval(mins => app.setting_int('portal.link_minutes', 20)));
  insert into app.email_job (code, to_address, category, data) values ('client_sign_in_link', c.email, 'transactional',
    jsonb_build_object('name', c.name, 'token', p_token, 'minutes', app.setting_int('portal.link_minutes', 20)));
  return jsonb_build_object('ok', true);
end $$;

-- One use, before it runs out. Returns the client id.
create function app.client_link_use(p_token_sha256 text) returns uuid language plpgsql security definer set search_path = app as $$
declare k app.client_link;
begin
  update app.client_link set used_at = now() where token_sha256 = p_token_sha256 and used_at is null and expires_at > now() returning * into k;
  if k.client_id is null then return null; end if;
  update app.client set last_sign_in_at = now() where id = k.client_id and closed_at is null;
  if not found then return null; end if;
  return k.client_id;
end $$;

-- The client a session cookie names, while the account is open (a closed account ends access at once).
create function app.client_me(p_client uuid) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('id', c.id, 'name', c.name, 'email', c.email, 'company', c.company, 'phone', c.phone, 'second_name', c.second_name, 'second_email', c.second_email,
    'terms_ok', c.terms_version is not distinct from app.setting_text('billing.terms_version'), 'terms_version', app.setting_text('billing.terms_version'), 'delete_asked_at', c.delete_asked_at)
  from app.client c where c.id = p_client and c.closed_at is null $$;

create function app.client_home(p_client uuid) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object(
    'projects', (select coalesce(jsonb_agg(jsonb_build_object('id', pj.id, 'number', pj.number, 'project_name', pj.project_name, 'status', pj.status, 'currency', pj.currency,
        'next', (select jsonb_build_object('title', m.title, 'due_on', m.due_on, 'status', m.status) from app.milestone m where m.project_id = pj.id and m.status <> 'done' order by m.sort limit 1),
        'open_cents', (select coalesce(sum(total_cents - paid_cents), 0) from app.invoice where project_id = pj.id and status = 'open'),
        'to_answer', (select count(*) from app.milestone m where m.project_id = pj.id and m.status = 'review') + (select count(*) from app.scope_change s where s.project_id = pj.id and s.status = 'quoted'))
      order by pj.created_at desc), '[]') from app.project pj where pj.client_id = p_client),
    'proposals', (select coalesce(jsonb_agg(jsonb_build_object('number', e.number, 'project_name', e.project_name, 'expires_at', pr.expires_at, 'token', pr.link_token, 'total_cents', pr.total_cents, 'currency', pr.currency) order by pr.sent_at desc), '[]')
      from app.proposal pr join app.enquiry e on e.id = pr.enquiry_id where pr.client_id = p_client and pr.status = 'sent' and pr.expires_at > now()),
    'invoices', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'number', i.number, 'label', i.label, 'status', i.status, 'total_cents', i.total_cents, 'paid_cents', i.paid_cents, 'currency', i.currency,
        'due_on', i.due_on, 'issued_at', i.issued_at, 'project_id', i.project_id, 'overdue', i.status = 'open' and i.due_on < (now() at time zone 'America/Toronto')::date) order by i.issued_at desc), '[]')
      from app.invoice i where i.client_id = p_client and i.status <> 'void'),
    'updates', (select coalesce(jsonb_agg(jsonb_build_object('code', n.code, 'at', n.created_at, 'vars', n.vars - 'token' - 'email') order by n.created_at desc), '[]')
      from (select * from app.notice where audience = 'client' and client_id = p_client order by created_at desc limit 40) n)) $$;

create function app.client_project(p_client uuid, p_project uuid) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('id', pj.id, 'number', pj.number, 'project_name', pj.project_name, 'status', pj.status, 'currency', pj.currency, 'starts_on', pj.starts_on, 'signed_at', pj.signed_at,
    'proposal', jsonb_build_object('summary', pr.summary, 'lines', (select coalesce(jsonb_agg(jsonb_build_object('name', l.name, 'detail', l.detail, 'qty', l.qty, 'amount_cents', l.amount_cents) order by l.sort), '[]') from app.proposal_line l where l.proposal_id = pr.id),
      'subtotal_cents', pr.subtotal_cents, 'tax_cents', pr.tax_cents, 'total_cents', pr.total_cents, 'token', case when pj.signed_at is null then pr.link_token end),
    'lead', (select split_part(name, ' ', 1) from app.staff where id = coalesce(pj.delivery_id, pj.sales_id)),
    'milestones', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'due_on', m.due_on, 'status', m.status, 'note', m.note, 'needs_approval', m.needs_approval, 'done_at', m.done_at) order by m.sort), '[]') from app.milestone m where m.project_id = pj.id),
    'invoices', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'number', i.number, 'kind', i.kind, 'label', i.label, 'status', i.status, 'subtotal_cents', i.subtotal_cents, 'tax_cents', i.tax_cents, 'total_cents', i.total_cents,
        'paid_cents', i.paid_cents, 'due_on', i.due_on, 'issued_at', i.issued_at) order by i.issued_at), '[]') from app.invoice i where i.project_id = pj.id and i.status <> 'void'),
    'changes', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'body', s.body, 'status', s.status, 'amount_cents', s.amount_cents, 'weeks', s.weeks, 'answer', s.answer, 'asked_by', s.asked_by, 'created_at', s.created_at) order by s.created_at desc), '[]') from app.scope_change s where s.project_id = pj.id),
    'messages', (select coalesce(jsonb_agg(jsonb_build_object('author', m.author, 'from', case when m.author = 'staff' then (select split_part(name, ' ', 1) from app.staff where id = m.staff_id) end, 'body', m.body, 'at', m.at) order by m.at desc), '[]')
      from (select * from app.project_message where project_id = pj.id order by at desc limit 100) m),
    'documents', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'kind', d.kind, 'filename', d.filename, 'created_at', d.created_at, 'sha256', d.sha256) order by d.created_at desc), '[]') from app.document d where d.subject = 'project:' || pj.id))
  from app.project pj join app.proposal pr on pr.id = pj.proposal_id where pj.id = p_project and pj.client_id = p_client $$;

create function app.client_post(p_client uuid, p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
declare pj app.project; m app.milestone; s app.scope_change; v_body text := btrim(left(coalesce(p ->> 'body', ''), 4000)); v_kind text := p ->> 'kind';
begin
  if not exists (select 1 from app.client where id = p_client and closed_at is null) then raise exception 'Sign in again to continue.' using errcode = '42501'; end if;
  if not app.rate_check('client_post:' || p_client, 40, '1 hour') then raise exception 'That is a lot in a short time. Wait a little and try again.' using errcode = 'P0001'; end if;
  if v_kind in ('message', 'change') then
    select * into pj from app.project where id = (p ->> 'project_id')::uuid and client_id = p_client;
    if pj.id is null then raise exception 'That project was not found.' using errcode = 'P0001'; end if;
    if length(v_body) < (case when v_kind = 'change' then 3 else 1 end) then raise exception 'Write your message first.' using errcode = 'P0001'; end if;
    if v_kind = 'message' then
      insert into app.project_message (project_id, author, body) values (pj.id, 'client', v_body);
      perform app.notify('staff_client_message', 'staff', p_client, pj.id, null, jsonb_build_object('message', left(v_body, 600)), false, 'cmsg|' || pj.id || '|' || floor(extract(epoch from clock_timestamp()) * 1000));
      perform app.alert_raise('client_message', 'Message on ' || pj.number, left(v_body, 140), '/staff/projects/' || pj.id);
    else
      if pj.status in ('closed', 'cancelled') then raise exception 'This project is closed. Send us a new enquiry for more work.' using errcode = 'P0001'; end if;
      insert into app.scope_change (project_id, asked_by, body) values (pj.id, 'client', v_body) returning * into s;
      perform app.notify('staff_change_request', 'staff', p_client, pj.id, null, jsonb_build_object('change', left(v_body, 600)), false, 'change|' || s.id);
      perform app.alert_raise('change_asked', 'Change asked on ' || pj.number, left(v_body, 140), '/staff/projects/' || pj.id);
      perform app.todo_open('change_asked:' || s.id, 'change', 'Price the change asked on ' || pj.number, 'sales', '/staff/projects/' || pj.id, 2);
    end if;
  elsif v_kind = 'change_answer' then
    select * into s from app.scope_change where id = (p ->> 'id')::uuid for update;
    select * into pj from app.project where id = s.project_id and client_id = p_client;
    if pj.id is null or s.status <> 'quoted' then raise exception 'That change is not waiting for your answer.' using errcode = 'P0001'; end if;
    if coalesce((p ->> 'accept')::boolean, false) then
      update app.scope_change set status = 'accepted', answered_at = now() where id = s.id;
      if s.amount_cents > 0 then update app.scope_change set invoice_id = app.invoice_add(pj.id, 'change', 'Change: ' || left(s.body, 120), s.amount_cents) where id = s.id; end if;
    else
      update app.scope_change set status = 'declined', answered_at = now() where id = s.id;
    end if;
    perform app.notify('staff_change_answered', 'staff', p_client, pj.id, null, jsonb_build_object('change', left(s.body, 300), 'accepted', coalesce((p ->> 'accept')::boolean, false)), false, 'change_answer|' || s.id);
    perform app.alert_raise('change_asked', 'Change answered on ' || pj.number, case when coalesce((p ->> 'accept')::boolean, false) then 'Accepted' else 'Declined' end, '/staff/projects/' || pj.id);
  elsif v_kind = 'milestone_answer' then
    select * into m from app.milestone where id = (p ->> 'id')::uuid for update;
    select * into pj from app.project where id = m.project_id and client_id = p_client;
    if pj.id is null or m.status <> 'review' then raise exception 'That deliverable is not waiting for your answer.' using errcode = 'P0001'; end if;
    if coalesce((p ->> 'approve')::boolean, false) then
      update app.milestone set status = 'done', done_at = now(), client_note = nullif(v_body, '') where id = m.id;
    else
      if length(v_body) < 3 then raise exception 'Tell us what to change.' using errcode = 'P0001'; end if;
      update app.milestone set status = 'open', client_note = v_body where id = m.id;
      perform app.todo_open('milestone_changes:' || m.id, 'milestone', 'Changes asked on ' || m.title || ' (' || pj.number || ')', 'delivery', '/staff/projects/' || pj.id, 2);
    end if;
    perform app.notify('staff_milestone_answered', 'staff', p_client, pj.id, null, jsonb_build_object('milestone', m.title, 'approved', coalesce((p ->> 'approve')::boolean, false), 'note', nullif(v_body, '')), false,
      'mans|' || m.id || '|' || floor(extract(epoch from clock_timestamp())));
    perform app.alert_raise('milestone_answered', m.title || ' on ' || pj.number, case when coalesce((p ->> 'approve')::boolean, false) then 'Approved' else 'Changes asked' end, '/staff/projects/' || pj.id);
  elsif v_kind = 'terms' then
    update app.client set terms_version = app.setting_text('billing.terms_version'), terms_accepted_at = now() where id = p_client;
  elsif v_kind = 'profile' then
    if nullif(btrim(p ->> 'second_email'), '') is not null and lower(btrim(p ->> 'second_email')) !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'The second contact email is not valid.' using errcode = 'P0001'; end if;
    update app.client set company = nullif(btrim(left(p ->> 'company', 160)), ''), second_name = nullif(btrim(left(p ->> 'second_name', 120)), ''), second_email = nullif(lower(btrim(left(p ->> 'second_email', 254))), '') where id = p_client;
  elsif v_kind = 'delete' then
    update app.client set delete_asked_at = coalesce(delete_asked_at, now()) where id = p_client;
    perform app.todo_open('client_delete:' || p_client, 'privacy', 'A client asked to delete their account', 'admin', '/admin/clients', 1,
      'Close the account and remove what the law lets us remove. Invoices and signed statements are kept as records.');
  else
    raise exception 'That action is not available.' using errcode = 'P0001';
  end if;
  perform app.live_bump(array['projects', 'todos']);
  return jsonb_build_object('ok', true);
end $$;

-- A file of the client's own project (the signed statement of work).
create function app.client_document(p_client uuid, p_document uuid) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('storage_key', d.storage_key, 'content_type', d.content_type, 'filename', d.filename)
  from app.document d join app.project pj on d.subject = 'project:' || pj.id where d.id = p_document and pj.client_id = p_client $$;
create function app.staff_document(p_staff uuid, p_document uuid) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('storage_key', d.storage_key, 'content_type', d.content_type, 'filename', d.filename)
  from app.document d where d.id = p_document and exists (select 1 from app.staff where id = p_staff and active) $$;

-- An invoice as a document (the PDF is drawn from this): the client's own, or any for active staff.
create function app.invoice_doc(p_client uuid, p_staff uuid, p_invoice uuid) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('number', i.number, 'label', i.label, 'status', i.status, 'currency', i.currency, 'subtotal_cents', i.subtotal_cents, 'tax_cents', i.tax_cents, 'total_cents', i.total_cents,
    'paid_cents', i.paid_cents, 'issued_at', i.issued_at, 'due_on', i.due_on, 'paid_at', i.paid_at, 'tax_bp', pj.tax_bp,
    'project', pj.number, 'project_name', pj.project_name, 'client_name', c.name, 'client_company', c.company, 'client_email', c.email, 'client_country', c.country,
    'provider', coalesce(nullif(app.setting_text('brand.legal_name'), ''), 'TokenRocket'), 'address', nullif(app.setting_text('brand.mailing_address'), ''), 'desk', app.setting_text('contact.desk_email'))
  from app.invoice i join app.project pj on pj.id = i.project_id join app.client c on c.id = i.client_id
  where i.id = p_invoice and i.status <> 'void' and (i.client_id = p_client or exists (select 1 from app.staff where id = p_staff and active)) $$;

-- ---------------------------------------------------------------- jobs (the tick)
-- Every five minutes: proposal reminders and expiry, overdue invoices, late milestones; once a night the data health check.
create function app.r2_jobs() returns jsonb language plpgsql security definer set search_path = app as $$
declare pr app.proposal; e app.enquiry; i app.invoice; m record; n_rem integer := 0; n_exp integer := 0; n_chase integer := 0; n_late integer := 0;
  v_today date := (now() at time zone coalesce(app.setting_text('brand.timezone'), 'America/Toronto'))::date;
begin
  for pr in select * from app.proposal where status = 'sent' and reminded_at is null and expires_at > now()
             and expires_at <= now() + make_interval(days => app.setting_int('proposals.reminder_days', 2)) for update skip locked loop
    perform app.notify('proposal_reminder', 'client', pr.client_id, null, pr.id, '{}'::jsonb, false, 'proposal_reminder|' || pr.id);
    update app.proposal set reminded_at = now() where id = pr.id;
    n_rem := n_rem + 1;
  end loop;
  -- an expired proposal goes back to the lead: Sales follow it up (the lead stays with whoever had it)
  for pr in select * from app.proposal where status = 'sent' and expires_at <= now() for update skip locked loop
    update app.proposal set status = 'expired', updated_at = now() where id = pr.id;
    select * into e from app.enquiry where id = pr.enquiry_id;
    update app.enquiry set status = 'reviewing', updated_at = now() where id = e.id and status = 'proposal';
    update app.lead set status = 'qualified', next_step = 'Follow up the expired proposal', updated_at = now() where id = e.lead_id and status = 'quoted';
    perform app.notify('proposal_expired', 'client', pr.client_id, null, pr.id, '{}'::jsonb, false, 'proposal_expired|' || pr.id);
    perform app.todo_open('proposal_expired:' || pr.id, 'proposal', 'Follow up the expired proposal ' || e.number, 'sales', '/staff/leads/' || e.lead_id, 2);
    perform app.note_activity('proposal_expired', 'Proposal for ' || e.number || ' expired and went back to the lead', '/staff/leads/' || e.lead_id, 'system', 'proposal', pr.id::text);
    n_exp := n_exp + 1;
  end loop;
  -- overdue invoices: a reminder every few days up to the most set; from the second one it is urgent (email and text)
  for i in select * from app.invoice where status = 'open' and kind <> 'deposit' and due_on < v_today and chase_count < app.setting_int('billing.chase_max', 3)
             and (chased_at is null or chased_at <= now() - make_interval(days => app.setting_int('billing.chase_every_days', 7))) for update skip locked loop
    perform app.notify('balance_overdue', 'client', i.client_id, i.project_id, null, jsonb_build_object('invoice_id', i.id, 'invoice', i.number, 'amount_cents', i.total_cents - i.paid_cents,
      'due_on', i.due_on, 'label', i.label), i.chase_count >= 1, 'overdue|' || i.id || '|' || i.chase_count);
    update app.invoice set chased_at = now(), chase_count = chase_count + 1 where id = i.id;
    perform app.todo_open('invoice_overdue:' || i.id, 'invoice', 'Overdue invoice ' || i.number, 'finance', '/staff/projects/' || i.project_id, 2);
    n_chase := n_chase + 1;
  end loop;
  for m in select ms.id, ms.title, pj.id project_id, pj.number from app.milestone ms join app.project pj on pj.id = ms.project_id
            where ms.status = 'open' and ms.due_on < v_today and ms.late_alerted_at is null and pj.status in ('deposit_paid', 'live') loop
    perform app.alert_raise('milestone_late', 'Late: ' || m.title, m.number, '/staff/projects/' || m.project_id);
    update app.milestone set late_alerted_at = now() where id = m.id;
    n_late := n_late + 1;
  end loop;
  if n_rem + n_exp + n_chase + n_late > 0 then perform app.live_bump(array['projects', 'proposals', 'todos', 'leads']); end if;
  return jsonb_build_object('reminders', n_rem, 'expired', n_exp, 'chased', n_chase, 'late', n_late, 'health', app.data_health(false));
end $$;

-- The nightly data health check (once a day after 03:00, or now when p_force). Problems raise one site alert with
-- the list; a clean run clears it.
create function app.data_health(p_force boolean) returns jsonb language plpgsql security definer set search_path = app as $$
declare v_day date := (now() at time zone 'America/Toronto')::date; v jsonb := '[]'::jsonb; n bigint;
begin
  if not p_force and (extract(hour from now() at time zone 'America/Toronto') < 3 or exists (select 1 from app.job_mark where name = 'data_health' and last_day = v_day)) then return null; end if;
  insert into app.job_mark (name, last_day) values ('data_health', v_day) on conflict (name) do update set last_day = excluded.last_day;
  select count(*) into n from app.invoice i where i.status = 'paid'
    and not exists (select 1 from app.payment y where y.reference = i.number and y.kind in ('charge', 'manual') and y.status = 'succeeded');
  if n > 0 then v := v || jsonb_build_array(n || ' paid invoice(s) with no payment on record'); end if;
  select count(*) into n from app.invoice i where i.status = 'open' and i.paid_cents >= i.total_cents;
  if n > 0 then v := v || jsonb_build_array(n || ' open invoice(s) already covered by payments'); end if;
  select count(*) into n from app.project pj where pj.status not in ('accepted', 'cancelled') and pj.signed_at is null;
  if n > 0 then v := v || jsonb_build_array(n || ' project(s) past acceptance with no signed statement of work'); end if;
  select count(*) into n from app.project pj where pj.status in ('deposit_paid', 'live', 'delivered', 'closed') and exists (select 1 from app.invoice i where i.project_id = pj.id and i.kind = 'deposit' and i.status = 'open');
  if n > 0 then v := v || jsonb_build_array(n || ' project(s) started with the deposit still open'); end if;
  select count(*) into n from app.payment_unlinked where resolved_at is null;
  if n > 0 then v := v || jsonb_build_array(n || ' processor payment(s) not linked to an invoice'); end if;
  select count(*) into n from app.proposal where status = 'sent' and expires_at < now() - interval '1 day';
  if n > 0 then v := v || jsonb_build_array(n || ' proposal(s) past their date still open'); end if;
  if app.signature_chain_check() is not null then v := v || jsonb_build_array('the signature evidence chain does not hold'); end if;
  select count(*) into n from app.pdf_job where status = 'failed';
  if n > 0 then v := v || jsonb_build_array(n || ' signed cop(ies) could not be made'); end if;
  if jsonb_array_length(v) > 0 then
    insert into app.site_alert (code, severity, title, detail, role, url) values ('data_health', 'warning', 'The nightly data check found problems', array_to_string(array(select jsonb_array_elements_text(v)), '; '), 'admin', '/admin/health')
    on conflict (code) where cleared_at is null do update set detail = excluded.detail;
  else
    update app.site_alert set cleared_at = now() where code = 'data_health' and cleared_at is null;
  end if;
  return v;
end $$;

-- The daily digest per role, once a day at the setting's hour: one email to each active member of the role.
create function app.staff_digests() returns integer language plpgsql security definer set search_path = app as $$
declare v_day date := (now() at time zone coalesce(app.setting_text('brand.timezone'), 'America/Toronto'))::date; s record; v jsonb; n integer := 0;
begin
  if extract(hour from now() at time zone coalesce(app.setting_text('brand.timezone'), 'America/Toronto')) < app.setting_int('digest.hour', 8)
     or exists (select 1 from app.job_mark where name = 'staff_digest' and last_day = v_day) then return 0; end if;
  insert into app.job_mark (name, last_day) values ('staff_digest', v_day) on conflict (name) do update set last_day = excluded.last_day;
  v := jsonb_build_object(
    'open_leads', (select count(*) from app.lead where status in ('new', 'contacted', 'qualified')),
    'unassigned', (select count(*) from app.lead where owner_id is null and status in ('new', 'contacted', 'qualified', 'quoted')),
    'proposals_out', (select count(*) from app.proposal where status = 'sent'),
    'proposals_expiring', (select count(*) from app.proposal where status = 'sent' and expires_at < now() + interval '2 days'),
    'accepted_yesterday', (select count(*) from app.proposal where status = 'accepted' and accepted_at >= now() - interval '1 day'),
    'projects_live', (select count(*) from app.project where status in ('deposit_paid', 'live')),
    'milestones_week', (select count(*) from app.milestone ms join app.project pj on pj.id = ms.project_id where ms.status = 'open' and ms.due_on <= v_day + 7 and pj.status in ('deposit_paid', 'live')),
    'milestones_late', (select count(*) from app.milestone ms join app.project pj on pj.id = ms.project_id where ms.status = 'open' and ms.due_on < v_day and pj.status in ('deposit_paid', 'live')),
    'waiting_client', (select count(*) from app.milestone where status = 'review'),
    'changes_asked', (select count(*) from app.scope_change where status = 'asked'),
    'invoices_open', (select count(*) from app.invoice where status = 'open'),
    'invoices_overdue', (select count(*) from app.invoice where status = 'open' and due_on < v_day),
    'paid_yesterday', (select count(*) from app.invoice where status = 'paid' and paid_at >= now() - interval '1 day'),
    'refunds_waiting', (select count(*) from app.refund_ask where status = 'waiting'),
    'todos_open', (select count(*) from app.todo where done_at is null));
  for s in select id, email, name, role from app.staff where active and role in ('admin', 'sales', 'delivery', 'finance') loop
    insert into app.email_job (code, to_address, category, data, dedupe_key) values ('staff_digest', s.email, 'staff', v || jsonb_build_object('role', s.role, 'name', split_part(s.name, ' ', 1), 'day', v_day),
      'digest|' || v_day || '|' || s.id) on conflict (dedupe_key) do nothing;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Urgent client notices waiting for their text: the shared number, the client's phone and the person who signs it.
-- A text is skipped (the email still went) when texts are off, there is no phone or shared number, the number sent
-- STOP, or it already had the most texts allowed in 24 hours.
create function app.notice_texts_due(p_limit integer default 20) returns jsonb language plpgsql security definer set search_path = app as $$
declare n record; v_out jsonb := '[]'::jsonb; v_from text := nullif(app.setting_text('phone.shared_number'), ''); v_why text;
begin
  for n in select x.*, c.phone from app.notice x join app.client c on c.id = x.client_id where x.text_state = 'due' order by x.created_at limit least(greatest(p_limit, 1), 100) for update of x skip locked loop
    v_why := case
      when not app.setting_bool('notices.texts_on', true) then 'texts are off'
      when n.phone is null then 'no phone number'
      when v_from is null then 'no shared number yet'
      when exists (select 1 from app.phone_thread t where t.phone = n.phone and t.marketing_opt_out) then 'the number sent STOP'
      when (select count(*) from app.notice y where y.texted_to = n.phone and y.text_state = 'sent' and y.texted_at > now() - interval '24 hours') >= app.setting_int('notices.text_daily_cap', 2) then 'daily text limit reached'
      when n.vars ->> 'owner' is null then 'nobody to sign it'
    end;
    if v_why is not null then update app.notice set text_state = 'skipped', text_note = v_why where id = n.id; continue; end if;
    v_out := v_out || jsonb_build_object('id', n.id, 'code', n.code, 'to', n.phone, 'from', v_from, 'signature', n.vars ->> 'owner', 'vars', n.vars);
  end loop;
  return v_out;
end $$;
create function app.notice_texted(p_id uuid, p_ok boolean, p_note text default null) returns void language sql security definer set search_path = app as $$
  update app.notice set text_state = case when p_ok then 'sent' else 'skipped' end, text_note = left(p_note, 200),
    texted_to = case when p_ok then (select phone from app.client where id = notice.client_id) end, texted_at = case when p_ok then now() end
  where id = p_id and text_state = 'due' $$;

-- ---------------------------------------------------------------- the hub contract: projects on the phone pop-up and money
select pg_temp.patch_fn('app.int_customer_lookup(text, text)'::regprocedure,
  $o$from app.enquiry e where e.lead_id = h.id and e.status in ('new', 'reviewing', 'proposal')),$o$,
  $n$from app.enquiry e where e.lead_id = h.id and e.status in ('new', 'reviewing', 'proposal'))
      || (select coalesce(jsonb_agg(jsonb_build_object('kind', 'project', 'id', pj.id, 'number', pj.number, 'status', pj.status, 'title', pj.project_name, 'updated_at', pj.updated_at, 'lane', 'delivery',
            'url', '/staff/projects/' || pj.id)), '[]') from app.project pj join app.client c on c.id = pj.client_id where c.lead_id = h.id and pj.status not in ('closed', 'cancelled')),$n$);
select pg_temp.patch_fn('app.int_customer_lookup(text, text)'::regprocedure,
  $o$app.customer_card(h) || jsonb_build_object('balance_cents', 0,$o$,
  $n$app.customer_card(h) || jsonb_build_object('balance_cents', (select coalesce(sum(i.total_cents - i.paid_cents), 0) from app.invoice i join app.client c on c.id = i.client_id where c.lead_id = h.id and i.status = 'open'),$n$);

create function app.int_money(p_from date, p_to date) returns jsonb language sql stable security definer set search_path = app as $$
  with y as (select * from app.payment where status = 'succeeded' and kind in ('charge', 'manual', 'refund') and (created_at at time zone 'America/Toronto')::date between p_from and p_to),
       usd as (select coalesce(sum(case when kind <> 'refund' then amount_cents end), 0) g, coalesce(sum(case when kind = 'refund' then amount_cents end), 0) r, count(*) filter (where kind <> 'refund') n from y where currency = 'usd')
  -- the summary is in USD (most clients); CAD and any other currency are listed beside it in by_currency
  select jsonb_build_object('currency', 'USD', 'gross_cents', usd.g, 'refunds_cents', usd.r, 'fees_cents', 0, 'net_cents', usd.g - usd.r, 'payouts_cents', 0, 'orders_count', usd.n,
    'average_order_cents', case when usd.n > 0 then usd.g / usd.n else 0 end,
    'outstanding_cents', (select coalesce(sum(total_cents - paid_cents), 0) from app.invoice where status = 'open' and currency = 'usd'),
    'by_method', coalesce((select jsonb_object_agg(method, cents) from (select method, sum(amount_cents) cents from y where kind <> 'refund' and currency = 'usd' group by method) m), '{}'::jsonb),
    'by_currency', coalesce((select jsonb_object_agg(upper(currency), jsonb_build_object('gross_cents', g, 'refunds_cents', r, 'net_cents', g - r)) from (
        select currency, sum(case when kind <> 'refund' then amount_cents else 0 end) g, sum(case when kind = 'refund' then amount_cents else 0 end) r from y group by currency) t), '{}'::jsonb))
  from usd $$;
create function app.int_money_days(p_from date, p_to date) returns jsonb language sql stable security definer set search_path = app as $$
  select coalesce(jsonb_agg(jsonb_build_object('day', d, 'currency', upper(currency), 'gross_cents', g, 'refunds_cents', r, 'fees_cents', 0, 'net_cents', g - r, 'payouts_cents', 0, 'outstanding_cents', 0,
      'orders_count', n, 'average_order_cents', case when n > 0 then g / n else 0 end, 'by_method', '{}'::jsonb) order by d, currency), '[]') from (
    select (created_at at time zone 'America/Toronto')::date d, currency, sum(case when kind <> 'refund' then amount_cents else 0 end)::bigint g, sum(case when kind = 'refund' then amount_cents else 0 end)::bigint r,
      count(*) filter (where kind <> 'refund') n
    from app.payment where status = 'succeeded' and kind in ('charge', 'manual', 'refund') and (created_at at time zone 'America/Toronto')::date between p_from and p_to group by 1, 2) t $$;

-- Admin: client accounts (close one, the asks to delete).
create function app.admin_clients(p jsonb) returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'email', c.email, 'company', c.company, 'created_at', c.created_at, 'activated_at', c.activated_at,
    'last_sign_in_at', c.last_sign_in_at, 'delete_asked_at', c.delete_asked_at, 'closed_at', c.closed_at, 'projects', (select count(*) from app.project where client_id = c.id)) order by c.delete_asked_at desc nulls last, c.created_at desc), '[]'))
  from (select * from app.client order by created_at desc limit app.lim(p) offset app.off(p)) c $$;
create function app.admin_client_close(p jsonb) returns jsonb language plpgsql security definer set search_path = app as $$
begin
  if exists (select 1 from app.project where client_id = (p ->> 'id')::uuid and status not in ('closed', 'cancelled')) then
    raise exception 'This client has a project in progress. Close or cancel it first.' using errcode = 'P0001';
  end if;
  update app.client set closed_at = now() where id = (p ->> 'id')::uuid and closed_at is null;
  if not found then raise exception 'That account is closed or was not found.' using errcode = 'P0001'; end if;
  update app.client_link set used_at = now() where client_id = (p ->> 'id')::uuid and used_at is null;
  perform app.todo_done('client_delete:' || (p ->> 'id'));
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- the door's allow-list
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure,
  $o$else raise exception 'That action is not available.' using errcode = '42883';$o$,
  $n$when 'staff_read:proposal_editor' then return app.proposal_editor(p);
    when 'staff_do:proposal_save' then return app.proposal_save(p);
    when 'staff_do:proposal_send' then return app.proposal_send(p);
    when 'staff_do:proposal_withdraw' then return app.proposal_withdraw(p);
    when 'staff_do:proposal_reopen' then return app.proposal_reopen(p);
    when 'staff_read:projects' then return app.projects_list(p);
    when 'staff_read:project' then return app.project_get(p);
    when 'staff_do:project_status' then return app.project_set_status(p);
    when 'staff_do:project_assign' then return app.project_assign(p);
    when 'staff_do:milestone_save' then return app.milestone_save(p);
    when 'staff_do:milestone_deliver' then return app.milestone_deliver(p);
    when 'staff_do:project_message' then return app.project_message_send(p);
    when 'staff_do:change_quote' then return app.change_quote(p);
    when 'staff_do:invoice_other' then return app.invoice_other(p);
    when 'staff_do:invoice_void' then return app.invoice_void(p);
    when 'staff_do:invoice_record_payment' then return app.invoice_record_payment(p);
    when 'staff_do:refund_ask' then return app.refund_ask_add(p);
    when 'staff_read:approvals' then return app.approvals_list(p);
    when 'staff_read:payments' then return app.payments_list(p);
    when 'admin_do:refund_decide' then return app.refund_decide(p);
    when 'admin_read:prices' then return app.admin_prices(p);
    when 'admin_do:price_save' then return app.admin_price_save(p);
    when 'admin_read:sow' then return app.admin_sow(p);
    when 'admin_do:sow_publish' then return app.admin_sow_publish(p);
    when 'admin_read:clients' then return app.admin_clients(p);
    when 'admin_do:client_close' then return app.admin_client_close(p);
    else raise exception 'That action is not available.' using errcode = '42883';$n$);

-- Nothing new is callable by a browser role; the server role gets the visitor, client, tick and hub functions only.
do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'app'::regnamespace loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'app'::regnamespace
             and p.proname in ('proposal_view', 'proposal_accept', 'invoice_pay_begin', 'invoice_pay_view', 'client_link_begin', 'client_link_use', 'client_me', 'client_home', 'client_project',
               'client_post', 'client_document', 'staff_document', 'invoice_doc', 'r2_jobs', 'staff_digests', 'notice_texts_due', 'notice_texted', 'refund_result', 'int_money', 'int_money_days') loop
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

update app.schema_marker set version = 24, applied_at = now();
