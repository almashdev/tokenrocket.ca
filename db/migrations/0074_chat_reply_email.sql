-- 0074 REQ-035: a staff answer in the live chat is emailed to a visitor who has left the page and left an email. The kit
-- (0.49.0, StaffDb.away) decides when; the send key keeps it to once per chat and ten minutes. Test: db/tests/50_notification_matrix.sql.
create function app.chat_reply_email(p_to text, p_name text, p_body text, p_once text) returns boolean
language plpgsql security definer set search_path = app, pg_temp as $$
begin
  if p_to !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' or btrim(coalesce(p_body, '')) = '' then return false; end if;
  insert into app.email_job (code, to_address, category, data, dedupe_key)
  values ('chat_reply', lower(p_to), 'transactional', jsonb_build_object('name', p_name, 'message', left(p_body, 2000)), p_once)
  on conflict (dedupe_key) do nothing;
  return found;
end $$;
revoke all on function app.chat_reply_email(text, text, text, text) from public, anon, authenticated;
grant execute on function app.chat_reply_email(text, text, text, text) to service_role;

update app.schema_marker set version = 74, applied_at = now();
