-- 0157 One inbox (almash REQ-150): website chat, emails to our desks, contact forms and the messages clients write on their projects, one
-- conversation a person, who waits on top, tied to the client, the lead and the projects. Staff answer there; the answer comes back to it.
-- Kit template inbox, then the parts that are ours (marked "TokenRocket"). There is no phone line and there are no texts here: the kit's second
-- way to answer (text) is the message on the project, and it is called so on every screen.
-- Also: emails that were set aside get a page with "This is a customer" (kit mail-aside), slow staff pages are told once a day (kit
-- slow-pages), and a job that failed stays on the list until it ran well (kit heal).
-- locks-ok: lead_email_sent holds only emails staff typed by hand, a few hundred rows at most, and the words come from indexed notes
-- Test: db/tests/99_zzzzzzzzzzzzzzzzzzzzzzzzzz_inbox.sql
-- Put at the top of any migration that changes a function in place. Migrations are history (spec section 4): an applied
-- migration is never edited, so a change to a function is a new migration that wraps or patches it. patch_fn stops the
-- migration when the old text is not found, so a change another migration made to the same function is noticed instead
-- of overwritten.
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

-- A new function that must be callable by the same roles as the one it replaces.
create function pg_temp.copy_grants(p_new regprocedure, p_old regprocedure) returns void
language plpgsql as $$
declare g text;
begin
  execute format('revoke all on function %s from public, anon, authenticated', p_new);
  foreach g in array array['anon', 'authenticated', 'service_role'] loop
    if has_function_privilege(g, p_old, 'execute') then execute format('grant execute on function %s to %I', p_new, g); end if;
  end loop;
end $$;

-- Use:
--   select pg_temp.patch_fn('app.price_lines(jsonb)'::regprocedure, 'old text', 'new text');

-- One inbox for staff (kit inbox, REQ-150): website chat, email, texts and contact forms of one person in one conversation, who waits for
-- an answer on top, linked to the customer and the record. It is a VIEW over the messages a business already keeps, plus what is missing:
-- to whom a conversation belongs, who has it, whether it was read or needs no answer (app.inbox_state), and the words of emails staff send.
-- Apply after chat, chat-waiting, inbound-mail, lead-email and reply-words, with patch-fn.sql.tmpl in front; then write the hooks below.
-- Placeholders: app.lead, app.staff, /staff/inbox the staff page (/staff/inbox).
--
-- Who it belongs to. An address somebody typed, or an email that proves nothing, never opens a customer by itself: it is only suggested, and
-- a person says yes. Sure by itself: an email the mail server vouches for, and an answer, from the address we wrote to, to an email of ours.
-- Linking sends nothing, is written to the audit log and can be undone.
--
-- A conversation (conv) is chat:<id>, mail:<hash of the address> (mailx: when the address is not proven), lead:<id>, text:<id>, or the key of
-- a person for emails sent from a customer's page. Never an address in a key: keys stand in page addresses.
create table app.inbox_state (
  conv        text primary key check (length(conv) between 1 and 120),
  link_to     text check (length(link_to) between 1 and 120),
  linked_by   uuid references app.staff (id) on delete set null,
  linked_at   timestamptz,
  apart       boolean not null default false,
  assigned_to uuid references app.staff (id) on delete set null,
  done_at     timestamptz,
  read_at     timestamptz
);
create index inbox_state_link on app.inbox_state (link_to) where link_to is not null;
create index inbox_state_linked_by on app.inbox_state (linked_by);
create index inbox_state_assigned on app.inbox_state (assigned_to);
alter table app.inbox_state enable row level security;
revoke all on app.inbox_state from public, anon, authenticated;
grant select on app.inbox_state to service_role;

-- who waits, for the number in the menu: one row for each lead (or none) in a thread, of threads where somebody waits. Made again every
-- minute by app.reply_watch and after each answer, so no page has to build the inbox for a number
create table app.inbox_wait (key text not null, lead text not null default '', in_at timestamptz, out_at timestamptz, primary key (key, lead));
alter table app.inbox_wait enable row level security;
revoke all on app.inbox_wait from public, anon, authenticated;
grant select on app.inbox_wait to service_role;

-- a large inbox (over app._inbox_big() conversations) is read from here, not built for every look: the rows of app._inbox_all, with whom a
-- thread may belong to (guess), what each conversation was made of when it was read (sig), and when that was. app.inbox_minute keeps it and
-- a look at the list adds what came in since. A small inbox leaves it empty. Nobody writes here but the functions below
create type app.inbox_at as (key text, lead text, link text, apart boolean, assigned_to uuid, done_at timestamptz, conv text, channel text, name text, email text, phone text, in_at timestamptz, out_at timestamptz,
  last_at timestamptz, words text, ours_last boolean, seen_at timestamptz, aside boolean, sees text);
create table app.inbox_row (like app.inbox_at);
alter table app.inbox_row add column guess text;
create index inbox_row_key on app.inbox_row (key);
create index inbox_row_conv on app.inbox_row (conv);
create index inbox_row_newest on app.inbox_row (last_at desc nulls last);
create index inbox_row_aside on app.inbox_row (last_at desc nulls last) where aside;
create index inbox_row_guess on app.inbox_row (last_at desc nulls last) where guess is not null;
create index inbox_row_assigned on app.inbox_row (assigned_to) where assigned_to is not null;
create index inbox_row_sees on app.inbox_row (sees) where sees is not null;
create table app.inbox_sig (conv text primary key, sig bigint not null);
create table app.inbox_sync (one boolean primary key default true check (one), full_at timestamptz, ticked_at timestamptz);
insert into app.inbox_sync default values;
-- how many suggestions a person may see: counted once a minute, and again when one changes
create table app.inbox_links (staff uuid primary key references app.staff (id) on delete cascade, n integer not null, at timestamptz not null);
alter table app.inbox_links enable row level security;
alter table app.inbox_row enable row level security;
alter table app.inbox_sig enable row level security;
alter table app.inbox_sync enable row level security;
revoke all on app.inbox_row, app.inbox_sig, app.inbox_sync, app.inbox_links from public, anon, authenticated;

-- answers: the email of ours this one answers. automated: a machine sent it (an out of office answer). words: what they wrote now, without the quoted rest
alter table app.inbound_mail add column if not exists lead_id uuid references app.lead (id) on delete cascade, add column if not exists why text check (length(why) <= 40),
  add column answers uuid, add column automated boolean not null default false, add column if not exists words text check (length(words) <= 20000),
  add column conv text generated always as (case when proven then 'mail:' else 'mailx:' end || md5(from_address)) stored;
create index if not exists inbound_mail_lead on app.inbound_mail (lead_id);
create index inbound_mail_conv on app.inbound_mail (conv, received_at desc);
create index inbound_mail_answers on app.inbound_mail (answers) where answers is not null;
alter table app.lead_email_sent add column outbox_id uuid, add column body text;
create index lead_email_sent_outbox on app.lead_email_sent (outbox_id) where outbox_id is not null;
create index notification_outbox_message on app.notification_outbox (message_id) where message_id is not null;

-- one row a source gives for a conversation. person: who it is, only when certain. parent: the conversation it belongs to (lead:<id>).
-- in_at: the newest message that wants an answer. out_at: the newest answer of a person. seen_at: read up to there. aside: not for a person
create type app.inbox_conv as (conv text, channel text, name text, email text, phone text, person text, parent text, in_at timestamptz, out_at timestamptz, last_at timestamptz,
  words text, ours_last boolean, seen_at timestamptz, aside boolean);
-- sees: the lead whose seller may read it. Also of an email that belongs to nobody yet, when it answers our email to one lead or comes from
-- the address of exactly one lead: then it is suggested like any other, but not shown to the other sellers
-- app.inbox_at, above, is the same with the key of its thread and what we keep about it. link: person (staff linked it) or sure (it joined by itself)
-- one message. sent: by us. note: only staff read it. state: a few words when it did not arrive
create type app.inbox_line as (conv text, at timestamptz, channel text, sent boolean, who text, subject text, body text, note boolean, state text);

-- the ids of one kind among conversations (or customers): lead, chat, text, customer
create function app._inbox_ids(p_convs text[], p_kind text) returns uuid[] language sql immutable set search_path = pg_catalog as $$ select coalesce(array_agg(split_part(c, ':', 2)::uuid), '{}') from unnest(p_convs) c where c ~ ('^' || p_kind || ':[0-9a-f]{8}-[0-9a-f-]{27}$') $$;

-- ---- the business writes these again, over its own tables (same signatures)
-- its contact forms (lead:<id>), texts and calls (text:<id>), one row each, and their messages. person only when it is certain: staff or the
-- signed-in customer set that number or made that request, or the form itself made the customer. What a visitor typed is never enough:
-- leave person empty, and the address or number is suggested by app._inbox_people
-- p_convs: only these conversations, null for all. Read no more than asked: an answer reads one thread, not the whole inbox. What it gives is
-- the same whoever asks: a large inbox keeps it for everybody
create function app._inbox_own(p_convs text[] default null) returns setof app.inbox_conv language sql stable set search_path = app, pg_temp as $$ select null::app.inbox_conv where false $$;
-- which of them may belong to one of these customers or conversations (too many is fine, a missing one is not): the forms of a customer, the
-- texts from their number, the forms that repeat a form
create function app._inbox_own_near(p_convs text[]) returns setof text language sql stable set search_path = app, pg_temp as $$ select null::text where false $$;
create function app._inbox_own_lines(p_convs text[]) returns setof app.inbox_line language sql stable set search_path = app, pg_temp as $$ select null::app.inbox_line where false $$;
-- conversations that certainly belong to another one, for instance a chat and the lead that was made in it
create function app._inbox_joined() returns table (conv text, parent text) language sql stable set search_path = app, pg_temp as $$ select null::text, null::text where false $$;
-- a customer: label, email, phone, url (their page), records ([{label, status, url}], newest first, five at most). Null when there is none
create function app._inbox_card(p_person text) returns jsonb language sql stable set search_path = app, pg_temp as $$ select null::jsonb $$;
-- may this person read a conversation of this customer and this lead (either may be null)
create function app._inbox_sees(p_staff uuid, p_person text, p_lead text) returns boolean language sql stable set search_path = app, pg_temp as $$ select exists (select 1 from app.staff s where s.id = p_staff) $$;
-- and what was set aside (sign-in codes, bank notices, advertising) and belongs to nobody: for a business that keeps it from some roles
create function app._inbox_sees_aside(p_staff uuid) returns boolean language sql stable set search_path = app, pg_temp as $$ select true $$;
-- and answer it: p_what is chat, email, text or link
create function app._inbox_can(p_staff uuid, p_what text, p_person text, p_lead text) returns boolean language sql stable set search_path = app, pg_temp as $$ select app._inbox_sees(p_staff, p_person, p_lead) $$;
-- customers and leads by name, address or number: key is the key of the person, or lead:<id>
create function app._inbox_find(p_text text) returns table (key text, label text, detail text) language sql stable set search_path = app, pg_temp as $$ select null::text, null::text, null::text where false $$;
-- every customer with their address (small letters) and number: an address or number one of them has is suggested, never more
create function app._inbox_people() returns table (person text, email text, phone text) language sql stable set search_path = app, pg_temp as $$ select null::text, null::text, null::text where false $$;
-- what a customer did or what happened to them, newest first, 60 at most, before p_before. kind: site, update (title is the code of
-- the email or notice) or work
create function app._inbox_events(p_person text, p_before timestamptz) returns table (at timestamptz, kind text, title text, detail text, url text)
language sql stable set search_path = app, pg_temp as $$ select null::timestamptz, null::text, null::text, null::text, null::text where false $$;
-- send a text in a text conversation, by the text path the business has
create function app._inbox_text(p_staff uuid, p_conv text, p_body text) returns void language plpgsql set search_path = app, pg_temp as $$ begin raise exception 'Texts are not set up here.' using errcode = 'P0001'; end $$;
-- somebody who may answer opened these conversations: for a business that marks its texts read
create function app._inbox_opened(p_staff uuid, p_convs text[]) returns void language sql set search_path = app, pg_temp as $$ select $$;
-- a lead was answered from the inbox by another way than an email to the lead. Change the lead only: where a trigger on the lead closes its
-- To do, a second update of app.todo in the same statement fails with "tuple to be updated was already modified"
create function app._inbox_lead_answered(p_staff uuid, p_lead text) returns void language sql set search_path = app, pg_temp as $$ select $$;
-- somebody took a conversation with this lead, gave it back, or said it needs no answer. p_do: take, release, done or undone. Call your own
-- functions for a lead: take and release set its owner by the rules of the Leads page (a lead a colleague holds is refused, which undoes the
-- whole step); done ends its waiting everywhere, undone brings it back. Act only on a lead that is open: every lead of the conversation comes by
create function app._inbox_lead_do(p_staff uuid, p_lead text, p_do text) returns void language sql set search_path = app, pg_temp as $$ select $$;
-- a business with its own chat tables writes these six again
create function app._inbox_chats_near(p_convs text[]) returns setof text language sql stable set search_path = app, pg_temp as $$ select 'chat:' || c.id from app.chat_conversation c where c.lead_ref = any ((select array_agg(substr(x, 6)) from unnest(p_convs) x where x like 'lead:%')::text[]) $$;
create index if not exists chat_conversation_lead_ref on app.chat_conversation (lead_ref) where lead_ref is not null;
-- chats with a message since then
create function app._inbox_chats_since(p_since timestamptz) returns setof text language sql stable set search_path = app, pg_temp as $$ select 'chat:' || c.id from app.chat_conversation c where c.last_message_at >= p_since $$;
create function app._inbox_chats(p_convs text[] default null) returns setof app.inbox_conv language sql stable set search_path = app, pg_temp as $$
  select 'chat:' || c.id, 'chat', nullif(btrim(c.name), ''), nullif(lower(btrim(c.email)), ''), nullif(btrim(c.phone), ''), null::text,
      case when c.lead_ref ~ '^[0-9a-f]{8}-[0-9a-f-]{27}$' then 'lead:' || c.lead_ref end, m.asked, m.answered, m.newest, l.body, l.sender <> 'visitor', m.seen, false
    from app.chat_conversation c
    cross join lateral (select bool_or(x.sender = 'visitor') as wrote, max(x.at) as newest, max(x.at) filter (where x.sender = 'staff') as answered, max(x.at) filter (where x.id <= c.staff_read_id) as seen, max(x.id) as last,
        max(case when x.sender = 'visitor' and c.status in ('waiting', 'human') then case when not app.message_is_closing(x.body) then x.at end end) as asked
      from app.chat_message x where x.conversation_id = c.id and coalesce(x.meta ->> 'staff_only', '') <> 'true') m
    cross join lateral (select x.body, x.sender from app.chat_message x where x.id = m.last) l
   where m.wrote and (p_convs is null or c.id = any ((select app._inbox_ids(p_convs, 'chat'))::uuid[])) $$;
create function app._inbox_chat_lines(p_convs text[]) returns setof app.inbox_line language sql stable set search_path = app, pg_temp as $$
  select 'chat:' || m.conversation_id, m.at, 'chat', m.sender <> 'visitor', case m.sender when 'staff' then split_part(s.name, ' ', 1) when 'ai' then 'Assistant' end, null::text, m.body, coalesce(m.meta ->> 'staff_only', '') = 'true', null::text
    from app.chat_message m left join app.staff s on s.id = m.staff_id
   where m.conversation_id = any (select substr(c, 6)::uuid from unnest(p_convs) c where c like 'chat:%') and (m.sender <> 'system' or m.staff_id is not null) $$;
create function app._inbox_chat_read(p_staff uuid, p_chat text) returns void language sql set search_path = app, pg_temp as $$ select app.chat_thread(p_staff, jsonb_build_object('id', p_chat)) $$;
-- p_do: reply, take, release, done or undone. An answer opens a closed chat again. Take also takes it from a colleague, as the button says.
-- done: p_body is the time they read up to. A chat that waits is closed as by the button Close, so no agent, number or reminder has it. What
-- the visitor writes later makes it wait again (app.chat_visitor_message, below)
create function app._inbox_chat_do(p_staff uuid, p_chat text, p_do text, p_body text) returns void language plpgsql set search_path = app, pg_temp as $$
declare v_asked timestamptz;
begin
  if p_do in ('done', 'undone') then
    select max(m.at) into v_asked from app.chat_message m where m.conversation_id = p_chat::uuid and m.sender = 'visitor' and not app.message_is_closing(m.body)
      and m.at > coalesce((select max(x.at) from app.chat_message x where x.conversation_id = m.conversation_id and x.sender = 'staff'), '-infinity');
    if p_do = 'done' and v_asked <= p_body::timestamptz and exists (select 1 from app.chat_conversation where id = p_chat::uuid and status in ('waiting', 'human')) then perform app.chat_staff_do(p_staff, 'close', jsonb_build_object('id', p_chat)); end if;
    if p_do = 'undone' and v_asked is not null and exists (select 1 from app.chat_conversation where id = p_chat::uuid and status = 'closed' and closed_reason = 'staff') then perform app.chat_staff_do(p_staff, 'reopen', jsonb_build_object('id', p_chat)); end if;
    return;
  end if;
  if p_do = 'take' then update app.chat_conversation set assigned_to = p_staff where id = p_chat::uuid and status = 'human' and assigned_to is distinct from p_staff; end if;
  if p_do in ('take', 'release') and not exists (select 1 from app.chat_conversation where id = p_chat::uuid and (p_do = 'take' and status = 'waiting' or p_do = 'release' and status = 'human' and assigned_to = p_staff)) then return; end if;
  if exists (select 1 from app.chat_conversation where id = p_chat::uuid and status = 'closed') then perform app.chat_staff_do(p_staff, 'reopen', jsonb_build_object('id', p_chat)); end if;
  perform app.chat_staff_do(p_staff, p_do, jsonb_build_object('id', p_chat, 'body', p_body));
end $$;

-- ---- what the kit knows itself
create function app._inbox_sent_conv(p_id text) returns text language sql immutable set search_path = pg_catalog as $$ select case when p_id like 'inbox:%' then substr(p_id, 7) else 'lead:' || p_id end $$;
create function app._inbox_is_person(p_key text) returns boolean language sql immutable set search_path = pg_catalog as $$ select p_key !~ '^(chat|mailx?|lead|text):' $$;

-- an agent of the business keeps to its own tools: it does nothing here, and its emails to leads are not taken for a person's
create function app._inbox_agent(p_staff uuid) returns boolean language plpgsql stable set search_path = app, pg_temp as $$
declare v boolean := false;
begin
  if to_regclass('app.agent_role') is not null then execute 'select exists (select 1 from app.agent_role where staff_id = $1)' into v using p_staff; end if;
  return v;
end $$;

-- what lead_email_sent calls these conversations
create function app._inbox_sent_ids(p_convs text[]) returns text[] language sql immutable set search_path = pg_catalog as $$ select array_agg(case when c like 'lead:%' then substr(c, 6) else 'inbox:' || c end) from unnest(p_convs) c $$;
-- the emails that carried an answer in one of these chats. An outbox without dedupe_key has none
create function app._inbox_chat_sent(p_convs text[]) returns setof uuid language plpgsql stable set search_path = app, pg_temp as $$
declare v_ids text[] := (select array_agg(substr(c, 6)) from unnest(p_convs) c where c like 'chat:%');
begin
  if v_ids is null or not exists (select 1 from pg_attribute where attrelid = 'app.notification_outbox'::regclass and attname = 'dedupe_key' and not attisdropped) then return; end if;
  return query execute 'select o.id from app.notification_outbox o where o.dedupe_key like ''chat\_reply:%'' and split_part(o.dedupe_key, '':'', 2) = any ($1)' using v_ids;
end $$;

-- jit = off: these read a few rows many ways, and compiling the plan costs more than running it
-- where an email is. An answer from the address we wrote to is in the conversation we wrote in (the lead, the chat, the customer), so what
-- belongs to one lead is never shown with another lead of the same address. Every other email is under its address.
-- parent: an email to an unproven address was answered from it
-- sent: the conversation our email was in, whoever answers it. p_convs: those that are in one of these or answer it
-- A business that makes a lead of every email (mail-answer): an email is in its own lead, but an answer to us is where our email was
create function app._inbox_mails(p_convs text[] default null) returns table (id uuid, home text, parent text, sent text) language sql stable set search_path = app, pg_temp set jit = off as $$
  select h.id, case when h.ours and h.sent !~ '^mailx?:' then h.sent when h.lead_id is not null and not (h.ours and h.sent is not null) then 'lead:' || h.lead_id else h.conv end,
      case when h.ours and h.sent ~ '^mailx?:' and h.sent <> h.conv then h.sent end, coalesce(h.sent, 'lead:' || h.lead_id)
    from (select m.id, m.conv, m.lead_id, m.proven and lower(btrim(o.to_address)) = m.from_address as ours,
        -- an answer to a chat goes by email when the visitor left: kit chat names the chat in dedupe_key (chat_reply:<id>:...)
        case when o.id is not null then coalesce(
          (select app._inbox_sent_conv(s.lead_id) from app.lead_email_sent s where s.outbox_id = o.id and (s.lead_id like 'inbox:%' or exists (select 1 from app.lead l where l.id = case when s.lead_id ~ '^[0-9a-f-]{36}$' then s.lead_id::uuid end)) limit 1),
          case when to_jsonb(o) ->> 'dedupe_key' like 'chat\_reply:%' then 'chat:' || split_part(to_jsonb(o) ->> 'dedupe_key', ':', 2) end) end as sent
      from (select x.* from app.inbound_mail x where p_convs is null
          union all select x.* from app.inbound_mail x where p_convs is not null and x.id in (
            select y.id from app.inbound_mail y where y.conv = any (p_convs) union select y.id from app.inbound_mail y where y.person = any (p_convs)
            union select y.id from app.inbound_mail y where y.lead_id = any ((select app._inbox_ids(p_convs, 'lead'))::uuid[])
            union select y.id from app.lead_email_sent s join app.inbound_mail y on y.answers = s.outbox_id where s.lead_id = any ((select app._inbox_sent_ids(p_convs))::text[])
            union select y.id from app._inbox_chat_sent(p_convs) z(id) join app.inbound_mail y on y.answers = z.id)) m
      left join app.notification_outbox o on o.id = m.answers
      offset 0) h $$;

create function app._inbox_raw(p_convs text[] default null) returns setof app.inbox_conv language sql stable set search_path = app, pg_temp set jit = off as $$
  with own as materialized (select * from app._inbox_own(p_convs))
  select * from app._inbox_chats(p_convs) union all select * from own
  -- emails to us. An unproven address is proven by an answer that came from it to an email we sent there
  union all
  select x.home, 'email', max(m.from_name), (array_agg(m.from_address order by m.received_at desc))[1], null, coalesce((array_agg(m.person order by m.filed_at desc) filter (where m.person is not null and m.how = 'by a person'))[1],
        (array_agg(m.person order by m.received_at desc) filter (where m.person is not null and m.how in ('address', 'number') and (m.proven or p.ok)))[1]),
      max(x.parent), max(case when m.status in ('waiting', 'filed') and m.lead_id is null and not m.automated then case when not app.message_is_closing(coalesce(m.words, m.body)) then m.received_at end end),
      null, max(m.received_at), (array_agg(coalesce(nullif(btrim(m.words), ''), nullif(btrim(m.body), ''), m.subject) order by m.received_at desc))[1], false, null, bool_and(m.status in ('system', 'set aside'))
    from app._inbox_mails(p_convs) x cross join lateral (select y.* from app.inbound_mail y where y.id = x.id offset 0) m
    left join lateral (select true as ok from app.inbound_mail x join app.lead_email_sent s on s.outbox_id = x.answers where not m.proven and m.person is not null and m.how in ('address', 'number') and x.conv = 'mail:' || substr(m.conv, 7) and s.lead_id = 'inbox:' || m.conv limit 1) p on true
   where p_convs is null or x.home = any (p_convs) group by x.home
  -- emails staff sent. A lead that is gone is not a conversation
  union all
  select app._inbox_sent_conv(s.lead_id), 'email', null, null, null, null, null, null, max(s.sent_at), max(s.sent_at), (array_agg(coalesce(s.body, s.subject) order by s.sent_at desc))[1], true, null, false
    from (select x.* from app.lead_email_sent x where p_convs is null union all select x.* from app.lead_email_sent x where p_convs is not null and x.lead_id = any ((select app._inbox_sent_ids(p_convs))::text[])) s
   where s.lead_id like 'inbox:%' or 'lead:' || s.lead_id in (select o.conv from own o) group by s.lead_id $$;

-- every conversation with the key of its thread: the person, or the conversation it belongs to, or itself. p_convs: as above, with what they belong to
create function app._inbox_all(p_convs text[] default null) returns setof app.inbox_at language sql stable set search_path = app, pg_temp set jit = off as $$
  with recursive raw as materialized (select * from app._inbox_raw(p_convs)),
  mails as materialized (select x.home, x.sent, m.from_address, 'lead:' || m.lead_id as made from app._inbox_mails(p_convs) x cross join lateral (select y.from_address, y.lead_id from app.inbound_mail y where y.id = x.id offset 0) m where p_convs is null or x.home = any (p_convs)),
  -- the lead an email became belongs to the conversation the email is in
  made as materialized (select m.made as conv, min(m.home) filter (where m.home <> m.made) as home from mails m where m.made is not null group by 1),
  one as materialized (
    select c.conv, coalesce(s.apart, false) as apart, s.link_to, s.assigned_to, s.done_at, s.read_at, d.conv is not null as made,
        coalesce(case when app._inbox_is_person(s.link_to) then s.link_to end, case when split_part(c.conv, ':', 1) not in ('chat', 'mail', 'mailx', 'lead', 'text') and app._inbox_is_person(c.conv) then c.conv end, case when s.apart is not true and s.link_to is null then c.person end) as person,
        coalesce(case when s.link_to like 'lead:%' then s.link_to end, case when s.apart is not true then coalesce(c.parent, d.home, j.parent) end) as parent
      from (select r.conv, max(r.person) as person, max(r.parent) as parent from raw r group by r.conv) c
      left join app.inbox_state s on s.conv = c.conv left join made d on d.conv = c.conv left join (select x.conv, max(x.parent) as parent from app._inbox_joined() x group by 1) j on j.conv = c.conv),
  -- from each conversation up to the person, or to the one that belongs to nobody
  up as (
    select o.conv as start, o.conv, o.person, o.parent, o.made, array[o.conv] as way from one o where o.person is null and o.parent is not null
    union all select u.start, o.conv, o.person, o.parent, o.made, u.way || o.conv from up u join one o on o.conv = u.parent where u.person is null and o.conv <> all (u.way) and cardinality(u.way) < 50),
  -- lead: whose it is. A lead an email became and that belongs to an older one has the seller of the older one
  k as materialized (
    select o.*, coalesce(o.person, o.conv) as key, case when o.conv like 'lead:%' then substr(o.conv, 6) end as lead, o.person is not null as known from one o where o.person is not null or o.parent is null
    union all select o.*, t.key, t.lead, t.known from one o join (select u.start, (array_agg(coalesce(u.person, u.conv) order by cardinality(u.way) desc))[1] as key, bool_or(u.person is not null) as known,
        substr(coalesce((array_agg(u.conv order by cardinality(u.way)) filter (where u.conv like 'lead:%' and not (u.made and u.parent is not null)))[1], (array_agg(u.conv order by cardinality(u.way)) filter (where u.conv like 'lead:%'))[1]), 6) as lead
      from up u group by u.start) t on t.start = o.conv),
  answers as (select m.home, min(k.lead) as lead from mails m join k on k.conv = m.sent where m.sent <> m.home and k.lead is not null group by 1 having min(k.lead) = max(k.lead)),
  -- a form that repeats another is the same lead
  addresses as (select m.home, min(w.lead) as lead from (select distinct home, from_address from mails where home ~ '^mailx?:') m join app.lead l on lower(btrim(l.email)) = m.from_address join k on k.conv = 'lead:' || l.id
      cross join lateral (select case when k.parent like 'lead:%' then substr(k.parent, 6) else k.lead end as lead) w
    group by 1 having min(w.lead) = max(w.lead))
  select k.key, k.lead, case when k.link_to is not null then 'person' when k.key <> k.conv then 'sure' end, k.apart, k.assigned_to, k.done_at, r.conv, r.channel, r.name, r.email, r.phone, r.in_at, r.out_at, r.last_at, r.words, r.ours_last,
      greatest(r.seen_at, k.read_at), coalesce(r.aside, false),
      coalesce(case when k.made and 'lead:' || k.lead = k.conv then n.lead end, k.lead, n.lead, case when not k.known then d.lead end)
    from raw r join k on k.conv = r.conv left join answers n on n.home = r.conv left join addresses d on d.home = r.conv $$;

-- one thread, read without the others: from a conversation to all it may belong to and all that may belong to it, until nothing is added
create function app._inbox_near(p_convs text[]) returns setof text language sql stable set search_path = app, pg_temp set jit = off as $$
  select unnest(array[r.person, r.parent]) from app._inbox_raw(p_convs) r
  union select unnest(array[s.conv, s.link_to]) from app.inbox_state s where s.conv = any (p_convs) or s.link_to = any (p_convs)
  union select unnest(array[j.conv, j.parent]) from app._inbox_joined() j where j.conv = any (p_convs) or j.parent = any (p_convs)
  union select * from app._inbox_chats_near(p_convs) union select * from app._inbox_own_near(p_convs)
  union select unnest(array[x.home, x.sent, 'lead:' || m.lead_id]) from app._inbox_mails(p_convs) x cross join lateral (select y.person, y.lead_id from app.inbound_mail y where y.id = x.id offset 0) m where x.home = any (p_convs) or x.sent = any (p_convs) or m.person = any (p_convs) or 'lead:' || m.lead_id = any (p_convs)
  union select 'lead:' || l.id from app.inbound_mail m join app.lead l on lower(btrim(l.email)) = m.from_address where m.conv = any (p_convs) $$;
create index if not exists inbox_lead_email on app.lead (lower(btrim(email)));
create function app._inbox_thread(p_conv text) returns setof app.inbox_at language plpgsql stable set search_path = app, pg_temp set jit = off as $$
declare v_all text[] := array[p_conv]; v_new text[] := v_all;
begin
  for i in 1..8 loop
    select array_agg(distinct n) into v_new from app._inbox_near(v_new) n where n <> all (v_all);
    exit when v_new is null;
    v_all := v_all || v_new;
  end loop;
  return query with a as materialized (select * from app._inbox_all(v_all)) select a.* from a where a.key = coalesce((select min(x.key) from a x where x.conv = p_conv), p_conv);
end $$;

-- one row a thread, of what this person may read. p_rows: of these conversations
create function app._inbox_threads(p_staff uuid, p_rows app.inbox_at[]) returns table (key text, lead text, channels text[], name text, email text, phone text, last_at timestamptz, words text, ours_last boolean,
  waits boolean, since timestamptz, unread boolean, assigned_to uuid, apart boolean, aside boolean)
language sql stable set search_path = app, pg_temp set jit = off set enable_nestloop = off as $$
  -- who may read it is asked once for each customer and lead, not for each row
  with r as materialized (select a.*, k.person from unnest(p_rows) a join (select q.key, case when app._inbox_is_person(q.key) then q.key end as person from (select distinct x.key from unnest(p_rows) x) q) k on k.key = a.key),
  v as materialized (select coalesce(q.person, '') as person, coalesce(q.sees, '') as sees from (select distinct x.person, x.sees from r x) q where app._inbox_sees(p_staff, q.person, q.sees))
  select t.key, t.lead, t.channels, t.name, t.email, t.phone, t.last_at, t.words, t.ours_last, w.waits, case when w.waits then t.in_at end, w.waits and t.in_at > coalesce(t.seen_at, '-infinity'), t.assigned_to, t.apart, t.aside
    from (select a.key, max(a.lead) as lead, array_agg(distinct a.channel) as channels, (array_agg(a.name order by a.last_at desc) filter (where a.name is not null))[1] as name,
              (array_agg(a.email order by a.last_at desc) filter (where a.email is not null))[1] as email, (array_agg(a.phone order by a.last_at desc) filter (where a.phone is not null))[1] as phone,
              max(a.last_at) as last_at, (array_agg(a.words order by a.last_at desc))[1] as words, (array_agg(a.ours_last order by a.last_at desc))[1] as ours_last, max(a.in_at) as in_at, max(a.out_at) as out_at, max(a.done_at) as done_at,
              max(a.seen_at) as seen_at, (array_agg(a.assigned_to) filter (where a.assigned_to is not null))[1] as assigned_to, bool_or(a.apart) as apart, bool_and(a.aside) as aside
            from r a join v on v.person = coalesce(a.person, '') and v.sees = coalesce(a.sees, '')
             where not a.aside or a.sees is not null or a.person is not null or (select app._inbox_sees_aside(p_staff)) group by a.key) t
    cross join lateral (select t.in_at is not null and t.in_at > coalesce(greatest(t.out_at, t.done_at), '-infinity') as waits) w $$;

-- whom a thread of nobody may belong to: an answer from another address than we wrote to, or the address or number they gave
create function app._inbox_digits(p text) returns text language sql immutable set search_path = pg_catalog as $$ select case when length(d) >= 10 then right(d, 10) end from regexp_replace(p, '\D', '', 'g') d $$;
create function app._inbox_guesses(p_rows app.inbox_at[]) returns table (key text, person text) language sql stable set search_path = app, pg_temp set jit = off set enable_nestloop = off as $$
  with a as materialized (select x.key, x.email, app._inbox_digits(x.phone) as phone, x.apart from unnest(p_rows) x where not x.aside and x.last_at > now() - interval '60 days' and not app._inbox_is_person(x.key)),
  o as materialized (select a.key from a group by a.key having not bool_or(a.apart)),
  p as materialized (select * from app._inbox_people() where exists (select 1 from a where a.email is not null or a.phone is not null)),
  e as (select p.email, min(p.person) as person from p where p.email is not null group by 1 having min(p.person) = max(p.person)),
  n as (select app._inbox_digits(p.phone) as phone, min(p.person) as person from p where p.phone is not null and exists (select 1 from a where a.phone is not null) group by 1 having min(p.person) = max(p.person)),
  -- of a few threads only their emails are read
  w as materialized (select distinct x.home as conv, x.sent from app._inbox_mails((select case when count(*) <= 100 then coalesce(array_agg(o.key), '{}') end from o)) x where x.parent is null and x.sent <> x.home and x.home in (select o.key from o)),
  f as materialized (select y.conv, min(y.key) as key from unnest(p_rows) y where y.conv in (select w.sent from w) group by 1),
  -- what we answered is not among these rows: looked up, once each, when it is a conversation of the inbox at all
  m as materialized (select coalesce(array_agg(distinct w.sent), '{}') as convs from w where w.sent not in (select f.conv from f)),
  z as materialized (select q.conv, (select min(y.key) from app._inbox_thread(q.conv) y) as key from (select distinct x.conv from m cross join lateral app._inbox_raw(m.convs) x where m.convs <> '{}' and x.conv = any (m.convs)) q),
  r as (select k.conv, min(k.key) as key from (select w.conv, coalesce(f.key, z.key) as key from w left join f on f.conv = w.sent left join z on z.conv = w.sent) k where app._inbox_is_person(k.key) or k.key like 'lead:%' group by 1)
  select o.key, coalesce(min(r.key), min(e.person), min(n.person)) from o join a using (key) left join r on r.conv = o.key left join e on e.email = a.email left join n on n.phone = a.phone group by o.key
  having coalesce(min(r.key), min(e.person), min(n.person)) is not null $$;

create function app._inbox_lines(p_convs text[]) returns setof app.inbox_line language sql stable set search_path = app, pg_temp as $$
  select * from app._inbox_chat_lines(p_convs) union all select * from app._inbox_own_lines(p_convs)
  union all select x.home, m.received_at, 'email', false, m.from_name, m.subject, coalesce(nullif(btrim(m.words), ''), m.body), false, case when m.status in ('system', 'set aside') then 'Set aside' end from app._inbox_mails(p_convs) x cross join lateral (select y.* from app.inbound_mail y where y.id = x.id offset 0) m where x.home = any (p_convs)
  union all select app._inbox_sent_conv(s.lead_id), s.sent_at, 'email', true, split_part(t.name, ' ', 1), s.subject, coalesce(s.body, ''), false, case o.status when 'failed' then 'Did not arrive' when 'suppressed' then 'Not sent' when 'queued' then 'On its way' end
    from app.lead_email_sent s left join app.staff t on t.id = s.staff_id left join app.notification_outbox o on o.id = s.outbox_id
   where s.lead_id = any ((select app._inbox_sent_ids(p_convs))::text[]) $$;

-- where an email in this conversation goes: a customer to their own address, a lead to the one on the lead, all else to who wrote last
create function app._inbox_to(p_conv text, p_rows app.inbox_at[]) returns text language sql stable set search_path = app, pg_temp as $$
  select lower(btrim(case when app._inbox_is_person(p_conv) then app._inbox_card(p_conv) ->> 'email' else (select r.email from unnest(p_rows) r where r.conv = p_conv and r.email is not null
    order by p_conv like 'lead:%' and r.channel = 'form' desc, r.channel = 'email' desc, r.last_at desc limit 1) end)) $$;

-- the ways this thread can be answered: [{channel, id, to}]. Email: id is what app.lead_email_send takes, in the conversation they
-- wrote in last with an address (an email, a form or a chat), and last the address of the customer. Our own messages never decide it
create function app._inbox_ways(p_staff uuid, p_key text, p_rows app.inbox_at[]) returns jsonb language sql stable set search_path = app, pg_temp as $$
  with a as materialized (select x.*, case when app._inbox_is_person(x.key) then x.key end as person from unnest(p_rows) x where x.key = p_key),
  w as (
    (select 'chat' as channel, substr(a.conv, 6) as id, null::text as "to", a.last_at from a where a.channel = 'chat' and app._inbox_can(p_staff, 'chat', a.person, a.lead) order by a.last_at desc limit 1)
    union all (select 'text', a.conv, a.phone, a.last_at from a where a.channel = 'text' and app._inbox_can(p_staff, 'text', a.person, a.lead) order by a.last_at desc limit 1)
    union all (select 'email', case when e.conv like 'lead:%' then substr(e.conv, 6) else 'inbox:' || e.conv end, t."to", e.last_at from (
        select a.conv, a.last_at, case when a.channel = 'email' then 1 else 2 end as n, case when a.channel = 'email' then a.last_at else coalesce(a.in_at, a.last_at) end as wrote_at from a where a.email is not null and app._inbox_can(p_staff, 'email', a.person, a.lead)
        union all select p_key, null, 3, null where app._inbox_is_person(p_key) and app._inbox_can(p_staff, 'email', p_key, null)) e
      cross join lateral (select app._inbox_to(e.conv, p_rows) as "to") t where t."to" is not null order by e.wrote_at desc nulls last, e.n limit 1))
  select coalesce(jsonb_agg(jsonb_build_object('channel', w.channel, 'id', w.id, 'to', w."to") order by w.last_at desc nulls last), '[]') from w $$;

-- may they take it, give it back or say it needs no answer (p_do: take, release, done or undone): who may answer it. Where there is no way to
-- answer, because we have no address, who could write to them if there were one. To read it, or to link it, is not enough
create function app._inbox_may(p_staff uuid, p_do text, p_key text, p_rows app.inbox_at[]) returns boolean language sql stable set search_path = app, pg_temp as $$
  select app._inbox_ways(p_staff, p_key, p_rows) <> '[]' or coalesce((select bool_and(a.channel <> 'chat' and a.email is null) and bool_or(app._inbox_can(p_staff, 'email', case when app._inbox_is_person(a.key) then a.key end, a.lead))
    from unnest(p_rows) a where a.key = p_key), false) $$;

create function app._inbox_row(t record) returns jsonb language plpgsql stable set search_path = app, pg_temp as $$
declare v_card jsonb := case when app._inbox_is_person(t.key) then app._inbox_card(t.key) end;
begin
  return jsonb_build_object('c', t.key, 'name', coalesce(v_card ->> 'label', t.name, t.email, t.phone), 'channels', t.channels, 'words', left(btrim(regexp_replace(coalesce(t.words, ''), '\s+', ' ', 'g')), 160), 'ours', coalesce(t.ours_last, false), 'at', t.last_at,
    'waits', t.waits, 'since', t.since, 'unread', t.unread, 'linked', v_card is not null, 'with', (select split_part(s.name, ' ', 1) from app.staff s where s.id = t.assigned_to));
end $$;

-- the rows come from arrays, whose size the planner does not know: without this it compares every row with every other
-- p_link: how many have a suggestion, of a large inbox, where p_rows are only the threads this look may show and the suggestions are kept
create function app._inbox_list(p_staff uuid, p_tab text, p_q text, p_from int, p_rows app.inbox_at[], p_link int default null) returns jsonb language plpgsql stable set search_path = app, pg_temp set jit = off set enable_nestloop = off as $$
declare v_all boolean := app._inbox_role(p_staff) = 'admin';   -- who reads a masked address must not find it letter by letter; _inbox_find knows the addresses they may read
begin
  return (
    with h as materialized (select x.*, x.assigned_to is not distinct from p_staff and x.assigned_to is not null as mine from app._inbox_threads(p_staff, p_rows) x),
    g as materialized (select x.key, x.person from app._inbox_guesses(case when p_link is null then p_rows end) x join h on h.key = x.key
      union all select h.key, min(x.guess) from h join app.inbox_row x on x.key = h.key where p_link is not null and x.guess is not null and (x.guess like 'lead:%' or x.guess in (select q.person from app._inbox_people() q)) group by 1),
    f as materialized (select f.key from app._inbox_find(p_q) f where p_q is not null),
    s as (select h.*, g.person as guess from h left join g on g.key = h.key
      where case when p_q is not null then h.key in (select f.key from f) or lower(concat_ws(' ', h.name, case when h.mine or v_all then h.email end, case when h.mine or v_all then h.phone end, h.words)) like '%' || replace(replace(p_q, '\', '\\'), '%', '\%') || '%'
        else case p_tab when 'waiting' then h.waits when 'mine' then h.mine when 'link' then g.person is not null when 'aside' then h.aside else not h.aside end end
      order by h.waits desc, h.last_at desc nulls last, h.key offset p_from limit 51)
    select jsonb_build_object('rows', (select coalesce(jsonb_agg(app._inbox_row(x) || jsonb_build_object('guess', coalesce(app._inbox_card(x.guess) ->> 'label', case when x.guess is not null then 'a lead' end)) order by x.waits desc, x.last_at desc nulls last, x.key), '[]') from (select * from s limit 50) x), 'more', (select count(*) > 50 from s),
      'counts', jsonb_build_object('waiting', (select count(*) from h where h.waits), 'mine', (select count(*) from h where h.mine and h.waits), 'link', coalesce(p_link, (select count(*) from g)))));
end $$;

-- ---- a large inbox. app.inbox_row holds it; a small one, or one whose minute job stopped, is built for each look as before
create function app._inbox_big() returns integer language sql immutable set search_path = pg_catalog as $$ select 2000 $$;
create function app._inbox_ready() returns boolean language sql stable set search_path = app, pg_temp as $$ select exists (select 1 from app.inbox_sync where full_at is not null and ticked_at > now() - interval '5 minutes') $$;
create function app._inbox_sigs(p_convs text[] default null) returns table (conv text, sig bigint) language sql stable set search_path = app, pg_temp set jit = off as $$ select r.conv, bit_xor(hash_record_extended(r, 0)) # count(*) from app._inbox_raw(p_convs) r group by r.conv $$;

-- these conversations changed: their threads, and all that depends on them, are read again
create function app._inbox_refresh(p_convs text[]) returns void language plpgsql set search_path = app, pg_temp as $$
declare v_all text[]; v_new text[]; v_rows app.inbox_at[]; v_keys text[]; v_guess boolean;
begin
  perform pg_advisory_xact_lock(hashtext('app.inbox_wait'));
  select array_agg(distinct c) into v_all from (select unnest(p_convs) union select x.conv from app.inbox_row x where x.key in (select y.key from app.inbox_row y where y.conv = any (p_convs))) q(c) where c is not null;
  -- an email is for the seller of the lead with its address: also when that lead has another address now, or is gone
  select v_all || coalesce(array_agg(distinct x.conv), '{}') into v_all from app.inbox_row x where x.sees = any (select substr(c, 6) from unnest(v_all) c where c like 'lead:%') and x.conv <> all (v_all);
  v_new := v_all;
  while cardinality(v_all) <= 2000 loop
    select array_agg(distinct n) into v_new from (select * from app._inbox_near(v_new)
      -- an email from the address of one lead is for the seller of that lead
      union select m.conv from app.lead l join app.inbound_mail m on m.from_address = lower(btrim(l.email)) where l.id = any ((select app._inbox_ids(v_new, 'lead'))::uuid[])) x(n) where n <> all (v_all);
    exit when v_new is null;
    v_all := v_all || v_new;
  end loop;
  -- too many hang together: all of it again, by the next minute
  if v_new is not null then update app.inbox_sync set full_at = null where full_at is not null; return; end if;
  select array_agg(a) into v_rows from app._inbox_all(v_all) a;
  with d as (delete from app.inbox_row x where x.conv = any (v_all) returning x.key, x.guess) select array_agg(distinct d.key), count(d.guess) > 0 into v_keys, v_guess from d;
  insert into app.inbox_row select a.*, null from unnest(v_rows) a;
  update app.inbox_row x set guess = g.person from app._inbox_guesses(v_rows) g where x.key = g.key;
  if v_guess or found then delete from app.inbox_links where true; end if;
  delete from app.inbox_sig x where x.conv = any (v_all);
  insert into app.inbox_sig select g.conv, g.sig from app._inbox_sigs(v_all) g where g.conv = any (v_all);
  perform app._inbox_wait_fill(v_rows, (select array_agg(distinct k) from (select unnest(v_keys) union select a.key from unnest(v_rows) a) q(k)));
end $$;
-- all of it. Null: the inbox is small, nothing is kept
create function app._inbox_fill(p_rows app.inbox_at[]) returns void language plpgsql set search_path = app, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtext('app.inbox_wait'));
  delete from app.inbox_row where true;
  delete from app.inbox_sig where true;
  delete from app.inbox_links where true;
  if p_rows is not null then
    insert into app.inbox_row select a.*, g.person from unnest(p_rows) a left join app._inbox_guesses(p_rows) g on g.key = a.key;
    insert into app.inbox_sig select * from app._inbox_sigs();
  end if;
  update app.inbox_sync set full_at = case when p_rows is not null then now() end, ticked_at = now() where one;
end $$;
-- what came in since the last minute, and is not in yet
create function app._inbox_fresh() returns void language plpgsql set search_path = app, pg_temp as $$
declare v_since timestamptz := (select least(ticked_at, now()) - interval '1 minute' from app.inbox_sync); v_mails text[]; v_new text[];
begin
  select array_agg(distinct m.conv) into v_mails from app.inbound_mail m where m.received_at >= v_since or m.created_at >= v_since or m.filed_at >= v_since;
  select array_agg(distinct c) into v_new from (select app._inbox_chats_since(v_since) union select o.conv from app._inbox_own() o where greatest(o.in_at, o.out_at, o.last_at) >= v_since
    union select x.home from app._inbox_mails(v_mails) x where v_mails is not null union select unnest(v_mails) union select app._inbox_sent_conv(s.lead_id) from app.lead_email_sent s where s.sent_at >= v_since) q(c);
  -- a flood is for the minute job
  if v_new is null or cardinality(v_new) > 500 then return; end if;
  select array_agg(n.conv) into v_new from app._inbox_sigs(v_new) n left join app.inbox_sig g on g.conv = n.conv where n.conv = any (v_new) and g.sig is distinct from n.sig;
  -- somebody else is at it: this look goes without
  if v_new is not null and pg_try_advisory_xact_lock(hashtext('app.inbox_wait')) then perform app._inbox_refresh(v_new); end if;
end $$;
-- one look at the list: who waits (app.inbox_wait) and the newest, as many as this page needs, and only those are put together
create function app._inbox_look(p_staff uuid, p_tab text, p_q text, p_from int) returns jsonb language plpgsql set search_path = app, pg_temp set jit = off as $$
declare v_rows app.inbox_at[]; v_keys text[]; v_cut timestamptz; v_seen int; v_need int := p_from + 51; v_limit int := greatest(200, (p_from + 51) * 3); v_link int;
begin
  select x.n into v_link from app.inbox_links x where x.staff = p_staff and x.at > now() - interval '1 minute';
  if v_link is null then
    with r as materialized (select distinct x.key, x.sees, x.aside from app.inbox_row x where x.guess is not null and (x.guess like 'lead:%' or x.guess in (select q.person from app._inbox_people() q))),
    v as materialized (select coalesce(q.sees, '') as sees from (select distinct r.sees from r) q where app._inbox_sees(p_staff, null, q.sees))
    select count(distinct r.key) into v_link from r join v on v.sees = coalesce(r.sees, '') where not r.aside or r.sees is not null or (select app._inbox_sees_aside(p_staff));
    insert into app.inbox_links values (p_staff, v_link, now()) on conflict (staff) do update set n = excluded.n, at = excluded.at;
  end if;
  if p_q is not null then select array_agg(row(x.key, x.lead, x.link, x.apart, x.assigned_to, x.done_at, x.conv, x.channel, x.name, x.email, x.phone, x.in_at, x.out_at, x.last_at, x.words, x.ours_last, x.seen_at, x.aside, x.sees)::app.inbox_at) into v_rows from app.inbox_row x;
    return app._inbox_list(p_staff, p_tab, p_q, p_from, v_rows, v_link);
  end if;
  loop
    select array_agg(distinct q.key), min(q.last_at), count(*) into v_keys, v_cut, v_seen from (
      (select x.key, x.last_at from app.inbox_row x where p_tab not in ('waiting', 'mine', 'link', 'aside') order by x.last_at desc nulls last limit v_limit)
      union all (select x.key, x.last_at from app.inbox_row x where p_tab = 'link' and x.guess is not null order by x.last_at desc nulls last limit v_limit)
      union all (select x.key, x.last_at from app.inbox_row x where p_tab = 'aside' and x.aside order by x.last_at desc nulls last limit v_limit)) q;
    select array_agg(row(x.key, x.lead, x.link, x.apart, x.assigned_to, x.done_at, x.conv, x.channel, x.name, x.email, x.phone, x.in_at, x.out_at, x.last_at, x.words, x.ours_last, x.seen_at, x.aside, x.sees)::app.inbox_at) into v_rows
      from app.inbox_row x where x.key in (select unnest(v_keys) union select w.key from app.inbox_wait w union select y.key from app.inbox_row y where p_tab = 'mine' and y.assigned_to = p_staff);
    exit when v_seen < v_limit or (select count(*) from app._inbox_threads(p_staff, v_rows) t where t.last_at > v_cut and t.key = any (v_keys) and t.aside = (p_tab = 'aside')) >= v_need;
    v_limit := v_limit * 4;
  end loop;
  return app._inbox_list(p_staff, p_tab, null, p_from, v_rows, v_link);
end $$;

-- ---- what a door calls. p.what:
--   list     tab waiting, mine, link, all or aside; q; from. Who waits first, then newest first
--   thread   c (a thread or a conversation in it). Opening it marks it read for those who may answer
--   history  person (or c), only: message, site, update or work; before
--   find     q: a customer or a lead to link to
create function app.inbox_read(p_staff uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = app, pg_temp as $$
declare v_what text := coalesce(p ->> 'what', 'list'); v_tab text := coalesce(p ->> 'tab', 'waiting'); v_q text := nullif(lower(btrim(left(p ->> 'q', 80))), ''); v_from int := greatest(coalesce((p ->> 'from')::int, 0), 0);
  v_key text; v_person text; v_lead text; v_before timestamptz := coalesce((p ->> 'before')::timestamptz, 'infinity'); v_convs text[]; v_all app.inbox_at[]; v_guess text; v_ways jsonb; r record; t record;
begin
  if p_staff is null or app._inbox_agent(p_staff) then raise exception 'The inbox is for people.' using errcode = '42501'; end if;
  if v_what = 'find' then
    if length(coalesce(v_q, '')) < 2 then return '[]'; end if;
    return (select coalesce(jsonb_agg(jsonb_build_object('key', f.key, 'label', f.label, 'detail', f.detail)), '[]') from (select x.* from app._inbox_find(v_q) x
      where app._inbox_sees(p_staff, case when x.key not like 'lead:%' then x.key end, case when x.key like 'lead:%' then substr(x.key, 6) end) limit 12) f);
  end if;
  if v_what = 'list' and app._inbox_ready() then
    perform app._inbox_fresh();
    if app._inbox_ready() then return app._inbox_look(p_staff, v_tab, v_q, v_from); end if;
  end if;
  if v_what = 'list' then
    select array_agg(a) into v_all from app._inbox_all() a;
    return app._inbox_list(p_staff, v_tab, v_q, v_from, v_all);
  end if;

  select array_agg(a), min(a.key) into v_all, v_key from app._inbox_thread(coalesce(p ->> 'c', p ->> 'person')) a;
  if v_key is null and v_what = 'history' and app._inbox_is_person(p ->> 'person') then v_key := p ->> 'person'; end if;
  v_person := case when app._inbox_is_person(v_key) then v_key end;
  select coalesce(array_agg(distinct a.conv), '{}'), max(a.lead) into v_convs, v_lead from unnest(v_all) a where app._inbox_sees(p_staff, v_person, a.sees) and (not a.aside or a.sees is not null or v_person is not null or app._inbox_sees_aside(p_staff));
  if v_key is null or (v_convs = '{}' and not (v_what = 'history' and app._inbox_sees(p_staff, v_person, null))) then raise exception 'That conversation was not found.' using errcode = 'P0001'; end if;

  if v_what = 'history' then
    return (with e as (
        select l.at, 'message' as kind, l.channel, l.sent, l.who, l.subject as title, l.body as detail, null::text as url, l.note, l.state, l.conv from app._inbox_lines(v_convs) l where l.at < v_before and coalesce(p ->> 'only', 'message') = 'message'
        union all select x.at, x.kind, null, null, null, x.title, x.detail, x.url, false, null, null from app._inbox_events(v_person, v_before) x where x.at < v_before and x.kind = coalesce(p ->> 'only', x.kind)),
      s as (select * from e order by e.at desc limit 41)
      select jsonb_build_object('rows', (select coalesce(jsonb_agg(jsonb_strip_nulls(to_jsonb(x)) order by x.at desc), '[]') from (select * from s limit 40) x), 'more', (select count(*) > 40 from s)));
  elsif v_what <> 'thread' then raise exception 'There is no such list.' using errcode = '22023';
  end if;

  select x.* into t from app._inbox_threads(p_staff, v_all) x;
  v_ways := app._inbox_ways(p_staff, v_key, v_all);
  -- a person who only reads leaves it unread for those who answer
  if v_ways <> '[]' then
    insert into app.inbox_state as s (conv, read_at) select c, now() from unnest(v_convs) c on conflict (conv) do update set read_at = now();
    update app.inbox_row set seen_at = now() where conv = any (v_convs);
    for r in select substr(c, 6) as id from unnest(v_convs) c where c like 'chat:%' loop perform app._inbox_chat_read(p_staff, r.id); end loop;
    perform app._inbox_opened(p_staff, v_convs);
  end if;
  select g.person into v_guess from app._inbox_guesses(v_all) g;
  return app._inbox_row(t) || jsonb_build_object('person', v_person, 'card', app._inbox_card(v_person), 'email', t.email, 'phone', t.phone, 'lead', v_lead, 'ways', v_ways, 'can_link', app._inbox_can(p_staff, 'link', v_person, v_lead),
    'can_take', app._inbox_may(p_staff, 'take', v_key, v_all), 'can_done', app._inbox_may(p_staff, 'done', v_key, v_all), 'mine', coalesce(t.assigned_to = p_staff, false),
    'guess', case when v_guess is not null then jsonb_build_object('key', v_guess, 'label', coalesce(app._inbox_card(v_guess) ->> 'label', 'this lead')) end,
    'parts', (select coalesce(jsonb_agg(jsonb_build_object('conv', q.conv, 'channel', q.channel, 'at', q.at, 'link', q.link) order by q.at desc), '[]') from (select a.conv, min(a.channel) as channel, max(a.last_at) as at, max(a.link) as link from unnest(v_all) a where a.conv = any (v_convs) group by a.conv) q),
    'lines', (select coalesce(jsonb_agg(jsonb_strip_nulls(to_jsonb(l)) order by l.at), '[]') from (select * from app._inbox_lines(v_convs) x order by x.at desc limit 200) l),
    'more', (select count(*) > 200 from app._inbox_lines(v_convs)));
end $$;

-- the number in the menu: the same as the list counts, from the few rows of who waits. p_keys: only these threads
create function app._inbox_wait_fill(p_rows app.inbox_at[], p_keys text[] default null) returns void language plpgsql set search_path = app, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtext('app.inbox_wait'));
  with g as materialized (select a.key, coalesce(a.sees, '') as lead, max(a.in_at) as in_at, greatest(max(a.out_at), max(a.done_at)) as out_at from unnest(p_rows) a group by 1, 2),
  n as materialized (select g.* from g where g.key in (select w.key from g w where w.in_at > coalesce(w.out_at, '-infinity'))),
  d as (delete from app.inbox_wait x where (p_keys is null or x.key = any (p_keys)) and not exists (select 1 from n where n.key = x.key and n.lead = x.lead))
  insert into app.inbox_wait as x (key, lead, in_at, out_at) select n.key, n.lead, n.in_at, n.out_at from n
    on conflict (key, lead) do update set in_at = excluded.in_at, out_at = excluded.out_at where (x.in_at, x.out_at) is distinct from (excluded.in_at, excluded.out_at);
end $$;
create function app.inbox_wait_fill() returns void language sql security definer set search_path = app, pg_temp as $$ select app._inbox_wait_fill((select array_agg(a) from app._inbox_all() a)) $$;
-- after something was done: the threads these conversations are in now
create function app._inbox_wait_of(p_convs text[]) returns void language plpgsql set search_path = app, pg_temp as $$
declare v_rows app.inbox_at[];
begin
  if app._inbox_ready() then
    perform app._inbox_refresh(p_convs);
    if app._inbox_ready() then return; end if;
  end if;
  select array_agg(distinct a) into v_rows from unnest(p_convs) c cross join lateral app._inbox_thread(c) a where c is not null;
  perform app._inbox_wait_fill(v_rows, (select array_agg(x) from (select unnest(p_convs) union select a.key from unnest(v_rows) a) k(x)));
end $$;
create function app.inbox_waiting(p_staff uuid) returns integer language sql stable security definer set search_path = app, pg_temp as $$
  select count(*)::int from (select w.key from app.inbox_wait w where app._inbox_sees(p_staff, case when app._inbox_is_person(w.key) then w.key end, nullif(w.lead, ''))
    group by w.key having max(w.in_at) > coalesce(max(w.out_at), '-infinity')) t $$;

-- the first day: what waits for more than a week (old leads still new, old texts, old chats) is done. A newer message waits as always. Call
-- this once, after the hooks are written
create function app.inbox_start() returns integer language plpgsql security definer set search_path = app, pg_temp as $$
declare n integer;
begin
  insert into app.inbox_state as s (conv, done_at) select a.conv, max(a.in_at) from app._inbox_all() a where a.in_at < now() - interval '7 days' and a.conv not like 'text:%' group by a.conv -- TokenRocket: a client's message on a project waits until somebody answers it
    on conflict (conv) do update set done_at = greatest(s.done_at, excluded.done_at);
  get diagnostics n = row_count;
  perform app.inbox_wait_fill();
  update app.inbox_sync set full_at = null where one;
  return n;
end $$;

-- somebody answered: the watch stops, leads in the thread were reached, and it is theirs when nobody had it
create function app._inbox_after(p_staff uuid, p_conv text, p_skip text default null) returns void
language plpgsql set search_path = app, pg_temp as $$
declare v_key text; v_convs text[]; r record;
begin
  select min(a.key), array_agg(distinct a.conv) into v_key, v_convs from app._inbox_thread(p_conv) a;
  if v_key is null then return; end if;
  delete from app.inbox_wait where key = v_key;
  insert into app.inbox_state (conv) select unnest(v_convs) on conflict do nothing;
  if not app._inbox_agent(p_staff) and not exists (select 1 from app.inbox_state s where s.conv = any (v_convs) and s.assigned_to is not null) then update app.inbox_state set assigned_to = p_staff where conv = any (v_convs); end if;
  -- sees, not the lead itself: a lead an email became has the seller of the lead it answers, and nobody else would answer it
  for r in select distinct a.conv as c, a.sees from app._inbox_thread(p_conv) a loop
    perform app.reply_out(jsonb_build_object('channel', 'email', 'ref', r.c, 'by', case when app._inbox_agent(p_staff) then 'assistant' else 'person' end));
    if r.c like 'lead:%' and r.c is distinct from p_skip and app._inbox_sees(p_staff, case when app._inbox_is_person(v_key) then v_key end, r.sees) then perform app._inbox_lead_answered(p_staff, substr(r.c, 6)); end if;
  end loop;
  if app._inbox_ready() then perform app._inbox_refresh(v_convs); end if;
  perform app.live_bump(array['messages', 'todos']);
end $$;

-- what the reply watch counts for a conversation: an email under its key, all else under its id
create function app._inbox_event_of(p_channel text, p_ref text, p_conv text) returns boolean language sql immutable set search_path = pg_catalog as $$ select p_ref = case when p_channel = 'email' then p_conv else split_part(p_conv, ':', 2) end $$;
-- a visitor whose chat was closed as needing no answer writes again: it waits for a person, as before. A bare "thanks" does not
do $do$ begin
  if to_regprocedure('app.chat_visitor_message(text, text)') is not null then
    perform pg_temp.patch_fn('app.chat_visitor_message(text, text)'::regprocedure, $old$set status = 'ai', closed_at = null, closed_reason = null where id = c.id returning * into c;$old$,
      $new$set status = case when w.again then 'waiting' else 'ai' end, human_requested_at = case when w.again then now() else human_requested_at end, closed_at = null, closed_reason = null
      from (select c.closed_reason = 'staff' and not app.message_is_closing(v_body) and exists (select 1 from app.inbox_state s where s.conv = 'chat:' || c.id and s.done_at is not null) as again) w where id = c.id returning app.chat_conversation.* into c;$new$);
  end if;
end $do$;

-- p.do: link (c, to), unlink (conv), take, release, done (no answer needed; at: the newest message the person saw), undone, reply (channel chat or text, id, body)
-- An email goes through app.lead_email_send with the id of app._inbox_ways.
create function app.inbox_do(p_staff uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = app, pg_temp as $$
declare v_do text := p ->> 'do'; v_key text; v_person text; v_lead text; v_convs text[]; v_to text := p ->> 'to'; v_was text; v_chat text; v_conv text; v_seen timestamptz; v_rows app.inbox_at[];
begin
  if p_staff is null or app._inbox_agent(p_staff) then raise exception 'The inbox is for people.' using errcode = '42501'; end if;
  select array_agg(a), min(a.key) into v_rows, v_key from app._inbox_thread(coalesce(p ->> 'conv', p ->> 'c')) a;
  v_person := case when app._inbox_is_person(v_key) then v_key end;
  select array_agg(distinct a.conv), max(a.lead) into v_convs, v_lead from unnest(v_rows) a where (p ->> 'conv' is null or a.conv = p ->> 'conv') and app._inbox_sees(p_staff, v_person, a.sees)
    and (not a.aside or a.sees is not null or v_person is not null or app._inbox_sees_aside(p_staff));
  if v_convs is null then raise exception 'That conversation was not found.' using errcode = 'P0001'; end if;
  if v_do in ('link', 'unlink') then
    if not app._inbox_can(p_staff, 'link', v_person, v_lead) then raise exception 'You can read this conversation, not change it.' using errcode = '42501'; end if;
  elsif not app._inbox_may(p_staff, v_do, v_key, v_rows) then raise exception 'You can read this conversation, not answer it.' using errcode = '42501';
  end if;
  insert into app.inbox_state (conv) select unnest(v_convs) on conflict do nothing;
  case v_do
    when 'link' then
      if v_person is not null then raise exception 'This conversation already belongs to somebody. Take it off them first.' using errcode = 'P0001'; end if;
      if v_to like 'lead:%' then
        if v_lead is not null or not exists (select 1 from app._inbox_thread(v_to) a where a.conv = v_to and app._inbox_sees(p_staff, null, substr(v_to, 6))) then raise exception 'Choose a customer or a lead from the list.' using errcode = 'P0001'; end if;
      elsif v_to is null or not app._inbox_is_person(v_to) or app._inbox_card(v_to) is null or not app._inbox_sees(p_staff, v_to, null) then raise exception 'Choose a customer or a lead from the list.' using errcode = 'P0001';
      end if;
      -- the others of the thread follow the one they belong to
      v_convs := array[coalesce(p ->> 'conv', v_key)];
      update app.inbox_state set link_to = v_to, linked_by = p_staff, linked_at = now(), apart = false where conv = any (v_convs);
    when 'unlink' then
      -- without conv: "Not them" on a suggestion
      if p ->> 'conv' is null and v_person is not null or p ->> 'conv' = v_person then raise exception 'Choose the conversation that is not theirs.' using errcode = 'P0001'; end if;
      v_convs := array[coalesce(p ->> 'conv', v_key)];
      select coalesce(s.link_to, nullif(v_key, s.conv)) into v_was from app.inbox_state s where s.conv = v_convs[1];
      -- what a person linked can be suggested again. What was joined by itself stays apart
      update app.inbox_state set apart = link_to is null, link_to = null, linked_by = null, linked_at = null where conv = v_convs[1];
    when 'take' then
      update app.inbox_state set assigned_to = p_staff where conv = any (v_convs);
      for v_chat in select substr(c, 6) from unnest(v_convs) c where c like 'chat:%' loop perform app._inbox_chat_do(p_staff, v_chat, 'take', null); end loop;
      for v_conv in select c from unnest(v_convs) c where c like 'lead:%' loop perform app._inbox_lead_do(p_staff, substr(v_conv, 6), v_do); end loop;
    when 'release' then
      update app.inbox_state set assigned_to = null where conv = any (v_convs);
      for v_chat in select substr(c, 6) from unnest(v_convs) c where c like 'chat:%' loop perform app._inbox_chat_do(p_staff, v_chat, 'release', null); end loop;
      for v_conv in select c from unnest(v_convs) c where c like 'lead:%' loop perform app._inbox_lead_do(p_staff, substr(v_conv, 6), v_do); end loop;
    when 'done' then
      -- a message that came in while they read still waits
      v_seen := least(coalesce((p ->> 'at')::timestamptz, now()), now());
      update app.inbox_state set done_at = v_seen where conv = any (v_convs);
      for v_conv in select a.conv from unnest(v_rows) a where a.conv = any (v_convs) group by a.conv having coalesce(max(a.in_at), '-infinity') <= v_seen loop
        -- the reminder of the email, and that of a chat or a text, which is under the id alone
        perform app.reply_out(jsonb_build_object('channel', e.channel, 'ref', e.ref, 'by', 'person', 'at', v_seen)) from app.reply_event e where e.replied_at is null and app._inbox_event_of(e.channel, e.ref, v_conv);
        if v_conv like 'lead:%' then perform app._inbox_lead_do(p_staff, substr(v_conv, 6), v_do); elsif v_conv like 'chat:%' then perform app._inbox_chat_do(p_staff, substr(v_conv, 6), v_do, v_seen::text); end if;
      end loop;
    when 'undone' then
      for v_conv, v_seen in select s.conv, s.done_at from app.inbox_state s where s.conv = any (v_convs) and s.done_at is not null loop
        update app.reply_event e set replied_at = null, replied_by = null, alerted = false where e.replied_at = v_seen and e.replied_by = 'person' and app._inbox_event_of(e.channel, e.ref, v_conv);
        if v_conv like 'lead:%' then perform app._inbox_lead_do(p_staff, substr(v_conv, 6), v_do); elsif v_conv like 'chat:%' then perform app._inbox_chat_do(p_staff, substr(v_conv, 6), v_do, null); end if;
      end loop;
      update app.inbox_state set done_at = null where conv = any (v_convs);
    when 'reply' then
      if not exists (select 1 from jsonb_array_elements(app._inbox_ways(p_staff, v_key, v_rows)) w where w ->> 'channel' = p ->> 'channel' and w ->> 'id' = p ->> 'id') or p ->> 'channel' = 'email' then raise exception 'This conversation cannot be answered that way.' using errcode = 'P0001'; end if;
      if length(btrim(coalesce(p ->> 'body', ''))) not between 1 and 2000 then raise exception 'Write a message of up to 2,000 characters.' using errcode = 'P0001'; end if;
      if p ->> 'channel' = 'chat' then perform app._inbox_chat_do(p_staff, p ->> 'id', 'reply', btrim(p ->> 'body')); else perform app._inbox_text(p_staff, p ->> 'id', btrim(p ->> 'body')); end if;
      perform app._inbox_after(p_staff, v_convs[1]);
    else raise exception 'Choose what to do.' using errcode = '22023';
  end case;
  insert into app.audit_log (actor, action, subject, detail) values (p_staff::text, 'inbox.' || v_do, coalesce(p ->> 'conv', v_key), jsonb_strip_nulls(jsonb_build_object('to', v_to, 'was', v_was, 'convs', to_jsonb(v_convs), 'channel', p ->> 'channel')));
  perform app.live_bump(array['messages', 'todos']);
  perform app._inbox_wait_of(array[v_key, v_convs[1], v_to]);
  return jsonb_build_object('ok', true, 'c', (select max(a.key) from app._inbox_thread(v_convs[1]) a where a.conv = v_convs[1]));
end $$;

-- ---- an email from the inbox goes by the door staff already use (app.lead_email_send): checks, once only, the hourly limit, the outbox
alter function app.lead_email_to(uuid, text) rename to _lead_email_to;
-- 0156 asked for Admin or Sales before all else. It is asked after the client was looked for: a Delivery lead answers their own client,
-- also where that client wrote as a lead
select pg_temp.patch_fn('app._lead_email_to(uuid,text)'::regprocedure, E'\n  perform app.need_role(''admin'', ''sales'');\n', E'\n');
alter function app.lead_email_done(uuid, text, text, text) rename to _lead_email_done;
create function app.lead_email_to(p_staff uuid, p_id text) returns text
language plpgsql stable security definer set search_path = app, pg_temp as $$
declare v_conv text := substr(p_id, 7); v_key text; v_person text; v_lead text; v_sees text; v_to text;
begin
  if p_id not like 'inbox:%' then return app._lead_email_to(p_staff, p_id); end if;
  if app._inbox_agent(p_staff) then raise exception 'The inbox is for people.' using errcode = '42501'; end if;
  select max(a.key), max(a.lead), max(a.sees), app._inbox_to(v_conv, array_agg(a)) into v_key, v_lead, v_sees, v_to from app._inbox_thread(v_conv) a where a.conv = v_conv;
  if v_key is null and app._inbox_is_person(v_conv) then v_key := v_conv; end if;
  v_person := case when app._inbox_is_person(v_key) then v_key end;
  if v_key is null or not app._inbox_sees(p_staff, v_person, v_sees) or v_person = v_conv and app._inbox_card(v_person) is null then raise exception 'That conversation was not found.' using errcode = 'P0001'; end if;
  if not app._inbox_can(p_staff, 'email', v_person, v_lead) then raise exception 'You can read this conversation, not answer it.' using errcode = '42501'; end if;
  return case when v_person = v_conv then app._inbox_card(v_person) ->> 'email' else v_to end;
end $$;
create function app.lead_email_done(p_staff uuid, p_id text, p_subject text, p_body text) returns void
language plpgsql security definer set search_path = app, pg_temp as $$
declare v_conv text := app._inbox_sent_conv(p_id); v_sent bigint;
begin
  select max(id) into v_sent from app.lead_email_sent where lead_id = p_id;
  if p_id not like 'inbox:%' then perform app._lead_email_done(p_staff, p_id, p_subject, p_body);
  else insert into app.audit_log (actor, action, subject, detail) values (p_staff::text, 'inbox.email', v_conv, jsonb_build_object('sent', v_sent));
  end if;
  perform app._inbox_after(p_staff, v_conv, 'lead:' || p_id);
end $$;
-- what we wrote and the row it left in, so that the answer finds it
select pg_temp.patch_fn('app.lead_email_send(uuid, jsonb)'::regprocedure, $old$  perform app.lead_email_done($old$, $new$  update app.lead_email_sent set body = v_body, outbox_id = (select o.id from app.notification_outbox o where o.status = 'queued' and o.created_at = now() and o.to_address = v_to order by o.subject = v_subject desc limit 1)
   where id = (select max(x.id) from app.lead_email_sent x where x.lead_id = v_id);
  perform app.lead_email_done($new$);
-- the address the person saw when they started to write (p.to): another one is not written to
select pg_temp.patch_fn('app.lead_email_send(uuid, jsonb)'::regprocedure, $old$  if not app.email_may_send(v_to, 'transactional')$old$, $new$  if p ->> 'to' is not null and lower(btrim(p ->> 'to')) <> v_to then raise exception 'The address of this conversation changed. Look at it, then send again.' using errcode = 'P0001'; end if;
  if not app.email_may_send(v_to, 'transactional')$new$);

-- ---- an email arrives: the mail door calls this one. p: as app.inbound_mail_take, with words, why and in_reply_to (the ids it answers)
create function app.inbox_mail_in(p jsonb) returns text
language plpgsql security definer set search_path = app, pg_temp as $$
declare v_id text := left(p ->> 'message_id', 300); v_from text := lower(btrim(p ->> 'from')); v_answers uuid; v_ours boolean; v_status text; v_machine boolean := coalesce((p ->> 'automated')::boolean, false); m app.inbound_mail;
begin
  select o.id, lower(btrim(o.to_address)) = v_from into v_answers, v_ours
    from (select distinct k.id from regexp_matches(left(p ->> 'in_reply_to', 8000), '<?([^<>@\s]+)(@[^<>\s]+)?>?', 'g') x, unnest(array[x[1], x[1] || x[2], '<' || x[1] || x[2] || '>']) k(id) where length(k.id) >= 16) t
    join app.notification_outbox o on o.message_id = t.id order by lower(btrim(o.to_address)) = v_from desc, o.created_at desc limit 1;
  -- it answers, from the address we wrote to, an email only that address got: the sender is who we wrote to
  v_status := app.inbound_mail_take(p || jsonb_build_object('proven', coalesce((p ->> 'proven')::boolean, false) or coalesce(v_ours, false)));
  if v_status = 'repeat' then return v_status; end if;
  update app.inbound_mail x set words = case when x.why = 'code' then null else left(nullif(btrim(p ->> 'words'), ''), 20000) end, answers = v_answers, automated = v_machine, why = coalesce(x.why, left(nullif(p ->> 'why', ''), 40)),
      -- a newsletter or a pitch from a stranger waits for nobody. A customer is never filed away by loose words
      status = case when x.status = 'waiting' and not x.known and v_answers is null and nullif(p ->> 'why', '') is not null then 'set aside' else x.status end
    where message_id = v_id returning * into m;
  if m.status in ('waiting', 'filed') and m.lead_id is null and not v_machine and not app.message_is_closing(coalesce(m.words, m.body)) then
    perform app.reply_in(jsonb_build_object('channel', 'email', 'ref', (select x.home from app._inbox_mails() x where x.id = m.id), 'at', m.received_at));
  end if;
  perform app.live_bump(array['messages']);
  return m.status;
end $$;

-- the To do of an email nobody answered says what they wrote and opens the conversation; it goes when the conversation waits no longer
insert into app.reply_channel (channel, label, sort, window_minutes) values ('email', 'Email', 20, 60) on conflict (channel) do nothing;
create function app._inbox_todo_words(p_rows app.inbox_at[]) returns integer
language plpgsql set search_path = app, pg_temp as $$
declare n integer; r record;
begin
  if not exists (select 1 from app.reply_event where channel = 'email' and replied_at is null) then return 0; end if;
  for r in select e.ref from app.reply_event e join (select a.key, max(a.in_at) as in_at, greatest(max(a.out_at), max(a.done_at)) as out_at, array_agg(a.conv) as convs from unnest(p_rows) a group by a.key) t on e.ref = any (t.convs)
      where e.channel = 'email' and e.replied_at is null and t.in_at <= t.out_at loop
    perform app.reply_out(jsonb_build_object('channel', 'email', 'ref', r.ref, 'by', 'person'));
  end loop;
  -- a To do is read by everybody of a role, a lead perhaps not: then the words stay in the conversation
  with l as materialized (select a.conv, max(a.sees) as lead from unnest(p_rows) a group by a.conv),
  w as (select t.id, '/staff/inbox?c=' || c.conv as url, case when exists (select 1 from l where l.conv = c.conv and l.lead is not null) then 'About a lead. Open it to read it.' else 'They wrote: ' || case when length(m.body) > 300 then left(m.body, 297) || '...' else m.body end end as detail
      from app.todo t cross join lateral (select substr(t.source, 24) as conv) c
      left join lateral (select nullif(btrim(regexp_replace(coalesce(nullif(x.words, ''), x.body), '\s+', ' ', 'g')), '') as body from app._inbox_mails(array[c.conv]) h join app.inbound_mail x on x.id = h.id where h.home = c.conv and x.status in ('waiting', 'filed') order by x.received_at desc limit 1) m on true
     where t.done_at is null and t.source like 'reply_unanswered:email:%' and coalesce(jsonb_array_length(nullif(to_jsonb(t) -> 'merged', 'null')), 0) = 0)
  update app.todo t set url = w.url, detail = coalesce(w.detail, t.detail) from w where t.id = w.id and (t.url is distinct from w.url or (w.detail is not null and t.detail is distinct from w.detail));
  get diagnostics n = row_count;
  return n;
end $$;
-- every minute: the inbox is read once for both. A large one is read whole once an hour; in between only what each conversation is made of is
-- compared with the last time, and what changed is read again
create function app.inbox_minute() returns void language plpgsql security definer set search_path = app, pg_temp as $$
declare v_all app.inbox_at[]; v_changed text[]; v_large boolean := (select full_at > now() - interval '1 hour' from app.inbox_sync);
begin
  if v_large then
    select array_agg(coalesce(n.conv, g.conv)) into v_changed from app._inbox_sigs() n full join app.inbox_sig g on g.conv = n.conv where n.sig is distinct from g.sig;
    if v_changed is not null and cardinality(v_changed) <= 1000 then perform app._inbox_refresh(v_changed); end if;
    v_large := coalesce(cardinality(v_changed), 0) <= 1000 and (select full_at is not null from app.inbox_sync);
  end if;
  if v_large then
    select array_agg(row(x.key, x.lead, x.link, x.apart, x.assigned_to, x.done_at, x.conv, x.channel, x.name, x.email, x.phone, x.in_at, x.out_at, x.last_at, x.words, x.ours_last, x.seen_at, x.aside, x.sees)::app.inbox_at) into v_all
      from app.inbox_row x where x.key in (select y.key from app.inbox_row y where y.conv in (select e.ref from app.reply_event e where e.channel = 'email' and e.replied_at is null union select substr(t.source, 24) from app.todo t where t.done_at is null and t.source like 'reply_unanswered:email:%'));
    begin perform app._inbox_todo_words(v_all); exception when others then raise warning 'words of a waiting email: %', sqlerrm; end;
    update app.inbox_sync set ticked_at = now() where one;
    return;
  end if;
  select array_agg(a) into v_all from app._inbox_all() a;
  begin perform app._inbox_todo_words(v_all); exception when others then raise warning 'words of a waiting email: %', sqlerrm; end;
  begin perform app._inbox_wait_fill(v_all); exception when others then raise warning 'who waits in the inbox: %', sqlerrm; end;
  begin
    if cardinality(v_all) > app._inbox_big() then perform app._inbox_fill(v_all); elsif (select full_at is not null or ticked_at is not null from app.inbox_sync) then perform app._inbox_fill(null); update app.inbox_sync set ticked_at = null where one; end if;
  exception when others then raise warning 'the large inbox: %', sqlerrm; end;
end $$;
select pg_temp.patch_fn('app.reply_watch(timestamptz)'::regprocedure, $old$  return jsonb_array_length(r -> 'opened');$old$, $new$  begin perform app.inbox_minute(); exception when others then raise warning 'the inbox: %', sqlerrm; end;
  return jsonb_array_length(r -> 'opened');$new$);

-- ---- two customers became one; a customer asked to be forgotten. Call these where the business does that
create function app.inbox_moved(p_from text, p_into text) returns void language sql security definer set search_path = app, pg_temp as $$
  -- what was theirs stays theirs, also what was joined by itself. Call this before the records move
  insert into app.inbox_state (conv, link_to, linked_at) select distinct a.conv, p_into, now() from app._inbox_all() a where a.key in (p_from, p_into) and not app._inbox_is_person(a.conv)
    on conflict (conv) do update set link_to = excluded.link_to, linked_at = now(), apart = false where app.inbox_state.link_to is distinct from excluded.link_to
      -- linked to a lead: it stays with that lead, and who may see the lead sees it
      and coalesce(app.inbox_state.link_to, '') not like 'lead:%';
  update app.inbox_state set link_to = p_into where link_to = p_from;
  update app.inbound_mail set person = p_into where person = p_from;
  update app.lead_email_sent set lead_id = 'inbox:' || p_into where lead_id = 'inbox:' || p_from;
  update app.inbox_sync set full_at = null where one $$;
-- p_leads: the ids of their leads. Everything in their conversations goes, also what staff linked to them from another address. A lead an
-- email of theirs became loses who and what, its row stays for the numbers
create function app.inbox_forget(p_address text, p_person text, p_leads text[] default '{}') returns void language plpgsql security definer set search_path = app, pg_temp as $$
declare v_mail text := lower(btrim(p_address)); v_convs text[]; v_mails uuid[]; v_made uuid[];
begin
  select array_agg(distinct c) into v_convs from (select a.conv from app._inbox_all() a where a.key = p_person union select p_person union select 'lead:' || x from unnest(p_leads) x
    union select 'lead:' || l.id from app.lead l where lower(btrim(to_jsonb(l) ->> 'email')) = v_mail union select 'mail:' || md5(v_mail) union select 'mailx:' || md5(v_mail)) q(c) where c is not null;
  select array_agg(m.id), array_remove(v_convs || array_agg(distinct x.home) || array_agg('lead:' || m.lead_id), null), array_agg(m.lead_id) into v_mails, v_convs, v_made from app.inbound_mail m join app._inbox_mails() x on x.id = m.id
    where m.from_address = v_mail or m.person = p_person or x.home = any (v_convs) or 'lead:' || m.lead_id = any (v_convs);
  update app.lead set name = null, email = null, phone = null, message = null where id = any (v_made);
  delete from app.lead_email_sent s where app._inbox_sent_conv(s.lead_id) = any (v_convs) or s.outbox_id in (select o.id from app.notification_outbox o where lower(btrim(o.to_address)) = v_mail);
  delete from app.inbound_mail where id = any (v_mails);
  delete from app.todo where source = any (select 'reply_unanswered:email:' || c from unnest(v_convs) c);
  delete from app.reply_event where channel = 'email' and ref = any (v_convs);
  delete from app.inbox_state where link_to = p_person or conv = any (v_convs);
  delete from app.inbox_wait where key = p_person or key = any (v_convs);
  -- nothing of theirs is kept, and a large inbox is read whole again
  delete from app.inbox_row where key = p_person or key = any (v_convs) or conv = any (v_convs);
  update app.inbox_sync set full_at = null where one;
end $$;

-- once a day, as before, but what staff linked and what belongs to a conversation of ours is kept with it
create or replace function app.inbound_mail_clean() returns integer
language sql security definer set search_path = app, pg_temp as $$
  with d as (delete from app.inbound_mail m where m.status = 'system' and m.received_at < now() - interval '30 days' or m.status in ('waiting', 'set aside') and m.received_at < now() - interval '180 days'
      and not exists (select 1 from app.inbox_state s where s.conv = m.conv and s.link_to is not null) and m.id not in (select x.id from app._inbox_mails() x join app.inbound_mail y on y.id = x.id where x.home <> y.conv or x.parent is not null) returning 1) select count(*)::int from d $$;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'app'::regnamespace and (p.proname like '\_inbox\_%' or p.proname like 'inbox\_%' or p.proname in ('_lead_email_to', '_lead_email_done', 'lead_email_to', 'lead_email_done')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    -- a business that pins what the server may call keeps only inbox_read, inbox_do, inbox_waiting, inbox_mail_in and lead_email_send
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- ---- TokenRocket: whose email it is. The key of a client is the id of the account. It was their address, and a key stands in page addresses.
-- Somebody with an enquiry and no account yet is known, but has no key: "at:" and a hash only says that two rows are about the same address
create function app._mail_who(p_email text) returns text language sql stable set search_path = app, pg_temp as $$
  select coalesce((select min(k.id::text) from app.client k where lower(p_email) in (lower(k.email), lower(k.second_email)) and k.closed_at is null), 'at:' || md5(lower(p_email))) $$;
create function app._mail_owner(e app.enquiry) returns text language sql stable set search_path = app, pg_temp as $$
  select coalesce((select k.id::text from app.project o join app.client k on k.id = o.client_id where o.enquiry_id = e.id and k.closed_at is null limit 1), (select app._mail_who(l.email) from app.lead l where l.id = e.lead_id)) $$;
create or replace function app._mail_people(p_address text) returns table (person text, label text) language sql stable set search_path = app, pg_temp as $$
  select k.id::text, k.name from app.client k where p_address in (lower(k.email), lower(k.second_email)) and k.closed_at is null
  union select app._mail_who(l.email), null from app.lead l where lower(l.email) = p_address and exists (select 1 from app.enquiry e where e.lead_id = l.id) and not exists (select 1 from app.client k where p_address in (lower(k.email), lower(k.second_email)) and k.closed_at is null) $$;
create or replace function app._mail_items(p_number text, p_item text) returns table (item text, number text, person text, url text) language sql stable set search_path = app, pg_temp as $$
  select e.id::text, e.number, app._mail_owner(e), case when o.id is null then '/staff/leads/' || e.lead_id else '/staff/projects/' || o.id end
    from app.enquiry e left join app.project o on o.enquiry_id = e.id where replace(e.number, '-', '') = p_number or e.id::text = p_item $$;
create or replace function app._mail_open(p_person text) returns table (number text) language sql stable set search_path = app, pg_temp as $$
  select e.number from app.enquiry e left join app.project o on o.enquiry_id = e.id
   where case when o.id is null then e.status in ('new', 'reviewing', 'proposal') else o.status not in ('closed', 'cancelled') end and app._mail_owner(e) = p_person order by e.created_at desc limit 5 $$;
update app.inbound_mail m set person = nullif(app._mail_who(m.person), 'at:' || md5(lower(m.person))) where m.person is not null;
create function app._mail_no_key() returns trigger language plpgsql set search_path = pg_catalog, pg_temp as $$ begin new.person := null; return new; end $$;
create trigger inbound_mail_no_key before insert or update of person on app.inbound_mail for each row when (new.person like 'at:%') execute function app._mail_no_key();
select pg_temp.patch_fn('app._mail_desk(text,jsonb)'::regprocedure, $o$  perform app.inbound_mail_clean();
$o$, $n$  m.person := coalesce(m.person, (select case when count(distinct x.person) = 1 then min(x.person) end from app._mail_people(m.from_address) x));
  perform app.inbound_mail_clean();
$n$);
revoke all on function app._mail_who(text), app._mail_owner(app.enquiry), app._mail_no_key() from public, anon, authenticated, service_role;

-- ---- TokenRocket: what the inbox shows, who may see it and who answers
create function app._inbox_uuid(p text) returns uuid language sql immutable set search_path = pg_catalog as $$ select case when p ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then p::uuid end $$;
create function app._inbox_role(p_staff uuid) returns text language sql stable set search_path = app, pg_temp as $$ select case when owner then 'admin' else role end from app.staff where id = p_staff and active $$;
-- the client a lead became: staff wrote the proposal to them, or the account was made from the lead. Nothing a visitor typed
create function app._inbox_lead_client(p_lead uuid) returns text language sql stable set search_path = app, pg_temp as $$
  select k.id::text from app.client k where k.closed_at is null and (k.lead_id = p_lead or k.id in (select r.client_id from app.enquiry e join app.proposal r on r.enquiry_id = e.id where e.lead_id = p_lead)) order by k.lead_id = p_lead desc, k.created_at limit 1 $$;
create index if not exists client_lead on app.client (lead_id);

-- forms, the lead every email becomes, and what a client and we wrote on a project (text:<project>). A form nobody sent is no message. A lead
-- waits while nobody answered it; a project that is over waits for nobody, and an update that is no answer stops nothing
create or replace function app._inbox_own(p_convs text[] default null) returns setof app.inbox_conv language sql stable set search_path = app, pg_temp as $$
  select 'lead:' || l.id, case l.source when 'email' then 'email' else 'form' end, nullif(btrim(l.name), ''), lower(nullif(btrim(l.email), '')), null::text, app._inbox_lead_client(l.id), 'lead:' || l.merged_into,
      case when l.status = 'new' and l.last_contact_at is null and l.first_reply_at is null and not app.message_is_closing(coalesce(l.message, '')) then l.created_at end, greatest(l.last_contact_at, l.first_reply_at), l.created_at,
      coalesce(l.message, l.project_name), false, null::timestamptz, l.status = 'spam'
    from app.lead l where (l.source <> 'unfinished_form' or l.last_contact_at is not null) and coalesce(l.name, l.email, l.message, l.telegram) is not null and (p_convs is null or l.id = any ((select app._inbox_ids(p_convs, 'lead'))::uuid[]))
  union all
  select 'text:' || pj.id, 'text', k.name, lower(k.email), null, k.id::text, null, case when pj.status not in ('closed', 'cancelled') then m.asked end, m.answered, m.newest, x.body, x.author = 'staff', null, false
    from app.project pj join app.client k on k.id = pj.client_id and k.closed_at is null
    cross join lateral (select max(y.at) as newest, max(y.at) filter (where y.author = 'client' and not app.message_is_closing(y.body)) as asked, max(y.at) filter (where y.author = 'staff' and not y.meta ? 'waiting') as answered from app.project_message y where y.project_id = pj.id) m
    cross join lateral (select y.body, y.author from app.project_message y where y.project_id = pj.id order by y.at desc limit 1) x
   where p_convs is null or pj.id = any ((select app._inbox_ids(p_convs, 'text'))::uuid[]) $$;
create or replace function app._inbox_own_near(p_convs text[]) returns setof text language sql stable set search_path = app, pg_temp as $$
  with k as (select app._inbox_uuid(c) as id from unnest(p_convs) c where app._inbox_uuid(c) is not null)
  select 'lead:' || l.id from app.lead l where l.merged_into = any ((select app._inbox_ids(p_convs, 'lead'))::uuid[])
  union select 'lead:' || c.lead_id from k join app.client c using (id) where c.lead_id is not null
  union select 'lead:' || e.lead_id from k join app.proposal r on r.client_id = k.id join app.enquiry e on e.id = r.enquiry_id
  union select 'text:' || p.id from k join app.project p on p.client_id = k.id $$;
create index if not exists lead_merged_into on app.lead (merged_into) where merged_into is not null;
-- the note for an agent stands here only when an email names a number that is not theirs. An email says its own words; when it is gone (180 days), the lead still has them.
-- The notes on a lead are between Admin and Sales: Leads is their page, and Delivery reads what was said to the client
create or replace function app._inbox_own_lines(p_convs text[]) returns setof app.inbox_line language sql stable set search_path = app, pg_temp as $$
  with i as (select l.* from app.lead l where l.id = any ((select app._inbox_ids(p_convs, 'lead'))::uuid[]))
  select 'lead:' || i.id, i.created_at, case i.source when 'email' then 'email' else 'form' end, false, i.name, i.project_name, coalesce(nullif(btrim(i.message), ''), nullif(concat_ws(', ', i.stage, i.budget_band, i.timeline, i.chain, array_to_string(i.services, ', ')), ''), 'No message.'), false, null::text
    from i where not exists (select 1 from app.inbound_mail m where m.lead_id = i.id)
  union all select 'lead:' || i.id, n.at, 'form', true, split_part(s.name, ' ', 1), null, n.body, true, null
    from i join app.lead_note n on coalesce(app._inbox_role(app.me()) in ('admin', 'sales'), app.me() is null) and n.lead_id = i.id and n.body not like 'Emailed: %' and (n.author is not null or n.body not like 'This came by email.%' or n.body like '%not the one on it%') left join app.staff s on s.id = n.author
  union all select 'text:' || m.project_id, m.at, 'text', m.author = 'staff', split_part(s.name, ' ', 1), pj.number || ', ' || pj.project_name, m.body, false, null
    from app.project_message m join app.project pj on pj.id = m.project_id left join app.staff s on s.id = m.staff_id where m.project_id = any ((select app._inbox_ids(p_convs, 'text'))::uuid[]) $$;

-- a client with their projects. Only an Admin has the page Clients, so the link is the newest project
create or replace function app._inbox_card(p_person text) returns jsonb language sql stable set search_path = app, pg_temp as $$
  select jsonb_build_object('label', concat_ws(', ', k.name, nullif(k.company, k.name)), 'email', k.email, 'url', coalesce((select '/staff/projects/' || x.id from app.project x where x.client_id = k.id order by x.created_at desc limit 1), case when app.my_role() = 'admin' then '/admin/clients?history=' || k.id end),
      'records', (select coalesce(jsonb_agg(jsonb_build_object('label', q.number, 'status', replace(q.status, '_', ' '), 'url', '/staff/projects/' || q.id) order by q.created_at desc), '[]') from (select * from app.project x where x.client_id = k.id order by x.created_at desc limit 5) q))
    from app.client k where k.id = app._inbox_uuid(p_person) and k.closed_at is null $$;
-- Admin: all. Delivery: the clients of its own projects, as on Messages before. Sales: the clients of its projects and leads, those nobody has,
-- and of the rest what is in the pool or its own, as on Leads. Finance answers no customer and has no inbox
create or replace function app._inbox_sees(p_staff uuid, p_person text, p_lead text) returns boolean language plpgsql stable set search_path = app, pg_temp as $$
declare v_role text := app._inbox_role(p_staff); v_id uuid := app._inbox_uuid(p_person);
begin
  if v_role = 'admin' then return true; end if;
  if v_role is null or v_role not in ('sales', 'delivery') then return false; end if;
  if v_id is not null and exists (select 1 from app.project x where x.client_id = v_id and p_staff in (x.sales_id, x.delivery_id)) then return true; end if;
  if v_role = 'delivery' then return false; end if;
  if v_id is not null then
    return (with l as (select x.owner_id from app.lead x where 'lead:' || x.id in (select * from app._inbox_own_near(array[p_person])))
      select exists (select 1 from l where owner_id = p_staff) or not exists (select 1 from l where owner_id is not null and not app._agent_is(owner_id)) and not exists (select 1 from app.project x where x.client_id = v_id and x.sales_id is not null and not app._agent_is(x.sales_id)));
  end if;
  return p_lead is null or exists (select 1 from app.lead l where l.id = app._inbox_uuid(p_lead) and (l.owner_id is null or l.owner_id = p_staff or app._agent_is(l.owner_id)));
end $$;
-- what was set aside and belongs to nobody (bank notices, sign-in codes, advertising): Admin only. Sales has the list Set aside on Leads, where
-- the words of a code or of the bank do not stand
create or replace function app._inbox_sees_aside(p_staff uuid) returns boolean language sql stable set search_path = app, pg_temp as $$ select coalesce(app._inbox_role(p_staff) = 'admin', false) $$;
-- a lead is emailed by who claimed it ("Take it" claims it). Delivery writes to its clients, and leaves the website chat and the linking to Sales
create or replace function app._inbox_can(p_staff uuid, p_what text, p_person text, p_lead text) returns boolean language sql stable set search_path = app, pg_temp as $$
  select app._inbox_sees(p_staff, p_person, p_lead) and case app._inbox_role(p_staff) when 'admin' then true when 'delivery' then p_what in ('email', 'text')
    when 'sales' then p_what <> 'email' or p_person is not null or p_lead is null or exists (select 1 from app.lead l where l.id = app._inbox_uuid(p_lead) and l.owner_id = p_staff) else false end $$;
create or replace function app._inbox_chat_read(p_staff uuid, p_chat text) returns void language plpgsql set search_path = app, pg_temp as $$ begin if app._inbox_can(p_staff, 'chat', null, null) then perform app.chat_thread(p_staff, jsonb_build_object('id', p_chat)); end if; end $$;
select pg_temp.patch_fn('app._inbox_chat_do(uuid, text, text, text)'::regprocedure, $o$  if p_do in ('done', 'undone') then$o$, $n$  if p_do in ('take', 'release', 'done', 'undone') and not app._inbox_can(p_staff, 'chat', null, null) then return; end if;
  if p_do in ('done', 'undone') then$n$);
-- a lead nobody has is taken before it can be answered: Sales may take it from the pool
create or replace function app._inbox_may(p_staff uuid, p_do text, p_key text, p_rows app.inbox_at[]) returns boolean language sql stable set search_path = app, pg_temp as $$
  select p_do = 'take' and app._inbox_role(p_staff) = 'sales' and exists (select 1 from unnest(p_rows) a join app.lead l on l.id = app._inbox_uuid(a.lead) where a.key = p_key and l.owner_id is null and app._inbox_sees(p_staff, case when app._inbox_is_person(a.key) then a.key end, a.sees)) or
    app._inbox_ways(p_staff, p_key, p_rows) <> '[]' or coalesce((select bool_and(a.channel <> 'chat' and a.email is null) and bool_or(app._inbox_can(p_staff, 'email', case when app._inbox_is_person(a.key) then a.key end, a.lead))
    from unnest(p_rows) a where a.key = p_key), false) $$;
-- who claimed the lead has the conversation, also when they did it on Leads
select pg_temp.patch_fn('app._inbox_all(text[])'::regprocedure, $o$s.link_to, s.assigned_to,$o$, $n$s.link_to, coalesce(s.assigned_to, (select h.owner_id from app.lead h where c.conv like 'lead:%' and h.id = app._inbox_uuid(substr(c.conv, 6)) and not app._agent_is(h.owner_id))) as assigned_to,$n$);
-- the address of a lead is shown to Sales once the lead is theirs, as on Leads
create function app._inbox_address(p_lead app.lead) returns text language sql stable set search_path = app, pg_temp as $$ select case when app._inbox_role(app.me()) = 'admin' or p_lead.owner_id = app.me() then p_lead.email else app.mask(p_lead.email) end $$;
create or replace function app._inbox_find(p_text text) returns table (key text, label text, detail text) language sql stable set search_path = app, pg_temp as $$
  with q as (select '%' || replace(replace(replace(p_text, '\', '\\'), '%', '\%'), '_', '\_') || '%' as t)
  (select k.id::text, k.name, concat_ws(', ', nullif(k.company, k.name), k.email) from app.client k, q where k.closed_at is null
      and (lower(concat_ws(' ', k.name, k.company, k.email, k.second_email)) like q.t or exists (select 1 from app.project x where x.client_id = k.id and lower(x.number || ' ' || x.project_name) like q.t)) order by k.created_at desc limit 20)
  union all (select 'lead:' || l.id, coalesce(l.name, l.project_name, 'Lead'), concat_ws(', ', 'lead', l.project_name, app._inbox_address(l)) from app.lead l, q where l.source <> 'unfinished_form' and l.merged_into is null and l.status <> 'spam'
      and (lower(concat_ws(' ', l.name, l.project_name, app._inbox_address(l))) like q.t or exists (select 1 from app.enquiry e where e.lead_id = l.id and lower(e.number) like q.t)) order by l.created_at desc limit 20) $$;
-- the rule of app._inbox_sees, for all clients in one query: asked for each client it read their projects and leads again
create or replace function app._inbox_people() returns table (person text, email text, phone text) language sql stable set search_path = app, pg_temp as $$
  with me as (select app.me() as id, app._inbox_role(app.me()) as role, array(select z.id from app.staff z where app._agent_is(z.id)) as agents),
  mine as (select x.client_id from app.project x, me where me.role in ('sales', 'delivery') and me.id in (x.sales_id, x.delivery_id)),
  l as (select c.id as client, c.lead_id as lead from app.client c where c.lead_id is not null union select r.client_id, e.lead_id from app.proposal r join app.enquiry e on e.id = r.enquiry_id),
  own as (select l.client from l join app.lead d on d.id = l.lead, me where me.role = 'sales' and d.owner_id = me.id),
  held as (select l.client from l join app.lead d on d.id = l.lead, me where d.owner_id is not null and d.owner_id <> all (me.agents) union select x.client_id from app.project x, me where x.sales_id is not null and x.sales_id <> all (me.agents))
  select k.id::text, lower(x), null::text from me, app.client k cross join unnest(array[k.email, k.second_email]) x where x is not null and k.closed_at is null
    and (me.id is null or me.role = 'admin' or k.id in (select client_id from mine) or k.id in (select client from own) or me.role = 'sales' and not exists (select 1 from held where held.client = k.id)) $$;
-- the way of their projects, proposals and invoices, the updates we sent, and the visits of the browser their form came from
create or replace function app._inbox_events(p_person text, p_before timestamptz) returns table (at timestamptz, kind text, title text, detail text, url text) language sql stable set search_path = app, pg_temp as $$
  with k as (select c.id from app.client c where c.id = app._inbox_uuid(p_person))
  (select e.at, 'work', r.number || ': ' || e.what, r.project_name, '/staff/projects/' || r.id from k join app.project r on r.client_id = k.id
      cross join lateral (values (r.created_at, 'proposal accepted'), (r.signed_at, 'statement of work signed'), (r.started_at, 'started'), (r.delivered_at, 'delivered'), (r.closed_at, 'closed')) e(at, what) where e.at < p_before order by 1 desc limit 60)
  union all (select r.sent_at, 'work', e.number || ': proposal sent', e.project_name, '/staff/proposals/' || r.enquiry_id from k join app.proposal r on r.client_id = k.id join app.enquiry e on e.id = r.enquiry_id where r.sent_at < p_before order by 1 desc limit 60)
  union all (select x.at, 'work', i.number || ': ' || x.what, i.label, '/staff/projects/' || i.project_id from k join app.invoice i on i.client_id = k.id cross join lateral (values (i.issued_at, 'invoice sent'), (i.paid_at, 'invoice paid')) x(at, what) where x.at < p_before order by 1 desc limit 60)
  union all (select n.created_at, 'update', n.code, null, null from k join app.notice n on n.client_id = k.id and n.audience = 'client' and n.code <> 'client_staff_message' where n.created_at < p_before order by 1 desc limit 60)
  union all (select v.first_seen, 'site', v.pages || case when v.pages = 1 then ' page' else ' pages' end || ', last ' || v.path, concat_ws(', ', v.source, v.device), null from app.visit_live v where v.first_seen < p_before
      and v.visitor in (select l.visitor from app.lead l where l.visitor is not null and 'lead:' || l.id in (select * from app._inbox_own_near(array[p_person]))) order by 1 desc limit 60) $$;
-- the second way to answer: the message on the project, as the project page sends it (the client reads it there and gets our email about it)
create or replace function app._inbox_text(p_staff uuid, p_conv text, p_body text) returns void language plpgsql set search_path = app, pg_temp as $$ begin perform app.project_message_send(jsonb_build_object('project_id', substr(p_conv, 6), 'body', p_body)); end $$;
-- the alert about a client's message is read for the whole team once somebody opened it, as on the project page. All else is one person's own
create or replace function app._inbox_opened(p_staff uuid, p_convs text[]) returns void language sql set search_path = app, pg_temp as $$
  update app.alert a set read_at = now() where (a.staff_id = p_staff or a.code = 'client_message') and a.read_at is null and a.code in ('client_message', 'project_unanswered') and exists (select 1 from unnest(p_convs) c where c like 'text:%' and position(substr(c, 6) in a.url) > 0) $$;
create or replace function app._inbox_lead_answered(p_staff uuid, p_lead text) returns void language plpgsql set search_path = app, pg_temp as $$
begin
  update app.lead set status = 'contacted', owner_id = coalesce(owner_id, case when app._inbox_role(p_staff) <> 'delivery' then p_staff end), claimed_at = coalesce(claimed_at, case when app._inbox_role(p_staff) <> 'delivery' then now() end),
    first_reply_at = coalesce(first_reply_at, now()), last_contact_at = now(), updated_at = now() where id = p_lead::uuid and status = 'new';
  if found then perform app.todo_done('lead_reply:' || p_lead); perform app.todo_done('lead_unassigned:' || p_lead); perform app.live_bump(array['leads', 'todos']); end if;
end $$;
-- to take a lead is to claim it, to give it back puts it in the pool, by the functions of Leads and in their words. Delivery claims no lead.
-- No answer needed: contacted, with no day of contact. That ends Unanswered, the agents and the reminders, counts as no answer of ours, and is
-- how undone knows it
create or replace function app._inbox_lead_do(p_staff uuid, p_lead text, p_do text) returns void language plpgsql set search_path = app, pg_temp as $$
declare l app.lead;
begin
  select * into l from app.lead where id = p_lead::uuid and merged_into is null and status not in ('won', 'lost', 'spam');
  if l.id is null then return; end if;
  if p_do = 'take' and l.owner_id is distinct from p_staff and app._inbox_role(p_staff) <> 'delivery' then perform app.lead_claim(jsonb_build_object('id', l.id));
  elsif p_do = 'release' and l.owner_id = p_staff then perform app.lead_release(jsonb_build_object('id', l.id));
  elsif p_do = 'done' and l.status = 'new' and l.first_reply_at is null and l.last_contact_at is null then
    update app.lead set status = 'contacted', updated_at = now() where id = l.id;
    perform app.todo_done('lead_reply:' || l.id); perform app.todo_done('lead_unassigned:' || l.id);
  elsif p_do = 'undone' and l.status = 'contacted' and l.first_reply_at is null and l.last_contact_at is null then
    update app.lead set status = 'new', updated_at = now() where id = l.id;
    update app.todo set done_at = null where id = (select t.id from app.todo t where t.subject = 'lead_reply:' || l.id order by t.created_at desc limit 1);
  end if;
  perform app.live_bump(array['leads']);
end $$;
select pg_temp.patch_fn('app.tick_minute()'::regprocedure, $o$ld.unassigned_alerted_at is null
$o$, $n$ld.unassigned_alerted_at is null and (ld.status <> 'contacted' or ld.last_contact_at is not null)
$n$);
-- a lead that is part of the conversation of a client is answered by who may write to that client, whoever claimed the lead
select pg_temp.patch_fn('app._lead_email_to(uuid, text)'::regprocedure, $o$  select * into l from app.lead where id = p_id::uuid;
$o$, $n$  select * into l from app.lead where id = p_id::uuid;
  if l.id is not null and exists (select 1 from app._inbox_thread('lead:' || l.id) x where x.conv = 'lead:' || l.id and app._inbox_is_person(x.key) and app._inbox_can(p_staff, 'email', x.key, null)) then return l.email; end if;
$n$);

select pg_temp.patch_fn('app._lead_email_to(uuid,text)'::regprocedure, $o$  if l.id is null or not app.lead_seen$o$, $n$  perform app.need_role('admin', 'sales');
  if l.id is null or not app.lead_seen$n$);

-- the alert of a client's message opens the conversation, for who may see it. A colleague who does not work with this client still gets the project
select pg_temp.patch_fn('app.client_post(uuid, jsonb)'::regprocedure, $o$perform app.alert_raise('client_message', 'Message on ' || pj.number, left(v_body, 140), '/staff/projects/' || pj.id);$o$,
  $n$perform app.alert_raise('client_message', 'Message on ' || pj.number, left(v_body, 140), case when app._inbox_sees(t.id, p_client::text, null) then '/staff/inbox?c=text:' || pj.id else '/staff/projects/' || pj.id end, t.id) from app.staff t where t.active;$n$);
-- who opens the project instead has read it too
select pg_temp.patch_fn('app.alert_seen(uuid, uuid[], text)'::regprocedure, $o$where code = 'client_message' and read_at is null and app.alert_points_at(url, p_path);$o$,
  $n$where code = 'client_message' and read_at is null and (app.alert_points_at(url, p_path) or url = '/staff/inbox?c=text:' || substr(rtrim(split_part(p_path, '?', 1), '/'), 17));$n$);

-- ---- the doors
create function app.d_inbox(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare r jsonb; v_what text := coalesce(p ->> 'what', 'list');
begin
  perform app.need_role('admin', 'sales', 'delivery');
  r := app.inbox_read(app.me(), p);
  if app._inbox_role(app.me()) <> 'sales' then return r; end if;
  -- a lead Sales did not claim shows no address, as on Leads
  if v_what = 'list' then
    return r || jsonb_build_object('rows', (select coalesce(jsonb_agg(case when x ->> 'name' like '%@%' and x ->> 'c' like 'lead:%' and not exists (select 1 from app.lead l where l.id = app._inbox_uuid(substr(x ->> 'c', 6)) and l.owner_id = app.me())
      then x || jsonb_build_object('name', app.mask(x ->> 'name')) else x end order by n), '[]') from jsonb_array_elements(r -> 'rows') with ordinality y(x, n)));
  elsif v_what = 'thread' and r ->> 'person' is null and r ->> 'lead' is not null and not exists (select 1 from app.lead l where l.id = app._inbox_uuid(r ->> 'lead') and l.owner_id = app.me()) then
    return r || jsonb_build_object('email', app.mask(r ->> 'email'), 'phone', null, 'name', case when r ->> 'name' like '%@%' then app.mask(r ->> 'name') else r ->> 'name' end);
  end if;
  return r;
end $$;
create function app.d_inbox_do(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$ begin perform app.need_role('admin', 'sales', 'delivery'); return app.inbox_do(app.me(), p); end $$;
-- Unanswered leaves out what needs no answer
select pg_temp.patch_fn('app.d_unanswered(jsonb)'::regprocedure, $o$      where pj.status not in ('closed', 'cancelled')
$o$, $n$      where pj.status not in ('closed', 'cancelled') and m.at > coalesce((select i.done_at from app.inbox_state i where i.conv = 'text:' || pj.id), '-infinity')
$n$);

-- every email is a lead here, so the watch over Leads and its To do do the work: no second watch, and no switch without effect
delete from app.reply_channel where channel = 'email';
-- kept as long as before: 30 days what a machine sent, 180 days the rest, but longer when it is part of a conversation of ours
create or replace function app.inbound_mail_clean() returns integer language sql security definer set search_path = app, pg_temp as $$
  with d as (delete from app.inbound_mail m where m.created_at < now() - case m.status when 'system' then interval '30 days' else interval '180 days' end
      and not exists (select 1 from app.inbox_state s where s.conv = m.conv and s.link_to is not null) and m.id not in (select x.id from app._inbox_mails() x join app.inbound_mail y on y.id = x.id where x.home not in (y.conv, coalesce('lead:' || y.lead_id, '')) or x.parent is not null) returning 1) select count(*)::int from d $$;
-- a deleted account takes its emails away, and our answers in the notes. What was written on a project stays with the project, as before
select pg_temp.patch_fn('app.client_delete_finish(text)'::regprocedure, $o$  perform app.lead_erase(x, c.phone) from unnest$o$, $n$  delete from app.lead_note n using app.lead l where n.lead_id = l.id and (l.id = c.lead_id or lower(l.email) in (lower(c.email), lower(c.second_email))) and n.body ~ '^(Emailed: |This came by email)';
  perform app.inbox_forget(x, c.id::text, (select array_agg(l.id::text) from app.lead l where l.id = c.lead_id or lower(l.email) in (lower(c.email), lower(c.second_email)))) from unnest(array[c.email::text, c.second_email::text]) x where x is not null;
  perform app.lead_erase(x, c.phone) from unnest$n$);

-- the words of the emails sent before today are in the notes of the lead
update app.lead_email_sent s set body = (select substr(n.body, length('Emailed: ' || s.subject) + 3) from app.lead_note n where n.lead_id::text = s.lead_id and n.author = s.staff_id and n.at between s.sent_at - interval '1 minute' and s.sent_at + interval '1 minute' and n.body like 'Emailed: %' limit 1)
 where s.body is null;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'app'::regnamespace and (p.proname like '\_inbox\_%' or p.proname like 'inbox\_%' or p.proname in ('_lead_email_to', '_lead_email_done', 'lead_email_to', 'lead_email_done', 'd_inbox', 'd_inbox_do')) loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f);
  end loop;
end $$;
-- the server hands in an email itself; everything else goes through the door
grant execute on function app.inbox_mail_in(jsonb) to service_role;

-- Emails that were set aside stand on a page, and a person can say "This is a customer" (REQ-150): a customer put there by mistake was lost.
-- Apply after mail-answer.sql.tmpl, with pg_temp.patch_fn (patch-fn.sql.tmpl) in front. It uses the brand's own app._mail_people and
-- app._mail_lead; there is nothing to write again. The page: src/mail-in/MailAside.tsx.

-- what they wrote now, without the earlier emails quoted below it: kept when the email comes in, so the lead never holds the quoted rest
alter table app.inbound_mail add column if not exists words text check (length(words) <= 20000);
select pg_temp.patch_fn('app._mail_desk(text,jsonb)'::regprocedure, $o$  perform app.inbound_mail_clean();
$o$, $n$  perform app.inbound_mail_clean();
  update app.inbound_mail set words = case when v_why = 'code' then null else left(nullif(btrim(p ->> 'words'), ''), 20000) end where id = m.id;
$n$);

-- app.inbound_mail_list('aside'): what was set aside and what a machine sent, newest first, fifty at a time, each with its reason
select pg_temp.patch_fn('app._mail_row(app.inbound_mail)'::regprocedure, $o$'status', m.status,$o$, $n$'status', m.status, 'why', m.why,$n$);
select pg_temp.patch_fn('app.inbound_mail_list(text,timestamptz)'::regprocedure, $o$where status = p_status and$o$, $n$where (status = p_status or p_status = 'aside' and status in ('set aside', 'system')) and$n$);

-- "too many in a day" stops two machines that answer each other. It never stops a person who read the email
select pg_temp.patch_fn('app._mail_desk(text,jsonb)'::regprocedure, $o$if v_today >= 20 then$o$, $n$if v_today >= 20 and p ->> 'by_person' is distinct from 'yes' then$n$);

-- "This is a customer": the email goes on as if it had just come in, by the same function: a lead with the same note, and the same answer.
-- p: id, words. Once only: the row is locked, and an email that has its lead is refused. An email from before its words were kept changes
-- nothing and answers { ok: false, cut: <the whole text> }: passMailOn (src/mail-in/aside.ts) cuts the quoted rest as the intake does and asks again.
create function app.inbound_mail_customer(p jsonb, p_staff uuid) returns jsonb
language plpgsql security definer set search_path = app, pg_temp as $$
declare m app.inbound_mail; v_lead uuid; v_words text;
begin
  if not exists (select 1 from app.staff where id = p_staff and active) then raise exception 'You do not have access.' using errcode = '42501'; end if;
  select * into m from app.inbound_mail where id = (p ->> 'id')::uuid for update;
  if not found then raise exception 'There is no such email.' using errcode = 'P0002'; end if;
  if m.lead_id is not null or m.status not in ('set aside', 'system') then raise exception 'That email is with the team already.' using errcode = '22023'; end if;
  if m.why in ('code', 'bank') then raise exception 'Nobody can be answered at that address.' using errcode = '22023'; end if;
  v_words := coalesce(m.words, nullif(btrim(p ->> 'words'), ''));
  if v_words is null and btrim(m.body) <> '' then return jsonb_build_object('ok', false, 'cut', m.body); end if;
  -- it counts as an email of now: the hour a colleague gets for it, and the day it is cleared, start here. The day it was sent stays
  update app.inbound_mail set status = 'filed', why = null, how = 'by a person', filed_by = p_staff, filed_at = now(), created_at = now(),
         person = (select case when count(distinct x.person) = 1 then min(x.person) end from app._mail_people(m.from_address) x) where id = m.id;
  perform app._mail_desk(m.message_id, jsonb_build_object('body', m.body, 'words', v_words, 'by_person', 'yes'));
  select lead_id into v_lead from app.inbound_mail where id = m.id;
  if v_lead is null then raise exception 'That did not work. Try again.' using errcode = 'P0001'; end if;
  insert into app.audit_log (actor, action, subject, detail) values (p_staff::text, 'mail.customer', m.id::text, jsonb_build_object('lead', v_lead, 'why', m.why));
  return jsonb_build_object('ok', true, 'lead', v_lead);
end $$;
revoke all on function app.inbound_mail_customer(jsonb, uuid) from public, anon, authenticated;
grant execute on function app.inbound_mail_customer(jsonb, uuid) to service_role;

-- Slow staff pages (REQ-150): how long each page took to open, by its pattern and nothing else: no person, no number of a record, no search.
-- Once a day one To do names the slowest pages of the day before. Apply after alerts.sql.tmpl.
-- The server's side: src/page-time. Kept seven days.
create table app.page_time (
  id    bigint generated always as identity primary key,
  at    timestamptz not null default now(),
  route text not null check (route ~ '^/[A-Za-z0-9/_.\[\]-]{1,119}$'),
  ms    integer not null check (ms between 0 and 600000)
);
create index page_time_at on app.page_time (at);
-- the days that were looked at, with the pages that were slow: a day is never told twice
create table app.page_time_day (
  day   date primary key,
  pages jsonb not null,
  at    timestamptz not null default now()
);
alter table app.page_time enable row level security;
alter table app.page_time_day enable row level security;
revoke all on app.page_time, app.page_time_day from public, anon, authenticated;
grant select on app.page_time, app.page_time_day to service_role;

-- ---- the business writes these again (same signatures)
-- from how many milliseconds a page is slow, and how many openings it needs. Read them from the settings table, for instance slow_page_seconds (4)
create function app._slow_pages_rule() returns table (limit_ms integer, openings integer)
language sql stable set search_path = app, pg_temp as $$ select 4000, 5 $$;
-- a new To do for an Admin. Its source is slow_pages
create function app._slow_pages_todo(p_title text) returns void
language sql security definer set search_path = app, pg_temp as $$ insert into app.todo (title, priority, source) values (p_title, 2, 'slow_pages') $$;

-- p: [{route, ms}], at most 1000 in one call. What is no route or no time is left out.
create function app.page_time_add(p jsonb) returns integer
language plpgsql security definer set search_path = app, pg_temp as $$
declare n integer;
begin
  insert into app.page_time (route, ms)
  select x ->> 'route', least((x ->> 'ms')::numeric, 600000)::integer
    from (select x from jsonb_array_elements(case when jsonb_typeof(p) = 'array' then p else '[]' end) x limit 1000) q
   where x ->> 'route' ~ '^/[A-Za-z0-9/_.\[\]-]{1,119}$' and case when jsonb_typeof(x -> 'ms') = 'number' then (x ->> 'ms')::numeric >= 0 else false end;
  get diagnostics n = row_count;
  return n;
end $$;

-- The job, every hour: looks once at the day before. A page is slow when a quarter of its openings took longer than the limit, so one cold
-- start does not count. While the last To do is open it gets the new words: there is never a second one. Answers how many pages were slow.
create function app.slow_pages_tick(p_now timestamptz default now()) returns integer
language plpgsql security definer set search_path = app, pg_temp as $$
declare v_day date := (p_now at time zone 'America/Toronto')::date - 1; v_pages jsonb; v_title text; r record;
begin
  select * into r from app._slow_pages_rule();
  select coalesce(jsonb_agg(jsonb_build_object('route', q.route, 'ms', q.ms, 'openings', q.n) order by q.ms desc, q.route), '[]') into v_pages
    from (select t.route, count(*) as n, round(percentile_cont(0.75) within group (order by t.ms))::integer as ms from app.page_time t
           where t.at >= v_day::timestamp at time zone 'America/Toronto' and t.at < (v_day + 1)::timestamp at time zone 'America/Toronto'
           group by t.route having count(*) >= r.openings) q where q.ms > r.limit_ms;
  insert into app.page_time_day (day, pages) values (v_day, v_pages) on conflict (day) do nothing;
  if not found then return 0; end if;
  delete from app.page_time where at < p_now - interval '7 days';
  delete from app.page_time_day where day < v_day - 30;
  if v_pages = '[]' then return 0; end if;
  select left(format('Slow staff pages on %s: %s', to_char(v_day, 'Mon FMDD'), string_agg(format('%s %s s (opened %s times)', x ->> 'route', round((x ->> 'ms')::numeric / 1000, 1), x ->> 'openings'), ', ' order by n)), 200)
    into v_title from jsonb_array_elements(v_pages) with ordinality y(x, n) where n <= 3;
  update app.todo set title = v_title where source = 'slow_pages' and done_at is null;
  if not found then perform app._slow_pages_todo(v_title); end if;
  return jsonb_array_length(v_pages);
end $$;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'app'::regnamespace and p.proname in ('_slow_pages_rule', '_slow_pages_todo', 'page_time_add', 'slow_pages_tick') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    -- a business that pins what the server may call keeps only page_time_add and slow_pages_tick
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- ---- TokenRocket: set aside mail and slow pages
-- the list for who works the pool of leads. No words of a sign-in code or of the bank for anybody, and Sales sees an address once the lead is theirs.
-- Who wrote a code or a bank notice, and its subject, are for an Admin: a subject can hold the code or the sum
create function app.d_mail_aside(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare r jsonb; v_all boolean := app._inbox_role(app.me()) = 'admin';
begin
  perform app.need_role('admin', 'sales');
  r := app.inbound_mail_list('aside', nullif(p ->> 'before', '')::timestamptz);
  return r || jsonb_build_object('rows', (select coalesce(jsonb_agg(x || case when x ->> 'why' in ('code', 'bank') then '{"body": ""}'::jsonb else '{}' end || case when v_all then '{}'::jsonb when x ->> 'why' in ('code', 'bank') then '{"from": "Only an Admin sees who", "name": null, "subject": "Kept for an Admin"}' else jsonb_build_object('from', app.mask(x ->> 'from')) end order by n), '[]') from jsonb_array_elements(r -> 'rows') with ordinality y(x, n)));
end $$;
create function app.d_mail_customer(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$ begin perform app.need_role('admin', 'sales'); return app.inbound_mail_customer(p, app.me()); end $$;
-- every page of the door, and the number in the menu
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$    when 'staff_read:messages' then$o$, $n$    when 'staff_read:inbox' then return app.d_inbox(p);
    when 'staff_read:inbox_count' then perform app.need_role('admin', 'sales', 'delivery'); return jsonb_build_object('waiting', app.inbox_waiting(p_staff));
    when 'staff_do:inbox_do' then return app.d_inbox_do(p);
    when 'staff_read:mail_aside' then return app.d_mail_aside(p);
    when 'staff_do:mail_customer' then return app.d_mail_customer(p);
    when 'staff_read:messages' then$n$);
revoke all on function app.d_mail_aside(jsonb), app.d_mail_customer(jsonb) from public, anon, authenticated, service_role;
revoke all on function app.inbound_mail_customer(jsonb, uuid) from service_role;

insert into app.setting (key, value, label, grp, is_public) values
  ('health.slow_page_seconds', '4', 'Slow staff pages: seconds from which an opening counts as slow', 'health', false),
  ('health.slow_page_openings', '5', 'Slow staff pages: openings in a day a page needs before it is told', 'health', false);
insert into app.todo_rule (src, role, admin_only, url) values ('slow_pages', 'admin', 'Only an Admin sees the site health page.', '/admin/health');
create or replace function app._slow_pages_rule() returns table (limit_ms integer, openings integer) language sql stable set search_path = app, pg_temp as $$
  select greatest(app.setting_int('health.slow_page_seconds', 4), 1) * 1000, greatest(app.setting_int('health.slow_page_openings', 5), 1) $$;
create or replace function app._slow_pages_todo(p_title text) returns void language sql security definer set search_path = app, pg_temp as $$
  insert into app.todo (title, priority, source, role, url) values (p_title, 2, 'slow_pages', 'admin', '/admin/health') $$;
revoke all on function app._slow_pages_rule(), app._slow_pages_todo(text) from service_role;
revoke all on app.inbox_state, app.inbox_wait, app.page_time, app.page_time_day from service_role;

-- ---- a failed job stays visible until its next good run (kit heal 0.123.0)
select pg_temp.patch_fn('app.heal_signals(timestamptz)'::regprocedure, $o$where not t.ok and t.at > p_now - interval '2 hours' and t.job <> 'heal'$o$, $n$where not t.ok and t.job <> 'heal'$n$);
-- and one that is no longer in the plan is forgotten
select pg_temp.patch_fn('app.heal_tick_report(jsonb,timestamptz)'::regprocedure, $o$    continue when coalesce(r ->> 'name', '')$o$, $n$    if jsonb_typeof(r -> 'plan') = 'array' and r -> 'plan' <> '[]' then delete from app.heal_tick_run t where not t.ok and not (r -> 'plan' ? t.job); end if;
    continue when coalesce(r ->> 'name', '')$n$);
-- failures from before the longest pace (a week) belong to jobs that are gone: no alarm about them on the first run
delete from app.heal_tick_run where not ok and at < now() - interval '8 days';

-- conversations older than a week do not wait on the first day
select app.inbox_start();

update app.schema_marker set version = 157, applied_at = now();
