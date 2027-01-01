-- 0141 Emails and leads (REQ-150). A person who leaves an email in the chat or takes a game code gets a note at once; a saved
-- enquiry is brought back once; an enquiry is declined or asked for more details by email; a price that waits for an answer is
-- brought back and then closes; a lead nobody takes is told again and a hot one at once; leads gone quiet are written to together.
-- Nothing here moves money, and no switch is turned on.
-- locks-ok: new columns without a rewrite, and the few prices of changes that wait for an answer.

create or replace function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

insert into app.setting (grp, label, key, value, is_public) values
  ('leads', 'Minutes before the alert comes back while nobody takes a new enquiry; each wait is twice the last, 3 times at most (0 sends one only)', 'leads.unassigned_repeat_minutes', '30', false),
  ('leads', 'Days without a word before a lead stands under Gone quiet', 'leads.quiet_days', '4', false),
  ('form', 'Hours before a saved enquiry is brought back once (0 turns it off)', 'form.remind_hours', '24', false),
  ('proposals', 'Days a client has to answer the price of a change', 'proposals.change_valid_days', '14', false),
  ('proposals', 'Days before the price of a change closes when the client gets one reminder', 'proposals.change_reminder_days', '3', false),
  ('game', 'Days before a prize code ends when its owner gets one reminder (0 turns it off)', 'game.remind_days', '3', false),
  ('email', 'Days after a delivered project when the client is asked once about the next one (0 turns it off)', 'email.next_project_days', '60', false)
on conflict (key) do nothing;

insert into app.alert_rule (rule, label, grp, who, tier, topic, enabled, fixed, hint) values
  ('lead_hot', 'A hot lead: act now', 'leads', '{admin,sales}', 'urgent', 'leads', true, false, 'A new enquiry with a hot score, or a lead who is back on the site and very active.'),
  ('lead_answered', 'A lead answered our question', 'leads', '{admin,sales}', 'normal', 'leads', true, false, null)
on conflict (rule) do nothing;

insert into app.notice_topic (code, audience, topic, label, locked, late_minutes) values
  ('scope_change_reminder', 'client', 'payments', 'The price of a change waits for you', true, 1440),
  ('scope_change_expired', 'client', 'payments', 'The price of a change closed', true, 2880)
on conflict (code) do nothing;

-- The client's hours: an email a job sends by itself goes out between 9:00 and 19:00 Toronto time.
create function app._client_hours(p_at timestamptz) returns boolean language sql stable security definer set search_path = app, pg_temp as $$
  select extract(hour from p_at at time zone 'America/Toronto') between 9 and 18 $$;
revoke all on function app._client_hours(timestamptz) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------- an email left in the chat, or for a game code
create function app.chat_received(p_chat uuid, p_email text) returns void language plpgsql security definer set search_path = app, pg_temp as $$
declare v_to text := lower(btrim(coalesce(p_email, '')));
begin
  if v_to !~ '^[^@\s,;<>()]+@[^@\s,;<>()]+\.[^@\s,;<>()]{2,}$' or length(v_to) > 254 or not app.email_may_send(v_to, 'transactional')
     or exists (select 1 from app.staff where lower(email) = v_to) then return; end if;
  -- anyone can type the address of somebody else: one a day to an address, two from a chat, 30 a day in all (game codes too: the day's email limit is for clients), and no words of theirs in it
  if not app.rate_check('chat_received:' || md5(v_to), 1, '1 day') or not app.rate_check('chat_received_chat:' || p_chat, 2, '1 day') or not app.rate_check('typed_address_all', 30, '1 day') then return; end if;
  insert into app.email_job (code, to_address, category, data, dedupe_key)
  values ('chat_received', v_to, 'transactional', jsonb_build_object('number', 'LC-' || (select number from app.chat_conversation where id = p_chat)), 'chat_received|' || p_chat || '|' || md5(v_to)) on conflict (dedupe_key) do nothing;
end $$;
revoke all on function app.chat_received(uuid, text) from public, anon, authenticated, service_role;

select pg_temp.patch_fn('app.chat_contact(text, jsonb)'::regprocedure, '  perform app.live_bump(array[''messages'']);',
  '  if v_email is not null and v_email is distinct from lower(c.email) then perform app.chat_received(c.id, v_email); end if;
  perform app.live_bump(array[''messages'']);');
select pg_temp.patch_fn('app.chat_open(jsonb)'::regprocedure, '    returning * into c;
    if nullif(p ->> ''greeting''', '    returning * into c;
    if c.email is not null then perform app.chat_received(c.id, c.email); end if;
    if nullif(p ->> ''greeting''');

alter table app.game_play add column valid_until timestamptz;
create index game_play_valid_until on app.game_play (valid_until) where valid_until is not null;
select pg_temp.patch_fn('app.game_claim(jsonb, text)'::regprocedure, 'set claimed_at = now(), code = v_code, lead_id = v_lead where id = g.id;',
  'set claimed_at = now(), code = v_code, lead_id = v_lead, valid_until = now() + make_interval(days => v_days) where id = g.id;
  if app.email_may_send(v_email, ''transactional'') and app.rate_check(''typed_address_all'', 30, ''1 day'') then
    insert into app.email_job (code, to_address, category, data, dedupe_key)
    values (''game_code'', v_email, ''transactional'', jsonb_build_object(''prize'', g.prize, ''code'', v_code, ''valid_until'', now() + make_interval(days => v_days)), ''game_code|'' || g.id) on conflict (dedupe_key) do nothing;
  end if;');

-- ---------------------------------------------------------------- a saved enquiry, brought back once
alter table app.enquiry_draft add column reminded_at timestamptz, add column reminder_hash text unique;
select pg_temp.patch_fn('app.draft_read(text)'::regprocedure, 'where token_hash = app.sha(p_token) and', 'where (token_hash = app.sha(p_token) or reminder_hash = app.sha(p_token)) and');

create function app.enquiry_remind(p_at timestamptz default now()) returns integer language plpgsql security definer set search_path = app, pg_temp as $$
declare d record; v_hours integer := app.setting_int('form.remind_hours', 24); v_days integer := app.setting_int('form.draft_days', 14); v_token text; n integer := 0;
begin
  if v_hours <= 0 or not app._client_hours(p_at) then return 0; end if;
  -- the newest draft of each address, and none that waited for days before this was here
  for d in select distinct on (x.email) x.* from app.enquiry_draft x where x.created_at > p_at - interval '31 days' order by x.email, x.created_at desc loop
    if d.reminded_at is not null or d.created_at > p_at - make_interval(hours => v_hours) or d.created_at < p_at - make_interval(hours => v_hours) - interval '3 days'
       or d.created_at + make_interval(days => v_days) < p_at + interval '1 day' then continue; end if;
    begin
      v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
      update app.enquiry_draft set reminded_at = p_at, reminder_hash = app.sha(v_token) where id = d.id and reminded_at is null;
      -- one address is reminded once in 30 days, and nobody who wrote to us since
      if not found or not app.email_may_send(d.email, 'transactional') or app.lead_sent_since(d.email, null, d.created_at)
         or exists (select 1 from app.enquiry_draft o where o.email = d.email and o.id <> d.id and o.reminded_at is not null) then continue; end if;
      insert into app.email_job (code, to_address, category, data, dedupe_key) values ('enquiry_unfinished', d.email, 'transactional',
        jsonb_build_object('name', d.data ->> 'name', 'project_name', d.data ->> 'project_name', 'token', v_token, 'until', d.created_at + make_interval(days => v_days)), 'enquiry_unfinished|' || d.id) on conflict (dedupe_key) do nothing;
      n := n + 1;
    exception when others then raise warning 'enquiry_remind %: %', d.id, sqlerrm; end;
  end loop;
  return n;
end $$;
revoke all on function app.enquiry_remind(timestamptz) from public, anon, authenticated;
grant execute on function app.enquiry_remind(timestamptz) to service_role;

-- Who may write to a lead: the person who holds it, or an Admin. An agent writes through its own list of actions only.
create function app._lead_writer(l app.lead) returns void language plpgsql stable security definer set search_path = app, pg_temp as $$
begin
  if l.id is null or app.my_role() not in ('admin', 'sales') or not app.lead_seen(l.owner_id) then raise exception 'That lead was not found.' using errcode = 'P0001'; end if;
  if app._agent_is(app.me()) then raise exception 'A person does this.' using errcode = '42501'; end if;
  if l.owner_id is distinct from app.me() and app.my_role() <> 'admin' then raise exception 'Claim this lead first.' using errcode = 'P0001'; end if;
  if l.status in ('won', 'lost', 'spam') then raise exception 'This lead is closed.' using errcode = 'P0001'; end if;
  if nullif(btrim(coalesce(l.email, '')), '') is null then raise exception 'This lead left no email address.' using errcode = 'P0001'; end if;
  if not app.email_may_send(l.email, 'transactional') then raise exception 'Email to this address does not arrive. Reach them another way.' using errcode = 'P0001'; end if;
end $$;
revoke all on function app._lead_writer(app.lead) from public, anon, authenticated, service_role;

-- A form left unfinished: a person sends the link to finish it, once. The site itself writes to nobody who did not send a form (privacy policy).
create function app.lead_finish_link(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare l app.lead; v_to text; v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  select * into l from app.lead where id = (p ->> 'id')::uuid for update;
  perform app._lead_writer(l);
  v_to := lower(btrim(l.email));
  if l.source <> 'unfinished_form' then raise exception 'This lead sent us the form already.' using errcode = 'P0001'; end if;
  if app.lead_quiet(v_to, null) then raise exception 'This person asked us not to write.' using errcode = 'P0001'; end if;
  if exists (select 1 from app.email_job where code = 'enquiry_finish' and to_address = v_to) then raise exception 'They got this link already. Write to them yourself in the Email box.' using errcode = 'P0001'; end if;
  insert into app.enquiry_draft (email, data, token_hash, reminded_at) values (v_to, jsonb_strip_nulls(jsonb_build_object('name', l.name, 'email', v_to)), app.sha(v_token), now());
  insert into app.email_job (code, to_address, category, data, dedupe_key) values ('enquiry_finish', v_to, 'transactional',
    jsonb_build_object('token', v_token, 'until', now() + make_interval(days => app.setting_int('form.draft_days', 14))), 'enquiry_finish|' || md5(v_to));
  perform app.lead_email_done(app.me(), l.id::text, 'The link to finish the form', 'Sent from the lead page.');
  return jsonb_build_object('ok', true, 'note', 'Sent. They can finish the form from the link.');
end $$;
revoke all on function app.lead_finish_link(jsonb) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------- declined, and needs more information
create table app.enquiry_link (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  enquiry_id uuid not null references app.enquiry(id) on delete cascade,
  question text check (length(question) <= 1000),
  asked_by uuid references app.staff(id) on delete set null,
  created_at timestamptz not null default now(),
  answered_at timestamptz);
alter table app.enquiry_link enable row level security;
revoke all on app.enquiry_link from public, anon, authenticated, service_role;
create index enquiry_link_enquiry on app.enquiry_link (enquiry_id, created_at desc);
create index enquiry_link_asked_by on app.enquiry_link (asked_by);

select pg_temp.patch_fn('app.my_request(text)'::regprocedure, '''updated_at'', e.updated_at)', '''updated_at'', e.updated_at,
    ''question'', case when e.status in (''new'', ''reviewing'', ''proposal'') then (select k.question from app.enquiry_link k where k.enquiry_id = e.id and k.question is not null and k.answered_at is null order by k.created_at desc limit 1) end)');
select pg_temp.patch_fn('app.my_request(text)'::regprocedure, 'and e.token_hash = app.sha(p_token)',
  'and e.id = coalesce((select x.id from app.enquiry x where x.token_hash = app.sha(p_token)), (select k.enquiry_id from app.enquiry_link k where k.token_hash = app.sha(p_token)))');

create function app.enquiry_answer(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare l app.lead; e app.enquiry; v_do text := p ->> 'do'; v_body text := btrim(replace(coalesce(p ->> 'body', ''), E'\r', ''), E' \n\t'); v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''); v_code text;
begin
  if v_do is null or v_do not in ('ask', 'decline') then raise exception 'Choose what to send.' using errcode = 'P0001'; end if;
  if length(v_body) not between 10 and 1000 then raise exception '%', case v_do when 'ask' then 'Write your question in 10 to 1,000 characters.' else 'Write the reason in 10 to 1,000 characters. They read it.' end using errcode = 'P0001'; end if;
  select * into l from app.lead where id = (p ->> 'id')::uuid for update;
  perform app._lead_writer(l);
  select * into e from app.enquiry where lead_id = l.id and status in ('new', 'reviewing', 'proposal') order by created_at desc limit 1 for update;
  if e.id is null then raise exception 'This lead has no open enquiry.' using errcode = 'P0001'; end if;
  if exists (select 1 from app.proposal where enquiry_id = e.id and status in ('sent', 'accepted')) then raise exception 'A proposal is out on this enquiry. Withdraw it first, or write in the Email box.' using errcode = 'P0001'; end if;
  if v_do = 'ask' and exists (select 1 from app.enquiry_link where enquiry_id = e.id and question = v_body and answered_at is null) then return jsonb_build_object('ok', true, 'again', true, 'note', 'They have this question already.'); end if;
  v_code := case v_do when 'ask' then 'enquiry_needs_info' else 'enquiry_declined' end;
  insert into app.enquiry_link (token_hash, enquiry_id, question, asked_by) values (app.sha(v_token), e.id, case v_do when 'ask' then v_body end, app.me());
  insert into app.email_job (code, to_address, category, data, dedupe_key) values (v_code, lower(btrim(l.email)), 'transactional',
    jsonb_build_object('name', l.name, 'number', e.number, 'project_name', e.project_name, 'words', v_body, 'token', v_token), v_code || '|' || app.sha(v_token));
  if v_do = 'ask' then
    update app.enquiry set status = 'reviewing', updated_at = now() where id = e.id and status = 'new';
    perform app.lead_email_done(app.me(), l.id::text, 'A question about enquiry ' || e.number, v_body);
    return jsonb_build_object('ok', true, 'note', 'Sent. You get an alert when they answer.');
  end if;
  insert into app.lead_note (lead_id, author, body) values (l.id, app.me(), left('Declined by email: ' || v_body, 2000));
  perform app.lead_set_status(jsonb_build_object('id', l.id, 'status', 'lost', 'reason', left('We declined it: ' || v_body, 300)));
  return jsonb_build_object('ok', true, 'note', 'Sent, and the lead is closed.');
end $$;
revoke all on function app.enquiry_answer(jsonb) from public, anon, authenticated, service_role;

create function app.my_request_answer(p_token text, p_body text, p_rate_key text) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare e app.enquiry; l app.lead; v_body text := btrim(replace(coalesce(p_body, ''), E'\r', ''), E' \n\t');
begin
  if p_rate_key is null or not app.rate_check('my_request:' || p_rate_key, 10, '1 hour') then raise exception 'That is a lot of tries in a short time. Wait a little and try again.' using errcode = 'P0001'; end if;
  if coalesce(p_token, '') ~ '^[0-9a-f]{64}$' then
    select * into e from app.enquiry x where x.id = coalesce((select y.id from app.enquiry y where y.token_hash = app.sha(p_token)), (select k.enquiry_id from app.enquiry_link k where k.token_hash = app.sha(p_token))) for update;
  end if;
  if e.id is null then raise exception 'This link does not work. Open it again from the email.' using errcode = 'P0001'; end if;
  if length(v_body) not between 2 and 1900 then raise exception 'Write your answer in up to 1,900 characters.' using errcode = 'P0001'; end if;
  if e.status not in ('new', 'reviewing', 'proposal') then raise exception 'This request is closed. Send us a new enquiry.' using errcode = 'P0001'; end if;
  update app.enquiry_link set answered_at = now() where enquiry_id = e.id and question is not null and answered_at is null;
  if not found then raise exception 'We have your answer already. Thank you.' using errcode = 'P0001'; end if;
  select * into l from app.lead where id = e.lead_id;
  perform app.lead_say(l.id, 'They answered our question: ' || v_body);
  perform app.lead_todo(l.id, 'Read the answer on enquiry ' || e.number);
  -- the person who holds the lead is told; nobody, or an agent, holds it: everybody who takes leads
  perform app.alert_raise('lead_answered', 'Answer on enquiry ' || e.number, 'They answered our question. It is in the notes of the lead.', '/staff/leads/' || l.id,
    (select s.id from app.staff s where s.id = l.owner_id and s.active and s.role in ('admin', 'sales') and not app._agent_is(s.id)));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function app.my_request_answer(text, text, text) from public, anon, authenticated;
grant execute on function app.my_request_answer(text, text, text) to service_role;

-- ---------------------------------------------------------------- leads gone quiet
alter table app.lead add column followed_up_at timestamptz, add column hot_alerted_at timestamptz,
  add column unassigned_last_at timestamptz, add column unassigned_times integer not null default 0;
-- what waits today was told already: it is not told again
update app.lead set unassigned_times = 3 where unassigned_alerted_at is not null and owner_id is null;
create index lead_waiting on app.lead (unassigned_alerted_at) where owner_id is null and status = 'new';

-- The leads this person may write to: we wrote last, days ago, and nothing came back. Once for each lead.
create function app._leads_quiet(p_at timestamptz) returns setof app.lead language sql stable security definer set search_path = app, pg_temp as $$
  select l.* from app.lead l
   where l.status in ('contacted', 'qualified') and l.source <> 'unfinished_form' and l.followed_up_at is null and l.merged_into is null
     and app.my_role() in ('admin', 'sales') and (app.my_role() = 'admin' or l.owner_id = app.me())
     and l.last_contact_at < p_at - make_interval(days => greatest(1, app.setting_int('leads.quiet_days', 4))) and l.created_at > p_at - interval '180 days'
     and (l.follow_up_at is null or l.follow_up_at < p_at)
     and nullif(btrim(l.email), '') is not null and app.email_may_send(l.email, 'transactional') and not app.lead_quiet(l.email, null)
     and not exists (select 1 from app.lead n where lower(n.email) = lower(l.email) and n.id <> l.id and n.created_at > l.last_contact_at)
     and not exists (select 1 from app.lead n where lower(n.email) = lower(l.email) and n.followed_up_at > p_at - interval '30 days')
     -- they wrote to us since, anywhere we record it. An answer by email is in the desk mailbox: the page says so
     and not exists (select 1 from app.chat_conversation c where (lower(c.email) = lower(l.email) or c.visitor_id::text = l.visitor) and c.last_visitor_at > l.last_contact_at)
     and not exists (select 1 from app.lead_note n where n.lead_id = l.id and n.author is null and n.at > l.last_contact_at and (n.body like 'Sent again with a new message%' or n.body like 'They %' or n.body like 'Typed in %'))
     and not exists (select 1 from app.enquiry_draft d where d.email = lower(l.email) and d.created_at > l.last_contact_at)
     and not exists (select 1 from app.lead_capture t where lower(t.email) = lower(l.email) and t.typed_at > l.last_contact_at)
     and not exists (select 1 from app.client c join app.project pj on pj.client_id = c.id join app.project_message pm on pm.project_id = pj.id where c.email = lower(l.email) and pm.author = 'client' and pm.at > l.last_contact_at)
     and not exists (select 1 from app.enquiry e join app.enquiry_link k on k.enquiry_id = e.id where e.lead_id = l.id and k.answered_at > l.last_contact_at)
     and not exists (select 1 from app.enquiry e join app.proposal pr on pr.enquiry_id = e.id where e.lead_id = l.id and pr.status in ('sent', 'accepted'))
     and not exists (select 1 from app.client c join app.project pj on pj.client_id = c.id where c.email = lower(l.email) and pj.status not in ('closed', 'cancelled'))
   order by l.last_contact_at, l.id $$;
revoke all on function app._leads_quiet(timestamptz) from public, anon, authenticated, service_role;

create function app.leads_quiet(p jsonb) returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('days', greatest(1, app.setting_int('leads.quiet_days', 4)), 'rows', coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'name', q.name, 'project_name', q.project_name, 'email', q.email, 'last_contact_at', q.last_contact_at,
    'owner', (select s.name from app.staff s where s.id = q.owner_id)) order by q.last_contact_at, q.id), '[]')) from (select * from app._leads_quiet(now()) limit 50) q $$;
revoke all on function app.leads_quiet(jsonb) from public, anon, authenticated, service_role;

create function app.leads_follow_up(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare l app.lead; e app.enquiry; v_ids uuid[]; v_token text; v_seen text[] := '{}'; n integer := 0;
begin
  if app.my_role() not in ('admin', 'sales') or app._agent_is(app.me()) then raise exception 'Sales or an Admin write to leads.' using errcode = '42501'; end if;
  begin v_ids := string_to_array(nullif(p ->> 'ids', ''), ',')::uuid[]; exception when others then v_ids := null; end;
  if v_ids is null or cardinality(v_ids) = 0 then raise exception 'Tick the leads to write to.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('leads_follow_up', 0));   -- Send pressed twice is one email
  for l in select * from app._leads_quiet(now()) q where q.id = any (v_ids) limit 50 loop
    if lower(l.email) = any (v_seen) then continue; end if;
    v_seen := v_seen || lower(l.email);
    select * into e from app.enquiry where lead_id = l.id and status in ('new', 'reviewing', 'proposal') order by created_at desc limit 1;
    v_token := null;
    if e.id is not null then
      v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
      insert into app.enquiry_link (token_hash, enquiry_id, question, asked_by) values (app.sha(v_token), e.id, 'Are you still planning ' || e.project_name || '? Tell us where you are, or that it is over.', app.me());
    end if;
    insert into app.email_job (code, to_address, category, data, dedupe_key) values ('lead_follow_up', lower(btrim(l.email)), 'transactional',
      jsonb_strip_nulls(jsonb_build_object('name', l.name, 'project_name', coalesce(e.project_name, l.project_name), 'number', e.number, 'token', v_token)), 'lead_follow_up|' || l.id) on conflict (dedupe_key) do nothing;
    update app.lead set followed_up_at = now() where id = l.id;
    perform app.lead_email_done(app.me(), l.id::text, 'Are you still planning this?', 'Sent from Gone quiet.');
    n := n + 1;
  end loop;
  if n = 0 then raise exception 'None of these leads waits any more. The list is up to date now.' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true, 'sent', n, 'note', n || case n when 1 then ' email' else ' emails' end || ' sent.');
end $$;
revoke all on function app.leads_follow_up(jsonb) from public, anon, authenticated, service_role;

select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, '    when ''staff_do:lead_status'' then return app.lead_set_status(p);',
  '    when ''staff_do:lead_status'' then return app.lead_set_status(p);
    when ''staff_do:enquiry_answer'' then return app.enquiry_answer(p);
    when ''staff_do:lead_finish_link'' then return app.lead_finish_link(p);
    when ''staff_do:leads_follow_up'' then return app.leads_follow_up(p);
    when ''staff_read:leads_quiet'' then return app.leads_quiet(p);');

-- ---------------------------------------------------------------- a lead nobody takes, and a hot lead
select pg_temp.patch_fn('app.tick_minute()'::regprocedure, 'set owner_id = null, claimed_at = null, unassigned_alerted_at = null,', 'set owner_id = null, claimed_at = null, unassigned_alerted_at = null, unassigned_last_at = null, unassigned_times = 0,');
select pg_temp.patch_fn('app.lead_release(jsonb)'::regprocedure, 'unassigned_alerted_at = null,', 'unassigned_alerted_at = null, unassigned_last_at = null, unassigned_times = 0,');
-- Gone quiet wrote to them and said that we do not remind them again: the Sales agent leaves them alone
select pg_temp.patch_fn('app._agent_work(text)'::regprocedure, 'where l.status in (''contacted'', ''qualified'') and l.merged_into is null', 'where l.status in (''contacted'', ''qualified'') and l.followed_up_at is null and l.merged_into is null');
select pg_temp.patch_fn('app.capture_enquiry(jsonb, text, text)'::regprocedure, 'perform app.alert_raise(''lead_new'', ''New enquiry '' || v_number, case',
  'if v_score >= app.setting_int(''intent.hot_at'', 60) then update app.lead set hot_alerted_at = now() where id = v_lead; end if;
  -- a hot one is urgent; with that alert switched off it is told like every other
  perform app.alert_raise(case when v_score >= app.setting_int(''intent.hot_at'', 60) and exists (select 1 from app.alert_rule where rule = ''lead_hot'' and enabled) then ''lead_hot'' else ''lead_new'' end,
                          ''New enquiry '' || v_number, case when v_score >= app.setting_int(''intent.hot_at'', 60) then ''Hot lead, score '' || v_score || ''. '' else '''' end || case');

create function app.lead_alerts(p_at timestamptz default now()) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare l record; v_every integer := app.setting_int('leads.unassigned_repeat_minutes', 30); v_hour integer := extract(hour from p_at at time zone 'America/Toronto'); v_due uuid[]; v_all uuid[]; v_pool constant text := '/staff/leads?tab=pool';
  n_wait integer := 0; n_hot integer := 0;
begin
  -- a real enquiry nobody took is told again: 8:00 to 21:00, three times at most, each wait twice the last. One alert for all that
  -- wait, and the ones before it are read, so one line stands in the list. A game code or a chat is no enquiry.
  if v_every > 0 and v_hour between 8 and 20 then
    with w as (select ld.id, ld.created_at, ld.unassigned_times < 3 and coalesce(ld.unassigned_last_at, ld.unassigned_alerted_at) <= p_at - make_interval(mins => greatest(5, v_every) * (2 ^ ld.unassigned_times)::integer) as due from app.lead ld
                where ld.owner_id is null and ld.status = 'new' and ld.source not in ('unfinished_form', 'game') and ld.merged_into is null and ld.unassigned_alerted_at is not null
                  and ld.created_at > p_at - interval '7 days' and (ld.hold_until is null or ld.hold_until <= p_at) and exists (select 1 from app.enquiry e where e.lead_id = ld.id))
      select array_agg(id order by created_at) filter (where due), array_agg(id order by created_at) into v_due, v_all from w;
    if v_due is not null then
      n_wait := cardinality(v_all);
      update app.alert set read_at = now() where code = 'lead_unassigned' and read_at is null and (url = v_pool or url in (select '/staff/leads/' || x from unnest(v_all) x));
      if n_wait = 1 then
        perform app.alert_raise('lead_unassigned', 'Still waiting for an owner', 'Enquiry ' || (select e.number from app.enquiry e where e.lead_id = v_all[1] order by e.created_at desc limit 1) || ' has nobody on it yet.', '/staff/leads/' || v_all[1]);
      else
        perform app.alert_raise('lead_unassigned', n_wait || ' enquiries wait for an owner', 'The oldest is ' || (select e.number from app.enquiry e where e.lead_id = v_all[1] order by e.created_at desc limit 1) || '.', v_pool);
      end if;
      update app.lead set unassigned_last_at = p_at, unassigned_times = unassigned_times + 1 where id = any (v_due);
    end if;
  end if;
  -- an open lead is back on the site and hot, in a later visit than the one it came from
  for l in select distinct on (vs.visitor) ld.id, ld.owner_id, vs.visitor, vs.score, coalesce(ld.project_name, ld.name, 'A lead') as what from app.visitor_session vs join app.lead ld on ld.visitor = vs.visitor::text
            where vs.last_at > p_at - interval '10 minutes' and vs.level = 'hot' and vs.first_at > ld.created_at + interval '1 hour'
              and ld.status in ('new', 'contacted', 'qualified', 'quoted') and ld.merged_into is null and (ld.hot_alerted_at is null or ld.hot_alerted_at < p_at - interval '3 days')
              and not exists (select 1 from app.lead n where n.visitor = ld.visitor and n.created_at > ld.created_at)
            order by vs.visitor, ld.created_at desc loop
    begin
      update app.lead set hot_alerted_at = p_at where id = l.id;
      perform app.alert_raise('lead_hot', left(l.what, 80) || ' is back on the site', app.hot_reasons(l.visitor::text, l.score), '/staff/leads/' || l.id,
        (select s.id from app.staff s where s.id = l.owner_id and s.active and s.role in ('admin', 'sales') and not app._agent_is(s.id)));
      n_hot := n_hot + 1;
    exception when others then raise warning 'lead_alerts %: %', l.id, sqlerrm; end;
  end loop;
  return jsonb_build_object('waiting', n_wait, 'hot', n_hot);
end $$;
revoke all on function app.lead_alerts(timestamptz) from public, anon, authenticated;
grant execute on function app.lead_alerts(timestamptz) to service_role;
create index alert_unread_url on app.alert (url) where read_at is null;

-- ---------------------------------------------------------------- the price of a change closes
alter table app.scope_change add column answer_by date, add column reminded_at timestamptz;
alter table app.scope_change drop constraint scope_change_status_check;
alter table app.scope_change add constraint scope_change_status_check check (status in ('asked', 'quoted', 'accepted', 'declined', 'withdrawn', 'expired'));
create index scope_change_answer_by on app.scope_change (answer_by) where status = 'quoted';
-- what waits today gets the whole time from today
update app.scope_change s set answer_by = (now() at time zone 'America/Toronto')::date + 14 where s.status = 'quoted'
   and not exists (select 1 from app.notice n where n.code = 'scope_change_quoted' and n.vars ->> 'change_id' = s.id::text and n.quiet and n.created_at = s.quoted_at and n.dedupe not like '%|emailed later');

-- a price saved without an email has no last day: nobody told the client about it
select pg_temp.patch_fn('app.change_quote(jsonb)'::regprocedure, 'declare s app.scope_change;', 'declare v_by date; s app.scope_change;');
select pg_temp.patch_fn('app.change_quote(jsonb)'::regprocedure, 's.status not in (''asked'', ''quoted'')', 's.status not in (''asked'', ''quoted'', ''expired'')');
select pg_temp.patch_fn('app.change_quote(jsonb)'::regprocedure, 'if s.status = ''quoted'' and s.amount_cents > 0', 'if s.status in (''quoted'', ''expired'') and s.amount_cents > 0');
select pg_temp.patch_fn('app.change_quote(jsonb)'::regprocedure, 'perform app.quiet_set(p);
  update app.scope_change set status = ''quoted'',', 'perform app.quiet_set(p);
  if current_setting(''app.quiet'', true) is distinct from ''on'' then v_by := (now() at time zone ''America/Toronto'')::date + greatest(1, app.setting_int(''proposals.change_valid_days'', 14)); end if;
  perform app.todo_done(''change_expired:'' || s.id);
  update app.scope_change set status = ''quoted'', answer_by = v_by, reminded_at = null,');
select pg_temp.patch_fn('app.change_quote(jsonb)'::regprocedure, '''weeks'', nullif(p ->> ''weeks'', '''')::integer,
    ''answer''', '''weeks'', nullif(p ->> ''weeks'', '''')::integer, ''answer_by'', v_by,
    ''answer''');
select pg_temp.patch_fn('app.notice_email(jsonb)'::regprocedure, '    raise exception ''Sales, Delivery or an Admin price a change.'' using errcode = ''42501'';
  end if;', '    raise exception ''Sales, Delivery or an Admin price a change.'' using errcode = ''42501'';
  end if;
  if n.code = ''scope_change_quoted'' then   -- told today: the time to answer starts today
    update app.scope_change set answer_by = (now() at time zone ''America/Toronto'')::date + greatest(1, app.setting_int(''proposals.change_valid_days'', 14)) where id = (n.vars ->> ''change_id'')::uuid;
    v_vars := v_vars || jsonb_build_object(''answer_by'', (select answer_by from app.scope_change where id = (n.vars ->> ''change_id'')::uuid));
  end if;');
select pg_temp.patch_fn('app.client_project(uuid, uuid)'::regprocedure, '''answer'', s.answer, ''asked_by''', '''answer'', s.answer, ''answer_by'', s.answer_by, ''asked_by''');
select pg_temp.patch_fn('app.project_ended(uuid)'::regprocedure, 'or t.subject in (select ''change_asked:'' || s.id from app.scope_change s where s.project_id = p_project)',
  'or t.subject in (select x || s.id from app.scope_change s, unnest(array[''change_asked:'', ''change_expired:'']) x where s.project_id = p_project)');

create function app.change_answers(p_at timestamptz default now()) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare s record; v_today date := (p_at at time zone 'America/Toronto')::date; v_days integer := app.setting_int('proposals.change_reminder_days', 3); n_told integer := 0; n_over integer := 0;
begin
  if not app._client_hours(p_at) then return jsonb_build_object('reminded', 0, 'expired', 0); end if;
  for s in select c.*, pj.client_id, pj.number from app.scope_change c join app.project pj on pj.id = c.project_id
            where c.status = 'quoted' and c.answer_by is not null and pj.status not in ('closed', 'cancelled') and c.answer_by <= v_today + greatest(v_days, 0)
            order by c.answer_by limit 200 for update of c skip locked loop
    begin
      if s.answer_by < v_today then
        update app.scope_change set status = 'expired', answered_at = null where id = s.id;
        perform app.notify('scope_change_expired', 'client', s.client_id, s.project_id, null, jsonb_build_object('change_id', s.id, 'change', left(s.body, 300)), false, 'change_expired|' || s.id || '|' || s.answer_by);
        perform app.todo_open('change_expired:' || s.id, 'change_expired', 'No answer to the price of a change on ' || s.number, 'sales', '/staff/projects/' || s.project_id, 2, 'Ask the client, then price it again or close this.');
        n_over := n_over + 1;
      elsif v_days > 0 and s.reminded_at is null and s.quoted_at < p_at - interval '1 day' then
        update app.scope_change set reminded_at = p_at where id = s.id;
        perform app.notify('scope_change_reminder', 'client', s.client_id, s.project_id, null, jsonb_build_object('change_id', s.id, 'change', left(s.body, 300), 'amount_cents', s.amount_cents, 'weeks', s.weeks, 'answer_by', s.answer_by), false,
          'change_reminder|' || s.id || '|' || s.answer_by);
        n_told := n_told + 1;
      end if;
    exception when others then raise warning 'change_answers %: %', s.id, sqlerrm; end;
  end loop;
  return jsonb_build_object('reminded', n_told, 'expired', n_over);
end $$;
revoke all on function app.change_answers(timestamptz) from public, anon, authenticated;
grant execute on function app.change_answers(timestamptz) to service_role;

-- ---------------------------------------------------------------- two offers by marketing email
-- Only to people who agreed to our marketing email, while the switch for greetings is on and our mailing address is filled in. Once each.
create function app.offers_run(p_at timestamptz default now()) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare r record; v_game integer := app.setting_int('game.remind_days', 3); v_next integer := app.setting_int('email.next_project_days', 60); n_game integer := 0; n_next integer := 0; v_id uuid;
begin
  if not app._client_hours(p_at) or app.greeting_blocked() is not null or not coalesce((select enabled from app.greeting_settings where id), false) then return jsonb_build_object('codes', 0, 'next', 0); end if;
  if v_game > 0 then
    for r in select g.id, g.code, g.prize, g.valid_until, g.claimed_at, lower(l.email) as email from app.game_play g join app.lead l on l.id = g.lead_id
              where g.valid_until between p_at + interval '12 hours' and p_at + make_interval(days => v_game) and g.claimed_at < p_at - interval '1 day' and l.status not in ('won', 'lost', 'spam') limit 200 loop
      if not app.greeting_may(r.email) or exists (select 1 from app.lead n where lower(n.email) = r.email and n.source not in ('game', 'unfinished_form') and n.created_at > r.claimed_at) or exists (select 1 from app.client where email = r.email) then continue; end if;
      insert into app.email_job (code, to_address, category, data, dedupe_key) values ('game_code_ending', r.email, 'marketing', jsonb_build_object('prize', r.prize, 'code', r.code, 'valid_until', r.valid_until), 'game_code_ending|' || r.id) on conflict (dedupe_key) do nothing returning id into v_id;
      if v_id is not null then n_game := n_game + 1; end if;
    end loop;
  end if;
  if v_next > 0 then
    -- the week after that day only: nobody delivered long ago is written to on the first run
    for r in select distinct on (c.id) c.id, c.email, c.name, pj.id as project_id, pj.project_name, pj.delivered_at from app.project pj join app.client c on c.id = pj.client_id
              where pj.status in ('delivered', 'closed') and pj.delivered_at between p_at - make_interval(days => v_next + 7) and p_at - make_interval(days => v_next) and c.closed_at is null and c.delete_asked_at is null
                and not exists (select 1 from app.project o where o.client_id = c.id and o.id <> pj.id and (o.status not in ('delivered', 'closed', 'cancelled') or o.created_at > pj.delivered_at))
                and not exists (select 1 from app.proposal pr where pr.client_id = c.id and pr.status = 'sent')
                and not exists (select 1 from app.invoice i join app.project o on o.id = i.project_id where o.client_id = c.id and i.status = 'open')
                and not exists (select 1 from app.refund_ask a join app.project o on o.id = a.project_id where o.client_id = c.id and a.status in ('waiting', 'approved'))
              order by c.id, pj.delivered_at desc limit 200 loop
      if not app.greeting_may(r.email) or app.lead_sent_since(r.email, null, r.delivered_at) then continue; end if;
      insert into app.email_job (code, to_address, category, data, dedupe_key) values ('client_next_project', r.email, 'marketing', jsonb_build_object('name', r.name, 'project_name', r.project_name), 'client_next_project|' || r.id) on conflict (dedupe_key) do nothing returning id into v_id;
      if v_id is not null then n_next := n_next + 1; end if;
    end loop;
  end if;
  return jsonb_build_object('codes', n_game, 'next', n_next);
end $$;
revoke all on function app.offers_run(timestamptz) from public, anon, authenticated;
grant execute on function app.offers_run(timestamptz) to service_role;

update app.schema_marker set version = 141, applied_at = now();
