-- 0083 REQ-115, REQ-041: personal pages. A person in Sales (or an Admin) publishes one public page about themselves at /p/<handle>:
-- name, headline, photo, a few lines, the services they offer and the enquiry form. An enquiry from it is theirs at once.
-- From kit 0.52.0 sql/personal-page.sql.tmpl and the part of sql/plans.sql.tmpl it needs (docs/changes/0083_personal_pages.md has the list
-- of what is left out). Nothing here is sold: TokenRocket takes crypto for projects only, so the full page is granted by an Admin.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void
language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

insert into app.setting (key, value, grp, label) values
  ('pages.on', 'true', 'pages', 'Personal pages: on or off for everybody'),
  ('pages.items', '10', 'pages', 'Personal pages: most services on a page'),
  ('pages.blocked_words', '[]', 'pages', 'Personal pages: words that may not be used'),
  ('pages.domain_target', '""', 'pages', 'Personal pages: the name a person''s own domain points to; empty while the server is not ready for it');

-- ---------------------------------------------------------------- the grant (kit plans, without its payments)
create table app.plan_subscription (
  id          uuid primary key default gen_random_uuid(),
  subject     uuid not null references app.staff (id) on delete cascade,
  plan        text not null check (plan = 'full'),
  status      text not null default 'active' check (status in ('active', 'ended')),
  period_end  timestamptz,
  granted_by  uuid references app.staff (id) on delete set null,
  note        text check (length(note) <= 300),
  created_at  timestamptz not null default now(),
  ended_at    timestamptz,
  end_reason  text check (end_reason in ('replaced', 'grant_removed')),
  check ((status = 'ended') = (ended_at is not null))
);
create unique index plan_subscription_live on app.plan_subscription (subject) where status = 'active';
create index plan_subscription_subject on app.plan_subscription (subject, created_at desc);
create index plan_subscription_granted_by on app.plan_subscription (granted_by);

-- The kit's settings hook, read from Admin > Settings. Two plans, no price: the second one is only ever granted.
create function app.plan_config() returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('plans', jsonb_build_array(
      jsonb_build_object('key', 'free', 'features', '[]'::jsonb, 'limits', jsonb_build_object('items', app.setting_int('pages.items', 10))),
      jsonb_build_object('key', 'full', 'features', '["own_domain", "no_badge"]'::jsonb, 'limits', jsonb_build_object('items', null))),
    'page', jsonb_build_object('on', app.setting('pages.on'), 'blocked_words', app.setting('pages.blocked_words'))) $$;
create function app.plan_of(p_subject uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select x from jsonb_array_elements(app.plan_config() -> 'plans') x
   where x ->> 'key' = coalesce((select s.plan from app.plan_subscription s where s.subject = p_subject and s.status = 'active' and (s.period_end is null or s.period_end > now())), 'free') $$;
create function app.plan_allows(p_subject uuid, p_feature text) returns boolean language sql stable security definer set search_path = app, pg_temp as $$
  select app.plan_of(p_subject) -> 'features' ? p_feature $$;
-- null means no limit
create function app.plan_limit(p_subject uuid, p_key text) returns integer language sql stable security definer set search_path = app, pg_temp as $$
  select (app.plan_of(p_subject) -> 'limits' ->> p_key)::integer $$;
create function app.plan_need_admin(p_staff uuid) returns void language plpgsql stable security definer set search_path = app, pg_temp as $$
begin
  if not exists (select 1 from app.staff s where s.id = p_staff and s.active and (s.owner or s.role = 'admin')) then raise exception 'This is for administrators.' using errcode = '42501'; end if;
end $$;
-- p: subject, until (a day, or empty for no end), note
create function app.plan_grant(p_staff uuid, p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_subject uuid := (p ->> 'subject')::uuid; v_until timestamptz; v_id uuid;
begin
  perform app.plan_need_admin(p_staff);
  if v_subject is null or not app.page_subject_ok(v_subject) then raise exception 'Choose an active person in Sales or an Admin.' using errcode = '22023'; end if;
  if nullif(p ->> 'until', '') is not null then v_until := ((p ->> 'until')::date + 1)::timestamp at time zone 'America/Toronto'; end if;
  if v_until <= now() then raise exception 'Choose an end date from today on, or leave it empty.' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('plan:' || v_subject, 0));
  update app.plan_subscription set status = 'ended', ended_at = now(), end_reason = 'replaced' where subject = v_subject and status = 'active';
  insert into app.plan_subscription (subject, plan, period_end, granted_by, note) values (v_subject, 'full', v_until, p_staff, left(nullif(btrim(p ->> 'note'), ''), 300)) returning id into v_id;
  insert into app.audit_log (actor, action, subject, detail) values (p_staff::text, 'plan.grant', v_subject::text, jsonb_build_object('until', v_until));
  perform app.live_bump(array['pages']);
  return jsonb_build_object('ok', true, 'id', v_id, 'until', v_until);
end $$;
create function app.plan_grant_end(p_staff uuid, p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
begin
  perform app.plan_need_admin(p_staff);
  update app.plan_subscription set status = 'ended', ended_at = now(), end_reason = 'grant_removed' where subject = (p ->> 'subject')::uuid and status = 'active';
  if not found then raise exception 'This person does not have the full page.' using errcode = '22023'; end if;
  insert into app.audit_log (actor, action, subject) values (p_staff::text, 'plan.grant_end', p ->> 'subject');
  perform app.live_bump(array['pages']);
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- the page
create table app.personal_page (
  id          uuid primary key default gen_random_uuid(),
  subject     uuid not null unique references app.staff (id) on delete cascade,
  handle      text not null unique check (handle ~ '^[a-z0-9](-?[a-z0-9]){2,29}$'),
  name        text not null check (length(name) between 2 and 60),
  headline    text check (length(headline) <= 100),
  bio         text check (length(bio) <= 800),
  photo_key   text check (photo_key ~ '^[a-z0-9][a-z0-9/_-]{0,180}\.(jpg|jpeg|png|webp)$' and photo_key !~ '//'),
  items       text[] not null default '{}' check (cardinality(items) <= 200),
  status      text not null default 'draft' check (status in ('draft', 'live')),
  taken_down_at     timestamptz,
  taken_down_reason text check (length(taken_down_reason) <= 300),
  custom_domain     text unique check (custom_domain ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$'),
  domain_token      text check (domain_token ~ '^[0-9a-f]{32}$'),
  domain_verified_at timestamptz,
  domain_checked_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check ((custom_domain is null) = (domain_token is null))
);
-- An address that was ever live stays with its person: old visits and printed links never bring a colleague someone else's leads.
create table app.page_handle (handle text primary key, subject uuid not null references app.staff (id) on delete cascade, at timestamptz not null default now());
create index page_handle_subject on app.page_handle (subject);

-- The stored photo a person may show: one the server put in their own folder, pages/<staff id>/.
create function app.page_photo_ok(p_subject uuid, p_key text) returns boolean language sql stable security definer set search_path = app, pg_temp as $$ select starts_with(p_key, 'pages/' || p_subject || '/') $$;
create function app.page_items_ok(p_items text[]) returns boolean language sql stable security definer set search_path = app, pg_temp as $$
  select not exists (select 1 from unnest(p_items) i where not exists (select 1 from app.service s where s.slug = i and s.active)) $$;
create function app.page_subject_ok(p_subject uuid) returns boolean language sql stable security definer set search_path = app, pg_temp as $$
  select exists (select 1 from app.staff s where s.id = p_subject and s.active and (s.owner or s.role in ('admin', 'sales'))) $$;
create function app.page_handle_reserved(p_handle text) returns boolean language sql stable security definer set search_path = app, pg_temp as $$
  select p_handle = any (array['about', 'account', 'accounts', 'admin', 'administrator', 'almash', 'api', 'app', 'apps', 'assets', 'auth', 'billing', 'blog', 'book', 'booking', 'bookings', 'careers', 'cdn', 'checkout', 'contact', 'dashboard',
      'dev', 'edit', 'email', 'faq', 'finance', 'ftp', 'guide', 'guides', 'help', 'home', 'hub', 'info', 'internal', 'invoice', 'legal', 'login', 'logout', 'mail', 'me', 'my', 'new', 'news', 'null', 'official', 'owner', 'owners', 'page', 'pages',
      'partner', 'partners', 'pay', 'payment', 'payments', 'portal', 'press', 'privacy', 'root', 'sales', 'search', 'secure', 'security', 'settings', 'shop', 'sign-in', 'sign-up', 'signin', 'signup', 'site', 'smtp', 'sso', 'staff', 'staging',
      'static', 'status', 'store', 'stores', 'support', 'system', 'team', 'terms', 'test', 'tokenrocket', 'undefined', 'webmaster', 'www']) $$;
-- Plain text: trimmed, control characters out, runs of blank lines closed; anything that looks like markup is refused.
create function app.page_text(p text, p_label text, p_max integer) returns text language plpgsql stable security definer set search_path = app, pg_temp as $$
declare v text := nullif(btrim(regexp_replace(regexp_replace(replace(coalesce(p, ''), E'\r', ''), '[\x01-\x09\x0B-\x1F\x7F]', ' ', 'g'), E'\n{3,}', E'\n\n', 'g')), ''); w text;
begin
  if v ~ '[<>]' then raise exception '%: write plain text, without < or >.', p_label using errcode = 'P0001'; end if;
  if length(v) > p_max then raise exception '%: at most % letters. You have %.', p_label, p_max, length(v) using errcode = 'P0001'; end if;
  for w in select jsonb_array_elements_text(coalesce(app.plan_config() #> '{page,blocked_words}', '[]'::jsonb)) loop
    if w <> '' and position(regexp_replace(lower(w), '[^a-z0-9]', '', 'g') in regexp_replace(lower(coalesce(v, '')), '[^a-z0-9]', '', 'g')) > 0 then raise exception '%: the name % cannot be used here.', p_label, w using errcode = 'P0001'; end if;
  end loop;
  return v;
end $$;
create function app.page_is_live(g app.personal_page) returns boolean language sql stable security definer set search_path = app, pg_temp as $$
  select coalesce(g.status = 'live' and g.taken_down_at is null and coalesce((app.plan_config() #>> '{page,on}')::boolean, true) and app.page_subject_ok(g.subject), false) $$;
create function app.page_domain_live(g app.personal_page) returns boolean language sql stable security definer set search_path = app, pg_temp as $$
  select coalesce(g.custom_domain is not null and g.domain_verified_at is not null and app.page_is_live(g) and app.plan_allows(g.subject, 'own_domain'), false) $$;

-- The editor. The door has checked who is asking; p: handle, name, headline, bio, items, and photo_key only when a new photo was stored.
create function app.page_get(p_subject uuid) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('on', coalesce((app.plan_config() #>> '{page,on}')::boolean, true), 'item_limit', app.plan_limit(p_subject, 'items'), 'own_domain', app.plan_allows(p_subject, 'own_domain') and app.setting_text('pages.domain_target') <> '', 'domain_target', app.setting_text('pages.domain_target'),
    'badge', not app.plan_allows(p_subject, 'no_badge'),
    'page', (select jsonb_build_object('handle', g.handle, 'name', g.name, 'headline', g.headline, 'bio', g.bio, 'photo_key', g.photo_key, 'items', to_jsonb(g.items), 'status', g.status, 'live', app.page_is_live(g),
        'taken_down', g.taken_down_at is not null, 'taken_down_reason', g.taken_down_reason, 'domain', case when g.custom_domain is not null then jsonb_build_object('name', g.custom_domain, 'token', g.domain_token,
          'verified', g.domain_verified_at is not null, 'checked_at', g.domain_checked_at, 'live', app.page_domain_live(g)) end) from app.personal_page g where g.subject = p_subject)) $$;
create function app.page_save(p_subject uuid, p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare g app.personal_page; v_handle text := lower(btrim(coalesce(p ->> 'handle', ''))); v_name text; v_items text[]; v_limit integer := app.plan_limit(p_subject, 'items');
begin
  if not coalesce((app.plan_config() #>> '{page,on}')::boolean, true) then raise exception 'Personal pages are switched off right now.' using errcode = 'P0001'; end if;
  select * into g from app.personal_page where subject = p_subject for update;
  if not app.page_subject_ok(p_subject) then raise exception 'Personal pages are for Sales and administrators.' using errcode = '42501'; end if;
  if v_handle !~ '^[a-z0-9](-?[a-z0-9]){2,29}$' then raise exception 'Choose an address of 3 to 30 small letters, numbers and single dashes, like jordan-lee.' using errcode = 'P0001'; end if;
  if v_handle is distinct from g.handle then
    if app.page_handle_reserved(v_handle) or exists (select 1 from app.personal_page where handle = v_handle) or exists (select 1 from app.page_handle where handle = v_handle and subject <> p_subject) then raise exception 'That address is taken. Choose another.' using errcode = 'P0001'; end if;
    if g.status = 'live' then raise exception 'Unpublish the page before you change its address: people use the old one.' using errcode = 'P0001'; end if;
    perform app.page_text(replace(v_handle, '-', ' '), 'Address', 60);
  end if;
  v_name := app.page_text(p ->> 'name', 'Name', 60);
  if length(coalesce(v_name, '')) < 2 then raise exception 'Write the name people know you by.' using errcode = 'P0001'; end if;
  select coalesce(array_agg(i order by n), '{}') into v_items from (select i, min(n) as n from jsonb_array_elements_text(coalesce(p -> 'items', '[]'::jsonb)) with ordinality as t(i, n) where btrim(i) <> '' group by i) q;
  if cardinality(v_items) > coalesce(v_limit, 200) then raise exception 'Choose at most % services for your page.', coalesce(v_limit, 200) using errcode = 'P0001'; end if;
  if exists (select 1 from unnest(v_items) i where length(i) > 120) or not app.page_items_ok(v_items) then raise exception 'Choose the services from the list.' using errcode = 'P0001'; end if;
  if not app.page_photo_ok(p_subject, p ->> 'photo_key') then raise exception 'Upload the photo again as a JPG or PNG.' using errcode = 'P0001'; end if;
  insert into app.personal_page as t (subject, handle, name, headline, bio, photo_key, items)
  values (p_subject, v_handle, v_name, app.page_text(p ->> 'headline', 'Headline', 100), app.page_text(p ->> 'bio', 'About', 800), case when p ? 'photo_key' then p ->> 'photo_key' else g.photo_key end, v_items)
  on conflict (subject) do update set handle = excluded.handle, name = excluded.name, headline = excluded.headline, bio = excluded.bio, photo_key = excluded.photo_key, items = excluded.items, updated_at = now();
  perform app.live_bump(array['pages']);
  return app.page_get(p_subject);
exception
  when unique_violation then raise exception 'That address is taken. Choose another.' using errcode = 'P0001';
  when check_violation then raise exception 'Upload the photo again as a JPG or PNG.' using errcode = 'P0001';
end $$;
-- Only the photo: p ->> 'photo_key' is the stored file, null takes the photo away (which always works).
create function app.page_photo(p_subject uuid, p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
begin
  if not app.page_photo_ok(p_subject, p ->> 'photo_key') then raise exception 'Upload the photo again as a JPG or PNG.' using errcode = 'P0001'; end if;
  update app.personal_page set photo_key = p ->> 'photo_key', updated_at = now() where subject = p_subject;
  if not found then raise exception 'Save your page first.' using errcode = 'P0001'; end if;
  perform app.live_bump(array['pages']);
  return app.page_get(p_subject);
end $$;
create function app.page_publish(p_subject uuid, p_live boolean) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare g app.personal_page;
begin
  select * into g from app.personal_page where subject = p_subject for update;
  if g.id is null then raise exception 'Save your page first.' using errcode = 'P0001'; end if;
  if p_live and g.taken_down_at is not null then raise exception 'Your page was taken down: %', coalesce(g.taken_down_reason, 'write to us and we will look at it.') using errcode = 'P0001'; end if;
  if p_live and not app.page_subject_ok(p_subject) then raise exception 'Personal pages are for Sales and administrators.' using errcode = '42501'; end if;
  if p_live then insert into app.page_handle (handle, subject) values (g.handle, p_subject) on conflict (handle) do nothing; end if;
  update app.personal_page set status = case when p_live then 'live' else 'draft' end, updated_at = now() where id = g.id;
  perform app.live_bump(array['pages']);
  return app.page_get(p_subject);
end $$;

-- Admin. p: handle or subject, on (true takes it down, false lifts it), reason
create function app.page_takedown(p_staff uuid, p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_on boolean := coalesce((p ->> 'on')::boolean, true); g app.personal_page;
begin
  perform app.plan_need_admin(p_staff);
  if v_on and length(btrim(coalesce(p ->> 'reason', ''))) < 3 then raise exception 'Write the reason: the person sees it.' using errcode = '22023'; end if;
  update app.personal_page set taken_down_at = case when v_on then now() end, taken_down_reason = case when v_on then left(btrim(p ->> 'reason'), 300) end, status = 'draft', updated_at = now() where handle = p ->> 'handle' or subject = (p ->> 'subject')::uuid returning * into g;
  if g.id is null then raise exception 'That page was not found.' using errcode = '22023'; end if;
  insert into app.audit_log (actor, action, subject, detail) values (p_staff::text, case when v_on then 'page.takedown' else 'page.lift' end, g.subject::text, jsonb_build_object('handle', g.handle, 'reason', g.taken_down_reason));
  perform app.live_bump(array['pages']);
  return jsonb_build_object('ok', true);
end $$;
create function app.page_list() returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_object('subject', q.subject, 'handle', q.handle, 'name', q.name, 'staff', s.name, 'live', app.page_is_live(q), 'taken_down', q.taken_down_at is not null, 'reason', q.taken_down_reason,
      'domain', q.custom_domain, 'domain_live', app.page_domain_live(q), 'full', app.plan_of(q.subject) ->> 'key' = 'full', 'until', u.period_end, 'leads', (select count(*) from app.lead l where l.source in (select 'page:' || h.handle from app.page_handle h where h.subject = q.subject)), 'updated_at', q.updated_at) order by q.created_at desc), '[]'::jsonb))
    from app.personal_page q join app.staff s on s.id = q.subject left join app.plan_subscription u on u.subject = q.subject and u.status = 'active' $$;

-- The live page of a handle, or of a host that is somebody's own domain. Null: answer 404.
create function app.page_public(p jsonb) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('handle', g.handle, 'kind', 'staff', 'name', g.name, 'headline', g.headline, 'bio', g.bio, 'photo_key', g.photo_key, 'items', to_jsonb(g.items[1:coalesce(app.plan_limit(g.subject, 'items'), 200)]),
      'badge', not app.plan_allows(g.subject, 'no_badge'), 'domain', case when app.page_domain_live(g) then g.custom_domain end, 'updated_at', g.updated_at)
    from app.personal_page g
   where app.page_is_live(g) and (g.handle = lower(p ->> 'handle') or (g.custom_domain = lower(p ->> 'host') and app.page_domain_live(g))) limit 1 $$;
-- The server's question before it gets a certificate for a name (/internal/tls-allowed).
create function app.page_host_allowed(p_host text) returns boolean language sql stable security definer set search_path = app, pg_temp as $$
  select exists (select 1 from app.personal_page g where g.custom_domain = lower(p_host) and app.page_domain_live(g)) $$;
-- Whose page this is, or null once the page is off.
create function app.page_ref(p_handle text) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('subject', g.subject, 'handle', g.handle) from app.personal_page g where g.handle = lower(p_handle) and app.page_is_live(g) $$;
-- The live pages for the site's own lists: the team block on /about, the sitemap, the search and llms.txt.
create function app.page_team() returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('handle', g.handle, 'name', g.name, 'headline', g.headline, 'photo', regexp_replace(g.photo_key, '^.*/', ''), 'updated_at', g.updated_at) order by g.name, g.handle), '[]'::jsonb)
    from app.personal_page g where app.page_is_live(g) $$;
select pg_temp.patch_fn('app.site_public()'::regprocedure, $o$    'reviews', app.reviews_public(),$o$, $n$    'reviews', app.reviews_public(),
    'team', app.page_team(),$n$);

-- ---------------------------------------------------------------- the page's enquiries: the site's own capture, given to the person
-- The lead, its enquiry and its to-do go to the page's person. No claim clock runs (claimed_at stays empty): a lead from a personal
-- page never goes back to the open pool by itself. A lead a colleague already has stays with the colleague.
create function app.page_lead_own(p_lead uuid, p_owner uuid) returns void language plpgsql security definer set search_path = app, pg_temp as $$
begin
  update app.lead set owner_id = p_owner, updated_at = now() where id = p_lead and owner_id is null;
  if not found then return; end if;
  update app.enquiry set assignee_id = p_owner, updated_at = now() where lead_id = p_lead and assignee_id is null;
  update app.todo set assignee_id = p_owner where subject = 'lead_reply:' || p_lead and done_at is null;
end $$;
-- The person left before the first answer: the lead goes to the pool, so nobody waits for someone who is gone.
select pg_temp.patch_fn('app.tick_minute()'::regprocedure, $o$and claimed_at <= now() - make_interval(mins => app.setting_int('leads.claim_minutes', 60)) loop$o$,
  $n$and (claimed_at <= now() - make_interval(mins => app.setting_int('leads.claim_minutes', 60))
                 or not exists (select 1 from app.staff who where who.id = app.lead.owner_id and who.active)) loop$n$);
-- p ->> 'page' is set by the server only: the page whose form was sent, or the page that sent this visitor (the cookie ak_page).
select pg_temp.patch_fn('app.capture_enquiry(jsonb, text, text)'::regprocedure, $o$  v_country text := upper($o$, $n$  v_page jsonb := app.page_ref(p ->> 'page');
  v_country text := upper($n$);
select pg_temp.patch_fn('app.capture_enquiry(jsonb, text, text)'::regprocedure, $o$in ('contact', 'service', 'home')$o$, $n$in ('contact', 'service', 'home', 'page')$n$);
select pg_temp.patch_fn('app.capture_enquiry(jsonb, text, text)'::regprocedure, $o$where id = v_enq and plan is null; end if;$o$, $n$where id = v_enq and plan is null; end if;
    if v_page is not null then perform app.page_lead_own(v_lead, (v_page ->> 'subject')::uuid); end if;$n$);
select pg_temp.patch_fn('app.capture_enquiry(jsonb, text, text)'::regprocedure, $o$v_message, 'website', left($o$, $n$v_message, coalesce('page:' || (v_page ->> 'handle'), 'website'), left($n$);
select pg_temp.patch_fn('app.capture_enquiry(jsonb, text, text)'::regprocedure, $o$app.setting('email.staff_notify')) a loop$o$, $n$app.setting('email.staff_notify')) a
                union select lower(s.email) from app.staff s where s.id = (v_page ->> 'subject')::uuid loop$n$);
select pg_temp.patch_fn('app.capture_enquiry(jsonb, text, text)'::regprocedure, $o$  perform app.alert_raise('lead_new', 'New enquiry ' || v_number, 'From the ' || v_form || ' form. Claim it in Leads.', '/staff/leads/' || v_lead);$o$,
  $n$  if v_page is not null then perform app.page_lead_own(v_lead, (v_page ->> 'subject')::uuid); end if;
  perform app.alert_raise('lead_new', 'New enquiry ' || v_number, case when v_page is null then 'From the ' || v_form || ' form. Claim it in Leads.' else 'It came through your page, so the lead is yours.' end,
                          '/staff/leads/' || v_lead, (v_page ->> 'subject')::uuid);$n$);
-- The form on a page. The page must be live; its own limits come first, then everything the enquiry form checks (email, countries, consent).
create function app.page_lead(p jsonb, p_rate_key text, p_country text default null) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v jsonb := app.page_ref(p ->> 'page');
begin
  if v is null then return jsonb_build_object('ok', false, 'code', 'gone', 'message', 'This page is not taking messages right now. Use our contact page instead.'); end if;
  if p_rate_key is null or not app.rate_limit('page_lead:' || p_rate_key, 5, interval '1 hour') or not app.rate_limit('page_lead_all:' || (v ->> 'subject'), 100, interval '1 hour') then
    return jsonb_build_object('ok', false, 'code', 'rate', 'message', 'That is a lot of messages in a short time. Try again in an hour.'); end if;
  return app.capture_enquiry(p || '{"form": "page"}', p_rate_key, p_country);
end $$;

-- ---------------------------------------------------------------- the own domain (granted): written, proven by a TXT record, served while granted
create function app.page_domain_set(p_subject uuid, p_domain text) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare g app.personal_page; v text := nullif(regexp_replace(regexp_replace(lower(btrim(coalesce(p_domain, ''))), '^https?://', ''), '[/:?#].*$', ''), '');
begin
  select * into g from app.personal_page where subject = p_subject for update;
  if g.id is null then raise exception 'Save your page first.' using errcode = 'P0001'; end if;
  if v is not null and not (app.page_get(p_subject) ->> 'own_domain')::boolean then raise exception 'Ask an Admin to switch on your own web address.' using errcode = 'P0001'; end if;
  if v is not null and v !~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$' then raise exception 'Write your domain like www.example.com.' using errcode = 'P0001'; end if;
  if v is not null then perform app.page_text(v, 'Domain', 253); end if;
  if v is distinct from g.custom_domain then
    -- a name nobody has proven holds nobody up: whoever can add the DNS record gets it
    update app.personal_page set custom_domain = null, domain_token = null where custom_domain = v and domain_verified_at is null and id <> g.id;
    update app.personal_page set custom_domain = v, domain_token = case when v is not null then replace(gen_random_uuid()::text, '-', '') end, domain_verified_at = null, domain_checked_at = null, updated_at = now() where id = g.id;
    perform app.live_bump(array['pages']);
  end if;
  return app.page_get(p_subject);
exception when unique_violation then raise exception 'That domain is used by another page.' using errcode = 'P0001';
end $$;
-- The tick: domains to look up. TXT _page-verify.<domain> holds the token. A proven domain is looked at again each day: a lapsed one stops.
create function app.page_domains_due() returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'domain', q.custom_domain, 'token', q.domain_token)), '[]'::jsonb)
    from (select * from app.personal_page where custom_domain is not null and (domain_checked_at is null or domain_checked_at < now() - case when domain_verified_at is null then interval '5 minutes' else interval '1 day' end)
          order by domain_checked_at nulls first limit 20) q $$;
-- p: id, domain, found (true, false; null: the lookup itself failed, nothing changes but the time)
create function app.page_domain_result(p jsonb) returns void language plpgsql security definer set search_path = app, pg_temp as $$
begin
  update app.personal_page set domain_checked_at = now(), domain_verified_at = case (p ->> 'found')::boolean when true then coalesce(domain_verified_at, now()) when false then null else domain_verified_at end
   where id = (p ->> 'id')::uuid and custom_domain = p ->> 'domain';
  perform app.live_bump(array['pages']);
end $$;

-- ---------------------------------------------------------------- the door and the grants
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$    when 'admin_read:clients' then return app.admin_clients(p);$o$,
  $n$    when 'staff_read:my_page' then perform app.need_role('admin', 'sales'); return app.page_get(p_staff);
    when 'staff_do:page_save' then return app.page_save(p_staff, p);
    when 'staff_do:page_photo' then perform app.need_role('admin', 'sales'); return app.page_photo(p_staff, p);
    when 'staff_do:page_publish' then return app.page_publish(p_staff, coalesce(p ->> 'live', '') = 'on');
    when 'staff_do:page_domain' then return app.page_domain_set(p_staff, p ->> 'domain');
    when 'admin_read:pages' then return app.page_list();
    when 'admin_do:page_takedown' then return app.page_takedown(p_staff, p);
    when 'admin_do:plan_grant' then return app.plan_grant(p_staff, p);
    when 'admin_do:plan_grant_end' then return app.plan_grant_end(p_staff, p);
    when 'admin_read:clients' then return app.admin_clients(p);$n$);
alter table app.personal_page enable row level security;
alter table app.page_handle enable row level security;
alter table app.plan_subscription enable row level security;
revoke all on app.personal_page, app.page_handle, app.plan_subscription from public, anon, authenticated, service_role;
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, p.proname in ('page_public', 'page_host_allowed', 'page_lead', 'page_domains_due', 'page_domain_result') as open from pg_proc p where p.pronamespace = 'app'::regnamespace
           and (p.proname ~ '^page_' or p.proname in ('plan_config', 'plan_of', 'plan_allows', 'plan_limit', 'plan_need_admin', 'plan_grant', 'plan_grant_end')) loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
    if f.open then execute format('grant execute on function %s to service_role', f.sig); end if;
  end loop;
end $$;

-- the privacy policy names the page cookie; earlier versions stay on record
insert into app.legal_text (code, version, title, published_at, body)
select code, version + 1, title, now(),
       replace(body, 'It is not used for tracking or advertising, and you can clear it in your browser at any time.',
         'If you open the personal page of someone on our team, we set one first-party cookie, ak_page, for 30 days. It holds only the address of that page, so that a later enquiry from you reaches the same person. Neither cookie is used for tracking or advertising, and you can clear them in your browser at any time.')
  from app.legal_text where code = 'privacy' and version = (select max(version) from app.legal_text where code = 'privacy');

update app.schema_marker set version = 83, applied_at = now();
