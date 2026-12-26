-- 0137 Emails that fail for one cause make one To do, and a To do an Admin closed stays closed (REQ-112).
-- Every failed email opened a To do of its own. Before the domain is confirmed no email can leave, so each alert to staff became one:
-- 314 To dos about one cause, enough to hide the first real one. And a To do that was closed came back within 15 minutes, as long as the
-- failed email was younger than 2 days.
create or replace function app.comms_sweep() returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare r record; v_failed integer := 0; v_stale integer; v_all constant text := 'email_failed:all';
  k_ours constant text := 'not verified|suspend|paused|security token|not authorized|quota'; -- the mail account refuses, whoever the email is for
begin
  for r in select distinct on (s.subject) s.subject, o.to_address, left(coalesce(o.last_error, ''), 120) err from app.notification_outbox o cross join lateral (select case
        when o.last_error ~* k_ours then v_all when o.category = 'staff' then 'email_failed:' || lower(o.to_address) else 'email_failed:' || o.id end as subject) s
      where o.status = 'failed' and o.created_at > now() - interval '2 days'
        and not exists (select 1 from app.todo t where t.subject = s.subject and t.done_at >= o.created_at)
      order by s.subject, o.created_at desc loop
    if r.subject <> v_all then
      perform app.todo_open(r.subject, 'email', 'An email to ' || r.to_address || ' could not be sent. ' || r.err, 'admin', '/admin/emails', 2);
    elsif not exists (select 1 from app.notification_outbox o where o.status = 'sent' and o.sent_at > (select max(f.created_at) from app.notification_outbox f where f.status = 'failed' and f.last_error ~* k_ours)) then
      perform app.todo_open(v_all, 'email', 'Emails do not go out: the mail service refuses our address. Check the domain in the mail service. The Emails page shows which ones did not go.', 'admin', '/admin/emails', 1);
    else continue; end if;
    v_failed := v_failed + 1;
  end loop;
  update app.todo t set done_at = now() where t.subject = v_all and t.done_at is null and exists (select 1 from app.notification_outbox o where o.status = 'sent' and o.sent_at > t.created_at
    and not exists (select 1 from app.notification_outbox f where f.status = 'failed' and f.last_error ~* k_ours and f.created_at > o.sent_at));
  update app.email_job j set status = 'skipped' where j.status = 'pending' and j.send_after is not null and j.send_after < now() - interval '6 hours'
     and not coalesce((select t.locked from app.notice_topic t where t.code = j.code), true);
  get diagnostics v_stale = row_count;
  return jsonb_build_object('failed_todos', v_failed, 'stale_dropped', v_stale);
end $$;
-- the ones that wait now: about the account, or about an alert to staff. One about a client's own address stays.
update app.todo t set done_at = now() where t.done_at is null and t.kind = 'email' and exists (select 1 from app.notification_outbox o
  where t.subject = 'email_failed:' || o.id and (o.category = 'staff' or o.last_error ~* 'not verified|suspend|paused|security token|not authorized|quota'));
select app.comms_sweep();

update app.schema_marker set version = 137, applied_at = now();
