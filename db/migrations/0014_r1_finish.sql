-- The rest of R1: the careers feed contract, redirects an Admin manages, alert rules with per-person quiet hours,
-- saved enquiry drafts with the continue email, phone notes and the shared number from the hub, the visitor map read,
-- and the Search Console connection, daily sync and SEO admin read.
-- ported from carmacars 0462_staff_alert_rules, 0800_r34n_caller_popup (notes part), 0564 and 1103 (coverage buckets),
-- 1860_r35g3_seo_loop (rewrite queue), 0242 and 0311 (live map read): rewritten for this business.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void
language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

-- ---------------------------------------------------------------- careers: the feed contract is fixed, not a setting
delete from app.setting where key in ('careers.feed_url', 'careers.apply_url');

-- ---------------------------------------------------------------- settings
insert into app.setting (key, value, grp, label, is_public) values
  ('seo.gsc_inspect_per_day', '50', 'seo', 'Most pages inspected in Search Console a day', false),
  ('seo.gsc_rewrite_per_day', '5', 'seo', 'Most pages queued for a rewrite a day', false),
  ('form.draft_days', '14', 'form', 'Days a saved enquiry draft can be opened', false);
update app.setting set label = 'The shared line in E.164. Set from the Almash hub; it cannot be typed here' where key = 'phone.shared_number';

-- The shared number comes from the hub, so the settings screen refuses it.
select pg_temp.patch_fn('app.admin_setting_set(jsonb)'::regprocedure,
  $o$if old is null then raise exception 'That setting does not exist.'; end if;$o$,
  $n$if old is null then raise exception 'That setting does not exist.'; end if;
  if p ->> 'key' = 'phone.shared_number' then raise exception 'The shared number is set in the Almash hub and arrives here by itself.'; end if;$n$);
create function app.comms_line_set(p_e164 text) returns void language plpgsql security definer set search_path = app, pg_temp as $$
begin
  if p_e164 is not null and p_e164 <> '' and p_e164 !~ '^\+[0-9]{8,15}$' then raise exception 'The phone number must be in E.164 form.'; end if;
  update app.setting set value = to_jsonb(coalesce(p_e164, '')), updated_at = now() where key = 'phone.shared_number' and value is distinct from to_jsonb(coalesce(p_e164, ''));
  if found then insert into app.audit_log (actor, action, subject) values ('hub', 'comms_line_set', 'phone.shared_number'); end if;
end $$;

-- ---------------------------------------------------------------- redirects an Admin manages
create function app.admin_redirects(p jsonb) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_object('from', from_path, 'to', to_path, 'code', code, 'created_at', created_at) order by from_path), '[]')) from app.redirect $$;
create function app.admin_redirect_save(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_from text := lower(btrim(coalesce(p ->> 'from', ''))); v_to text := btrim(coalesce(p ->> 'to', '')); v_code integer := coalesce((p ->> 'code')::integer, 301);
begin
  v_from := case when length(v_from) > 1 then regexp_replace(v_from, '/+$', '') else v_from end;
  if v_from !~ '^/[a-z0-9/_-]+$' or length(v_from) > 200 then raise exception 'The old address starts with / and uses small letters, digits, hyphens and slashes only.'; end if;
  if v_to !~ '^/[a-z0-9/_#-]*$' or length(v_to) > 200 then raise exception 'The new address starts with / and is a page on this site.'; end if;
  if v_code not in (301, 302) then raise exception 'Pick permanent (301) or temporary (302).'; end if;
  if v_from = split_part(v_to, '#', 1) then raise exception 'The old and the new address are the same.'; end if;
  if v_from ~ '^/(staff|admin|api|internal|sso|sign-in|_next)(/|$)' then raise exception 'That address belongs to the portal and cannot be redirected.'; end if;
  if v_from in ('/services', '/contact', '/careers', '/privacy', '/terms') or exists (select 1 from app.service where active and '/services/' || slug = v_from) then
    raise exception 'That address is a live page. A redirect would never be reached.'; end if;
  if exists (select 1 from app.redirect where from_path = split_part(v_to, '#', 1)) then raise exception 'The new address is itself redirected. Point straight at the final page.'; end if;
  if exists (select 1 from app.redirect where split_part(to_path, '#', 1) = v_from) then raise exception 'Another redirect already points at this old address. Change that one first.'; end if;
  insert into app.redirect (from_path, to_path, code) values (v_from, v_to, v_code) on conflict (from_path) do update set to_path = excluded.to_path, code = excluded.code;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'redirect_save', v_from, jsonb_build_object('to', v_to, 'code', v_code));
  return jsonb_build_object('ok', true);
end $$;
create function app.admin_redirect_delete(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
begin
  delete from app.redirect where from_path = p ->> 'from';
  if not found then raise exception 'That redirect does not exist.'; end if;
  insert into app.audit_log (actor, action, subject) values (app.me()::text, 'redirect_delete', p ->> 'from');
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- alert rules and quiet hours
insert into app.alert_rule (rule, label, grp, who, tier, topic, enabled, fixed, hint) values
  ('lead_unassigned', 'A lead has waited for an owner', 'leads', '{admin,sales}', 'urgent', 'leads', true, true, 'Raised after the minutes set in Settings. Always on.'),
  ('lead_new', 'A new enquiry arrived', 'leads', '{admin,sales}', 'normal', 'leads', true, false, null),
  ('visitor_hot', 'A visitor is showing strong interest', 'visitors', '{admin,sales}', 'normal', 'visitors', true, false, null),
  ('missed_call', 'A call was missed', 'calls', '{admin,sales}', 'urgent', 'calls', true, false, 'The call-back to-do is made either way.');

create function app.quiet_now(p_staff uuid) returns timestamptz language plpgsql stable security definer set search_path = app, pg_temp as $$
-- null when the person can be alerted now; otherwise the moment their quiet hours (or their focus time) end
declare pr app.alert_prefs; tz text := coalesce(nullif(app.setting_text('brand.timezone'), ''), 'America/Toronto'); loc timestamp := now() at time zone tz; m integer; v_end timestamp; v_out timestamptz;
begin
  select * into pr from app.alert_prefs where staff_id = p_staff;
  if pr.staff_id is null then return null; end if;
  m := extract(hour from loc)::integer * 60 + extract(minute from loc)::integer;
  if pr.quiet_on and pr.quiet_from <> pr.quiet_until and (case when pr.quiet_from < pr.quiet_until then m >= pr.quiet_from and m < pr.quiet_until else m >= pr.quiet_from or m < pr.quiet_until end) then
    v_end := date_trunc('day', loc) + make_interval(mins => pr.quiet_until);
    if v_end <= loc then v_end := v_end + interval '1 day'; end if;
    v_out := v_end at time zone tz;
  end if;
  if pr.focus_until is not null and pr.focus_until > now() then v_out := greatest(coalesce(v_out, pr.focus_until), pr.focus_until); end if;
  return v_out;
end $$;

-- One way to raise a staff alert: the rule decides who and how loud, the person's quiet hours decide when it shows.
-- Urgent alerts always show at once.
create function app.alert_raise(p_rule text, p_title text, p_body text, p_url text, p_only uuid default null) returns integer
language plpgsql security definer set search_path = app, pg_temp as $$
declare r app.alert_rule; s record; n integer := 0;
begin
  select * into r from app.alert_rule where rule = p_rule;
  if r.rule is null or not r.enabled then return 0; end if;
  for s in select id from app.staff where active and role = any (r.who) and (p_only is null or id = p_only) loop
    insert into app.alert (staff_id, code, tier, title, body, url, grp, snoozed_until)
    values (s.id, p_rule, r.tier, p_title, p_body, coalesce(p_url, '/staff'), r.grp, case when r.tier = 'urgent' then null else app.quiet_now(s.id) end);
    n := n + 1;
  end loop;
  if n > 0 then perform app.live_bump(array['alerts']); end if;
  return n;
end $$;

select pg_temp.patch_fn('app.tick_minute()'::regprocedure,
  $o$insert into app.alert (staff_id, code, tier, title, body, url, grp) values (s.id, 'lead_unassigned', 'urgent', 'A lead is waiting for an owner', coalesce('Enquiry ' || l.number, 'A new lead') || ' has nobody on it yet.', '/staff/leads/' || l.id, 'leads');$o$,
  $n$perform app.alert_raise('lead_unassigned', 'A lead is waiting for an owner', coalesce('Enquiry ' || l.number, 'A new lead') || ' has nobody on it yet.', '/staff/leads/' || l.id, s.id);$n$);
select pg_temp.patch_fn('app.track(jsonb, text, text)'::regprocedure,
  $o$insert into app.alert (staff_id, code, tier, title, body, url, grp) values (s.id, 'visitor_hot', 'normal', 'A visitor is showing strong interest', 'Open Visitors to see the pages viewed.', '/staff/visitors', 'visitors');$o$,
  $n$perform app.alert_raise('visitor_hot', 'A visitor is showing strong interest', 'Open Visitors to see the pages viewed.', '/staff/visitors', s.id);$n$);
select pg_temp.patch_fn('app.capture_enquiry(jsonb, text, text)'::regprocedure,
  $o$perform app.note_activity('enquiry_new',$o$,
  $n$perform app.alert_raise('lead_new', 'New enquiry ' || v_number, 'From the ' || v_form || ' form. Claim it in Leads.', '/staff/leads/' || v_lead);
  perform app.note_activity('enquiry_new',$n$);
select pg_temp.patch_fn('app.missed_call(text, text)'::regprocedure,
  $o$perform app.note_activity('missed_call',$o$,
  $n$perform app.alert_raise('missed_call', 'A call was missed', 'Call back from the shared line.', '/staff/leads/' || v_lead);
  perform app.note_activity('missed_call',$n$);
-- alerts held for quiet hours stay out of the list and the count until they are due
select pg_temp.patch_fn('app.alerts_list(jsonb)'::regprocedure,
  $o$from app.alert where staff_id = app.me() order by created_at desc limit app.lim(p)) a),$o$,
  $n$from app.alert where staff_id = app.me() and (snoozed_until is null or snoozed_until <= now()) order by created_at desc limit app.lim(p)) a),$n$);
select pg_temp.patch_fn('app.alerts_list(jsonb)'::regprocedure,
  $o$(select count(*) from app.alert where staff_id = app.me() and read_at is null)$o$,
  $n$(select count(*) from app.alert where staff_id = app.me() and read_at is null and (snoozed_until is null or snoozed_until <= now()))$n$);

create function app.alert_prefs_get(p jsonb) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object(
    'prefs', (select jsonb_build_object('quiet_on', quiet_on, 'quiet_from', quiet_from, 'quiet_until', quiet_until, 'focus_until', case when focus_until > now() then focus_until end) from app.alert_prefs where staff_id = app.me()),
    'held', (select count(*) from app.alert where staff_id = app.me() and read_at is null and snoozed_until > now()),
    'timezone', coalesce(nullif(app.setting_text('brand.timezone'), ''), 'America/Toronto'),
    'rules', (select coalesce(jsonb_agg(jsonb_build_object('rule', rule, 'label', label, 'grp', grp, 'tier', tier, 'enabled', enabled, 'hint', hint) order by grp, label), '[]') from app.alert_rule where app.my_role() = any (who))) $$;
create function app.alert_prefs_save(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_from integer := (p ->> 'quiet_from')::integer; v_until integer := (p ->> 'quiet_until')::integer; v_focus integer := coalesce((p ->> 'focus_minutes')::integer, 0);
begin
  if v_from is null or v_until is null or v_from not between 0 and 1439 or v_until not between 0 and 1439 or v_from % 30 <> 0 or v_until % 30 <> 0 then raise exception 'Pick the quiet hours from the lists.'; end if;
  if v_focus not in (0, 30, 60, 120, 240) then raise exception 'Pick a focus time from the list.'; end if;
  insert into app.alert_prefs (staff_id, quiet_on, quiet_from, quiet_until, focus_until)
  values (app.me(), coalesce(p ->> 'quiet_on', '') in ('true', 'on', '1'), v_from, v_until, case when v_focus > 0 then now() + make_interval(mins => v_focus) end)
  on conflict (staff_id) do update set quiet_on = excluded.quiet_on, quiet_from = excluded.quiet_from, quiet_until = excluded.quiet_until, focus_until = excluded.focus_until;
  -- alerts already held follow the new hours
  update app.alert set snoozed_until = app.quiet_now(app.me()) where staff_id = app.me() and read_at is null and snoozed_until > now();
  perform app.live_bump(array['alerts']);
  return jsonb_build_object('ok', true);
end $$;
create function app.admin_alert_rules(p jsonb) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(to_jsonb(r) order by r.grp, r.label), '[]')) from app.alert_rule r $$;
create function app.admin_alert_rule_save(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare r app.alert_rule; v_who text[]; v_on boolean := coalesce(p ->> 'enabled', '') in ('true', 'on', '1');
begin
  select * into r from app.alert_rule where rule = p ->> 'rule';
  if r.rule is null then raise exception 'That alert does not exist.'; end if;
  if r.fixed and not v_on then raise exception 'This alert is always on.'; end if;
  if p ->> 'tier' not in ('urgent', 'normal', 'digest') then raise exception 'Pick how loud the alert is from the list.'; end if;
  select array_agg(x order by x) into v_who from unnest(string_to_array(coalesce(p ->> 'who', ''), ',')) x where x in ('admin', 'sales', 'delivery', 'finance');
  if v_who is null then raise exception 'Pick at least one role to alert.'; end if;
  update app.alert_rule set enabled = v_on, tier = case when r.fixed then tier else p ->> 'tier' end, who = v_who where rule = r.rule;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'alert_rule_save', r.rule, jsonb_build_object('enabled', v_on, 'tier', p ->> 'tier', 'who', to_jsonb(v_who)));
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- saved enquiry drafts and the continue email
create table app.enquiry_draft (
  id         uuid primary key default gen_random_uuid(),
  email      text not null,
  data       jsonb not null,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  opened_at  timestamptz
);
create index enquiry_draft_email on app.enquiry_draft (email, created_at desc);
alter table app.enquiry_draft enable row level security;
revoke all on app.enquiry_draft from public, anon, authenticated;

-- The visitor asks for the link ("Save and finish later"), so the email is one they requested. Three a day per address.
create function app.draft_save(p jsonb, p_rate_key text, p_country text default null) returns jsonb
language plpgsql security definer set search_path = app, pg_temp as $$
declare v_email text := lower(btrim(coalesce(p ->> 'email', ''))); v_token text; v_data jsonb; v_country text := upper(nullif(left(coalesce(p_country, ''), 2), ''));
begin
  if p_rate_key is null or not app.rate_limit('draft:' || p_rate_key, 6, interval '1 hour') then
    return jsonb_build_object('ok', false, 'code', 'rate', 'message', 'Too many requests from this connection. Try again in an hour.');
  end if;
  if v_country is not null and app.setting('compliance.refused_countries') ? v_country then
    return jsonb_build_object('ok', false, 'code', 'region', 'message', app.setting_text('compliance.refusal_message'));
  end if;
  if v_email !~ '^[^@\s,;<>()]+@[^@\s,;<>()]+\.[^@\s,;<>()]{2,}$' or length(v_email) > 254 then
    return jsonb_build_object('ok', false, 'code', 'email', 'message', 'Add your email address first, so we know where to send the link.');
  end if;
  if exists (select 1 from app.email_suppression where address = v_email) then
    return jsonb_build_object('ok', false, 'code', 'email', 'message', 'We cannot send email to that address. Use another address, or send the form now.');
  end if;
  if (select count(*) from app.enquiry_draft where email = v_email and created_at > now() - interval '1 day') >= 3 then
    return jsonb_build_object('ok', false, 'code', 'rate', 'message', 'We already sent the link to that address today. Check your inbox.');
  end if;
  select coalesce(jsonb_object_agg(k, left(p ->> k, case k when 'message' then 4000 else 300 end)), '{}') into v_data
    from unnest(array['name', 'email', 'project_name', 'stage', 'budget_band', 'timeline', 'launch_date', 'chain', 'telegram', 'heard_from', 'message', 'service_slug']) k
   where jsonb_typeof(p -> k) = 'string' and p ->> k <> '';
  if jsonb_typeof(p -> 'services') = 'array' then
    v_data := v_data || jsonb_build_object('services', (select coalesce(jsonb_agg(s.slug), '[]') from app.service s where s.active and (p -> 'services') ? s.slug));
  end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into app.enquiry_draft (email, data, token_hash) values (v_email, v_data, app.sha(v_token));
  insert into app.email_job (code, to_address, category, data)
  values ('enquiry_continue', v_email, 'transactional', jsonb_build_object('name', v_data ->> 'name', 'project_name', v_data ->> 'project_name', 'token', v_token, 'days', app.setting_int('form.draft_days', 14)));
  return jsonb_build_object('ok', true);
end $$;
create function app.draft_read(p_token text) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v jsonb;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return null; end if;
  update app.enquiry_draft set opened_at = coalesce(opened_at, now())
   where token_hash = app.sha(p_token) and created_at > now() - make_interval(days => app.setting_int('form.draft_days', 14)) returning data into v;
  return v;
end $$;
select pg_temp.patch_fn('app.tick_minute()'::regprocedure, $o$perform app.outbox_watch();$o$,
  $n$perform app.outbox_watch();
  delete from app.enquiry_draft where created_at < now() - interval '30 days';$n$);
-- a sent enquiry ends its drafts
select pg_temp.patch_fn('app.capture_enquiry(jsonb, text, text)'::regprocedure,
  $o$if v_sid is not null then update app.visitor_session set lead_id = v_lead where sid = v_sid::uuid; end if;$o$,
  $n$if v_sid is not null then update app.visitor_session set lead_id = v_lead where sid = v_sid::uuid; end if;
  delete from app.enquiry_draft where email = v_email;$n$);

-- ---------------------------------------------------------------- phone notes on a lead (the person's notes, tagged with this business)
create function app.phone_notes(p jsonb) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'body', n.body, 'at', n.at, 'brand', n.brand_id, 'author', (select name from app.staff where id = n.author), 'from_call', n.from_call is not null) order by n.at desc), '[]'))
  from app.lead l join app.phone_thread t on t.phone = l.phone join app.phone_note n on n.thread_id = t.id
  where l.id = (p ->> 'id')::uuid and (app.my_role() = 'admin' or l.owner_id = app.me()) $$;
create function app.phone_note_add(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare l app.lead; v_thread uuid; v_body text := btrim(coalesce(p ->> 'body', ''));
begin
  select * into l from app.lead where id = (p ->> 'id')::uuid;
  if l.id is null then raise exception 'That lead was not found.'; end if;
  if l.phone is null then raise exception 'This lead has no phone number yet. Add the note under Notes instead.'; end if;
  if l.owner_id is distinct from app.me() and app.my_role() <> 'admin' then raise exception 'Claim this lead before you add a phone note.'; end if;
  if length(v_body) = 0 then raise exception 'Write the note first.'; end if;
  if length(v_body) > 4000 then raise exception 'Keep the note under 4,000 characters.'; end if;
  v_thread := app.phone_thread_for(l.phone);
  insert into app.phone_note (thread_id, brand_id, body, author) values (v_thread, 'tokenrocket', v_body, app.me());
  -- number tagging: the number is now known to this business
  update app.phone_thread set tagged_brand = coalesce(tagged_brand, 'tokenrocket'), last_at = now(),
         matched_brands = case when 'tokenrocket' = any (matched_brands) then matched_brands else matched_brands || 'tokenrocket'::text end where id = v_thread;
  update app.lead set last_contact_at = now(), updated_at = now() where id = l.id;
  perform app.live_bump(array['leads']);
  return jsonb_build_object('ok', true);
end $$;
-- Texts go through the hub gateway; this records that one was handed over (never the hub's answer or a key).
create function app.lead_text_target(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare l app.lead;
begin
  select * into l from app.lead where id = (p ->> 'id')::uuid;
  if l.id is null then raise exception 'That lead was not found.'; end if;
  if l.owner_id is distinct from app.me() and app.my_role() <> 'admin' then raise exception 'Claim this lead before you text it.'; end if;
  if l.phone is null then raise exception 'This lead has no phone number.'; end if;
  if exists (select 1 from app.phone_thread where phone = l.phone and marketing_opt_out) and coalesce(p ->> 'kind', 'reply') = 'marketing' then raise exception 'This number has opted out of marketing texts.'; end if;
  return jsonb_build_object('phone', l.phone, 'from', nullif(app.setting_text('phone.shared_number'), ''), 'signature', (select split_part(name, ' ', 1) from app.staff where id = app.me()));
end $$;
create function app.lead_text_sent(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
begin
  update app.lead set last_contact_at = now(), updated_at = now(), first_reply_at = coalesce(first_reply_at, now()) where id = (p ->> 'id')::uuid;
  perform app.note_activity('lead_text', 'Text sent to a lead', '/staff/leads/' || (p ->> 'id'), app.me()::text, 'lead', p ->> 'id');
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- the visitor map: counts by country, never a person
create function app.visitors_map(p jsonb) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_object('country', c.country, 'live', c.live, 'day', c.day, 'hot', c.hot) order by c.day desc), '[]'),
    'unknown', (select count(*) from app.visitor_session where last_at > now() - interval '24 hours' and country is null))
  from (select country, count(*) filter (where last_at > now() - interval '5 minutes' and not ended) as live, count(*) as day, count(*) filter (where level = 'hot') as hot
          from app.visitor_session where last_at > now() - interval '24 hours' and country ~ '^[A-Z]{2}$' group by country) c $$;

-- ---------------------------------------------------------------- Search Console: connection, daily sync, admin read
alter table app.gsc_link add column if not exists rewrite_on boolean not null default true;
create table app.gsc_run (
  id        bigint generated always as identity primary key,
  at        timestamptz not null default now(),
  ok        boolean not null,
  pages     integer not null default 0,
  inspected integer not null default 0,
  note      text
);
alter table app.gsc_run enable row level security;
revoke all on app.gsc_run from public, anon, authenticated;

-- Every address the site wants indexed. Programmatic families add theirs in their own migration.
create function app.seo_paths() returns setof text language sql stable security definer set search_path = app, pg_temp as $$
  select unnest(array['/', '/services', '/contact', '/careers', '/privacy', '/terms'])
  union all select '/services/' || slug from app.service where active $$;

create function app.gsc_connect(p_staff uuid, p_email text, p_token text) returns void language plpgsql security definer set search_path = app, pg_temp as $$
begin
  if not exists (select 1 from app.staff where id = p_staff and active and (role = 'admin' or owner)) then raise exception 'This is for administrators.' using errcode = '42501'; end if;
  if p_token is not null then perform app.gsc_token_set(p_token); end if;
  update app.gsc_link set status = 'connected', account_email = left(lower(p_email), 254), connected_at = now(), connected_by = p_staff, last_error = null, last_error_at = null, last_sync_day = null, last_attempt_at = null, updated_at = now();
  update app.site_alert set cleared_at = now() where code = 'gsc_error' and cleared_at is null;
  insert into app.audit_log (actor, action, subject) values (p_staff::text, 'gsc_connect', 'search_console');
end $$;
create function app.admin_gsc_disconnect(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
begin
  perform app.gsc_token_set(null);
  update app.gsc_link set status = 'not_connected', account_email = null, property = null, connected_at = null, connected_by = null, last_error = null, updated_at = now();
  update app.site_alert set cleared_at = now() where code = 'gsc_error' and cleared_at is null;
  insert into app.audit_log (actor, action, subject) values (app.me()::text, 'gsc_disconnect', 'search_console');
  return jsonb_build_object('ok', true);
end $$;
create function app.admin_gsc_sync_now(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
begin
  update app.gsc_link set last_sync_day = null, last_attempt_at = null where status = 'connected';
  if not found then raise exception 'Connect Search Console first.'; end if;
  return jsonb_build_object('ok', true);
end $$;

-- The job asks whether today's sync is due. Due once a day; after an error it is tried again an hour later.
create function app.gsc_begin() returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare g app.gsc_link;
begin
  select * into g from app.gsc_link for update;
  if g.status = 'not_connected' or (g.last_sync_day is not distinct from current_date) or (g.last_attempt_at is not null and g.last_attempt_at > now() - interval '1 hour') then
    return jsonb_build_object('due', false, 'connected', g.status <> 'not_connected');
  end if;
  update app.gsc_link set last_attempt_at = now();
  return jsonb_build_object('due', true, 'connected', true, 'refresh_token', app.gsc_token(), 'property', g.property, 'rewrite_on', g.rewrite_on,
    'inspect_max', app.setting_int('seo.gsc_inspect_per_day', 50),
    'pages', (select coalesce(jsonb_agg(x.path), '[]') from (select s.path from app.seo_paths() s(path) left join app.gsc_url_inspection i on i.path = s.path
                                                             order by i.inspected_at nulls first, s.path limit 500) x));
end $$;

create function app.gsc_finish(p jsonb) returns void language plpgsql security definer set search_path = app, pg_temp as $$
declare v_start date; v_end date; v_n integer := 0;
begin
  if coalesce((p ->> 'ok')::boolean, false) is false then
    update app.gsc_link set status = case when coalesce((p ->> 'reconnect')::boolean, false) then 'error' else status end, last_error = left(p ->> 'error', 300), last_error_at = now(), updated_at = now();
    insert into app.gsc_run (ok, note) values (false, left(p ->> 'error', 300));
    insert into app.site_alert (code, severity, title, detail, role, url)
    values ('gsc_error', 'warning', 'The Search Console sync failed', case when coalesce((p ->> 'reconnect')::boolean, false) then 'Google no longer accepts the connection. Connect it again in Admin > SEO.' else 'It is tried again within the hour. The reason is on Admin > SEO.' end, 'admin', '/admin/seo')
    on conflict (code) where cleared_at is null do nothing;
    return;
  end if;
  v_start := (p ->> 'window_start')::date; v_end := (p ->> 'window_end')::date;
  delete from app.gsc_page_queries; delete from app.gsc_page_totals;
  insert into app.gsc_page_totals (path, clicks, impressions, ctr, position, window_start, window_end)
  select x ->> 'path', (x ->> 'clicks')::integer, (x ->> 'impressions')::integer, (x ->> 'ctr')::numeric, (x ->> 'position')::numeric, v_start, v_end
    from jsonb_array_elements(coalesce(p -> 'pages', '[]')) x where x ->> 'path' ~ '^/[^ ]*$' and length(x ->> 'path') <= 500 on conflict (path) do nothing;
  insert into app.gsc_page_queries (page, query, clicks, impressions, ctr, position, window_start, window_end)
  select x ->> 'path', left(x ->> 'query', 300), (x ->> 'clicks')::integer, (x ->> 'impressions')::integer, (x ->> 'ctr')::numeric, (x ->> 'position')::numeric, v_start, v_end
    from jsonb_array_elements(coalesce(p -> 'rows', '[]')) x where x ->> 'path' ~ '^/[^ ]*$' and length(x ->> 'path') <= 500 and length(x ->> 'query') between 1 and 300 on conflict (page, query) do nothing;
  insert into app.gsc_url_inspection (path, state, bucket, sitemap, last_crawl, inspected_at)
  select x ->> 'path', left(x ->> 'state', 200), case when x ->> 'bucket' in ('indexed', 'crawled', 'discovered', 'unknown', 'other') then x ->> 'bucket' else 'other' end, x ->> 'sitemap', (x ->> 'last_crawl')::timestamptz, now()
    from jsonb_array_elements(coalesce(p -> 'inspected', '[]')) x where x ->> 'path' ~ '^/[^ ]*$'
  on conflict (path) do update set state = excluded.state, bucket = excluded.bucket, sitemap = excluded.sitemap, last_crawl = excluded.last_crawl, inspected_at = now();
  -- pages worth writing again: at most the day's setting, never one already waiting
  insert into app.gsc_rewrite_queue (ref, path, reason, clicks, impressions, ctr, position, queries, queued_day)
  select x ->> 'path', x ->> 'path', x ->> 'reason', (x ->> 'clicks')::integer, (x ->> 'impressions')::integer, (x ->> 'ctr')::numeric, (x ->> 'position')::numeric, coalesce(x -> 'queries', '[]'), current_date
    from jsonb_array_elements(coalesce(p -> 'candidates', '[]')) with ordinality c(x, ord)
   where x ->> 'reason' in ('position', 'low_ctr') and x ->> 'path' in (select app.seo_paths())
     and not exists (select 1 from app.gsc_rewrite_queue q where q.ref = x ->> 'path' and (q.status = 'queued' or q.queued_at > now() - interval '28 days'))
   order by ord limit greatest(app.setting_int('seo.gsc_rewrite_per_day', 5) - (select count(*)::integer from app.gsc_rewrite_queue where queued_day = current_date), 0);
  get diagnostics v_n = row_count;
  update app.gsc_link set status = 'connected', property = left(p ->> 'property', 300), last_sync_at = now(), last_sync_day = current_date, last_error = nullif(left(p ->> 'warning', 300), ''), last_error_at = case when p ->> 'warning' is not null then now() end,
    window_start = v_start, window_end = v_end, clicks = coalesce((p #>> '{totals,clicks}')::bigint, 0), impressions = coalesce((p #>> '{totals,impressions}')::bigint, 0),
    ctr = (p #>> '{totals,ctr}')::numeric, position = (p #>> '{totals,position}')::numeric,
    sitemap_path = p #>> '{sitemap,path}', sitemap_at = case when (p #>> '{sitemap,ok}')::boolean then now() else sitemap_at end, sitemap_error = p #>> '{sitemap,error}',
    inspected_last = jsonb_array_length(coalesce(p -> 'inspected', '[]')), updated_at = now();
  insert into app.gsc_run (ok, pages, inspected, note) values (true, jsonb_array_length(coalesce(p -> 'pages', '[]')), jsonb_array_length(coalesce(p -> 'inspected', '[]')), case when v_n > 0 then v_n || ' queued for a rewrite' end);
  update app.site_alert set cleared_at = now() where code = 'gsc_error' and cleared_at is null;
  delete from app.gsc_run where at < now() - interval '90 days';
end $$;

create function app.admin_seo(p jsonb) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object(
    'link', (select to_jsonb(g) - 'id' from app.gsc_link g),
    'pages', (select coalesce(jsonb_agg(to_jsonb(t) order by t.impressions desc, t.path), '[]') from (select path, clicks, impressions, ctr, position from app.gsc_page_totals order by impressions desc, path limit 50) t),
    'queries', (select coalesce(jsonb_agg(to_jsonb(q) order by q.impressions desc, q.query), '[]') from (select query, sum(clicks) as clicks, sum(impressions) as impressions from app.gsc_page_queries group by query order by sum(impressions) desc, query limit 30) q),
    'striking', (select coalesce(jsonb_agg(to_jsonb(q) order by q.queued_at desc), '[]') from (select id, path, reason, impressions, position, ctr, queries, status, queued_at from app.gsc_rewrite_queue where status = 'queued' order by queued_at desc limit 50) q),
    'coverage', (select coalesce(jsonb_object_agg(bucket, n), '{}') from (select bucket, count(*) n from app.gsc_url_inspection where path in (select app.seo_paths()) group by bucket) b),
    'wanted', (select count(*) from app.seo_paths()),
    'not_indexed', (select coalesce(jsonb_agg(jsonb_build_object('path', path, 'state', state, 'inspected_at', inspected_at) order by inspected_at desc), '[]') from (select * from app.gsc_url_inspection where bucket <> 'indexed' and path in (select app.seo_paths()) order by inspected_at desc limit 50) i),
    'runs', (select coalesce(jsonb_agg(to_jsonb(r) order by r.at desc), '[]') from (select at, ok, pages, inspected, note from app.gsc_run order by at desc limit 10) r),
    'indexnow', jsonb_build_object('key_set', coalesce(app.setting_text('seo.indexnow_key'), '') <> '', 'waiting', (select count(*) from app.indexnow_queue where sent_at is null and attempts < 5),
      'sent', (select count(*) from app.indexnow_queue where sent_at is not null), 'failed', (select count(*) from app.indexnow_queue where sent_at is null and attempts >= 5), 'last_sent', (select max(sent_at) from app.indexnow_queue)),
    'scope', app.setting_text('seo.search_scope')) $$;
create function app.admin_rewrite_done(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
begin
  if p ->> 'status' not in ('written', 'dropped') then raise exception 'Pick written or dropped.'; end if;
  update app.gsc_rewrite_queue set status = p ->> 'status', done_at = now() where id = (p ->> 'id')::bigint and status = 'queued';
  if not found then raise exception 'That page is no longer waiting.'; end if;
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- the door: the new names
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure,
  $o$else raise exception 'That action is not available.' using errcode = '42883';$o$,
  $n$when 'staff_read:alert_prefs' then return app.alert_prefs_get(p);
    when 'staff_do:alert_prefs_save' then return app.alert_prefs_save(p);
    when 'staff_read:phone_notes' then return app.phone_notes(p);
    when 'staff_do:phone_note' then return app.phone_note_add(p);
    when 'staff_read:lead_text_target' then return app.lead_text_target(p);
    when 'staff_do:lead_text_sent' then return app.lead_text_sent(p);
    when 'staff_read:visitors_map' then return app.visitors_map(p);
    when 'admin_read:redirects' then return app.admin_redirects(p);
    when 'admin_do:redirect_save' then return app.admin_redirect_save(p);
    when 'admin_do:redirect_delete' then return app.admin_redirect_delete(p);
    when 'admin_read:alert_rules' then return app.admin_alert_rules(p);
    when 'admin_do:alert_rule_save' then return app.admin_alert_rule_save(p);
    when 'admin_read:seo' then return app.admin_seo(p);
    when 'admin_do:gsc_disconnect' then return app.admin_gsc_disconnect(p);
    when 'admin_do:gsc_sync_now' then return app.admin_gsc_sync_now(p);
    when 'admin_do:rewrite_done' then return app.admin_rewrite_done(p);
    else raise exception 'That action is not available.' using errcode = '42883';$n$);

-- Grants: nothing for browser roles; the server role gets exactly the new server functions (pinned in db/tests/02_security.sql).
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'app' and p.proname in ('comms_line_set', 'admin_redirects', 'admin_redirect_save', 'admin_redirect_delete', 'quiet_now', 'alert_raise', 'alert_prefs_get', 'alert_prefs_save',
              'admin_alert_rules', 'admin_alert_rule_save', 'draft_save', 'draft_read', 'phone_notes', 'phone_note_add', 'lead_text_target', 'lead_text_sent', 'visitors_map', 'seo_paths', 'gsc_connect',
              'admin_gsc_disconnect', 'admin_gsc_sync_now', 'gsc_begin', 'gsc_finish', 'admin_seo', 'admin_rewrite_done') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
  end loop;
end $$;
grant execute on function app.comms_line_set(text), app.draft_save(jsonb, text, text), app.draft_read(text), app.gsc_connect(uuid, text, text), app.gsc_begin(), app.gsc_finish(jsonb) to service_role;

update app.schema_marker set version = 14, applied_at = now();
