-- 0068: Data check reminders, review fix (REQ-029). The 20 hour limit of app.data_check_remind (0067) was kept per record
-- kind, so one client could get a reminder for a project and another for their account on the same day. The limit is now
-- on the client, whichever path staff use (a project or the client).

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

select pg_temp.patch_fn('app.data_check_remind(jsonb)'::regprocedure, $o$  v := app.data_check_reminder_ok(v_subject, v_id, nullif(current_setting('app.staff_id', true), '')::uuid);$o$,
  $n$  if exists (select 1 from app.data_check_reminder r where r.sent_at > now() - interval '20 hours'
      and ((r.subject = 'client' and r.subject_id = v_client) or (r.subject = 'project' and r.subject_id in (select pj.id from app.project pj where pj.client_id = v_client)))) then
    raise exception 'A reminder went out to this client in the last day. Try again tomorrow.' using errcode = 'P0001';
  end if;
  v := app.data_check_reminder_ok(v_subject, v_id, nullif(current_setting('app.staff_id', true), '')::uuid);$n$);

update app.schema_marker set version = 68, applied_at = now();
