-- Email pipeline: jobs rendered by the tick into the outbox, sends written back, suppression, unsubscribe, stale alert.
-- ported from carmacars outbox pattern, 0601_outbox_stale, 2520_r41_marketing_everyone, 2560_r41_privacy_marketing (consent parts).
alter table app.notification_outbox
  add column code text,
  add column reply_to text,
  add column job_id uuid references app.email_job (id) on delete set null,
  add column dedupe_key text unique;
create index notification_outbox_sent on app.notification_outbox (sent_at) where status = 'sent';
create index notification_outbox_job on app.notification_outbox (job_id);

create function app.email_jobs_pending(p_limit integer default 25) returns jsonb language sql stable security definer set search_path = app as $$
  select coalesce(jsonb_agg(to_jsonb(j) order by j.created_at), '[]') from (select id, code, to_address, category, data, created_at from app.email_job where status = 'pending' order by created_at limit least(greatest(p_limit, 1), 100)) j $$;

-- Marketing mail needs a mailing address on file and live consent for TokenRocket; a hard-suppressed address gets nothing.
create function app.email_enqueue(p_job uuid, p_subject text, p_html text, p_text text, p_unsubscribe_url text default null, p_reply_to text default null) returns jsonb
language plpgsql security definer set search_path = app as $$
declare j app.email_job; v_id uuid;
begin
  select * into j from app.email_job where id = p_job and status = 'pending' for update;
  if j.id is null then return jsonb_build_object('ok', false, 'reason', 'not_pending'); end if;
  if p_subject ~ '[\r\n]' or length(p_subject) > 200 then raise exception 'The subject is not valid.'; end if;
  if j.category = 'marketing' and (coalesce(app.setting_text('brand.mailing_address'), '') = '' or p_unsubscribe_url is null
     or not exists (select 1 from app.contact_consent c where c.email = j.to_address and c.brand_id = 'tokenrocket' and c.channel = 'email'
                    and c.status = 'granted' and (c.basis = 'express' or c.at > now() - interval '182 days')
                    and c.at = (select max(at) from app.contact_consent x where x.email = j.to_address and x.brand_id = 'tokenrocket' and x.channel = 'email'))) then
    update app.email_job set status = 'skipped' where id = p_job;
    return jsonb_build_object('ok', false, 'reason', 'no_consent');
  end if;
  insert into app.notification_outbox (to_address, subject, html, body_text, category, unsubscribe_url, code, reply_to, job_id, dedupe_key)
  values (j.to_address, p_subject, p_html, p_text, j.category, p_unsubscribe_url, j.code, p_reply_to, j.id, j.dedupe_key)
  on conflict (dedupe_key) do nothing returning id into v_id;
  update app.email_job set status = 'queued' where id = p_job;
  return jsonb_build_object('ok', true, 'outbox_id', v_id);
end $$;
create function app.email_job_skip(p_job uuid) returns void language sql security definer set search_path = app as $$
  update app.email_job set status = 'skipped' where id = p_job and status = 'pending' $$;

create function app.outbox_due(p_limit integer default 50) returns jsonb language sql stable security definer set search_path = app as $$
  with due as (select * from app.notification_outbox where status = 'queued' and send_after <= now() order by send_after limit least(greatest(p_limit, 1), 200))
  select jsonb_build_object(
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'to', to_address, 'subject', subject, 'html', html, 'text', body_text, 'category', category,
              'attempts', attempts, 'unsubscribeUrl', unsubscribe_url, 'replyTo', reply_to)), '[]') from due),
    'hard', (select coalesce(jsonb_agg(address), '[]') from app.email_suppression where reason in ('bounce', 'complaint') and address in (select lower(to_address) from due)),
    'unsub', (select coalesce(jsonb_agg(address), '[]') from app.email_suppression where reason = 'unsubscribe' and address in (select lower(to_address) from due)),
    'ses_used', (select count(*) from app.notification_outbox where status = 'sent' and provider = 'ses' and sent_at >= date_trunc('day', now())),
    'fallback_used', (select count(*) from app.notification_outbox where status = 'sent' and provider = 'resend' and sent_at >= date_trunc('day', now())),
    'from', app.setting_text('email.from'),
    'ses_enabled', coalesce((app.setting('email.ses_enabled'))::text = 'true', true),
    'ses_cap', app.setting_int('email.ses_daily_cap', 200), 'fallback_cap', app.setting_int('email.fallback_daily_cap', 100),
    'quiet_from', app.setting_int('email.quiet_from_hour', 21), 'quiet_until', app.setting_int('email.quiet_until_hour', 8),
    'offset_minutes', (extract(timezone from now() at time zone 'UTC' at time zone coalesce(app.setting_text('brand.timezone'), 'America/Toronto')) / 60)::integer
  ) $$;

create function app.outbox_result(p jsonb) returns integer language plpgsql security definer set search_path = app as $$
declare o jsonb; n integer := 0;
begin
  for o in select * from jsonb_array_elements(p) loop
    case o ->> 'status'
      when 'sent' then update app.notification_outbox set status = 'sent', provider = o ->> 'provider', message_id = o ->> 'messageId', sent_at = now(), attempts = attempts + 1, last_error = null where id = (o ->> 'id')::uuid and status = 'queued';
      when 'suppressed' then update app.notification_outbox set status = 'suppressed' where id = (o ->> 'id')::uuid and status = 'queued';
      when 'retry' then update app.notification_outbox set attempts = attempts + 1, send_after = to_timestamp((o ->> 'retryAt')::bigint / 1000.0), last_error = left(o ->> 'error', 300) where id = (o ->> 'id')::uuid and status = 'queued';
      when 'failed' then update app.notification_outbox set status = 'failed', attempts = attempts + 1, last_error = left(o ->> 'error', 300) where id = (o ->> 'id')::uuid and status = 'queued';
      else null;
    end case;
    n := n + 1;
  end loop;
  return n;
end $$;

create function app.email_suppress(p_address text, p_reason text) returns void language sql security definer set search_path = app as $$
  insert into app.email_suppression (address, reason) values (lower(btrim(p_address)), p_reason)
  on conflict (address) do update set reason = case when app.email_suppression.reason = 'unsubscribe' then excluded.reason else app.email_suppression.reason end $$;

-- One-click unsubscribe: marketing from TokenRocket stops for this address. Transactional mail about an open enquiry still goes.
create function app.unsubscribe(p_email text) returns void language plpgsql security definer set search_path = app as $$
declare v text := lower(btrim(p_email));
begin
  insert into app.contact_consent (email, brand_id, channel, status, basis) values (v, 'tokenrocket', 'email', 'withdrawn', 'express');
  insert into app.email_suppression (address, reason) values (v, 'unsubscribe') on conflict (address) do nothing;
  insert into app.audit_log (actor, action, subject) values ('visitor', 'unsubscribe', app.sha(v));
end $$;

-- A queued email older than 30 minutes raises a site alert; it clears itself when the queue drains.
create function app.outbox_watch() returns void language plpgsql security definer set search_path = app as $$
begin
  if exists (select 1 from app.notification_outbox where status = 'queued' and attempts < 6 and created_at < now() - interval '30 minutes' and send_after <= now()) then
    insert into app.site_alert (code, severity, title, detail, role, url) values ('outbox_stale', 'warning', 'Emails are waiting to be sent', 'One or more emails have waited over 30 minutes. Check the email provider settings.', 'admin', '/admin/emails')
    on conflict (code) where cleared_at is null do nothing;
  else
    update app.site_alert set cleared_at = now() where code = 'outbox_stale' and cleared_at is null;
  end if;
end $$;

revoke all on function app.email_jobs_pending(integer), app.email_enqueue(uuid, text, text, text, text, text), app.email_job_skip(uuid), app.outbox_due(integer),
  app.outbox_result(jsonb), app.email_suppress(text, text), app.unsubscribe(text), app.outbox_watch() from public, anon, authenticated;

update app.schema_marker set version = 9, applied_at = now();
