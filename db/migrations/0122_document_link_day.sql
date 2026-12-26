-- 0122 Documents to sign: an email that failed keeps its link for a day (REQ-112). 0118 emptied it at once, and self-healing sends an
-- email that failed on a timeout again within 24 hours: the signer would have got an empty one. Every other way an email ends empties
-- it, whoever writes it. Test: db/tests/59_documents_to_sign.sql. docs/changes/0122_document_link_day.md.
create or replace function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

select pg_temp.patch_fn('app.outbox_result(jsonb)'::regprocedure, $o$set html = case when code like 'document\_%' then '' else html end, body_text = case when code like 'document\_%' then '' else body_text end, status = 'failed'$o$, $n$set status = 'failed'$n$);
select pg_temp.patch_fn('app.sign_notices_take(integer)'::regprocedure, $o$  for n in select * from app.sign_doc_notice$o$, $n$  update app.notification_outbox set html = '', body_text = ''
    where status = 'failed' and code like 'document\_%' and created_at <= now() - interval '1 day' and (html <> '' or body_text <> '');
  for n in select * from app.sign_doc_notice$n$);

create function app.sign_mail_empty() returns trigger language plpgsql set search_path = app, pg_temp as $$
begin new.html := ''; new.body_text := ''; return new; end $$;
revoke all on function app.sign_mail_empty() from public, anon, authenticated, service_role;
update app.notification_outbox set html = '', body_text = '' where code like 'document\_%' and status in ('sent', 'suppressed') and (html <> '' or body_text <> '');
create index notification_outbox_sign_failed on app.notification_outbox (created_at) where status = 'failed' and code like 'document\_%';
create trigger zz_sign_mail_empty before insert or update on app.notification_outbox for each row
  when (new.status in ('sent', 'suppressed') and new.code like 'document\_%') execute function app.sign_mail_empty();

update app.schema_marker set version = 122, applied_at = now();
