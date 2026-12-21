-- 0070: content freshness (almash REQ-110 = TokenRocket REQ-1229, kit 0.44.2). Google's January 2027 core update looks at
-- freshness and at dates changed to look new. (1) A note's updated_at moves only when its title, description or body
-- changes (kit app.content_touch; a date edited by hand is put back, and note_save's own updated_at = now() is put back too
-- when the text is the same). (2) A written page that still gets clicks (3 or more in 28 days) and has not changed for 180
-- days joins the Search Console rewrite queue with reason 'stale'; the daily sync reads the dates from gsc_begin.
-- Published notes join app.seo_paths so Search Console and the queue know them. Backward compatible: the old image never sends reason 'stale'.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

-- from @almash/kit sql/freshness.sql.tmpl (kit 0.44.2)
create or replace function app.content_touch() returns trigger language plpgsql set search_path = pg_catalog, pg_temp as $$
declare d text := tg_argv[0]; c text; changed boolean := false; j jsonb := to_jsonb(new);
begin
  if tg_op = 'INSERT' then
    return new;
  end if;
  for i in 1 .. coalesce(array_length(tg_argv, 1), 0) - 1 loop
    c := tg_argv[i];
    if j -> c is distinct from to_jsonb(old) -> c then changed := true; exit; end if;
  end loop;
  return jsonb_populate_record(new, jsonb_build_object(d, case when changed then to_jsonb(now()) else to_jsonb(old) -> d end));
end $$;
revoke all on function app.content_touch() from public, anon, authenticated;

create trigger note_post_content_touch before insert or update on app.note_post
  for each row execute function app.content_touch('updated_at', 'title', 'description', 'body_md');

alter table app.gsc_rewrite_queue drop constraint if exists gsc_rewrite_queue_reason_check;
alter table app.gsc_rewrite_queue add constraint gsc_rewrite_queue_reason_check check (reason in ('position', 'low_ctr', 'stale'));

select pg_temp.patch_fn('app.gsc_finish(jsonb)'::regprocedure, $o$x ->> 'reason' in ('position', 'low_ctr')$o$, $n$x ->> 'reason' in ('position', 'low_ctr', 'stale')$n$);
select pg_temp.patch_fn('app.gsc_begin()'::regprocedure, $o$'inspect_max', app.setting_int('seo.gsc_inspect_per_day', 50),$o$,
  $n$'inspect_max', app.setting_int('seo.gsc_inspect_per_day', 50),
    'content_dates', coalesce((select jsonb_object_agg('/notes/' || n.slug, to_char(n.updated_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')) from app.note_post n where n.status = 'published'), '{}'::jsonb),$n$);
select pg_temp.patch_fn('app.seo_paths()'::regprocedure, $o$select path from app.seo_page_state where indexable$o$,
  $n$select path from app.seo_page_state where indexable
  union all select '/notes/' || slug from app.note_post where status = 'published'$n$);

update app.schema_marker set version = 70, applied_at = now();
