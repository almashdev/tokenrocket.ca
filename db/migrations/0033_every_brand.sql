-- 0033 every-brand upgrades (the shared Almash release 48 set), adapted to TokenRocket: no text-message channel, mail
-- and in-app notices only (push arrives with the native app, 0034).
--   1. Notification preferences for clients and staff: topic by channel, quiet hours, instant / daily / weekly. Locked
--      topics (sign-in links, legal, fees, receipts, payment instructions) always arrive.
--   2. Comms fallbacks: a failed email becomes one to-do; a held email older than 6 hours is dropped, never sent late.
--   3. Social content calendar: a monthly plan per channel as drafts, a staff approval queue, nothing is marked posted
--      unapproved (TokenRocket posts nothing by itself).
--   4. Lead origin report and duplicate-lead merge.
--   5. Client data checks (country, company, name) shown in the portal.
-- Dates are Toronto days, never UTC days.

create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

-- ------------------------------------------------------------------------------------------------ 1. notification preferences
create table app.notice_topic (
  code     text primary key,
  audience text not null check (audience in ('client', 'staff')),
  topic    text not null check (topic ~ '^[a-z]{3,20}$'),
  label    text not null,
  locked   boolean not null default false
);
insert into app.notice_topic (code, audience, topic, label, locked)
select c, 'client', t, initcap(replace(c, '_', ' ')), l from (values
  ('proposal_ready', 'proposals', false), ('proposal_reminder', 'proposals', false), ('proposal_expired', 'proposals', false), ('proposal_withdrawn', 'proposals', false),
  ('proposal_accepted', 'proposals', true), ('sow_signed', 'proposals', true),
  ('invoice_ready', 'payments', true), ('payment_receipt', 'payments', true), ('crypto_awaiting', 'payments', true), ('crypto_seen', 'payments', true), ('crypto_underpaid', 'payments', true),
  ('crypto_overpaid', 'payments', true), ('crypto_quote_expired', 'payments', true), ('refund_issued', 'payments', true), ('balance_overdue', 'payments', true), ('scope_change_quoted', 'payments', true),
  ('milestone_done', 'projects', false), ('deliverable_ready', 'projects', false), ('project_started', 'projects', false), ('project_delivered', 'projects', false), ('project_cancelled', 'projects', false),
  ('client_staff_message', 'messages', false), ('client_sign_in_link', 'account', true)) v (c, t, l);
insert into app.notice_topic (code, audience, topic, label, locked)
select c, 'staff', t, initcap(replace(regexp_replace(c, '^staff_', ''), '_', ' ')), l from (values
  ('staff_enquiry_new', 'leads', false), ('staff_enquiry_waiting', 'leads', false),
  ('staff_payment_received', 'money', false), ('staff_approval_needed', 'money', false), ('staff_ledger_statement', 'money', false),
  ('staff_proposal_accepted', 'projects', false), ('staff_client_message', 'projects', false), ('staff_change_request', 'projects', false), ('staff_change_answered', 'projects', false), ('staff_milestone_answered', 'projects', false),
  ('staff_site_alert', 'system', false), ('staff_site_recovered', 'system', false), ('staff_digest', 'system', true)) v (c, t, l);

create table app.notify_pref (
  owner_kind text not null check (owner_kind in ('client', 'staff')),
  owner_id   uuid not null,
  topic      text not null check (topic ~ '^[a-z]{3,20}$'),
  channel    text not null check (channel in ('email', 'push')),
  enabled    boolean not null,
  updated_at timestamptz not null default now(),
  primary key (owner_kind, owner_id, topic, channel)
);
create table app.notify_setting (
  owner_kind text not null check (owner_kind in ('client', 'staff')),
  owner_id   uuid not null,
  quiet_from smallint check (quiet_from between 0 and 23),
  quiet_to   smallint check (quiet_to between 0 and 23),
  frequency  text not null default 'instant' check (frequency in ('instant', 'daily', 'weekly')),
  updated_at timestamptz not null default now(),
  primary key (owner_kind, owner_id),
  check ((quiet_from is null) = (quiet_to is null))
);
-- notices held for a daily or weekly digest, one row per person and notice
create table app.notify_held (
  id          bigint generated always as identity primary key,
  owner_kind  text not null check (owner_kind in ('client', 'staff')),
  owner_key   text not null,
  to_address  text not null,
  code        text not null,
  created_at  timestamptz not null default now(),
  digested_at timestamptz,
  unique (owner_kind, owner_key, code, created_at)
);
create index notify_held_open on app.notify_held (owner_kind, owner_key) where digested_at is null;
create table app.notify_digest_mark (owner_kind text not null, owner_key text not null, sent_at timestamptz not null, primary key (owner_kind, owner_key));
alter table app.email_job add column send_after timestamptz;
alter table app.notice add column held boolean not null default false;

-- what to do with one email for one person: send now, send after quiet hours, hold for a digest, or skip
create function app._notify_route(p_kind text, p_owner uuid, p_code text, p_urgent boolean default false) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare t app.notice_topic; s app.notify_setting; v_on boolean; v_h integer; v_in boolean; v_local timestamp; v_at timestamptz;
begin
  select * into t from app.notice_topic where code = p_code and audience = p_kind;
  if t.code is null or t.locked or p_owner is null then return jsonb_build_object('action', 'send'); end if;
  select enabled into v_on from app.notify_pref where owner_kind = p_kind and owner_id = p_owner and topic = t.topic and channel = 'email';
  if v_on is false then return jsonb_build_object('action', 'skip'); end if;
  select * into s from app.notify_setting where owner_kind = p_kind and owner_id = p_owner;
  if s.owner_id is null then return jsonb_build_object('action', 'send'); end if;
  if s.frequency <> 'instant' then return jsonb_build_object('action', 'hold'); end if;
  if s.quiet_from is not null and not p_urgent then
    v_local := now() at time zone 'America/Toronto'; v_h := extract(hour from v_local)::integer;
    v_in := case when s.quiet_from < s.quiet_to then v_h >= s.quiet_from and v_h < s.quiet_to when s.quiet_from > s.quiet_to then v_h >= s.quiet_from or v_h < s.quiet_to else false end;
    if v_in then
      v_at := (date_trunc('day', v_local) + make_interval(hours => s.quiet_to) + case when date_trunc('day', v_local) + make_interval(hours => s.quiet_to) <= v_local then interval '1 day' else interval '0' end) at time zone 'America/Toronto';
      return jsonb_build_object('action', 'send', 'at', v_at);
    end if;
  end if;
  return jsonb_build_object('action', 'send');
end $$;


-- an email waits for its quiet hours to end
select pg_temp.patch_fn('app.email_jobs_pending(integer)'::regprocedure,
  $o$where status = 'pending' order by created_at$o$, $n$where status = 'pending' and (send_after is null or send_after <= now()) order by created_at$n$);

-- notify asks the router before it queues the email: send, send after quiet hours, hold for the digest, or skip
select pg_temp.patch_fn('app.notify(text, text, uuid, uuid, uuid, jsonb, boolean, text)'::regprocedure,
  $o$declare v_id uuid; v_facts jsonb; v_to text; a text;$o$, $n$declare v_id uuid; v_facts jsonb; v_to text; a text; v_r jsonb; v_sid uuid;$n$);
select pg_temp.patch_fn('app.notify(text, text, uuid, uuid, uuid, jsonb, boolean, text)'::regprocedure,
  $o$      insert into app.email_job (code, to_address, category, data, dedupe_key) values (p_code, v_to, 'transactional', v_facts, 'notice|' || v_id) on conflict (dedupe_key) do nothing;$o$,
  $n$      v_r := app._notify_route('client', p_client, p_code, p_urgent);
      if v_r ->> 'action' = 'hold' then
        update app.notice set held = true where id = v_id;
        insert into app.notify_held (owner_kind, owner_key, to_address, code) values ('client', p_client::text, v_to, p_code) on conflict do nothing;
      elsif v_r ->> 'action' = 'send' then
        insert into app.email_job (code, to_address, category, data, dedupe_key, send_after) values (p_code, v_to, 'transactional', v_facts, 'notice|' || v_id, nullif(v_r ->> 'at', '')::timestamptz) on conflict (dedupe_key) do nothing;
      end if;$n$);
select pg_temp.patch_fn('app.notify(text, text, uuid, uuid, uuid, jsonb, boolean, text)'::regprocedure,
  $o$      insert into app.email_job (code, to_address, category, data, dedupe_key) values (p_code, a, 'staff', v_facts, 'notice|' || v_id || '|' || a) on conflict (dedupe_key) do nothing;$o$,
  $n$      select id into v_sid from app.staff where lower(email) = a and active;
      v_r := app._notify_route('staff', v_sid, p_code, p_urgent);
      if v_r ->> 'action' = 'hold' then
        insert into app.notify_held (owner_kind, owner_key, to_address, code) values ('staff', v_sid::text, a, p_code) on conflict do nothing;
      elsif v_r ->> 'action' = 'send' then
        insert into app.email_job (code, to_address, category, data, dedupe_key, send_after) values (p_code, a, 'staff', v_facts, 'notice|' || v_id || '|' || a, nullif(v_r ->> 'at', '')::timestamptz) on conflict (dedupe_key) do nothing;
      end if;$n$);

-- read and write one person's preferences
create function app._notify_get(p_kind text, p_owner uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object(
    'topics', (select coalesce(jsonb_agg(jsonb_build_object('topic', x.topic, 'label', x.label, 'locked', x.locked,
        'email', coalesce((select enabled from app.notify_pref where owner_kind = p_kind and owner_id = p_owner and topic = x.topic and channel = 'email'), true),
        'push', coalesce((select enabled from app.notify_pref where owner_kind = p_kind and owner_id = p_owner and topic = x.topic and channel = 'push'), true)) order by x.topic), '[]')
      from (select topic, case topic when 'proposals' then 'Proposals and agreements' when 'payments' then 'Invoices, payments and refunds' when 'projects' then 'Project progress' when 'messages' then 'Messages from our team'
              when 'account' then 'Sign-in links' when 'leads' then 'New and waiting enquiries' when 'money' then 'Money and approvals' when 'system' then 'Site alerts and digests' else initcap(topic) end label, bool_and(locked) locked
              from app.notice_topic where audience = p_kind group by topic) x),
    'quiet_from', (select quiet_from from app.notify_setting where owner_kind = p_kind and owner_id = p_owner),
    'quiet_to', (select quiet_to from app.notify_setting where owner_kind = p_kind and owner_id = p_owner),
    'frequency', coalesce((select frequency from app.notify_setting where owner_kind = p_kind and owner_id = p_owner), 'instant')) $$;

create function app._notify_set(p_kind text, p_owner uuid, p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare r record; v_f text := coalesce(nullif(p ->> 'frequency', ''), 'instant'); v_qf integer := nullif(p ->> 'quiet_from', '')::integer; v_qt integer := nullif(p ->> 'quiet_to', '')::integer;
begin
  if v_f not in ('instant', 'daily', 'weekly') then raise exception 'Choose instant, daily or weekly.' using errcode = 'P0001'; end if;
  if (v_qf is null) <> (v_qt is null) then raise exception 'Give both the start and the end of your quiet hours, or neither.' using errcode = 'P0001'; end if;
  if v_qf is not null and (v_qf not between 0 and 23 or v_qt not between 0 and 23) then raise exception 'Quiet hours are whole hours from 0 to 23.' using errcode = 'P0001'; end if;
  insert into app.notify_setting (owner_kind, owner_id, quiet_from, quiet_to, frequency, updated_at) values (p_kind, p_owner, v_qf, v_qt, v_f, now())
    on conflict (owner_kind, owner_id) do update set quiet_from = excluded.quiet_from, quiet_to = excluded.quiet_to, frequency = excluded.frequency, updated_at = now();
  for r in select distinct topic from app.notice_topic where audience = p_kind and not locked loop
    insert into app.notify_pref (owner_kind, owner_id, topic, channel, enabled) values (p_kind, p_owner, r.topic, 'email', coalesce((p -> 'email' ->> r.topic)::boolean, r.topic = any (string_to_array(coalesce(p ->> 'email_topics', ''), ','))))
      on conflict (owner_kind, owner_id, topic, channel) do update set enabled = excluded.enabled, updated_at = now();
    insert into app.notify_pref (owner_kind, owner_id, topic, channel, enabled) values (p_kind, p_owner, r.topic, 'push', coalesce((p -> 'push' ->> r.topic)::boolean, r.topic = any (string_to_array(coalesce(p ->> 'push_topics', ''), ','))))
      on conflict (owner_kind, owner_id, topic, channel) do update set enabled = excluded.enabled, updated_at = now();
  end loop;
  return app._notify_get(p_kind, p_owner);
end $$;

create function app.client_notify_get(p_client uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$ select app._notify_get('client', p_client) $$;
create function app.client_notify_set(p_client uuid, p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
begin
  if not exists (select 1 from app.client where id = p_client and closed_at is null) then raise exception 'You do not have access.' using errcode = '42501'; end if;
  return app._notify_set('client', p_client, p);
end $$;
create function app.staff_notify_get(p jsonb) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$ select app._notify_get('staff', app.me()) $$;
create function app.staff_notify_set(p jsonb) returns jsonb language sql security definer set search_path = app, pg_temp as $$ select app._notify_set('staff', app.me(), p) $$;

-- the digest job: one email per person with what was held, once a day at 08:00 (daily) or Monday 08:00 (weekly), Toronto time
create function app.notify_digest_sweep() returns integer language plpgsql security definer set search_path = app, pg_temp as $$
declare r record; v_local timestamp := now() at time zone 'America/Toronto'; v_n integer := 0; v_items jsonb;
begin
  if extract(hour from v_local) < 8 then return 0; end if;
  for r in select h.owner_kind, h.owner_key, min(h.to_address) as to_address, s.frequency from app.notify_held h
             join app.notify_setting s on s.owner_kind = h.owner_kind and s.owner_id::text = h.owner_key
            where h.digested_at is null and s.frequency <> 'instant' and (s.frequency = 'daily' or extract(isodow from v_local) = 1)
              and not exists (select 1 from app.notify_digest_mark m where m.owner_kind = h.owner_kind and m.owner_key = h.owner_key and m.sent_at > now() - interval '20 hours')
            group by h.owner_kind, h.owner_key, s.frequency loop
    select jsonb_agg(jsonb_build_object('label', coalesce(t.label, initcap(replace(h.code, '_', ' '))), 'at', to_char(h.created_at at time zone 'America/Toronto', 'Mon FMDD, HH24:MI')) order by h.created_at) into v_items
      from app.notify_held h left join app.notice_topic t on t.code = h.code where h.owner_kind = r.owner_kind and h.owner_key = r.owner_key and h.digested_at is null;
    insert into app.email_job (code, to_address, category, data, dedupe_key)
      values (case when r.owner_kind = 'client' then 'notify_digest' else 'staff_notify_digest' end, r.to_address, case when r.owner_kind = 'client' then 'transactional' else 'staff' end,
              jsonb_build_object('frequency', r.frequency, 'items', v_items), 'digest|' || r.owner_kind || '|' || r.owner_key || '|' || to_char(v_local, 'YYYY-MM-DD'))
      on conflict (dedupe_key) do nothing;
    update app.notify_held set digested_at = now() where owner_kind = r.owner_kind and owner_key = r.owner_key and digested_at is null;
    insert into app.notify_digest_mark (owner_kind, owner_key, sent_at) values (r.owner_kind, r.owner_key, now()) on conflict (owner_kind, owner_key) do update set sent_at = now();
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- ------------------------------------------------------------------------------------------------ 2. comms fallbacks
-- A failed email is one to-do for an Admin (never lost silently). A queued-for-later email that is more than 6 hours stale
-- is dropped when it is not a locked topic: a late reminder is worse than none. Locked notices always go.
create function app.comms_sweep() returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare r record; v_failed integer := 0; v_stale integer;
begin
  for r in select id, to_address, left(coalesce(last_error, ''), 120) err from app.notification_outbox where status = 'failed' and created_at > now() - interval '2 days' loop
    perform app.todo_open('email_failed:' || r.id, 'email', 'An email to ' || r.to_address || ' could not be sent. ' || r.err, 'admin', '/admin/emails', 2);
    v_failed := v_failed + 1;
  end loop;
  update app.email_job j set status = 'skipped' where j.status = 'pending' and j.send_after is not null and j.send_after < now() - interval '6 hours'
     and not coalesce((select t.locked from app.notice_topic t where t.code = j.code), true);
  get diagnostics v_stale = row_count;
  return jsonb_build_object('failed_todos', v_failed, 'stale_dropped', v_stale);
end $$;

-- ------------------------------------------------------------------------------------------------ 3. social content calendar
insert into app.setting (key, value, grp, label, is_public) values
  ('social.channels', '["linkedin", "x", "telegram"]', 'social', 'Channels the monthly social plan covers', false),
  ('social.topics', '["A launch checklist most teams skip", "What a security review catches before listing", "How we keep a community healthy without bots", "Reading on-chain data for a launch", "Why docs are part of the product", "What a good token page says and does not say", "A week of community growth, honestly", "Questions to ask any web3 agency"]', 'social', 'Topics the plan draws from, in turn', false),
  ('social.posts_per_week', '2', 'social', 'Posts per channel per week in the monthly plan', false)
on conflict (key) do nothing;
create table app.social_post (
  id          uuid primary key default gen_random_uuid(),
  channel     text not null check (channel ~ '^[a-z]{1,20}$'),
  planned_on  date not null,
  slot        smallint not null default 1,
  title       text not null check (length(title) between 2 and 160),
  body        text not null check (length(body) <= 2000),
  status      text not null default 'draft' check (status in ('draft', 'approved', 'posted', 'skipped')),
  approved_by uuid references app.staff (id) on delete set null,
  approved_at timestamptz,
  posted_at   timestamptz,
  created_at  timestamptz not null default now(),
  unique (channel, planned_on, slot)
);
create index social_post_status on app.social_post (planned_on, status);
create index social_post_approved_by on app.social_post (approved_by);

create function app.social_plan_month(p_month date) returns integer language plpgsql security definer set search_path = app, pg_temp as $$
declare v_first date := date_trunc('month', p_month)::date; v_last date := (date_trunc('month', p_month) + interval '1 month' - interval '1 day')::date; v_per integer := least(greatest(app.setting_int('social.posts_per_week', 2), 1), 5);
  v_topics jsonb := coalesce(app.setting('social.topics'), '[]'); v_n integer := jsonb_array_length(coalesce(app.setting('social.topics'), '[]')); ch text; d date; i integer := 0; v_slot integer; v_made integer := 0; v_t text;
begin
  if v_n = 0 then return 0; end if;
  for ch in select jsonb_array_elements_text(coalesce(app.setting('social.channels'), '[]')) loop
    v_slot := 0;
    for d in select g::date from generate_series(v_first, v_last, interval '1 day') g where extract(isodow from g)::integer in (select jsonb_array_elements_text((jsonb_build_array('[2]'::jsonb, '[2,4]'::jsonb, '[1,3,5]'::jsonb, '[1,2,4,5]'::jsonb, '[1,2,3,4,5]'::jsonb)) -> (v_per - 1))::integer) loop
      v_t := v_topics ->> (i % v_n); i := i + 1;
      insert into app.social_post (channel, planned_on, slot, title, body) values (ch, d, 1, left(v_t, 160), 'Draft for ' || ch || ': ' || v_t || '. Staff write the final copy before approving; nothing posts until it is approved.')
        on conflict (channel, planned_on, slot) do nothing;
      if found then v_made := v_made + 1; end if;
    end loop;
  end loop;
  if v_made > 0 then perform app.todo_open('social_plan:' || to_char(v_first, 'YYYY-MM'), 'social', 'Approve the social plan for ' || to_char(v_first, 'FMMonth YYYY'), 'sales', '/staff/social', 3); end if;
  return v_made;
end $$;
-- from the 20th, plan next month once (Toronto date)
create function app.social_plan_sweep() returns integer language plpgsql security definer set search_path = app, pg_temp as $$
declare v_today date := (now() at time zone 'America/Toronto')::date;
begin
  if extract(day from v_today) < 20 then return 0; end if;
  return app.social_plan_month((date_trunc('month', v_today) + interval '1 month')::date);
end $$;

create function app.social_list(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare v_m date := date_trunc('month', coalesce(nullif(p ->> 'month', '')::date, (now() at time zone 'America/Toronto')::date))::date;
begin
  perform app.need_role('admin', 'sales');
  return jsonb_build_object('month', v_m, 'rows', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'channel', s.channel, 'planned_on', s.planned_on, 'title', s.title, 'body', s.body, 'status', s.status,
      'approved_by', (select name from app.staff where id = s.approved_by)) order by s.planned_on, s.channel) from app.social_post s where s.planned_on >= v_m and s.planned_on < v_m + interval '1 month'), '[]'));
end $$;
create function app.social_decide(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare s app.social_post; v_a text := p ->> 'action';
begin
  perform app.need_role('admin', 'sales');
  select * into s from app.social_post where id = (p ->> 'id')::uuid for update;
  if s.id is null then raise exception 'That post was not found.' using errcode = 'P0001'; end if;
  if v_a = 'save' then
    if s.status = 'posted' then raise exception 'A posted item cannot be changed.' using errcode = 'P0001'; end if;
    update app.social_post set title = left(coalesce(nullif(btrim(p ->> 'title'), ''), title), 160), body = left(coalesce(p ->> 'body', body), 2000), status = 'draft', approved_by = null, approved_at = null where id = s.id;
  elsif v_a = 'approve' then update app.social_post set status = 'approved', approved_by = app.me(), approved_at = now() where id = s.id and status = 'draft';
  elsif v_a = 'skip' then update app.social_post set status = 'skipped' where id = s.id and status in ('draft', 'approved');
  elsif v_a = 'posted' then
    if s.status <> 'approved' then raise exception 'Only an approved post can be marked as posted.' using errcode = 'P0001'; end if;
    update app.social_post set status = 'posted', posted_at = now() where id = s.id;
  else raise exception 'Choose save, approve, skip or posted.' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true);
end $$;

-- ------------------------------------------------------------------------------------------------ 4. lead origin and duplicate merge
create function app.lead_origins(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
begin
  perform app.need_role('admin', 'sales');
  return jsonb_build_object('rows', coalesce((select jsonb_agg(jsonb_build_object('source', x.source, 'path', x.path, 'leads', x.n, 'won', x.won) order by x.n desc)
    from (select source, coalesce(path, '') path, count(*) n, count(*) filter (where status = 'won') won from app.lead where created_at > now() - interval '90 days' group by 1, 2 limit 100) x), '[]'));
end $$;
alter table app.lead add column merged_into uuid references app.lead (id) on delete set null;
create index lead_merged_into on app.lead (merged_into);
create function app.lead_dupes(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
begin
  perform app.need_role('admin', 'sales');
  return jsonb_build_object('rows', coalesce((select jsonb_agg(jsonb_build_object('key', g.k, 'ids', g.ids, 'names', g.names)) from (
      select lower(email) k, jsonb_agg(id order by created_at) ids, jsonb_agg(coalesce(name, '') order by created_at) names from app.lead
       where email is not null and merged_into is null and status <> 'spam' group by lower(email) having count(*) > 1 limit 50) g), '[]'));
end $$;
create function app.lead_merge(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_from uuid := (p ->> 'from')::uuid; v_into uuid := (p ->> 'into')::uuid;
begin
  perform app.need_role('admin', 'sales');
  if v_from = v_into then raise exception 'Choose two different leads.' using errcode = 'P0001'; end if;
  if not exists (select 1 from app.lead where id = v_from and merged_into is null) or not exists (select 1 from app.lead where id = v_into and merged_into is null) then
    raise exception 'One of those leads was not found or is already merged.' using errcode = 'P0001'; end if;
  update app.enquiry set lead_id = v_into where lead_id = v_from;
  update app.lead_note set lead_id = v_into where lead_id = v_from;
  update app.client set lead_id = v_into where lead_id = v_from;
  update app.lead_phone_unlock set lead_id = v_into where lead_id = v_from;
  insert into app.lead_note (lead_id, author, body) values (v_into, app.me(), 'Merged a duplicate lead into this one.');
  update app.lead set merged_into = v_into, status = 'lost', owner_id = null where id = v_from;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'lead_merge', v_from::text, jsonb_build_object('into', v_into));
  return jsonb_build_object('ok', true, 'into', v_into);
end $$;

-- ------------------------------------------------------------------------------------------------ 5. client data checks
-- Each check is blocking (needed before the next payment) or a warning, and each says where to fix it.
create function app.client_checks(p_client uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select coalesce(jsonb_agg(x), '[]') from (
    select jsonb_build_object('code', 'country_missing', 'severity', 'block', 'message', 'Add your country so we charge the right tax on your next invoice.', 'fix', '/account/profile') x
      from app.client c where c.id = p_client and nullif(btrim(c.country), '') is null
    union all select jsonb_build_object('code', 'company_missing', 'severity', 'warn', 'message', 'Add your company or project name so it shows on your invoices.', 'fix', '/account/profile')
      from app.client c where c.id = p_client and nullif(btrim(c.company), '') is null
    union all select jsonb_build_object('code', 'name_looks_wrong', 'severity', 'warn', 'message', 'The name on your account looks like an email address. Please use your full name.', 'fix', '/account/profile')
      from app.client c where c.id = p_client and (c.name like '%@%' or c.name !~ '[A-Za-z]')
  ) q $$;

select pg_temp.patch_fn('app.client_me(uuid)'::regprocedure, $o$'company', c.company, 'phone', c.phone,$o$, $n$'company', c.company, 'country', c.country, 'phone', c.phone,$n$);
-- the profile form also keeps the country (two letters), which the tax on the next invoice depends on
select pg_temp.patch_fn('app.client_post(uuid, jsonb)'::regprocedure,
  $o$second_email = nullif(lower(btrim(left(p ->> 'second_email', 254))), '') where id = p_client;$o$,
  $n$second_email = nullif(lower(btrim(left(p ->> 'second_email', 254))), ''),
      country = case when p ->> 'country' ~ '^[A-Za-z]{2}$' then upper(p ->> 'country') else country end where id = p_client;$n$);

-- ------------------------------------------------------------------------------------------------ the hub's business card
-- Counts and money in the books, nothing personal: read by the hub through the signed internal API (GET /internal/v1/summary).
create function app.int_summary() returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('brand', 'tokenrocket', 'as_of', now(), 'schema', (select version from app.schema_marker),
    'open_leads', (select count(*) from app.lead where status in ('new', 'contacted', 'qualified') and merged_into is null),
    'unassigned_leads', (select count(*) from app.lead where owner_id is null and status in ('new', 'contacted', 'qualified', 'quoted') and merged_into is null),
    'proposals_out', (select count(*) from app.proposal where status = 'sent'),
    'projects_live', (select count(*) from app.project where status in ('deposit_paid', 'live')),
    'invoices_open', (select count(*) from app.invoice where status = 'open'),
    'invoices_overdue', (select count(*) from app.invoice where status = 'open' and due_on < (now() at time zone 'America/Toronto')::date),
    'books_revenue_cents_30d', coalesce((select sum(l.credit_cents - l.debit_cents) from app.journal_line l join app.journal j on j.id = l.journal_id join app.ledger_account a on a.code = l.account_code
                                          where a.type = 'revenue' and j.posted_on > ((now() at time zone 'America/Toronto')::date - 30)), 0),
    'books_problems', (select count(*) from app.todo where kind = 'ledger_failed' and done_at is null)) $$;

-- ------------------------------------------------------------------------------------------------ the door and the grants
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure,
  $o$    when 'staff_do:refund_ask' then return app.refund_ask_add(p);$o$,
  $n$    when 'staff_do:refund_ask' then return app.refund_ask_add(p);
    when 'staff_read:notify_prefs' then return app.staff_notify_get(p);
    when 'staff_do:notify_prefs_set' then return app.staff_notify_set(p);
    when 'staff_read:social' then return app.social_list(p);
    when 'staff_do:social_decide' then return app.social_decide(p);
    when 'staff_read:lead_origins' then return app.lead_origins(p);
    when 'staff_read:lead_dupes' then return app.lead_dupes(p);
    when 'staff_do:lead_merge' then return app.lead_merge(p);$n$);

alter table app.notice_topic enable row level security;
alter table app.notify_pref enable row level security;
alter table app.notify_setting enable row level security;
alter table app.notify_held enable row level security;
alter table app.notify_digest_mark enable row level security;
alter table app.social_post enable row level security;
revoke all on app.notice_topic, app.notify_pref, app.notify_setting, app.notify_held, app.notify_digest_mark, app.social_post from public, anon, authenticated, service_role;
do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'app'::regnamespace
            and p.proname in ('_notify_route', '_notify_get', '_notify_set', 'client_notify_get', 'client_notify_set', 'staff_notify_get', 'staff_notify_set', 'notify_digest_sweep', 'comms_sweep',
              'social_plan_month', 'social_plan_sweep', 'int_summary', 'social_list', 'social_decide', 'lead_origins', 'lead_dupes', 'lead_merge', 'client_checks') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f);
  end loop;
  grant execute on function app.int_summary() to service_role;
  grant execute on function app.client_notify_get(uuid), app.client_notify_set(uuid, jsonb), app.client_checks(uuid), app.notify_digest_sweep(), app.comms_sweep(), app.social_plan_sweep() to service_role;
end $$;

update app.schema_marker set version = 33, applied_at = now();
