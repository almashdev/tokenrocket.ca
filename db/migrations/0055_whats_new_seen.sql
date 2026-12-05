-- 0055 REQ-068 parity: "What's new" pop-up for staff, once per person and release.
-- ported in part from the reference build's whats-new (2730_r43_whats_new): the database keeps only who has seen which release;
-- the words live in code (src/features/whats-new/notes.ts). Kit 0.4.3 whatsnew module draws the pop-up.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

create table app.staff_release_seen (
  staff_id uuid not null references app.staff (id) on delete cascade,
  release  text not null check (release ~ '^[a-z0-9][a-z0-9_-]{0,31}$'),
  seen_at  timestamptz not null default now(),
  primary key (staff_id, release)
);
alter table app.staff_release_seen enable row level security;
revoke all on app.staff_release_seen from public, anon, authenticated, service_role;

create function app.d_release_seen(p jsonb) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('seen', coalesce((select jsonb_agg(release order by release) from app.staff_release_seen where staff_id = app.me()), '[]'::jsonb))
$$;
create function app.d_release_seen_mark(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
begin
  if coalesce(p ->> 'release', '') !~ '^[a-z0-9][a-z0-9_-]{0,31}$' then raise exception 'That release name is not valid.'; end if;
  insert into app.staff_release_seen (staff_id, release) values (app.me(), p ->> 'release') on conflict do nothing;
  return jsonb_build_object('ok', true);
end $$;

select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure,
  $o$    when 'staff_do:task_add' then return app.d_task_add(p);$o$,
  $n$    when 'staff_do:task_add' then return app.d_task_add(p);
    when 'staff_read:release_seen' then return app.d_release_seen(p);
    when 'staff_do:release_seen_mark' then return app.d_release_seen_mark(p);$n$);

do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app'
           and p.proname in ('d_release_seen', 'd_release_seen_mark') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
  end loop;
end $$;

update app.schema_marker set version = 55, applied_at = now();
