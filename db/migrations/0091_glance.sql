-- 0091 widgets, the Lock Screen card and the Dynamic Island (almash REQ-120, REQ-044). From kit sql/glance.sql.tmpl (0.70.0); the server role
-- gets no table right here, as on every other table. Then this business's own part: what a client's phone shows, a nudge when a
-- payment changes, and a client whose last sign-in ended leaves no phone behind.

-- Glance (kit 0.55.0, REQ-120): the phones that show the brand's widget and its Lock Screen and Dynamic Island card.
-- After platform.sql.tmpl. The tokens are device secrets: server only. No words of a card but its last one are kept.
--   app.glance_phone      one row a phone: its Firebase token, whose it is, the app's version, Apple's push-to-start token, and
--                         the running card (Apple's token for it, what it is about, what it last said)
--   app.glance_card       every card a phone was given. A card is given once: one that was swiped away stays away
--   app.glance_send       what was sent and how it went, 14 days
--   app.glance_phone_put  the app, each time it opens. Answers the cards this phone was given
--   app.glance_card_put   the app: a card runs, or the one the server knows of is gone
--   app.glance_phone_drop sign-out. With no `who`: nobody is signed in on that phone any more, and its token is the only proof it can give
--   app.glance_due        the minute tick: the iPhones to look at, claimed so two ticks never send the same card
--   app.glance_result     what happened to each send
--   app.glance_nudge      something changed for this person: look at their phones on the next tick. The business calls it from
--                         the function or trigger that writes the change
-- `who` is the business's own key for a person: 'client:<id>', 'staff:<id>'. The server checks who is signed in before it calls.
create table app.glance_phone (
  token          text primary key check (length(token) between 20 and 4096 and token !~ '\s'),
  who            text not null check (who ~ '^[a-z][a-z_]{1,19}:\S.{0,199}$'),
  platform       text not null check (platform in ('ios', 'android')),
  app            text check (length(app) <= 40),
  start_token    text check (start_token ~ '^[0-9a-f]{20,}$' and length(start_token) <= 600),
  activity       text check (length(activity) between 1 and 80),
  activity_token text check (activity_token ~ '^[0-9a-f]{20,}$' and length(activity_token) <= 600),
  activity_at    timestamptz,
  key            text check (length(key) <= 100),
  said           text check (length(said) <= 4096),
  checked_at     timestamptz,
  opened_at      timestamptz not null default now(),
  created_at     timestamptz not null default now()
);
create index glance_phone_who on app.glance_phone (who);
create index glance_phone_due on app.glance_phone (checked_at nulls first) where platform = 'ios';
create table app.glance_card (
  token    text not null references app.glance_phone (token) on delete cascade,
  key      text not null check (key ~ '^[a-z][a-z_]{1,23}:[A-Za-z0-9-]{1,64}$'),
  given_at timestamptz not null default now(),
  ended_at timestamptz,
  ended    text check (ended in ('done', 'swiped', 'eight_hours', 'refused')),
  primary key (token, key)
);
create table app.glance_send (
  id      bigint generated always as identity primary key,
  token   text not null references app.glance_phone (token) on delete cascade,
  event   text not null check (event in ('start', 'update', 'end')),
  key     text not null,
  outcome text not null check (outcome in ('sent', 'gone', 'refused', 'retry')),
  error   text check (length(error) <= 300),
  at      timestamptz not null default now()
);
create index glance_send_token on app.glance_send (token);
create index glance_send_at on app.glance_send (at);
alter table app.glance_phone enable row level security;
alter table app.glance_card enable row level security;
alter table app.glance_send enable row level security;
revoke all on app.glance_phone, app.glance_card, app.glance_send from public, anon, authenticated;

-- the running card of a phone is over: why goes on the card, the phone's slot is free
create function app.glance_over(p_token text, p_why text) returns void
language sql security definer set search_path = app, pg_temp as $$
  update app.glance_card c set ended_at = now(), ended = p_why from app.glance_phone g where g.token = p_token and c.token = g.token and c.key = g.key and c.ended_at is null;
  update app.glance_phone set activity = null, activity_token = null, activity_at = null, key = null, said = null where token = p_token;
$$;

-- p: who, token, platform, app, start (or null), draws (false: the phone does not keep the card's drawing code, so none is started)
create function app.glance_phone_put(p jsonb) returns jsonb
language plpgsql security definer set search_path = app, pg_temp as $$
declare
  v_token text := btrim(coalesce(p ->> 'token', ''));
  v_who   text := p ->> 'who';
  v_draws boolean := coalesce((p ->> 'draws')::boolean, true);
  v_start text := lower(nullif(p ->> 'start', ''));
  v_old   text;
  g       app.glance_phone;
begin
  if coalesce(p ->> 'platform', '') not in ('ios', 'android') or length(v_token) < 20 or v_token ~ '\s' or coalesce(v_who, '') !~ '^[a-z][a-z_]{1,19}:\S' then
    raise exception 'This phone could not be set up. Update the app and try again.' using errcode = '22023';
  end if;
  if v_start !~ '^[0-9a-f]{20,}$' or length(v_start) > 600 then v_start := null; end if;
  select who into v_old from app.glance_phone where token = v_token for update;
  -- another person signed in on the phone: the cards of the one before are not theirs
  if v_old is distinct from v_who then delete from app.glance_phone where token = v_token; end if;
  insert into app.glance_phone as t (token, who, platform, app, start_token) values (v_token, v_who, p ->> 'platform', left(p ->> 'app', 40), case when v_draws then v_start end)
  on conflict (token) do update set platform = excluded.platform, app = excluded.app, opened_at = now(),
    -- the app hands the start token over when Apple gives it, which is not at every open
    start_token = case when v_draws then coalesce(excluded.start_token, t.start_token) end
  returning * into g;
  -- ten phones a person, the ones opened last: nobody can fill the tick with phones
  delete from app.glance_phone where token in (select token from app.glance_phone where who = v_who and token <> v_token order by opened_at desc, token offset 9);
  if g.activity_at < now() - interval '8 hours' then perform app.glance_over(v_token, 'eight_hours'); g.key := null; end if;
  return jsonb_build_object('showing', g.key, 'seen', (select coalesce(jsonb_agg(c.key order by c.given_at), '[]'::jsonb) from app.glance_card c where c.token = v_token));
end $$;

-- p: who, token, and either {key, activity, live} (the card runs; `live` is Apple's token, which can come later) or {over: 'swiped'} (it is not on
-- the phone any more) or {over: 'done'} (the app ended it: nothing is in progress)
create function app.glance_card_put(p jsonb) returns jsonb
language plpgsql security definer set search_path = app, pg_temp as $$
declare
  g      app.glance_phone;
  v_key  text := p ->> 'key';
  v_id   text := left(p ->> 'activity', 80);
  v_live text := lower(nullif(p ->> 'live', ''));
begin
  select * into g from app.glance_phone where token = p ->> 'token' and who = p ->> 'who' for update;
  if g.token is null then return jsonb_build_object('ok', false); end if;
  if p ->> 'over' in ('swiped', 'done') then
    perform app.glance_over(g.token, p ->> 'over');
    return jsonb_build_object('ok', true);
  end if;
  if coalesce(v_key, '') !~ '^[a-z][a-z_]{1,23}:[A-Za-z0-9-]{1,64}$' or coalesce(v_id, '') = '' or v_live !~ '^[0-9a-f]{20,}$' or length(v_live) > 600 then
    raise exception 'This card could not be kept.' using errcode = '22023';
  end if;
  insert into app.glance_card (token, key) values (g.token, v_key) on conflict do nothing;
  update app.glance_phone set key = v_key, said = case when key = v_key and activity = v_id then said end, activity = v_id,
    activity_token = coalesce(v_live, case when activity = v_id then activity_token end),
    -- a card the server started has no token until the app has seen it: its 8 hours began when it was sent
    activity_at = case when activity = v_id or (activity is null and key = v_key) then coalesce(activity_at, now()) else now() end
  where token = g.token;
  return jsonb_build_object('ok', true);
end $$;

create function app.glance_phone_drop(p_who text, p_token text) returns void
language sql security definer set search_path = app, pg_temp as $$ delete from app.glance_phone where token = p_token and who = coalesce(p_who, who) $$;

create function app.glance_nudge(p_who text) returns void
language sql security definer set search_path = app, pg_temp as $$ update app.glance_phone set checked_at = null where who = p_who and platform = 'ios' and checked_at is not null $$;

create function app.glance_due(p_limit integer default 100) returns jsonb
language plpgsql security definer set search_path = app, pg_temp as $$
declare v jsonb;
begin
  delete from app.glance_phone where opened_at < now() - interval '90 days';
  delete from app.glance_send where at < now() - interval '14 days';
  perform app.glance_over(token, 'eight_hours') from app.glance_phone where activity_at < now() - interval '8 hours';
  with due as (
    select token from app.glance_phone
     where platform = 'ios' and (start_token is not null or activity_token is not null) and (checked_at is null or checked_at < now() - interval '5 minutes')
     order by checked_at nulls first limit least(greatest(coalesce(p_limit, 100), 1), 500) for update skip locked),
  u as (update app.glance_phone g set checked_at = now() from due where g.token = due.token returning g.*)
  select coalesce(jsonb_agg(jsonb_build_object('token', u.token, 'who', u.who, 'app', u.app, 'start', u.start_token, 'activity', u.activity_token, 'activity_at', u.activity_at,
           'key', u.key, 'hash', u.said, 'seen', (select coalesce(jsonb_agg(c.key), '[]'::jsonb) from app.glance_card c where c.token = u.token)) order by u.token), '[]'::jsonb)
    into v from u;
  return v;
end $$;

-- p: [{token, event, key, hash, outcome, error}] (kit glance runLive)
create function app.glance_result(p jsonb) returns integer
language plpgsql security definer set search_path = app, pg_temp as $$
declare r jsonb; n integer := 0; v_token text; v_event text; v_out text;
begin
  for r in select * from jsonb_array_elements(coalesce(p, '[]'::jsonb)) loop
    v_token := r ->> 'token'; v_event := r ->> 'event'; v_out := r ->> 'outcome';
    continue when not exists (select 1 from app.glance_phone where token = v_token);
    insert into app.glance_send (token, event, key, outcome, error) values (v_token, v_event, left(coalesce(r ->> 'key', ''), 100), v_out, left(r ->> 'error', 300));
    n := n + 1;
    continue when v_out = 'retry'; -- our side or an outage: nothing changed, the next look tries again
    if v_event = 'start' then
      -- a refused start is not repeated either; the phone's start token goes only when Apple no longer knows it
      insert into app.glance_card (token, key, ended_at, ended) values (v_token, r ->> 'key', case when v_out <> 'sent' then now() end, case when v_out <> 'sent' then 'refused' end) on conflict do nothing;
      if v_out = 'sent' then update app.glance_phone set key = r ->> 'key', said = r ->> 'hash', activity = null, activity_token = null, activity_at = now() where token = v_token;
      elsif v_out = 'gone' then update app.glance_phone set start_token = null where token = v_token; end if;
    elsif v_out <> 'sent' then
      perform app.glance_over(v_token, 'swiped'); -- Apple no longer knows the card: it was swiped away or it ended
    elsif v_event = 'end' then
      perform app.glance_over(v_token, 'done');
    else
      insert into app.glance_card (token, key) values (v_token, r ->> 'key') on conflict do nothing;
      update app.glance_phone set key = r ->> 'key', said = r ->> 'hash' where token = v_token;
    end if;
  end loop;
  return n;
end $$;
revoke all on function app.glance_over(text, text), app.glance_phone_put(jsonb), app.glance_card_put(jsonb), app.glance_phone_drop(text, text), app.glance_nudge(text), app.glance_due(integer), app.glance_result(jsonb) from public, anon, authenticated;
grant execute on function app.glance_phone_put(jsonb), app.glance_card_put(jsonb), app.glance_phone_drop(text, text), app.glance_due(integer), app.glance_result(jsonb) to service_role;

-- Each phone keeps the sign-in it reported itself with. Once that sign-in is over (signed out, also while the phone was
-- offline, 14 days unused, past its time, account deleted), the phone belongs to nobody, whatever other devices the client has.
alter table app.glance_phone add column client_session uuid;
create function app.client_glance_phone(p jsonb, p_session uuid) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v jsonb := app.glance_phone_put(p);
begin
  update app.glance_phone set client_session = p_session where token = btrim(p ->> 'token');
  return v;
end $$;
-- The minute job's list. A phone whose sign-in is over is due at once and belongs to nobody, so its card is taken away; without a card it is forgotten.
create function app.client_glance_due(p_limit integer default 100) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
begin
  update app.glance_phone g set who = 'nobody:' || md5(g.token), start_token = null, client_session = null, checked_at = null
   where g.who like 'client:%' and not exists (select 1 from app.client_session s where s.id = g.client_session and s.ended_at is null and s.expires_at > now() and s.last_seen_at > now() - interval '14 days');
  delete from app.glance_phone where who like 'nobody:%' and activity_token is null;
  return app.glance_due(p_limit);
end $$;
revoke all on function app.client_glance_phone(jsonb, uuid), app.client_glance_due(integer) from public, anon, authenticated;
grant execute on function app.client_glance_phone(jsonb, uuid), app.client_glance_due(integer) to service_role;

-- The facts behind a client's widget and card: numbers, dates and ids, no words, no amounts. Null for a closed account.
create function app.client_glance(p_client uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select case when exists (select 1 from app.client where id = p_client and closed_at is null) then jsonb_build_object(
    -- a payment in progress: the rate is held until expires_at, or the transfer was seen and waits for the network.
    -- the oldest first: a second payment does not take the card of the first
    'paying', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'invoice', i.number, 'project_id', i.project_id, 'seen_at', t.seen_at, 'expires_at', q.expires_at) order by (q.status = 'seen') desc, q.created_at), '[]')
        from app.crypto_quote q join app.invoice i on i.id = q.invoice_id and i.status = 'open'
        left join lateral (select min(first_seen_at) seen_at from app.crypto_transfer where quote_id = q.id and status = 'seen') t on true
       where q.client_id = p_client and ((q.status = 'open' and q.expires_at > now()) or (q.status = 'seen' and t.seen_at is not null))),
    'invoices', (select coalesce(jsonb_agg(jsonb_build_object('number', i.number, 'project_id', i.project_id, 'due_on', i.due_on, 'late', i.due_on < (now() at time zone 'America/Toronto')::date) order by i.due_on), '[]')
        from app.invoice i where i.client_id = p_client and i.status = 'open'
         and not exists (select 1 from app.crypto_quote q where q.invoice_id = i.id and q.status = 'seen')),
    'answers', (select coalesce(jsonb_agg(x order by x ->> 'number'), '[]') from (
        select jsonb_build_object('number', pj.number, 'project_id', pj.id) x from app.project pj where pj.client_id = p_client
         and (exists (select 1 from app.milestone m where m.project_id = pj.id and m.status = 'review') or exists (select 1 from app.scope_change s where s.project_id = pj.id and s.status = 'quoted'))) a),
    'to_sign', (select coalesce(jsonb_agg(jsonb_build_object('number', pj.number) order by pj.number), '[]') from app.project pj where pj.client_id = p_client and pj.status = 'accepted' and pj.signed_at is null),
    'proposals', (select coalesce(jsonb_agg(jsonb_build_object('number', e.number, 'expires_at', pr.expires_at) order by pr.expires_at), '[]')
        from app.proposal pr join app.enquiry e on e.id = pr.enquiry_id where pr.client_id = p_client and pr.status = 'sent' and pr.expires_at > now()),
    'next', (select jsonb_build_object('due_on', m.due_on, 'project_id', m.project_id, 'number', pj.number) from app.milestone m join app.project pj on pj.id = m.project_id
        where pj.client_id = p_client and pj.status in ('deposit_paid', 'live') and m.status = 'open' and m.due_on >= (now() at time zone 'America/Toronto')::date order by m.due_on, m.sort limit 1),
    'projects', (select count(*) from app.project where client_id = p_client and status not in ('closed', 'cancelled'))) end $$;
revoke all on function app.client_glance(uuid) from public, anon, authenticated;
grant execute on function app.client_glance(uuid) to service_role;

-- the next minute tick looks at the client's phones at once when their payment starts, is seen, or settles
create function app.crypto_quote_glance() returns trigger language plpgsql security definer set search_path = app, pg_temp as $$
begin perform app.glance_nudge('client:' || new.client_id); return null; end $$;
revoke all on function app.crypto_quote_glance() from public, anon, authenticated;
create trigger crypto_quote_glance after insert or update of status on app.crypto_quote for each row execute function app.crypto_quote_glance();

update app.schema_marker set version = 91, applied_at = now();
