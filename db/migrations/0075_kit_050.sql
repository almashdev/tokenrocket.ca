-- 0075 almash REQ-112, REQ-103: what the shared kit 0.50.0 brings to this business, in one step with the kit bump.
--   1. Staff email a lead from the site (kit lead-email).
--   2. Alerts about one person carry the same marks (kit alert-who), and a visitor alert names its visitor in the address.
--   3. The customer lookup of the hub sends the client's company.
--   4. A chat that waits for a person still answers what the site knows (kit chat-waiting).
--   5. A new academy section does not lock staff who had finished (kit learn-new-section).
-- The site reaches tables through functions only, so no table is opened to the server role.
-- Tests: db/tests/98_kit_050.sql, db/tests/98_lead_email.sql.
create or replace function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

-- 1. email a lead: what is this brand's own
create function app.lead_email_to(p_staff uuid, p_id text) returns text
language plpgsql stable security definer set search_path = app, pg_temp as $$
declare l app.lead;
begin
  select * into l from app.lead where id = p_id::uuid;
  if l.id is null or not app.lead_seen(l.owner_id) then raise exception 'That lead was not found.' using errcode = 'P0001'; end if;
  -- the address shows in full only once the lead is held, so an email needs the claim too
  if l.owner_id is distinct from p_staff and app.my_role() <> 'admin' then raise exception 'Claim this lead before you email it.' using errcode = 'P0001'; end if;
  return l.email;
end $$;
create function app.lead_email_put(p_to text, p_subject text, p_html text, p_text text) returns void
language sql security definer set search_path = app, pg_temp as $$
  insert into app.notification_outbox (to_address, subject, html, body_text, category, reply_to) values (p_to, p_subject, p_html, p_text, 'transactional', nullif(app.setting_text('contact.desk_email'), '')) $$;
create function app.lead_email_done(p_staff uuid, p_id text, p_subject text, p_body text) returns void
language plpgsql security definer set search_path = app, pg_temp as $$
begin
  insert into app.lead_note (lead_id, author, body) values (p_id::uuid, p_staff, left('Emailed: ' || p_subject || E'\n\n' || p_body, 2000));
  update app.lead set status = case when status = 'new' then 'contacted' else status end, first_reply_at = coalesce(first_reply_at, now()), last_contact_at = now(), updated_at = now() where id = p_id::uuid;
  perform app.todo_done('lead_reply:' || p_id); perform app.todo_done('lead_unassigned:' || p_id);
  perform app.note_activity('lead_email', 'Emailed a lead: ' || left(p_subject, 120), '/staff/leads/' || p_id, p_staff::text, 'lead', p_id);
  perform app.live_bump(array['leads', 'todos', 'activity']);
end $$;
-- the kit's part
create table app.lead_email_sent (
  id        bigint generated always as identity primary key,
  lead_id   text not null check (length(lead_id) between 1 and 80),
  staff_id  uuid references app.staff (id) on delete set null,
  subject   text not null check (length(subject) between 1 and 200),
  body_hash text not null,
  sent_at   timestamptz not null default now()
);
create index lead_email_sent_lead on app.lead_email_sent (lead_id, sent_at desc);
create index lead_email_sent_staff on app.lead_email_sent (staff_id);
alter table app.lead_email_sent enable row level security;
revoke all on app.lead_email_sent from public, anon, authenticated, service_role;

-- p: id (the lead), subject and body as typed, html and text as the server made them from those (kit email, sendLeadEmail)
create function app.lead_email_send(p_staff uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = app, pg_temp as $$
declare
  v_id text := left(btrim(coalesce(p ->> 'id', '')), 80);
  v_subject text := btrim(regexp_replace(coalesce(p ->> 'subject', ''), '\s+', ' ', 'g'));
  v_body text := btrim(replace(coalesce(p ->> 'body', ''), E'\r', ''), E' \n\t');
  v_to text; v_first boolean;
begin
  if p_staff is null then raise exception 'Sign in first.' using errcode = 'P0001'; end if;
  if length(v_subject) not between 1 and 200 then raise exception 'Write a subject of up to 200 characters.' using errcode = 'P0001'; end if;
  if length(v_body) not between 2 and 20000 then raise exception 'Write a message of 2 to 20,000 characters.' using errcode = 'P0001'; end if;
  if coalesce(p ->> 'html', '') = '' or coalesce(p ->> 'text', '') = '' then raise exception 'The email was not made. Try again.' using errcode = 'P0001'; end if;
  v_to := nullif(lower(btrim(app.lead_email_to(p_staff, v_id))), '');
  if v_to is null then raise exception 'This lead left no email address.' using errcode = 'P0001'; end if;
  if not app.email_may_send(v_to, 'transactional') then raise exception 'Email to this address does not arrive. Reach them another way.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('lead_email:' || v_id, 0));
  -- Send tapped twice is one email
  if exists (select 1 from app.lead_email_sent where lead_id = v_id and staff_id = p_staff and body_hash = md5(v_subject || v_body) and sent_at > now() - interval '2 minutes') then
    return jsonb_build_object('ok', true, 'again', true);
  end if;
  if not app.rate_check('lead_email:' || p_staff, 60, '1 hour') then raise exception 'That is a lot of emails in one hour. Wait a little, then send the next one.' using errcode = 'P0001'; end if;
  v_first := not exists (select 1 from app.lead_email_sent where lead_id = v_id);
  insert into app.lead_email_sent (lead_id, staff_id, subject, body_hash) values (v_id, p_staff, v_subject, md5(v_subject || v_body));
  perform app.lead_email_put(v_to, v_subject, p ->> 'html', p ->> 'text');
  perform app.lead_email_done(p_staff, v_id, v_subject, v_body);
  return jsonb_build_object('ok', true, 'first', v_first);
end $$;
revoke all on function app.lead_email_send(uuid, jsonb), app.lead_email_to(uuid, text), app.lead_email_put(text, text, text, text), app.lead_email_done(uuid, text, text, text) from public, anon, authenticated, service_role;
-- the door
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$    when 'staff_do:lead_note' then return app.lead_add_note(p);$o$, $n$    when 'staff_do:lead_note' then return app.lead_add_note(p);
    when 'staff_do:lead_email' then return app.lead_email_send(p_staff, p);$n$);


-- 2. who an alert is about: the person behind the record its address opens
create function app.alert_about(p_url text) returns table (visitor text, email text, phone text)
language sql stable security definer set search_path = app, pg_temp as $$
  select l.visitor, l.email, l.phone from app.lead l where l.id = substring(p_url from '^/staff/leads/([0-9a-f]{8}-[0-9a-f-]{27})')::uuid
  union all select c.visitor_id::text, c.email, c.phone from app.chat_conversation c where c.id = substring(p_url from '^/staff/chat\?c=([0-9a-f]{8}-[0-9a-f-]{27})')::uuid
  union all select l.visitor, coalesce(c.email, l.email), coalesce(c.phone, l.phone) from app.project x left join app.client c on c.id = x.client_id left join app.lead l on l.id = c.lead_id where x.id = substring(p_url from '^/staff/projects/([0-9a-f]{8}-[0-9a-f-]{27})')::uuid
  union all select substring(p_url from '^/staff/visitors\?v=([^&#]+)'), null, null where p_url ~ '^/staff/visitors\?v=.' $$;
create index if not exists lead_visitor on app.lead (visitor);
create function app.alert_who(p_url text) returns text[]
language sql stable security definer set search_path = app, pg_temp as $$
  select array_agg(distinct md5(m.k || m.v)) from app.alert_about(p_url) a
  cross join lateral (values
    -- a browser two people gave their address in (a shared computer) joins nobody
    ('v:', case when (select count(distinct lower(l.email)) from app.lead l where l.visitor = a.visitor) < 2 then nullif(a.visitor, '') end),
    ('e:', nullif(lower(btrim(a.email)), '')),
    ('p:', case when length(regexp_replace(a.phone, '\D', '', 'g')) >= 10 then right(regexp_replace(a.phone, '\D', '', 'g'), 10) end)) m (k, v)
  where m.v is not null $$;
revoke all on function app.alert_who(text), app.alert_about(text) from public, anon, authenticated, service_role;
select pg_temp.patch_fn('app.alerts_list(jsonb)'::regprocedure, $o$select id, code, tier, title, body, url, created_at, read_at from app.alert$o$, $n$select id, code, tier, title, body, url, created_at, read_at, app.alert_who(url) as who from app.alert$n$);
select pg_temp.patch_fn('app.track(jsonb, text, text)'::regprocedure, $o$'/staff/visitors', s.id)$o$, $n$'/staff/visitors?v=' || v_vid::text, s.id)$n$);

-- 3. the client's company
select pg_temp.patch_fn('app.customer_card(app.lead)'::regprocedure,
  $o$'name', l.name, 'since', l.created_at,$o$,
  $n$'name', l.name, 'company', (select nullif(btrim(left(btrim(c.company), 120)), '') from app.client c where c.lead_id = l.id order by c.created_at desc limit 1), 'since', l.created_at,$n$);

-- 4. a waiting chat (kit chat-waiting.sql.tmpl, whole)
create function app.message_is_closing(p_body text) returns boolean
language sql immutable set search_path = pg_catalog as $$
  select lower(regexp_replace(coalesce(p_body, ''), '[^[:alnum:]]+', ' ', 'g')) ~
    '^ *((ok|okay|k|kk|alright|all right|great|perfect|cool|awesome|got it|sounds good|no problem|thanks|thank you|thank u|thx|ty|so much|a lot|very much|will do|bye|have a (good|great|nice) (day|night|one)) *)+$'
$$;
revoke all on function app.message_is_closing(text) from public, anon, authenticated;
grant execute on function app.message_is_closing(text) to service_role;

select pg_temp.patch_fn('app.chat_visitor_message(text, text)'::regprocedure,
  $old$    'name', c.name, 'email', c.email,$old$,
  $new$    'facts_only', c.status = 'waiting' and not exists (select 1 from app.chat_message m where m.conversation_id = c.id and m.sender = 'staff' and m.at > now() - interval '30 minutes'),
    'name', c.name, 'email', c.email,$new$);

select pg_temp.patch_fn('app.chat_ai_reply(text, jsonb)'::regprocedure,
  $old$  if c.status <> 'ai' or$old$,
  $new$  if (c.status <> 'ai' and not (c.status = 'waiting' and coalesce((p ->> 'facts_only')::boolean, false))) or$new$);
select pg_temp.patch_fn('app.chat_ai_reply(text, jsonb)'::regprocedure,
  $old$coalesce(p -> 'meta', '{}'::jsonb)) returning$old$,
  $new$coalesce(p -> 'meta', '{}'::jsonb) || case when c.status = 'waiting' then '{"waiting": true}'::jsonb else '{}'::jsonb end) returning$new$);

-- the newest message that asks something, after the last word of a person
select pg_temp.patch_fn('app.chat_inbox(uuid, jsonb)'::regprocedure,
  $old$c.last_visitor_at is not null and c.last_visitor_at >= coalesce((select max(m.at) from app.chat_message m where m.conversation_id = c.id and m.sender = 'staff'), '-infinity')$old$,
  $new$c.last_visitor_at is not null and exists (select 1 from app.chat_message v where v.conversation_id = c.id and v.sender = 'visitor' and not app.message_is_closing(v.body)
          and v.at >= coalesce((select max(m.at) from app.chat_message m where m.conversation_id = c.id and m.sender = 'staff'), '-infinity'))$new$);

do $$ begin
  if to_regprocedure('app.reply_watch_row()') is not null then
    perform pg_temp.patch_fn('app.reply_watch_row()'::regprocedure,
      $old$or coalesce((r -> 'meta' ->> 'handoff')::boolean, false) then$old$,
      $new$or coalesce((r -> 'meta' ->> 'handoff')::boolean, false) or coalesce((r -> 'meta' ->> 'waiting')::boolean, false) then$new$);
    perform pg_temp.patch_fn('app.reply_watch_row()'::regprocedure,
      $old$  if v_who = any (string_to_array(tg_argv[3], ',')) then$old$,
      $new$  if v_who = any (string_to_array(tg_argv[3], ',')) then
    if app.message_is_closing(r ->> 'body') then return new; end if;$new$);
  end if;
end $$;

-- 5. a new academy section (kit learn-new-section.sql.tmpl, whole)
create table app.academy_excused (
  staff_id   uuid not null references app.staff (id) on delete cascade,
  section_id uuid not null references app.academy_section (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (staff_id, section_id)
);
create index academy_excused_section on app.academy_excused (section_id);
comment on table app.academy_excused is 'Sections added to a path after this person had finished it: the academy gate does not ask for them.';
alter table app.academy_excused enable row level security;
revoke all on app.academy_excused from public, anon, authenticated, service_role;

select pg_temp.patch_fn('app.learn_gate(uuid)'::regprocedure,
  $old$and a.section_id = ps.section_id and a.passed)))$old$,
  $new$and a.section_id = ps.section_id and a.passed)
       and not exists (select 1 from app.academy_excused x where x.staff_id = p_staff and x.section_id = ps.section_id)))$new$);

select pg_temp.patch_fn('app.learn_seed(jsonb)'::regprocedure, $old$v_i integer;$old$, $new$v_i integer; v_done uuid[];$new$);
select pg_temp.patch_fn('app.learn_seed(jsonb)'::regprocedure,
  $old$  delete from app.academy_path where code not in ($old$,
  $new$  -- who has finished, before the paths change
  select coalesce(array_agg(s.id), '{}') into v_done from app.staff s
   where exists (select 1 from app.academy_path p join app.academy_path_section ps on ps.path_code = p.code where s.role = any (p.roles))
     and not exists (select 1 from app.academy_path p join app.academy_path_section ps on ps.path_code = p.code
                      where s.role = any (p.roles)
                        and not exists (select 1 from app.academy_attempt a where a.staff_id = s.id and a.section_id = ps.section_id and a.passed)
                        and not exists (select 1 from app.academy_excused x where x.staff_id = s.id and x.section_id = ps.section_id));
  delete from app.academy_path where code not in ($new$);
select pg_temp.patch_fn('app.learn_seed(jsonb)'::regprocedure,
  $old$  return jsonb_build_object('guides', (select count(*) from app.guide), 'sections',$old$,
  $new$  insert into app.academy_excused (staff_id, section_id)
  select distinct s.id, ps.section_id from app.staff s join app.academy_path p on s.role = any (p.roles) join app.academy_path_section ps on ps.path_code = p.code
   where s.id = any (v_done) and not exists (select 1 from app.academy_attempt a where a.staff_id = s.id and a.section_id = ps.section_id and a.passed)
  on conflict do nothing;
  return jsonb_build_object('guides', (select count(*) from app.guide), 'sections',$new$);

update app.schema_marker set version = 75, applied_at = now();
