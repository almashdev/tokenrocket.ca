-- 0166 One marketing email an Admin writes and sends, a calendar of them, more digests, a second role, and calendar invitations (platform ledger:
-- marketing-sends, promo-calendar, staff-digests, role-portals, staff-calendar-invites). Nothing is sent and nothing is switched on by this file.
-- Tests: db/tests/66_marketing_email.sql, 67_staff_digests.sql, 68_second_role.sql, 69_calendar_invites.sql. docs/changes/2027-01-02-0166_send_switch_digest_invite.md
-- locks-ok: new tables, and columns with a fixed default on two small tables.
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

-- ================================================================ 1. one marketing email (REQ-045)
create table app.campaign (
  id           uuid primary key default gen_random_uuid(),
  kind         text not null check (kind in ('newsletter', 'event', 'offer')),
  subject      text not null check (char_length(subject) between 3 and 100 and subject !~ '[\r\n]'),
  body         text not null check (char_length(body) between 20 and 5000),
  button_label text check (char_length(button_label) between 2 and 40),
  button_path  text check (button_path ~ '^/' and char_length(button_path) <= 300),
  status       text not null default 'draft' check (status in ('draft', 'scheduled', 'sending', 'sent', 'stopped', 'removed')),
  send_at      timestamptz,
  created_by   uuid references app.staff (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  scheduled_by uuid references app.staff (id) on delete set null,
  started_at   timestamptz,
  finished_at  timestamptz,
  stop_reason  text,
  check ((button_label is null) = (button_path is null)),
  check (status in ('draft', 'removed') or send_at is not null)
);
create index campaign_created_by on app.campaign (created_by);
create index campaign_scheduled_by on app.campaign (scheduled_by);
create index campaign_open on app.campaign (send_at) where status in ('scheduled', 'sending');
-- who gets it: one row a person, so nobody gets it twice
create table app.campaign_send (
  campaign_id uuid not null references app.campaign (id) on delete cascade,
  email       text not null check (email = lower(btrim(email))),
  name        text,
  status      text not null default 'waiting' check (status in ('waiting', 'queued', 'skipped')),
  reason      text,
  tries       integer not null default 0,
  outbox_id   uuid references app.notification_outbox (id) on delete set null,
  at          timestamptz,
  primary key (campaign_id, email)
);
create index campaign_send_waiting on app.campaign_send (campaign_id) where status = 'waiting';
create index campaign_send_outbox on app.campaign_send (outbox_id);
alter table app.campaign enable row level security;
alter table app.campaign_send enable row level security;
revoke all on app.campaign, app.campaign_send from public, anon, authenticated, service_role;

insert into app.alert_rule (rule, label, grp, who, tier, topic, enabled, fixed, hint) values
  ('campaign_over', 'A marketing email is finished, or could not start', 'site', '{admin}', 'normal', 'site', true, false, 'Only the Admin who scheduled it.')
on conflict (rule) do nothing;

-- Words we never send: a promise about a price, a listing or a return. Null: fine. Else the words that were found.
create function app.promise_words(p_text text) returns text language sql immutable security definer set search_path = pg_catalog, pg_temp as $$
  select (regexp_match(regexp_replace(lower(coalesce(p_text, '')), '\s+', ' ', 'g'),
    '(guarant\w*'
    || '|\y\d+ ?x\y|risk.?free|\yto the mo{2}n\y|\ymo{2}ning\y|double (your|you) \w+|passive income|financial advice|\y(roi|apy)\y'
    || '|\y(token|coin|price|value)\w*(''s)?( price| value)? (will|is going to|is set to|is about to|can only|must) (\w+ )?(rise|rises|go up|pump|increase|grow|double|triple|soar|surge|explode)\w*'
    || '|\yprice (rise|pump|surge|target|prediction|increase)s?\y'
    || '|\yget(ting)? (you |your \w+ |your token |it |them )?listed\y|\y(exchange|binance|coinbase|kraken|okx|bybit|kucoin|cex|dex|tier.?1|confirmed|upcoming) listings?\y|\ylist(ed|ing)? on (an |a |the )?(major |big |top |leading )?(exchange|binance|coinbase|kraken|okx|bybit|kucoin)\w*'
    || '|\y(high|higher|big|huge|great|strong|steady|sure|daily|weekly|monthly|yearly|\d+ ?(%|percent)) (\w+ )?(returns?|profits?|gains?|yields?)\y|\yreturns? (on|of) (your |the |an )?(investment|money|tokens?|\d)|\y(make|earn) (a )?(profit|returns?|gains?)\y|\yinvest (in|now|today|early)\y)'))[1] $$;

-- May this address get a marketing email an Admin writes? The person agreed to it with a tick, and it stands: not taken back, not on
-- the list of addresses we do not write to, not staff, and not a client who owes us, waits for a refund or has left.
create function app.campaign_may(p_email text) returns boolean language sql stable security definer set search_path = app, pg_temp as $$
  with a as (select lower(btrim(p_email)) as e)
  select app.greeting_may(a.e)
     and exists (select 1 from app.contact_consent x where lower(btrim(x.email)) = a.e and x.channel = 'email' and x.status = 'granted' and x.basis = 'express'
           and not exists (select 1 from app.contact_consent w where lower(btrim(w.email)) = a.e and w.channel = 'email' and w.status <> 'granted' and w.id > x.id))
     and not exists (select 1 from app.staff s where lower(btrim(s.email)) = a.e)
     and not exists (select 1 from app.lead l where lower(btrim(l.email)) = a.e and l.status = 'spam')
     and not exists (select 1 from app.client c where a.e in (lower(c.email), lower(c.second_email)) and (c.closed_at is not null or c.delete_asked_at is not null
           or exists (select 1 from app.invoice i where i.client_id = c.id and i.status = 'open' and i.total_cents > i.paid_cents)
           or exists (select 1 from app.refund_ask r join app.project pj on pj.id = r.project_id where pj.client_id = c.id and r.status in ('waiting', 'approved'))))
    from a $$;
create function app.campaign_people() returns table (email text, name text) language sql stable security definer set search_path = app, pg_temp as $$
  select a.e, nullif(left(split_part(btrim(coalesce((select c.name from app.client c where a.e in (lower(c.email), lower(c.second_email)) order by c.created_at desc limit 1),
      (select l.name from app.lead l where lower(btrim(l.email)) = a.e and l.name is not null order by l.created_at desc limit 1), '')), ' ', 1), 60), '')
    from (select distinct lower(btrim(x.email)) as e from app.contact_consent x where x.channel = 'email' and x.status = 'granted' and x.basis = 'express' and nullif(btrim(x.email), '') is not null) a
   where app.campaign_may(a.e) $$;

-- ---------------------------------------------------------------- Admin: write, test, schedule, stop
create function app.campaign_save(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare
  c app.campaign; v_id uuid := nullif(p ->> 'id', '')::uuid; v_bad text;
  -- a long dash becomes a comma: our emails have none
  v_subject text := btrim(regexp_replace(regexp_replace(coalesce(p ->> 'subject', ''), '\s*[' || chr(8211) || chr(8212) || ']\s*', ', ', 'g'), '\s+', ' ', 'g'));
  v_body text := btrim(regexp_replace(replace(coalesce(p ->> 'body', ''), E'\r', ''), '[ \t]*[' || chr(8211) || chr(8212) || '][ \t]*', ', ', 'g'), E' \n\t');
  v_label text := nullif(btrim(regexp_replace(coalesce(p ->> 'button_label', ''), '\s+', ' ', 'g')), '');
  v_path text := nullif(regexp_replace(btrim(coalesce(p ->> 'button_path', '')), '^(https?://)?(www\.)?tokenrocket\.ca(?=/|$)', ''), '');
begin
  if app.my_role() is distinct from 'admin' then raise exception 'An Admin writes marketing email.' using errcode = '42501'; end if;
  if p ->> 'kind' is null or p ->> 'kind' not in ('newsletter', 'event', 'offer') then raise exception 'Choose newsletter, event or offer.' using errcode = 'P0001'; end if;
  if char_length(v_subject) not between 3 and 100 then raise exception 'Write a subject of 3 to 100 characters.' using errcode = 'P0001'; end if;
  if char_length(v_body) not between 20 and 5000 then raise exception 'Write a message of 20 to 5,000 characters.' using errcode = 'P0001'; end if;
  if p ->> 'button_path' ~ '^\s*(https?://)?(www\.)?tokenrocket\.ca/?\s*$' then v_path := '/'; end if;
  if (v_label is null) <> (v_path is null) then raise exception 'A button needs its words and its page. Fill in both, or leave both empty.' using errcode = 'P0001'; end if;
  if v_label is not null and char_length(v_label) not between 2 and 40 then raise exception 'Write 2 to 40 characters on the button.' using errcode = 'P0001'; end if;
  if v_path is not null and (v_path !~ '^/([A-Za-z0-9_~%-][A-Za-z0-9/_.~%?=&#-]*)?$' or v_path ~ '\.\.|//' or char_length(v_path) > 300) then
    raise exception 'The button opens a page of our own site. Write its address from the first slash, such as /services.' using errcode = 'P0001'; end if;
  if v_path ~* '^/(admin|staff|api|sso|internal|investor|sign|sign-in|pay|proposal|my-request|unsubscribe|app)(/|\?|#|$)' then raise exception 'That page is not open to everybody. Pick a public page.' using errcode = 'P0001'; end if;
  v_bad := app.promise_words(concat_ws(' . ', v_subject, v_body, v_label));
  if v_bad is not null then raise exception 'We never promise a price, a listing or a return. Take out "%" and say what we do.', v_bad using errcode = 'P0001'; end if;
  if v_id is null then
    insert into app.campaign (kind, subject, body, button_label, button_path, created_by) values (p ->> 'kind', v_subject, v_body, v_label, v_path, app.me()) returning * into c;
  else
    update app.campaign set kind = p ->> 'kind', subject = v_subject, body = v_body, button_label = v_label, button_path = v_path, updated_at = now() where id = v_id and status = 'draft' returning * into c;
    if c.id is null then raise exception 'This email is scheduled or gone already. Stop it first to change it.' using errcode = 'P0001'; end if;
  end if;
  return jsonb_build_object('ok', true, 'id', c.id, 'note', 'Saved. Look at it below, then send yourself a test.');
end $$;

create function app.campaign_test(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare c app.campaign; s app.staff;
begin
  if app.my_role() is distinct from 'admin' then raise exception 'An Admin writes marketing email.' using errcode = '42501'; end if;
  select * into c from app.campaign where id = (p ->> 'id')::uuid and status <> 'removed';
  if c.id is null then raise exception 'That email was not found.' using errcode = 'P0001'; end if;
  select * into s from app.staff where id = app.me();
  if not app.rate_check('campaign_test:' || s.id, 10, '1 hour') then raise exception 'That is a lot of tests in one hour. Wait a little.' using errcode = 'P0001'; end if;
  insert into app.email_job (code, to_address, category, data) values ('campaign_test', s.email, 'staff',
    jsonb_build_object('name', split_part(s.name, ' ', 1), 'subject', c.subject, 'body', c.body, 'button_label', c.button_label, 'button_path', c.button_path));
  return jsonb_build_object('ok', true, 'id', c.id, 'note', 'The test is on its way to your own address.');
end $$;

create function app.campaign_schedule(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare c app.campaign; v_day date; v_hour integer; v_at timestamptz; v_people integer;
begin
  if app.my_role() is distinct from 'admin' then raise exception 'An Admin schedules marketing email.' using errcode = '42501'; end if;
  select * into c from app.campaign where id = (p ->> 'id')::uuid for update;
  if c.id is null or c.status = 'removed' then raise exception 'That email was not found.' using errcode = 'P0001'; end if;
  if c.status <> 'draft' then raise exception 'This email is scheduled or gone already.' using errcode = 'P0001'; end if;
  if app.greeting_blocked() = 'address' then raise exception 'Fill in our mailing address in Settings first. Every marketing email has to show it.' using errcode = 'P0001'; end if;
  if app.greeting_blocked() = 'email' then raise exception 'Email is switched off in Settings. Switch it on first.' using errcode = 'P0001'; end if;
  begin v_day := (p ->> 'day')::date; v_hour := (p ->> 'hour')::integer; exception when others then v_day := null; end;
  if v_day is null or v_hour is null then raise exception 'Pick the day and the hour.' using errcode = 'P0001'; end if;
  if v_hour not between 9 and 18 then raise exception 'Marketing email leaves between 9 a.m. and 7 p.m. Toronto time, never at night. Pick an hour in between.' using errcode = 'P0001'; end if;
  v_at := (v_day + make_interval(hours => v_hour)) at time zone 'America/Toronto';
  if v_at <= now() then raise exception 'That hour has passed in Toronto. Pick a later one.' using errcode = 'P0001'; end if;
  if v_day > (now() at time zone 'America/Toronto')::date + 365 then raise exception 'Pick a day within a year.' using errcode = 'P0001'; end if;
  select count(*) into v_people from app.campaign_people();
  if v_people = 0 then raise exception 'Nobody would get it: no one has agreed to marketing email yet.' using errcode = 'P0001'; end if;
  update app.campaign set status = 'scheduled', send_at = v_at, scheduled_by = app.me(), updated_at = now() where id = c.id;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'campaign_schedule', c.id::text, jsonb_build_object('subject', c.subject, 'send_at', v_at, 'people', v_people));
  return jsonb_build_object('ok', true, 'id', c.id, 'note', 'Scheduled. ' || v_people || case v_people when 1 then ' person gets it.' else ' people get it.' end || ' The list is made again when it starts.');
end $$;

create function app.campaign_stop(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare c app.campaign; v_gone integer;
begin
  if app.my_role() is distinct from 'admin' then raise exception 'An Admin stops marketing email.' using errcode = '42501'; end if;
  select * into c from app.campaign where id = (p ->> 'id')::uuid for update;
  if c.id is null or c.status not in ('scheduled', 'sending') then raise exception 'This email is not waiting or going out.' using errcode = 'P0001'; end if;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'campaign_stop', c.id::text, jsonb_build_object('subject', c.subject, 'was', c.status));
  if c.status = 'scheduled' then
    update app.campaign set status = 'draft', send_at = null, scheduled_by = null, updated_at = now() where id = c.id;
    return jsonb_build_object('ok', true, 'id', c.id, 'note', 'Nobody got it. It is a draft again.');
  end if;
  update app.campaign_send set status = 'skipped', reason = 'stopped by an Admin', at = now() where campaign_id = c.id and status = 'waiting';
  update app.notification_outbox set status = 'suppressed', last_error = 'stopped by an Admin' where id in (select outbox_id from app.campaign_send where campaign_id = c.id) and status = 'queued';
  update app.campaign set status = 'stopped', stop_reason = 'Stopped by an Admin', finished_at = now(), updated_at = now() where id = c.id;
  select count(*) into v_gone from app.campaign_send w join app.notification_outbox o on o.id = w.outbox_id where w.campaign_id = c.id and o.status = 'sent';
  return jsonb_build_object('ok', true, 'id', c.id, 'note', 'Stopped. ' || case v_gone when 0 then 'Nobody got it.' when 1 then '1 person had it already.' else v_gone || ' people had it already.' end);
end $$;

create function app.campaign_remove(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
begin
  if app.my_role() is distinct from 'admin' then raise exception 'An Admin removes a draft.' using errcode = '42501'; end if;
  update app.campaign set status = 'removed', updated_at = now() where id = (p ->> 'id')::uuid and status = 'draft';
  if not found then raise exception 'Only a draft can be removed.' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true, 'note', 'The draft is removed.');
end $$;

-- The page: who would get one today, every email with its counts, and a month of holidays, greetings and emails.
create function app.campaigns(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare
  v_today date := (now() at time zone 'America/Toronto')::date;
  v_month date := case when p ->> 'month' ~ '^20\d\d-(0[1-9]|1[0-2])$' then ((p ->> 'month') || '-01')::date else date_trunc('month', v_today)::date end;
  v_end date := (v_month + interval '1 month')::date; v_on boolean := coalesce((select enabled from app.greeting_settings where id), false);
begin
  if app.my_role() is distinct from 'admin' then raise exception 'This is for administrators.' using errcode = '42501'; end if;
  return jsonb_build_object('blocked', app.greeting_blocked(), 'people', (select count(*) from app.campaign_people()), 'a_day', greatest(app.setting_int('email.ses_daily_cap', 200) / 2, 0), 'today', v_today,
    'rows', (select coalesce(jsonb_agg(to_jsonb(c) - 'created_by' - 'scheduled_by' || jsonb_build_object('by', (select s.name from app.staff s where s.id = coalesce(c.scheduled_by, c.created_by)),
        'people', k.people, 'waiting', k.waiting, 'sent', k.sent, 'failed', k.failed, 'skipped', k.skipped, 'unsubscribed', k.unsubscribed) order by coalesce(c.send_at, c.updated_at) desc), '[]')
      from (select * from app.campaign where status <> 'removed' order by coalesce(send_at, updated_at) desc limit 100) c
      cross join lateral (select count(w.*) as people,
          count(*) filter (where w.status = 'waiting' or o.status = 'queued') as waiting,
          count(*) filter (where o.status = 'sent' and not b.back) as sent,
          count(*) filter (where o.status = 'failed' or (o.status = 'sent' and b.back)) as failed,
          count(*) filter (where w.status = 'skipped' or o.status = 'suppressed') as skipped,
          count(*) filter (where o.status = 'sent' and exists (select 1 from app.contact_consent x where lower(btrim(x.email)) = w.email and x.channel = 'email' and x.status = 'withdrawn' and x.at between o.sent_at and o.sent_at + interval '14 days')) as unsubscribed
        from app.campaign_send w left join app.notification_outbox o on o.id = w.outbox_id
        cross join lateral (select exists (select 1 from app.email_suppression z where z.address = w.email and z.reason in ('bounce', 'complaint') and z.created_at between o.sent_at and o.sent_at + interval '7 days') as back) b
        where w.campaign_id = c.id) k),
    'calendar', jsonb_build_object('month', to_char(v_month, 'YYYY-MM'),
      'greetings', (select coalesce(jsonb_agg(jsonb_build_object('on', d.on_date, 'name', h.name, 'subject', h.greeting, 'state', case when r.id is not null then 'sent' when v_on and h.enabled and d.on_date >= v_today then 'planned' else 'off' end) order by d.on_date, h.sort), '[]')
        from app.greeting_date d join app.greeting_holiday h on h.code = d.code left join app.greeting_run r on r.code = d.code and r.on_date = d.on_date where d.on_date >= v_month and d.on_date < v_end),
      'emails', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'on', (c.send_at at time zone 'America/Toronto')::date, 'at', c.send_at, 'subject', c.subject, 'kind', c.kind, 'status', c.status) order by c.send_at), '[]')
        from app.campaign c where c.status in ('scheduled', 'sending', 'sent', 'stopped') and c.send_at >= v_month at time zone 'America/Toronto' and c.send_at < v_end at time zone 'America/Toronto')));
end $$;

-- an email that was on its way out at the moment of the Stop is counted as sent
select pg_temp.patch_fn('app.outbox_result(jsonb)'::regprocedure, $o$where id = (o ->> 'id')::uuid and status = 'queued';
      when 'suppressed'$o$, $n$where id = (o ->> 'id')::uuid and (status = 'queued' or status = 'suppressed' and last_error = 'stopped by an Admin');
      when 'suppressed'$n$);

-- ---------------------------------------------------------------- the minute job
create function app.campaign_over(c app.campaign, p_title text, p_body text) returns void language sql security definer set search_path = app, pg_temp as $$
  select app.alert_raise('campaign_over', p_title, p_body, '/admin/greetings?id=' || c.id, c.scheduled_by) where c.scheduled_by is not null $$;

-- Ends what is over, starts what is due and hands out the next people. p_limit is the room under half of the day's email limit; 0 only tidies.
create function app.campaign_next(p_limit integer default 25, p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare c app.campaign; w record; v_out jsonb := '[]'; v_sent integer;
begin
  perform pg_advisory_xact_lock(hashtext('app.campaign_next'));
  -- a day late is another day: an email for an event is not sent after it
  for c in update app.campaign set status = 'stopped', stop_reason = 'It could not start within a day of its hour', finished_at = p_now, updated_at = now() where status = 'scheduled' and send_at < p_now - interval '24 hours' returning * loop
    perform app.campaign_over(c, 'A marketing email did not start', '"' || c.subject || '" could not start on its day, so nobody got it. Look at Settings, Emails.');
  end loop;
  -- a week is the most it takes: who did not get it by then does not get old news
  update app.campaign_send s set status = 'skipped', reason = 'not sent within a week', at = p_now from app.campaign x where x.id = s.campaign_id and x.status = 'sending' and x.started_at < p_now - interval '7 days' and s.status = 'waiting';
  for c in select * from app.campaign x where x.status = 'sending' and not exists (select 1 from app.campaign_send s left join app.notification_outbox o on o.id = s.outbox_id where s.campaign_id = x.id and (s.status = 'waiting' or o.status = 'queued')) for update loop
    update app.campaign set status = 'sent', finished_at = p_now, updated_at = now() where id = c.id;
    select count(*) into v_sent from app.campaign_send s join app.notification_outbox o on o.id = s.outbox_id where s.campaign_id = c.id and o.status = 'sent';
    perform app.campaign_over(c, 'Your marketing email is sent', '"' || c.subject || '" went to ' || v_sent || case v_sent when 1 then ' person.' else ' people.' end);
  end loop;
  if coalesce(p_limit, 0) <= 0 or app.greeting_blocked() is not null or not app._client_hours(p_now) then return v_out; end if;
  for c in select * from app.campaign where status = 'scheduled' and send_at <= p_now order by send_at for update loop
    insert into app.campaign_send (campaign_id, email, name) select c.id, q.email, q.name from app.campaign_people() q on conflict do nothing;
    update app.campaign set status = 'sending', started_at = p_now, updated_at = now() where id = c.id;
  end loop;
  for w in select s.campaign_id, s.email, s.name, s.tries, x.subject, x.body, x.button_label, x.button_path from app.campaign_send s join app.campaign x on x.id = s.campaign_id
            where s.status = 'waiting' and x.status = 'sending' order by x.send_at, s.tries, s.email limit least(p_limit, 100) for update of s loop
    if w.tries >= 5 or not app.campaign_may(w.email) then
      update app.campaign_send set status = 'skipped', reason = case when w.tries >= 5 then 'the email could not be written' else 'may not get marketing email any more' end, at = p_now where campaign_id = w.campaign_id and email = w.email;
      continue;
    end if;
    update app.campaign_send set tries = tries + 1 where campaign_id = w.campaign_id and email = w.email;
    v_out := v_out || (to_jsonb(w) - 'tries');
  end loop;
  return v_out;
end $$;

-- The email goes in the outbox and the person is marked in one step. False: stopped, taken back, or written already.
create function app.campaign_queue(p_campaign uuid, p_email text, p_subject text, p_html text, p_text text, p_unsubscribe text, p_now timestamptz default now()) returns boolean
language plpgsql security definer set search_path = app, pg_temp as $$
declare v_id uuid;
begin
  if coalesce(p_unsubscribe, '') = '' or app.greeting_blocked() is not null or not app.campaign_may(p_email) then return false; end if;
  perform 1 from app.campaign where id = p_campaign and status = 'sending' for share;
  if not found then return false; end if;
  perform 1 from app.campaign_send where campaign_id = p_campaign and email = p_email and status = 'waiting' for update;
  if not found then return false; end if;
  insert into app.notification_outbox (to_address, subject, html, body_text, category, template, code, unsubscribe_url, created_at, reply_to, dedupe_key)
  values (p_email, p_subject, p_html, p_text, 'marketing', 'campaign', 'campaign', p_unsubscribe, p_now, nullif(app.setting_text('contact.desk_email'), ''), 'campaign|' || p_campaign || '|' || md5(p_email)) returning id into v_id;
  update app.campaign_send set status = 'queued', outbox_id = v_id, at = p_now where campaign_id = p_campaign and email = p_email;
  return true;
end $$;

revoke all on function app.promise_words(text), app.campaign_may(text), app.campaign_people(), app.campaign_save(jsonb), app.campaign_test(jsonb), app.campaign_schedule(jsonb), app.campaign_stop(jsonb), app.campaign_remove(jsonb),
  app.campaigns(jsonb), app.campaign_over(app.campaign, text, text) from public, anon, authenticated, service_role;
revoke all on function app.campaign_next(integer, timestamptz), app.campaign_queue(uuid, text, text, text, text, text, timestamptz) from public, anon, authenticated;
grant execute on function app.campaign_next(integer, timestamptz), app.campaign_queue(uuid, text, text, text, text, text, timestamptz) to service_role;

-- the address taken away while one goes out: what waits does not leave
select pg_temp.patch_fn('app.greeting_room()'::regprocedure, $o$template = 'holiday_greeting'$o$, $n$template in ('holiday_greeting', 'campaign')$n$);
-- a person who is erased leaves the lists of who got what
select pg_temp.patch_fn('app.lead_erase(text, text)'::regprocedure, $o$  delete from app.lead_capture l where$o$, $n$  delete from app.campaign_send where email = lower(btrim(p_email));
  delete from app.lead_capture l where$n$);
-- what a person asked for themselves comes at once, never in the Admin's daily summary
select pg_temp.patch_fn('app.admin_email_locked(text)'::regprocedure, '|calendar|invite)', '|calendar|invite|campaign_test|staff_evening|staff_weekly)');

select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$    when 'admin_do:greeting_save' then return app.admin_greeting_save(p);$o$, $n$    when 'admin_do:greeting_save' then return app.admin_greeting_save(p);
    when 'admin_read:campaigns' then return app.campaigns(p);
    when 'admin_do:campaign_save' then return app.campaign_save(p);
    when 'admin_do:campaign_test' then return app.campaign_test(p);
    when 'admin_do:campaign_schedule' then return app.campaign_schedule(p);
    when 'admin_do:campaign_stop' then return app.campaign_stop(p);
    when 'admin_do:campaign_remove' then return app.campaign_remove(p);$n$);

-- ================================================================ 2. an evening and a weekly digest, chosen per person (REQ-150)
alter table app.alert_prefs add column evening_digest boolean not null default false, add column weekly_digest boolean not null default false;
insert into app.setting (key, value, grp, label) values ('digest.evening_hour', '17', 'notices', 'Hour of the day (staff time zone) when the evening digest goes to the people who chose it')
on conflict (key) do nothing;
insert into app.notice_topic (code, audience, topic, label, locked, late_minutes) values ('staff_evening', 'staff', 'system', 'Evening digest', true, 240), ('staff_weekly', 'staff', 'system', 'Weekly digest', true, 720);

-- A person's own choice, for themselves only. All are off until they tick them.
create function app.my_emails_save(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
begin
  if app.me() is null or coalesce(app.my_role(), '') not in ('admin', 'sales', 'delivery', 'finance') then raise exception 'This is for staff.' using errcode = '42501'; end if;
  insert into app.alert_prefs (staff_id) values (app.me()) on conflict do nothing;
  update app.alert_prefs set evening_digest = coalesce(p ->> 'evening_digest', '') in ('true', 'on', '1'), weekly_digest = coalesce(p ->> 'weekly_digest', '') in ('true', 'on', '1') where staff_id = app.me();
  return jsonb_build_object('ok', true);
end $$;

-- The lines of one person, as [words, number, currency]: only what is not nought. app.staff_id and app.staff_role are set to that person,
-- so every rule about who sees what is the one of the portal.
create function app.evening_lines(p_now timestamptz) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare r text := app.my_role(); tz text := coalesce(nullif(app.setting_text('brand.timezone'), ''), 'America/Toronto'); d date := (p_now at time zone tz)::date; d0 timestamptz := d::timestamp at time zone tz; u jsonb := app.d_unanswered('{}'); v jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_array(x.words, x.n) order by x.ord), '[]') into v from (values
    (1, 'To-dos due today or late', (select count(*) from app.todo t where t.done_at is null and t.due <= d and (t.snoozed_until is null or t.snoozed_until <= p_now) and (t.assignee_id = app.me() or (t.assignee_id is null and app.todo_shown(t))))),
    (2, 'To-dos opened today and still open', (select count(*) from app.todo t where t.done_at is null and t.due is distinct from d and coalesce(t.due > d, true) and t.created_at >= d0 and (t.snoozed_until is null or t.snoozed_until <= p_now) and (t.assignee_id = app.me() or (t.assignee_id is null and app.todo_shown(t))))),
    (3, 'Leads waiting for a first reply', jsonb_array_length(u -> 'leads')::bigint),
    (4, 'Client messages waiting for an answer', jsonb_array_length(u -> 'messages')::bigint),
    (5, 'Proposals that close tomorrow or today', case when r in ('admin', 'sales') then (select count(*) from app.proposal q where q.status = 'sent' and q.expires_at < (d + 2)::timestamp at time zone tz and (r = 'admin' or q.created_by = app.me())) end),
    (6, 'Milestones due today or late', case when r in ('admin', 'delivery') then (select count(*) from app.milestone m join app.project j on j.id = m.project_id where m.status = 'open' and m.due_on <= d and j.status in ('deposit_paid', 'live') and (r = 'admin' or j.delivery_id = app.me())) end),
    (7, 'Invoices due today or late', case when r in ('admin', 'finance') then (select count(*) from app.invoice i where i.status = 'open' and i.due_on <= d) end),
    (8, 'Refunds waiting for a decision', case when r in ('admin', 'finance') then (select count(*) from app.refund_ask where status = 'waiting') end),
    (9, 'Refunds to send', case when r in ('admin', 'finance') then (select count(*) from app.refund_ask where status = 'approved') end)) x(ord, words, n) where x.n > 0;
  return v;
end $$;
create function app.weekly_lines(p_from date) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare r text := app.my_role(); a uuid := app.me(); tz text := coalesce(nullif(app.setting_text('brand.timezone'), ''), 'America/Toronto'); f timestamptz := p_from::timestamp at time zone tz; t timestamptz := (p_from + 7)::timestamp at time zone tz; v jsonb; m jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_array(x.words, x.n) order by x.ord), '[]') into v from (values
    (1, 'New leads', case when r in ('admin', 'sales') then (select count(*) from app.lead l where l.created_at >= f and l.created_at < t and l.source <> 'unfinished_form' and l.status <> 'spam' and l.merged_into is null) end),
    (2, 'Leads you claimed', case when r = 'sales' then (select count(*) from app.lead l where l.owner_id = a and l.claimed_at >= f and l.claimed_at < t) end),
    (3, 'First replies', case when r in ('admin', 'sales') then (select count(*) from app.lead l where l.first_reply_at >= f and l.first_reply_at < t and (r = 'admin' or l.owner_id = a)) end),
    (4, 'Proposals sent', case when r in ('admin', 'sales') then (select count(*) from app.proposal q where q.sent_at >= f and q.sent_at < t and (r = 'admin' or q.created_by = a)) end),
    (5, 'Proposals accepted', case when r in ('admin', 'sales') then (select count(*) from app.proposal q where q.accepted_at >= f and q.accepted_at < t and (r = 'admin' or q.created_by = a)) end),
    (6, 'Milestones finished', case when r in ('admin', 'delivery') then (select count(*) from app.milestone q join app.project j on j.id = q.project_id where q.done_at >= f and q.done_at < t and (r = 'admin' or j.delivery_id = a)) end),
    (7, 'Projects delivered', case when r in ('admin', 'delivery') then (select count(*) from app.project j where j.delivered_at >= f and j.delivered_at < t and (r = 'admin' or j.delivery_id = a)) end),
    (8, 'Messages you sent to clients', case when r in ('sales', 'delivery') then (select count(*) from app.project_message q where q.staff_id = a and q.at >= f and q.at < t) end),
    (9, 'Invoices issued', case when r in ('admin', 'finance') then (select count(*) from app.invoice i where i.issued_at >= f and i.issued_at < t) end),
    (10, 'Invoices paid', case when r in ('admin', 'finance') then (select count(*) from app.invoice i where i.paid_at >= f and i.paid_at < t) end),
    (11, 'Refunds sent', case when r in ('admin', 'finance') then (select count(*) from app.refund_ask q where q.sent_at >= f and q.sent_at < t) end)) x(ord, words, n) where x.n > 0;
  if r in ('admin', 'finance') then
    select coalesce(jsonb_agg(jsonb_build_array('Received', x.cents, x.currency) order by x.currency), '[]') into m
      from (select q.currency, sum(q.amount_cents) as cents from app.payment q where q.kind in ('crypto', 'manual') and q.created_at >= f and q.created_at < t group by 1) x;
    v := v || m;
  end if;
  return v;
end $$;

-- Once a day each: the evening one at its hour (never after 9 p.m.), the weekly one on Monday at the hour of the daily digest.
create function app.staff_digests_more(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path = app, pg_temp as $$
declare
  tz text := coalesce(nullif(app.setting_text('brand.timezone'), ''), 'America/Toronto'); d date := (p_now at time zone tz)::date; h integer := extract(hour from p_now at time zone tz); k text; s record; v jsonb; n integer := 0;
begin
  foreach k in array array['staff_evening', 'staff_weekly'] loop
    continue when case k when 'staff_evening' then h < app.setting_int('digest.evening_hour', 17) or h >= 21 else h < app.setting_int('digest.hour', 8) or h >= 21 or extract(isodow from d) <> 1 end;
    continue when exists (select 1 from app.job_mark where name = k and last_day = d);
    insert into app.job_mark (name, last_day) values (k, d) on conflict (name) do update set last_day = excluded.last_day;
    for s in select x.id, x.email, x.name, x.role from app.staff x join app.alert_prefs a on a.staff_id = x.id
              where x.active and not app._agent_is(x.id) and x.role in ('admin', 'sales', 'delivery', 'finance') and case k when 'staff_evening' then a.evening_digest else a.weekly_digest end loop
      perform set_config('app.staff_id', s.id::text, true), set_config('app.staff_role', s.role, true);
      v := case k when 'staff_evening' then app.evening_lines(p_now) else app.weekly_lines(d - 7) end;
      continue when v = '[]'::jsonb;   -- nothing to say: no email
      insert into app.email_job (code, to_address, category, data, dedupe_key) values (k, s.email, 'staff', jsonb_build_object('name', split_part(s.name, ' ', 1), 'role', s.role, 'day', d, 'from', d - 7, 'until', d - 1, 'lines', v), k || '|' || d || '|' || s.id)
      on conflict (dedupe_key) do nothing;
      n := n + 1;
    end loop;
    perform set_config('app.staff_id', '', true), set_config('app.staff_role', '', true);
  end loop;
  return n;
end $$;
revoke all on function app.my_emails_save(jsonb), app.evening_lines(timestamptz), app.weekly_lines(date) from public, anon, authenticated, service_role;
revoke all on function app.staff_digests_more(timestamptz) from public, anon, authenticated;
grant execute on function app.staff_digests_more(timestamptz) to service_role;
select pg_temp.patch_fn('app.alert_prefs_get(jsonb)'::regprocedure, $o$    'held', (select count(*)$o$, $n$    'emails', (select jsonb_build_object('evening_digest', evening_digest, 'weekly_digest', weekly_digest) from app.alert_prefs where staff_id = app.me()),
    'evening_hour', app.setting_int('digest.evening_hour', 17), 'digest_hour', app.setting_int('digest.hour', 8),
    'held', (select count(*)$n$);
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$    when 'staff_do:alert_prefs_save' then$o$, $n$    when 'staff_do:my_emails_save' then return app.my_emails_save(p);
    when 'staff_do:alert_prefs_save' then$n$);

-- ================================================================ 3. a second role, one active at a time (REQ-150)
-- staff.role stays what every policy and function reads: the role the person works in now. main_role is the hub's, extra_role is the one
-- an Admin added. So no rule anywhere has to add two roles up: the person switches, and is exactly one role at a time.
alter table app.staff add column main_role text, add column extra_role text check (extra_role in ('sales', 'delivery', 'finance'));
update app.staff set main_role = role where main_role is null;
alter table app.staff alter column main_role set not null;
create function app.staff_roles_guard() returns trigger language plpgsql security definer set search_path = app, pg_temp as $$
begin
  if tg_op = 'INSERT' then new.main_role := coalesce(new.main_role, new.role);
  -- a role that is neither of the two is a new main role (the hub, or a repair)
  elsif new.main_role is not distinct from old.main_role and new.role is distinct from old.role and new.role is distinct from new.extra_role then new.main_role := new.role;
  end if;
  -- an Admin needs no second role; access that ended, or a main role that became the second one, ends the second role
  if not new.active or new.main_role = 'admin' or new.main_role = new.extra_role then new.extra_role := null; end if;
  if new.role is distinct from new.extra_role then new.role := new.main_role; end if;
  return new;
end $$;
create trigger staff_roles_guard before insert or update on app.staff for each row execute function app.staff_roles_guard();

/* The hub is the source of the main role. Where a person works now stays, while they still hold it. */
select pg_temp.patch_fn('app.staff_sign_in(uuid, text, text, text, boolean, text, text)'::regprocedure, 'role = excluded.role', 'main_role = excluded.role');
select pg_temp.patch_fn('app.staff_sync(jsonb)'::regprocedure, 'role = excluded.role', 'main_role = excluded.role');

-- Does this person hold one of these roles, whichever they work in now? For who may be picked or told, never for what they may open.
create function app.staff_holds(p_staff uuid, p_roles text[]) returns boolean language sql stable security definer set search_path = app, pg_temp as $$
  select exists (select 1 from app.staff s where s.id = p_staff and s.active and (s.main_role = any (p_roles) or s.extra_role = any (p_roles))) $$;

create function app.staff_role_set(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare s app.staff; v_role text := nullif(p ->> 'role', '');
begin
  if app.my_role() is distinct from 'admin' then raise exception 'An Admin gives a second role.' using errcode = '42501'; end if;
  select * into s from app.staff where id = (p ->> 'id')::uuid for update;
  if s.id is null or app._agent_is(s.id) then raise exception 'That person was not found.' using errcode = 'P0001'; end if;
  if s.id = app.me() then raise exception 'Nobody changes their own roles. Ask another Admin.' using errcode = '42501'; end if;
  if not s.active then raise exception 'This person has no access. The hub gives it back first.' using errcode = 'P0001'; end if;
  if s.owner or s.main_role = 'admin' then raise exception 'An Admin can do everything already.' using errcode = 'P0001'; end if;
  if v_role is not null and v_role not in ('sales', 'delivery', 'finance') then raise exception 'Pick Sales, Delivery or Finance. Only the hub makes somebody an Admin.' using errcode = 'P0001'; end if;
  if v_role = s.main_role then raise exception 'That is their main role already.' using errcode = 'P0001'; end if;
  update app.staff set extra_role = v_role where id = s.id;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'staff_role_set', s.id::text, jsonb_build_object('main', s.main_role, 'old', s.extra_role, 'new', v_role));
  return jsonb_build_object('ok', true, 'note', case when v_role is null then 'The second role is gone.' else 'Saved. They switch between ' || initcap(s.main_role) || ' and ' || initcap(v_role) || ' under their name in the menu.' end);
end $$;
create function app.role_switch(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare s app.staff; v_role text := p ->> 'role';
begin
  select * into s from app.staff where id = app.me() and active for update;
  if s.id is null or v_role is null or (v_role is distinct from s.main_role and v_role is distinct from s.extra_role) then raise exception 'You do not have that role. Ask an Admin.' using errcode = '42501'; end if;
  update app.staff set role = v_role where id = s.id;
  insert into app.audit_log (actor, action, subject, detail) values (s.id::text, 'role_switch', s.id::text, jsonb_build_object('from', s.role, 'to', v_role));
  return jsonb_build_object('ok', true, 'note', 'You work in ' || initcap(v_role) || ' now.');
end $$;
-- A session, and the second role when the person works in it: null when the session or the access ended.
create function app.staff_session(p_sid text, p_staff uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('extra', case when s.role = s.extra_role then s.role end) from app.staff s where s.id = p_staff and app.session_ok(p_sid, p_staff) $$;

revoke all on function app.staff_roles_guard(), app.staff_holds(uuid, text[]), app.staff_role_set(jsonb), app.role_switch(jsonb) from public, anon, authenticated, service_role;
revoke all on function app.staff_session(text, uuid) from public, anon, authenticated;
grant execute on function app.staff_session(text, uuid) to service_role;

-- Work that belongs to a person stays theirs while they work in the other role: a lead goes back to the pool only when they hold neither
-- Sales nor Admin any more. While they work in the other role its contact is masked, like any lead of a colleague.
select pg_temp.patch_fn('app.leads_back()'::regprocedure, $o$s.role not in ('admin', 'sales')$o$, $n$s.main_role not in ('admin', 'sales') and s.extra_role is distinct from 'sales'$n$);
drop trigger leads_back on app.staff;
create trigger leads_back after update on app.staff for each row
  when ((old.main_role, old.extra_role, old.owner) is distinct from (new.main_role, new.extra_role, new.owner)) execute function app.leads_back_t();
select pg_temp.patch_fn('app.lead_row(app.lead)'::regprocedure, $o$app.my_role() = 'admin' or l.owner_id = app.me()$o$, $n$app.my_role() = 'admin' or app.my_role() = 'sales' and l.owner_id = app.me()$n$);
select pg_temp.patch_fn('app.page_subject_ok(uuid)'::regprocedure, $o$s.role in ('admin', 'sales')$o$, $n$app.staff_holds(s.id, '{admin,sales}')$n$);
select pg_temp.patch_fn('app.project_assign(jsonb)'::regprocedure, $o$role in ('admin', 'delivery')$o$, $n$app.staff_holds(id, '{admin,delivery}')$n$);
select pg_temp.patch_fn('app.project_get(jsonb)'::regprocedure, $o$s.role in ('admin', 'delivery')$o$, $n$app.staff_holds(s.id, '{admin,delivery}')$n$);
select pg_temp.patch_fn('app.lead_phone_unlock(jsonb)'::regprocedure, $o$active and role = 'sales'$o$, $n$app.staff_holds(id, '{sales}')$n$);
select pg_temp.patch_fn('app.my_request_answer(text, text, text)'::regprocedure, $o$s.active and s.role in ('admin', 'sales')$o$, $n$app.staff_holds(s.id, '{admin,sales}')$n$);
select pg_temp.patch_fn('app.lead_alerts(timestamptz)'::regprocedure, $o$s.active and s.role in ('admin', 'sales')$o$, $n$app.staff_holds(s.id, '{admin,sales}')$n$);
select pg_temp.patch_fn('app.lead_row(app.lead)'::regprocedure, $o$s.role = 'sales' and not s.owner$o$, $n$app.staff_holds(s.id, '{sales}') and not s.owner$n$);
select pg_temp.patch_fn('app.ledger_sweep(integer)'::regprocedure, $o$role in ('finance', 'admin')$o$, $n$app.staff_holds(id, '{finance,admin}')$n$);
select pg_temp.patch_fn('app.alert_raise(text, text, text, text, uuid)'::regprocedure, $o$role = any (r.who) and (p_only is null or id = p_only)$o$, $n$case when p_only is null then role = any (r.who) else id = p_only and app.staff_holds(id, r.who) end$n$);
select pg_temp.patch_fn('app.int_staff(integer, integer)'::regprocedure, $o$'role', s.role$o$, $n$'role', s.main_role$n$);
select pg_temp.patch_fn('app.admin_staff(jsonb)'::regprocedure, $o$'role', role,$o$, $n$'role', main_role, 'extra', extra_role, 'now', role, 'me', id = app.me(),$n$);
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$'name', (select name from app.staff where id = p_staff)$o$, $n$'name', (select name from app.staff where id = p_staff), 'roles', (select to_jsonb(array_remove(array[main_role, extra_role], null)) from app.staff where id = p_staff)$n$);
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$    when 'staff_do:my_emails_save' then$o$, $n$    when 'staff_do:role_switch' then return app.role_switch(p);
    when 'admin_do:staff_role_set' then return app.staff_role_set(p);
    when 'staff_do:my_emails_save' then$n$);

-- ================================================================ 4. project days in a person's own calendar (REQ-150)
alter table app.alert_prefs add column calendar_invites boolean not null default false;
insert into app.notice_topic (code, audience, topic, label, locked) values ('staff_calendar_invite', 'staff', 'system', 'Calendar invitation', true);
-- one row a person and day in the calendar: its id is the event's UID. "before": it was there when the person switched invitations on
create table app.staff_invite (
  id           uuid primary key default gen_random_uuid(),
  staff_id     uuid not null references app.staff (id) on delete cascade,
  kind         text not null check (kind in ('milestone', 'start')),
  ref          uuid not null,
  project_id   uuid not null references app.project (id) on delete cascade,
  project_name text not null,
  on_date      date not null,
  title        text,
  sequence     integer not null default 0,
  status       text not null default 'invited' check (status in ('before', 'invited', 'cancelled', 'past')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index staff_invite_live on app.staff_invite (staff_id, kind, ref) where status in ('before', 'invited');
create index staff_invite_project on app.staff_invite (project_id);
alter table app.staff_invite enable row level security;
revoke all on app.staff_invite from public, anon, authenticated, service_role;

-- What belongs in whose calendar: the open milestones and the start of the projects a person leads, from today on.
create function app.invite_wanted(p_day date) returns table (staff_id uuid, kind text, ref uuid, project_id uuid, project_name text, on_date date, title text) language sql stable security definer set search_path = app, pg_temp as $$
  select j.delivery_id, x.kind, x.ref, j.id, left(j.project_name, 120), x.on_date, x.title
    from app.project j join app.staff s on s.id = j.delivery_id and s.active and not app._agent_is(s.id)
    cross join lateral (select 'milestone'::text as kind, m.id as ref, m.due_on as on_date, m.title from app.milestone m where m.project_id = j.id and m.status <> 'done'
      union all select 'start', j.id, j.starts_on, null) x
   where j.status in ('accepted', 'signed', 'deposit_paid', 'live') and x.on_date >= p_day $$;
create function app.invite_mail(i app.staff_invite, p_method text, p_was date, p_why text) returns void language sql security definer set search_path = app, pg_temp as $$
  insert into app.email_job (code, to_address, category, data, dedupe_key)
  select 'staff_calendar_invite', s.email, 'staff', jsonb_build_object('name', split_part(s.name, ' ', 1), 'method', p_method, 'uid', i.id || '@tokenrocket.ca', 'sequence', i.sequence, 'kind', i.kind, 'on', i.on_date, 'was', p_was, 'why', p_why,
    'title', i.title, 'project_name', i.project_name, 'project_id', i.project_id), 'invite|' || i.id || '|' || i.sequence from app.staff s where s.id = i.staff_id and s.active
  on conflict (dedupe_key) do nothing $$;
-- The minute job. A new day is an invitation (for who switched it on), a changed one an update, one that goes or is handed over a cancellation.
create function app.staff_invites_sync(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path = app, pg_temp as $$
declare d date := (p_now at time zone coalesce(nullif(app.setting_text('brand.timezone'), ''), 'America/Toronto'))::date; r record; i app.staff_invite; v_was date; n integer := 0;
begin
  perform pg_advisory_xact_lock(hashtext('app.staff_invites_sync'));
  update app.staff_invite set status = 'past', updated_at = now() where status in ('before', 'invited') and on_date < d;
  for r in select v.id, w.ref as still, w.project_name, w.on_date, w.title from app.staff_invite v left join app.invite_wanted(d) w on w.staff_id = v.staff_id and w.kind = v.kind and w.ref = v.ref
            where v.status in ('before', 'invited') and (w.ref is null or (w.on_date, w.project_name, w.title) is distinct from (v.on_date, v.project_name, v.title)) for update of v loop
    select * into i from app.staff_invite where id = r.id;
    if r.still is not null then
      v_was := case when i.on_date <> r.on_date then i.on_date end;
      update app.staff_invite set on_date = r.on_date, project_name = r.project_name, title = r.title, sequence = sequence + (status = 'invited')::int, updated_at = now() where id = r.id returning * into i;
      if i.status = 'invited' then perform app.invite_mail(i, 'REQUEST', v_was, null); n := n + 1; end if;
    else
      update app.staff_invite set status = case status when 'invited' then 'cancelled' else 'past' end, sequence = sequence + (status = 'invited')::int, updated_at = now() where id = r.id returning * into i;
      if i.status = 'cancelled' then
        perform app.invite_mail(i, 'CANCEL', null, case when exists (select 1 from app.project j where j.id = i.project_id and j.delivery_id is distinct from i.staff_id) then 'Somebody else leads this project now.'
          when exists (select 1 from app.milestone m where m.id = i.ref and m.status = 'done') then 'This milestone is done.' else 'It is not planned for that day any more.' end);
        n := n + 1;
      end if;
    end if;
  end loop;
  for r in select w.* from app.invite_wanted(d) w join app.alert_prefs a on a.staff_id = w.staff_id and a.calendar_invites
            where not exists (select 1 from app.staff_invite v where v.staff_id = w.staff_id and v.kind = w.kind and v.ref = w.ref and v.status in ('before', 'invited')) loop
    insert into app.staff_invite (staff_id, kind, ref, project_id, project_name, on_date, title) values (r.staff_id, r.kind, r.ref, r.project_id, r.project_name, r.on_date, r.title) returning * into i;
    perform app.invite_mail(i, 'REQUEST', null, null); n := n + 1;
  end loop;
  return n;
end $$;
-- Switched on: what is planned already is "before", so only what comes after it is sent. Switched off: nothing new, and what was sent is kept right.
create function app.invites_from_now(p_staff uuid) returns void language sql security definer set search_path = app, pg_temp as $$
  insert into app.staff_invite (staff_id, kind, ref, project_id, project_name, on_date, title, status)
  select w.staff_id, w.kind, w.ref, w.project_id, w.project_name, w.on_date, w.title, 'before' from app.invite_wanted((now() at time zone 'America/Toronto')::date) w where w.staff_id = p_staff on conflict do nothing $$;
select pg_temp.patch_fn('app.my_emails_save(jsonb)'::regprocedure, $o$  update app.alert_prefs set$o$, $n$  if coalesce(p ->> 'calendar_invites', '') in ('true', 'on', '1') and not (select calendar_invites from app.alert_prefs where staff_id = app.me()) then perform app.invites_from_now(app.me()); end if;
  update app.alert_prefs set calendar_invites = coalesce(p ->> 'calendar_invites', '') in ('true', 'on', '1'),$n$);
select pg_temp.patch_fn('app.alert_prefs_get(jsonb)'::regprocedure, $o$'weekly_digest', weekly_digest)$o$, $n$'weekly_digest', weekly_digest, 'calendar_invites', calendar_invites)$n$);
-- the sender makes the calendar file from the facts of the email
select pg_temp.patch_fn('app.outbox_due(integer)'::regprocedure, $o$'replyTo', reply_to)$o$, $n$'replyTo', reply_to, 'invite', case when code = 'staff_calendar_invite' then (select j.data from app.email_job j where j.id = job_id) end)$n$);
revoke all on function app.invite_wanted(date), app.invite_mail(app.staff_invite, text, date, text), app.invites_from_now(uuid) from public, anon, authenticated, service_role;
revoke all on function app.staff_invites_sync(timestamptz) from public, anon, authenticated;
grant execute on function app.staff_invites_sync(timestamptz) to service_role;

-- MARKER: keep last
update app.schema_marker set version = 166, applied_at = now();
