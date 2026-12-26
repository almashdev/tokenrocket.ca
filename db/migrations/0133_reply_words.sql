-- 0133 The To do for a person who waits (live chat, project messages) also says what they wrote last (REQ-141). The hub reads it from
-- there. It already opens that chat or project. Test: db/tests/99_zz_reply_words.sql.
create or replace function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $patch$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $patch$;

create function app.reply_words(p_body text) returns text
language sql immutable set search_path = app, pg_temp as $$
  select coalesce(' They wrote: ' || nullif(case when length(b) > 300 then left(b, 297) || '...' else b end, ''), '') from (select btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g')) as b) x $$;
revoke all on function app.reply_words(text) from public, anon, authenticated;

select pg_temp.patch_fn('app.reply_watch(timestamptz)'::regprocedure,
  $old$your answer goes to their email.' else '' end as more$old$,
  $new$your answer goes to their email.' else '' end
             || app.reply_words((select m.body from app.chat_message m where m.conversation_id = c.id and m.sender = 'visitor' order by m.id desc limit 1)) as more$new$);
select pg_temp.patch_fn('app.reply_watch(timestamptz)'::regprocedure,
  $old$waits for an answer', u.received_at, '', '/staff/projects/'$old$,
  $new$waits for an answer', u.received_at,
           app.reply_words((select m.body from app.project_message m where m.project_id = pj.id and m.author = 'client' order by m.at desc limit 1)), '/staff/projects/'$new$);

update app.schema_marker set version = 133, applied_at = now();
