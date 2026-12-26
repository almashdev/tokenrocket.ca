-- REQ-112: the Live map's small read, so the map can ask every few seconds who is on the site now (kit 0.74.0 sql/live-map-now.sql.tmpl
-- filled for TokenRocket), and the pictures of a bug report nobody sent, which go after 8 days. See docs/changes.

-- Open visits only (the index on last_seen), one per person, with the id of the pin the whole map gives them: the newest lead or
-- order of that visitor, else the visit. It shows nothing the whole map does not. `mark` moves when a lead or an order came in
-- (the newest and how many, each kind by itself, so a date in the future hides nothing): the page then reads the whole map.
create function app.live_map_now() returns jsonb
language sql stable security definer set search_path = app, pg_temp as $$
  with
  mine as materialized (select m.id, m.kind, m.visitor, m.at from app.live_map_pins(((now() at time zone 'America/Toronto')::date - 6)::timestamp at time zone 'America/Toronto') m where m.kind in ('lead', 'order')),
  person as (select distinct on (x.visitor) x.* from app.visit_live x where x.ended_at is null and x.last_seen > now() - interval '2 minutes' order by x.visitor, x.last_seen desc),
  who as (select distinct on (m.visitor) m.visitor, m.kind, m.id from mine m where m.visitor in (select visitor from person) order by m.visitor, m.at desc nulls last, m.id),
  here as (
    select coalesce(w.kind || ':' || w.id, 'visit:' || p.id) as id, coalesce(w.kind, 'visitor') as kind, p.lat, p.lng, p.city, p.region, p.country, true as live, p.path, p.device, p.source,
      extract(epoch from now() - p.first_seen)::integer as seconds, p.last_seen as at
      from person p left join who w on w.visitor = p.visitor order by p.last_seen desc limit 600)
  select jsonb_build_object('at', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'live_now', (select count(*) from person),
    'mark', coalesce((select string_agg(concat_ws(' ', q.kind, extract(epoch from q.at), q.n), ' ' order by q.kind) from (select kind, max(at) as at, count(distinct id) as n from mine group by kind) q), ''),
    'now', coalesce((select jsonb_agg(to_jsonb(here) order by at desc) from here), '[]'::jsonb))
$$;

create or replace function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;
-- the staff read keeps its own rule for Sales (0098); only the small part is new
select pg_temp.patch_fn('app.live_map(jsonb)'::regprocedure, $o$  d := app.live_map_data();$o$, $n$  if p ->> 'part' = 'now' then return app.live_map_now(); end if;
  d := app.live_map_data();$n$);

-- Pictures of a bug report go out ahead of it. One that no report names after 8 days (a device keeps a report for 7) leaves the
-- store: the hourly job deletes the file, then says it is gone. The website keeps a picture in its report's folder, the app in
-- the sender's waiting folder (a sent report has its own copy, so that one always goes).
create function app.bug_pictures_old() returns jsonb language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('owner', x.owner, 'place', x.place, 'key', x.key, 'path', x.path)), '[]'::jsonb) from (
    select r.owner, r.place, r.key, case r.place when 'bug-shot' then r.answer #>> '{shot,path}' else 'bug-reports/waiting/' || r.owner || '/' || (r.answer ->> 'picture') end as path
      from app.upload_receipt r
     where r.place in ('bug-shot', 'bug-picture') and r.answer is not null and r.created_at < now() - interval '8 days'
       and not exists (select 1 from app.bug_report b where b.screenshots @> jsonb_build_array(jsonb_build_object('path', r.answer #>> '{shot,path}')))
     order by r.created_at limit 200) x where x.path like 'bug-reports/%' $$;
create function app.bug_pictures_gone(p jsonb) returns integer language sql security definer set search_path = pg_catalog, pg_temp as $$
  with d as (delete from app.upload_receipt r using jsonb_to_recordset(p) as x(owner text, place text, key uuid)
    where r.owner = x.owner and r.place = x.place and r.key = x.key and r.place in ('bug-shot', 'bug-picture') and r.created_at < now() - interval '8 days' returning 1) select count(*)::integer from d $$;

revoke all on function app.live_map_now(), app.bug_pictures_old(), app.bug_pictures_gone(jsonb) from public, anon, authenticated;
grant execute on function app.live_map_now(), app.bug_pictures_old(), app.bug_pictures_gone(jsonb) to service_role;

update app.schema_marker set version = 108, applied_at = now();
