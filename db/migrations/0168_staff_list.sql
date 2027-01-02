-- 0168_staff_list: staff access follows the hub's list (platform REQ-150). See docs/changes. Tests: db/tests/06_internal.sql, 68_second_role.sql.
-- The hub sends one flat person (staff_id, email, name, role, status active or ended); a list under `staff` is read the same way. The
-- row itself is made at the first sign-in, so a person who never signed in gets no work and no email; one who is ended before that is kept
-- as ended. A role this business does not have opens nothing, and the hub's `service` is `delivery` here. The hub counts `mv` up with every
-- change: a message with a lower one is old and is skipped. The hub gives the main role only (0166). Returns how many of them are known here.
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
    perform pg_advisory_xact_lock(hashtextextended('staff:' || v_id, 0));   -- a sign-in of the same person waits, also when there is no row yet
    select hub_mv into v_kept from app.staff where id = v_id;
    if found then
      n := n + 1;
      continue when v_mv < v_kept;
      update app.staff set active = v_on, hub_mv = coalesce(v_mv, hub_mv) where id = v_id;
      if v_on then
        update app.staff set main_role = v_role, email = coalesce(lower(nullif(btrim(s ->> 'email'), '')), email), name = coalesce(left(nullif(btrim(s ->> 'name'), ''), 120), name) where id = v_id;
      end if;
    elsif not v_on and v_mv is not null and nullif(btrim(s ->> 'email'), '') is not null then
      -- never signed in, and ended: kept as ended, so a sign-in that is under way at this moment opens nothing
      insert into app.staff (id, email, name, role, active, hub_mv)
      values (v_id, lower(btrim(s ->> 'email')), coalesce(left(nullif(btrim(s ->> 'name'), ''), 120), 'Staff'), case when v_role in ('admin', 'sales', 'delivery', 'finance') then v_role else 'sales' end, false, v_mv) on conflict do nothing;
    end if;
    if not v_on then perform app.staff_sessions_end(v_id); end if;
    insert into app.audit_log (actor, action, subject, detail) values ('hub', 'staff_sync', v_id::text, jsonb_build_object('active', v_on, 'role', v_role, 'mv', v_mv));
  end loop;
  return n;
end $$;

-- Ends the sessions of one person, on the website and in the app: every one, or those from before a moment (a new authenticator). They
-- were all started by a sign-in, which is on the log.
create function app.staff_sessions_end(p_staff uuid, p_before timestamptz default null) returns void language sql security definer set search_path = app, pg_temp as $$
  insert into app.revoked_sessions (sid, reason)
  select distinct subject, 'hub' from app.audit_log where actor = p_staff::text and action = 'sign_in' and subject is not null and at > now() - interval '40 days' and at <= coalesce(p_before, 'infinity') on conflict (sid) do nothing $$;

-- A sign-in with an older membership than the one kept here, or with the one that was ended, is refused (false): the hub ended it while the
-- person was signing in. The owner needs no membership: their `mv` is 0.
drop function app.staff_sign_in(uuid, text, text, text, boolean, text, text);
create function app.staff_sign_in(p_id uuid, p_email text, p_name text, p_role text, p_owner boolean, p_sid text, p_via text default 'hub', p_mv integer default null) returns boolean
language plpgsql security definer set search_path = app, pg_temp as $$
declare k app.staff;
begin
  perform pg_advisory_xact_lock(hashtextextended('staff:' || p_id, 0));
  select * into k from app.staff where id = p_id;
  if not coalesce(p_owner, false) and (p_mv < k.hub_mv or (p_mv = k.hub_mv and not k.active)) then
    insert into app.audit_log (actor, action, subject, detail) values (p_id::text, 'sign_in_refused', p_sid, jsonb_build_object('via', p_via, 'mv', p_mv, 'kept', k.hub_mv));
    return false;
  end if;
  insert into app.staff (id, email, name, role, owner, last_sign_in_at) values (p_id, lower(p_email), coalesce(nullif(p_name, ''), 'Staff'), p_role, coalesce(p_owner, false), now())
  on conflict (id) do update set email = excluded.email, name = excluded.name, main_role = excluded.role, owner = excluded.owner, active = true, last_sign_in_at = now();
  insert into app.alert_prefs (staff_id) values (p_id) on conflict do nothing;
  insert into app.audit_log (actor, action, subject, detail) values (p_id::text, 'sign_in', p_sid, jsonb_build_object('via', p_via, 'role', p_role));
  return true;
end $$;

revoke all on function app.staff_sync(jsonb), app.staff_sessions_end(uuid, timestamptz), app.staff_sign_in(uuid, text, text, text, boolean, text, text, integer) from public, anon, authenticated;
grant execute on function app.staff_sync(jsonb), app.staff_sessions_end(uuid, timestamptz), app.staff_sign_in(uuid, text, text, text, boolean, text, text, integer) to service_role;

update app.schema_marker set version = 168, applied_at = now();
