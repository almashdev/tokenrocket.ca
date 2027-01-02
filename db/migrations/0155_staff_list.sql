-- 0155_staff_list: staff access follows the hub's list (platform REQ-150). See docs/changes. Tests: db/tests/06_internal.sql.
-- The hub sends one flat person (staff_id, email, name, role, status active or ended); a list under `staff` is read the same way. The
-- row itself is made at the first sign-in, so a person who never signed in gets no work and no email. A role this business does not have
-- opens nothing. Returns how many of them are known here.
create or replace function app.staff_sync(p jsonb) returns integer language plpgsql security definer set search_path = app, pg_temp as $$
declare s jsonb; n integer := 0; v_on boolean; v_id uuid;
begin
  for s in select * from jsonb_array_elements(case when jsonb_typeof(p -> 'staff') = 'array' then p -> 'staff' else jsonb_build_array(p) end) loop
    v_id := (s ->> 'staff_id')::uuid;
    if v_id is null then raise exception 'The staff id is missing.' using errcode = 'P0001'; end if;
    v_on := coalesce(s ->> 'status', '') = 'active' and coalesce(s ->> 'role', '') in ('admin', 'sales', 'delivery', 'finance');
    update app.staff set active = v_on, role = case when v_on then s ->> 'role' else role end, email = coalesce(lower(nullif(btrim(s ->> 'email'), '')), email), name = coalesce(left(nullif(btrim(s ->> 'name'), ''), 120), name) where id = v_id;
    if found then n := n + 1; end if;
    if not v_on then perform app.staff_sessions_end(v_id); end if;
    insert into app.audit_log (actor, action, subject, detail) values ('hub', 'staff_sync', v_id::text, jsonb_build_object('active', v_on, 'role', s ->> 'role'));
  end loop;
  return n;
end $$;
-- Ends every session of one person, on the website and in the app. They were all started by a sign-in, which is on the log.
create function app.staff_sessions_end(p_staff uuid) returns void language sql security definer set search_path = app, pg_temp as $$
  insert into app.revoked_sessions (sid, reason)
  select distinct subject, 'hub' from app.audit_log where actor = p_staff::text and action = 'sign_in' and subject is not null and at > now() - interval '40 days' on conflict (sid) do nothing $$;
revoke all on function app.staff_sync(jsonb), app.staff_sessions_end(uuid) from public, anon, authenticated;
grant execute on function app.staff_sync(jsonb), app.staff_sessions_end(uuid) to service_role;

update app.schema_marker set version = 155, applied_at = now();
