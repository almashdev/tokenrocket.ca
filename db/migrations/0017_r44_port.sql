-- Put at the top of any migration that changes a function in place. Migrations are history (spec section 4): an applied
-- migration is never edited, so a change to a function is a new migration that wraps or patches it. patch_fn stops the
-- migration when the old text is not found, so a change another migration made to the same function is noticed instead
-- of overwritten.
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

-- A new function that must be callable by the same roles as the one it replaces.
create function pg_temp.copy_grants(p_new regprocedure, p_old regprocedure) returns void
language plpgsql as $$
declare g text;
begin
  execute format('revoke all on function %s from public, anon, authenticated', p_new);
  foreach g in array array['anon', 'authenticated', 'service_role'] loop
    if has_function_privilege(g, p_old, 'execute') then execute format('grant execute on function %s to %I', p_new, g); end if;
  end loop;
end $$;

-- 0017: what the reference platform's release 44 changed that applies to TokenRocket (ported in shape from the reference platform's
-- 2790: Sales reads only their own leads, two restrictive policies; here the door's read models and the hub's list,
-- since staff reach the data only through the door). A Sales person sees the leads they claimed and the open pool they
-- may claim (contact details masked until claimed, as before), never a lead a colleague claimed. Calls go out on the
-- shared line in the hub's browser phone (kit 0.1.4 requestHubCall): lead_call reads the number on the server.

create function app.lead_seen(p_owner uuid) returns boolean language sql stable set search_path = app, pg_temp as $$
  select app.my_role() is distinct from 'sales' or p_owner is null or p_owner = app.me() $$;

select pg_temp.patch_fn('app.leads_list(jsonb)'::regprocedure, $o$  from (select * from app.lead l where (p ->> 'status' is null or l.status = p ->> 'status')$o$,
  $n$  from (select * from app.lead l where (p ->> 'status' is null or l.status = p ->> 'status') and app.lead_seen(l.owner_id)$n$);
select pg_temp.patch_fn('app.lead_get(jsonb)'::regprocedure, $o$  from app.lead l where l.id = (p ->> 'id')::uuid $o$, $n$  from app.lead l where l.id = (p ->> 'id')::uuid and app.lead_seen(l.owner_id) $n$);
select pg_temp.patch_fn('app.lead_add_note(jsonb)'::regprocedure, $o$  if length(btrim(coalesce(p ->> 'body', ''))) = 0 then raise exception 'Write the note first.'; end if;$o$,
  $n$  if not exists (select 1 from app.lead where id = (p ->> 'id')::uuid and app.lead_seen(owner_id)) then raise exception 'That lead was not found.'; end if;
  if length(btrim(coalesce(p ->> 'body', ''))) = 0 then raise exception 'Write the note first.'; end if;$n$);
select pg_temp.patch_fn('app.lead_hold(jsonb)'::regprocedure, $o$updated_at = now() where id = (p ->> 'id')::uuid;$o$,
  $n$updated_at = now() where id = (p ->> 'id')::uuid and app.lead_seen(owner_id);
  if not found then raise exception 'That lead was not found.'; end if;$n$);

-- The hub reads leads for the person looking: a Sales actor gets the leads they claimed and the open pool.
create function app.int_leads_for(p_limit integer, p_offset integer, p_status text, p_only_owner uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'created_at', l.created_at, 'status', l.status, 'source', l.source, 'name', l.name, 'has_email', l.email is not null,
    'has_phone', l.phone is not null, 'assignee_staff_id', l.owner_id, 'last_contact_at', l.last_contact_at, 'next_step', l.next_step, 'value_cents', null, 'currency', null,
    'customer_id', l.id, 'url', '/staff/leads/' || l.id) order by l.created_at desc, l.id), '[]')
  from (select * from app.lead where (p_status is null or status = p_status) and (p_only_owner is null or owner_id is null or owner_id = p_only_owner)
        order by created_at desc, id limit p_limit offset p_offset) l $$;

-- A Call: the number of a lead the person claimed (Admin: any), read on the server; the browser never sends one.
create function app.lead_call(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare l app.lead;
begin
  select * into l from app.lead where id = (p ->> 'id')::uuid and app.lead_seen(owner_id);
  if l.id is null then raise exception 'That lead was not found.'; end if;
  if app.my_role() <> 'admin' and l.owner_id is distinct from app.me() then raise exception 'Claim this lead first, then call.'; end if;
  if l.phone is null then raise exception 'There is no phone number to call.'; end if;
  return jsonb_build_object('phone', l.phone, 'name', l.name, 'about', jsonb_build_object('kind', 'lead', 'id', l.id));
end $$;
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$    when 'staff_read:lead' then return app.lead_get(p);$o$,
  $n$    when 'staff_read:lead' then return app.lead_get(p);
    when 'staff_read:lead_call' then return app.lead_call(p);$n$);

revoke all on function app.lead_seen(uuid), app.int_leads_for(integer, integer, text, uuid), app.lead_call(jsonb) from public, anon, authenticated;
grant execute on function app.int_leads_for(integer, integer, text, uuid) to service_role;
update app.schema_marker set version = 17, applied_at = now();
