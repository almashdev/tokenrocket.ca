-- Site alerts email the staff desk when raised and when cleared; a failed scheduled job raises a site alert;
-- the IndexNow key is public by nature (it is served at /indexnow.txt).
-- ported from carmacars staff_site_alert and staff_site_recovered sends (0601_outbox_stale pattern): rewritten.
alter table app.site_alert add column notified_at timestamptz, add column recovered_notified_at timestamptz;
update app.setting set is_public = true where key = 'seo.indexnow_key';

create function app.site_alert_emails() returns integer language plpgsql security definer set search_path = app as $$
declare a record; addr text; n integer := 0;
begin
  for a in select * from app.site_alert where notified_at is null and cleared_at is null for update loop
    for addr in select lower(x) from jsonb_array_elements_text(app.setting('email.staff_notify')) x loop
      insert into app.email_job (code, to_address, category, data, dedupe_key)
      values ('staff_site_alert', addr, 'staff', jsonb_build_object('title', a.title, 'detail', a.detail, 'url', a.url), 'site_alert|' || a.id || '|' || addr) on conflict (dedupe_key) do nothing;
    end loop;
    update app.site_alert set notified_at = now() where id = a.id;
    n := n + 1;
  end loop;
  for a in select * from app.site_alert where notified_at is not null and cleared_at is not null and recovered_notified_at is null for update loop
    for addr in select lower(x) from jsonb_array_elements_text(app.setting('email.staff_notify')) x loop
      insert into app.email_job (code, to_address, category, data, dedupe_key)
      values ('staff_site_recovered', addr, 'staff', jsonb_build_object('title', a.title), 'site_recovered|' || a.id || '|' || addr) on conflict (dedupe_key) do nothing;
    end loop;
    update app.site_alert set recovered_notified_at = now() where id = a.id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- The tick reports each job's outcome: a failure raises one open alert per job, a later success clears it.
create function app.job_report(p_name text, p_ok boolean, p_error text default null) returns void language plpgsql security definer set search_path = app as $$
begin
  if p_name !~ '^[a-z_]{2,40}$' then raise exception 'Bad job name.'; end if;
  if p_ok then
    update app.site_alert set cleared_at = now() where code = 'job_failed:' || p_name and cleared_at is null;
  else
    insert into app.site_alert (code, severity, title, detail, role, url)
    values ('job_failed:' || p_name, 'warning', 'A scheduled job failed: ' || replace(p_name, '_', ' '), 'It failed with ' || coalesce(left(substring(p_error from '^[A-Za-z]+'), 40), 'an error') || ' and runs again on the next tick.', 'admin', '/admin/health')
    on conflict (code) where cleared_at is null do nothing;
  end if;
end $$;

revoke all on function app.site_alert_emails(), app.job_report(text, boolean, text) from public, anon, authenticated;
grant execute on function app.site_alert_emails(), app.job_report(text, boolean, text) to service_role;

update app.schema_marker set version = 12, applied_at = now();
