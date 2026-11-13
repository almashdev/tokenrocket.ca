-- kit template door.sql.tmpl. The checks are the template's; the allow-list lives in app.door_route so a later release
-- adds names with a new migration (create or replace of the route), never by editing this file.
create function app.door_route(p_staff uuid, p_role text, p_owner boolean, p_call text, p_name text, p jsonb) returns jsonb
language plpgsql security definer set search_path = app, public as $$
begin
  case p_call || ':' || p_name
    when 'staff_read:whoami' then return jsonb_build_object('id', p_staff, 'role', p_role, 'owner', p_owner);
    else raise exception 'That action is not available.' using errcode = '42883';
  end case;
end $$;
revoke all on function app.door_route(uuid, text, boolean, text, text, jsonb) from public, anon, authenticated;

create function app.door(p_staff uuid, p_aal text, p_call text, p_name text, p jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = app, public as $$
declare
  v_role  text;
  v_owner boolean;
  v_write boolean := p_call like '%\_do';
  v_tier  text := split_part(p_call, '_', 1);
begin
  select role, owner into v_role, v_owner from app.staff where id = p_staff and active;
  if v_role is null then raise exception 'You do not have access.' using errcode = '42501'; end if;
  if p_aal is distinct from 'aal2' then raise exception 'Confirm your second step to continue.' using errcode = '42501'; end if;
  if p_call not in ('admin_read', 'admin_do', 'staff_read', 'staff_do') then raise exception 'That action is not available.' using errcode = '42883'; end if;
  if v_tier = 'admin' and not (v_owner or v_role = 'admin') then raise exception 'This is for administrators.' using errcode = '42501'; end if;
  perform set_config('app.staff_id', p_staff::text, true);
  perform set_config('app.staff_role', v_role, true);
  if v_write then insert into app.audit_log (actor, action, subject, detail) values (p_staff::text, p_call, p_name, jsonb_build_object('keys', (select coalesce(jsonb_agg(k), '[]') from jsonb_object_keys(p) k))); end if;
  return app.door_route(p_staff, v_role, v_owner, p_call, p_name, p);
end $$;
revoke all on function app.door(uuid, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function app.door(uuid, text, text, text, jsonb) to service_role;

update app.schema_marker set version = 2, applied_at = now();
