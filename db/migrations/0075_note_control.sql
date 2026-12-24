-- 0075 REQ-085, REQ-033: an Admin sees every note of the quiet blog and can take one down or put it back. Until now a note written by
-- the model could only be removed in the database. A note that is taken down stays down: the seed sync and the writer never touch it.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void
language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

create function app.admin_notes() returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_object('slug', n.slug, 'title', n.title, 'description', n.description, 'status', n.status, 'source', n.source, 'topic', n.topic_id,
    'published_at', n.published_at, 'updated_at', n.updated_at) order by n.published_at desc nulls last, n.slug), '[]'::jsonb)) from app.note_post n $$;
create function app.admin_note_set(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_on boolean := coalesce(p ->> 'live', '') in ('true', 'on', '1');
begin
  update app.note_post set status = case when v_on then 'published' else 'draft' end, published_at = case when v_on then coalesce(published_at, now()) else published_at end where slug = p ->> 'slug';
  if not found then raise exception 'That note does not exist.'; end if;
  insert into app.audit_log (actor, action, subject) values (app.me()::text, case when v_on then 'note_publish' else 'note_take_down' end, p ->> 'slug');
  return jsonb_build_object('ok', true);
end $$;
revoke all on function app.admin_notes(), app.admin_note_set(jsonb) from public, anon, authenticated, service_role; -- through the door only

select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$    when 'admin_read:clients' then return app.admin_clients(p);$o$,
  $n$    when 'admin_read:notes' then return app.admin_notes();
    when 'admin_do:note_set' then return app.admin_note_set(p);
    when 'admin_read:clients' then return app.admin_clients(p);$n$);

update app.schema_marker set version = 75, applied_at = now();
