-- 0156_staff_list: staff access follows the hub's list (platform REQ-150). See docs/changes. Tests: db/tests/06_internal.sql.
-- The hub sends one flat person (staff_id, email, name, role, status active or ended); a list under `staff` is read the same way. The
-- row itself is made at the first sign-in, so a person who never signed in gets no work and no email. A role this business does not have
-- opens nothing, and the hub's `service` is `delivery` here. The hub counts `mv` up with every change: a message with a lower one is old and is
-- skipped. Returns how many of them are known here.
alter table app.staff add column hub_mv integer;
create or replace function app.staff_sync(p jsonb) returns integer language plpgsql security definer set search_path = app, pg_temp as $$
declare s jsonb; n integer := 0; v_on boolean; v_id uuid; v_role text; v_mv integer; v_kept integer;
begin
  for s in select * from jsonb_array_elements(case when jsonb_typeof(p -> 'staff') = 'array' then p -> 'staff' else jsonb_build_array(p) end) loop
    v_id := (s ->> 'staff_id')::uuid;
    if v_id is null then raise exception 'The staff id is missing.' using errcode = 'P0001'; end if;
    v_role := case s ->> 'role' when 'service' then 'delivery' else s ->> 'role' end;
    v_on := coalesce(s ->> 'status', '') = 'active' and coalesce(v_role, '') in ('admin', 'sales', 'delivery', 'finance');
    v_mv := (s ->> 'mv')::integer;
    select hub_mv into v_kept from app.staff where id = v_id for update;
    if found then n := n + 1; end if;
    continue when v_mv < v_kept;
    update app.staff set active = v_on, hub_mv = coalesce(v_mv, hub_mv) where id = v_id;
    if v_on then
      update app.staff set role = v_role, email = coalesce(lower(nullif(btrim(s ->> 'email'), '')), email), name = coalesce(left(nullif(btrim(s ->> 'name'), ''), 120), name) where id = v_id;
    end if;
    if not v_on then perform app.staff_sessions_end(v_id); end if;
    insert into app.audit_log (actor, action, subject, detail) values ('hub', 'staff_sync', v_id::text, jsonb_build_object('active', v_on, 'role', v_role, 'mv', v_mv));
  end loop;
  return n;
end $$;
-- Ends the sessions of one person, on the website and in the app: every one, or those from before a moment (a new authenticator). They were all started by a sign-in, which is on the log.
create function app.staff_sessions_end(p_staff uuid, p_before timestamptz default null) returns void language sql security definer set search_path = app, pg_temp as $$
  insert into app.revoked_sessions (sid, reason)
  select distinct subject, 'hub' from app.audit_log where actor = p_staff::text and action = 'sign_in' and subject is not null and at > now() - interval '40 days' and at <= coalesce(p_before, now()) on conflict (sid) do nothing $$;
revoke all on function app.staff_sync(jsonb), app.staff_sessions_end(uuid, timestamptz) from public, anon, authenticated;
grant execute on function app.staff_sync(jsonb), app.staff_sessions_end(uuid, timestamptz) to service_role;

update app.schema_marker set version = 156, applied_at = now();
