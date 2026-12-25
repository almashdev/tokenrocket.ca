-- 0098 REQ-112, REQ-001: the Live map. Admin and Sales see who is on the site now, today and in the last 7 days on a street map, with the
-- enquiries and the projects of the week. Kit 0.54.0 sql/live-map.sql.tmpl; the server role gets no table grant here (0013).
-- A place is rounded to about 1 km, no name, email or address is kept, and a visit goes after 8 days. The privacy policy says so.
-- Tests: db/tests/53_live_map.sql.

-- An enquiry is a lead, a signed project is an order. The title is the service asked for, never a person or a project's name.
create function app.live_map_pins(p_from timestamptz) returns table (id text, kind text, at timestamptz, level text, visitor text, title text, href text, source text,
  lat double precision, lng double precision, city text, region text, country text)
language sql stable security definer set search_path = app, pg_temp as $$
  with asked as (
    select l.id, l.created_at, l.intent_level, l.visitor, coalesce((select string_agg(s.title, ', ' order by s.sort, s.slug) from app.service s where s.slug = any (l.services)), 'An enquiry') as title
      from app.lead l where l.merged_into is null and l.status <> 'spam')
  select a.id::text, 'lead', a.created_at, case a.intent_level when 'cold' then 'cool' else a.intent_level end, a.visitor, a.title, '/staff/leads/' || a.id, null::text,
         null::double precision, null::double precision, null::text, null::text, null::text
    from asked a where a.created_at >= p_from
  union all
  select p.id::text, 'order', p.created_at, null, a.visitor, a.title, '/staff/projects/' || p.id, null, null, null, null, null, null
    from app.project p join app.enquiry e on e.id = p.enquiry_id join asked a on a.id = e.lead_id where p.created_at >= p_from and p.status <> 'cancelled' $$;

create table app.visit_live (
  id         bigint generated always as identity primary key,
  session    text not null check (session ~ '^[A-Za-z0-9_-]{8,64}$'),
  visitor    text not null check (visitor ~ '^[A-Za-z0-9_-]{8,64}$'),
  first_seen timestamptz not null default now(),
  last_seen  timestamptz not null default now(),
  ended_at   timestamptz,
  path       text not null check (path ~ '^/[^?#[:space:]]*$' and length(path) <= 300),
  source     text check (source ~ '^[a-z0-9_]{1,20}$'),
  device     text check (device in ('phone', 'tablet', 'desktop')),
  country    text check (country ~ '^[A-Z]{2}$'),
  region     text check (region ~ '^[A-Z0-9]{1,3}$'),
  city       text check (length(city) <= 80),
  lat        numeric(5, 2) check (lat between -90 and 90),
  lng        numeric(5, 2) check (lng between -180 and 180),
  pages      integer not null default 1,
  check ((lat is null) = (lng is null))
);
create index visit_live_session on app.visit_live (session, last_seen desc);
create index visit_live_visitor on app.visit_live (visitor, last_seen desc);
create index visit_live_seen on app.visit_live (last_seen desc);
comment on table app.visit_live is 'The Live map: one visit (a new one after 30 quiet minutes). The visitor key is the daily anonymous hash; the place is rounded to 0.01 degree (about 1 km). Deleted after 8 days.';
alter table app.visit_live enable row level security;
revoke all on app.visit_live from public, anon, authenticated, service_role;

-- One sign of life from a page: event page (opened), beat (still open, every 45 seconds) or end (closed). Called by the brand's
-- beacon route after the bot check; false when it was not kept. One address starts at most 40 visits and opens 600 pages an hour.
create function app.visit_seen(p jsonb) returns boolean
language plpgsql security definer set search_path = app, pg_temp as $$
declare
  v_session text := p ->> 'session';
  v_visitor text := p ->> 'visitor';
  v_event text := coalesce(p ->> 'event', 'page');
  v_path text := regexp_replace(split_part(split_part(coalesce(p ->> 'path', ''), '?', 1), '#', 1), '/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{24,})', '/private', 'gi');
  v_lat numeric := case when p ->> 'lat' ~ '^-?\d{1,2}(\.\d+)?$' then round((p ->> 'lat')::numeric, 2) end;
  v_lng numeric := case when p ->> 'lng' ~ '^-?\d{1,3}(\.\d+)?$' then round((p ->> 'lng')::numeric, 2) end;
  r app.visit_live;
begin
  if v_event not in ('page', 'beat', 'end') or v_session is null or v_visitor is null
     or v_session !~ '^[A-Za-z0-9_-]{8,64}$' or v_visitor !~ '^[A-Za-z0-9_-]{8,64}$' then return false; end if;
  v_path := left(v_path, 300);
  if v_path !~ '^/[^?#[:space:]]*$' then v_path := null; end if;
  if v_lat is null or v_lng is null or abs(v_lat) > 90 or abs(v_lng) > 180 then v_lat := null; v_lng := null; end if;
  perform pg_advisory_xact_lock(hashtextextended('visit:' || v_session, 0));
  select * into r from app.visit_live where session = v_session and visitor = v_visitor and last_seen > now() - interval '30 minutes' order by last_seen desc limit 1;
  if v_event = 'end' then
    if r.id is null or r.ended_at is not null then return false; end if;
    update app.visit_live set ended_at = now(), last_seen = now() where id = r.id;
    perform app.live_bump(array['visitors']);
    return true;
  end if;
  if r.id is null then
    if v_path is null or not app.rate_limit('visit-new:' || v_visitor, 40, interval '1 hour') then return false; end if;
    insert into app.visit_live (session, visitor, path, source, device, country, region, city, lat, lng) values (v_session, v_visitor, v_path,
      case when p ->> 'source' ~ '^[a-z0-9_]{1,20}$' then p ->> 'source' end, case when p ->> 'device' in ('phone', 'tablet', 'desktop') then p ->> 'device' end,
      case when p ->> 'country' ~ '^[A-Z]{2}$' then p ->> 'country' end, case when p ->> 'region' ~ '^[A-Z0-9]{1,3}$' then p ->> 'region' end,
      nullif(left(btrim(p ->> 'city'), 80), ''), v_lat, v_lng);
    perform app.live_bump(array['visitors']);
    return true;
  end if;
  -- a beat: at most one write in 15 seconds, and it says nothing new unless the person had left the map
  if v_event = 'beat' then
    if r.ended_at is null and r.last_seen > now() - interval '15 seconds' then return true; end if;
    update app.visit_live set last_seen = now(), ended_at = null where id = r.id;
    if r.ended_at is not null or r.last_seen < now() - interval '2 minutes' then perform app.live_bump(array['visitors']); end if;
    return true;
  end if;
  if not app.rate_limit('visit:' || v_visitor, 600, interval '1 hour') then return false; end if;
  update app.visit_live set last_seen = now(), ended_at = null, path = coalesce(v_path, path), pages = pages + 1,
    lat = coalesce(lat, v_lat), lng = case when lat is null then v_lng else lng end, city = coalesce(city, nullif(left(btrim(p ->> 'city'), 80), '')) where id = r.id;
  perform app.live_bump(array['visitors']);
  return true;
end $$;

-- What the map shows. No sign-in check here: for the brand's own internal route to the hub (signed there), never a browser's.
create function app.live_map_data() returns jsonb
language sql stable security definer set search_path = app, pg_temp as $$
  with
  tz as (select ((now() at time zone 'America/Toronto')::date) as today),
  span as (select (today - 6)::timestamp at time zone 'America/Toronto' as from_at, today from tz),
  v as materialized (select x.*, (x.ended_at is null and x.last_seen > now() - interval '2 minutes') as live from app.visit_live x, span where x.last_seen >= span.from_at),
  person as materialized (select distinct on (visitor) * from v order by visitor, live desc, last_seen desc),
  mine as materialized (select * from (select m.*, row_number() over (partition by m.kind, m.id) as n from app.live_map_pins((select from_at from span)) m where m.kind in ('lead', 'order')) q where q.n = 1 order by q.at desc nulls last limit 400),
  pins as (
    select m.kind || ':' || m.id as id, m.kind, coalesce(round(m.lat::numeric, 2), p.lat) as lat, coalesce(round(m.lng::numeric, 2), p.lng) as lng,
      case when m.lat is null then p.city else m.city end as city, case when m.lat is null then p.region else m.region end as region, case when m.lat is null then p.country else m.country end as country,
      case when m.level in ('hot', 'warm', 'cool') then m.level end as level, coalesce(p.live, false) as live, p.path, left(m.title, 120) as title,
      case when m.href ~ '^/[^/\\]' then m.href end as href, extract(epoch from (case when p.live then now() else p.last_seen end) - p.first_seen)::integer as seconds, p.device,
      coalesce(m.source, p.source) as source, m.at, 0 as ord
      from mine m left join person p on p.visitor = m.visitor
    union all
    select * from (
      select 'visit:' || p.id, 'visitor', p.lat, p.lng, p.city, p.region, p.country, null, p.live, p.path, null, null,
        extract(epoch from (case when p.live then now() else p.last_seen end) - p.first_seen)::integer, p.device, p.source, p.last_seen, 1
        from person p where not exists (select 1 from mine m where m.visitor = p.visitor) order by p.live desc, p.last_seen desc limit 600) q)
  select jsonb_build_object('at', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'stale', false,
    'live_now', (select count(distinct visitor) from v where live),
    'today', (select count(distinct visitor) from v, span where (v.last_seen at time zone 'America/Toronto')::date = span.today),
    'days', (select jsonb_agg(jsonb_build_object('day', d.day, 'n', d.n) order by d.day) from (
               select g::date as day, count(distinct v.visitor) as n from span, generate_series(span.today - 6, span.today, interval '1 day') g
                 left join v on (v.last_seen at time zone 'America/Toronto')::date = g::date group by 1) d),
    'unplaced', (select count(*) from pins where lat is null or lng is null),
    'pins', coalesce((select jsonb_agg(to_jsonb(pins) - 'ord' order by live desc, ord, at desc nulls last) from pins), '[]'::jsonb))
$$;

-- The staff read: {by, aal}. The database checks the person again, whatever the route did.
create function app.live_map(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = app, pg_temp as $$
declare d jsonb;
begin
  if p ->> 'aal' is distinct from 'aal2' then raise exception 'Confirm your second step to continue.' using errcode = '42501'; end if;
  if not exists (select 1 from app.staff s where s.id::text = p ->> 'by' and s.active and (s.role = 'admin' or s.role = 'sales')) then
    raise exception 'You do not have access.' using errcode = '42501';
  end if;
  d := app.live_map_data();
  if exists (select 1 from app.staff s where s.id::text = p ->> 'by' and s.role = 'admin') then return d; end if;
  -- Sales: a colleague's lead stands on the map without a link, because its page is open to that person and Admin only (0093)
  return jsonb_set(d, '{pins}', coalesce((select jsonb_agg(case when x.pin ->> 'kind' = 'lead' and exists (select 1 from app.lead l where l.id::text = split_part(x.pin ->> 'id', ':', 2)
      and l.owner_id is not null and l.owner_id::text <> p ->> 'by' and not app._agent_is(l.owner_id)) then x.pin || '{"href": null}' else x.pin end order by x.n)
    from jsonb_array_elements(d -> 'pins') with ordinality x(pin, n)), '[]'::jsonb));
end $$;

-- The brand's daily job: visits older than 8 days go. Returns how many.
create function app.visit_live_purge() returns integer
language sql security definer set search_path = app, pg_temp as $$
  with d as (delete from app.visit_live where last_seen < now() - interval '8 days' returning 1) select count(*)::integer from d $$;

do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p where p.pronamespace = 'app'::regnamespace and p.proname in ('visit_seen', 'live_map_pins', 'live_map_data', 'live_map', 'visit_live_purge') loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    execute format('grant execute on function %s to service_role', r.sig);
  end loop;
end $$;

-- The privacy policy says what the map keeps. Earlier versions stay on record.
do $$
declare v app.legal_text;
begin
  select * into v from app.legal_text where code = 'privacy' order by version desc limit 1;
  if v.code is null or position('- **Visit data:** pages viewed, the referring site, campaign tags and device type, tied to a random identifier stored in your browser.' in v.body) = 0
     or position('Visit data is kept for 13 months.' in v.body) = 0 then raise exception 'the privacy policy is not the text this migration changes'; end if;
  insert into app.legal_text (code, version, title, published_at, body) values (v.code, v.version + 1, v.title, now(), replace(replace(v.body,
    'campaign tags and device type, tied to a random identifier stored in your browser.',
    'campaign tags, device type and the approximate place of your network (country, region, city and a position rounded to about 1 km), tied to a random identifier stored in your browser. We work the place out from your internet address, which we do not keep with the visit, and we never ask your device where it is.'),
    'Visit data is kept for 13 months.', 'Visit data is kept for 13 months, and the approximate place of a visit for 8 days.'));
end $$;
update app.schema_marker set version = 98, applied_at = now();
