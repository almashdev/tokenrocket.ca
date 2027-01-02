-- 0171_chase_and_rest: what nobody has to chase by hand (platform REQ-150).
-- See docs/changes/2027-01-02-0171_chase_and_rest.md.
create or replace function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

-- ================================================================ a proposal is chased like a document to sign
-- 2, 5 and 10 days after the email that sent (or changed) it, while it is open. Four days after the last one, one To do.
-- It replaces the single reminder before the end (0024), and its setting.
-- locks-ok: proposals, greetings and documents to sign hold a few hundred rows at most here, so the file is quick
alter table app.proposal add column chase_from timestamptz, add column chase_count smallint not null default 0, add column call_on timestamptz;
-- those already out keep their place: nobody gets two at once
update app.proposal set chase_from = sent_at,
  chase_count = greatest((reminded_at is not null)::int, (sent_at <= now() - interval '2 days')::int + (sent_at <= now() - interval '5 days')::int + (sent_at <= now() - interval '10 days')::int)
 where status = 'sent' and sent_at is not null;

create function app.proposal_chase_reset() returns trigger language plpgsql security definer set search_path = app, pg_temp as $$
begin
  if new.sent_at is distinct from old.sent_at then new.chase_from := new.sent_at;
  elsif new.version is distinct from old.version and new.status = 'sent' then new.chase_from := now();
  elsif new.status = old.status then return new;
  end if;
  if old.call_on is not null then perform app.todo_done('proposal_quiet:' || old.id); perform app.live_bump(array['todos']); end if;
  new.call_on := null;
  if new.sent_at is distinct from old.sent_at or new.version is distinct from old.version then new.chase_count := 0; end if;
  return new;
end $$;
create trigger proposal_chase_reset before update of sent_at, version, status on app.proposal for each row execute function app.proposal_chase_reset();

create function app.proposals_chase(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path = app, pg_temp as $$
declare pr app.proposal; v_number text; v_name text; v_lead uuid; n integer := 0;
begin
  for pr in select * from app.proposal where status = 'sent' and expires_at > p_now for update skip locked loop
    if pr.chase_count < 3 then
      -- never within 20 hours of another reminder about it (0105)
      if p_now >= coalesce(pr.chase_from, pr.sent_at) + make_interval(days => (array[2, 5, 10])[pr.chase_count + 1])
         and greatest(pr.reminded_at, pr.start_reminded_at, '-infinity') < p_now - interval '20 hours' then
        perform app.notify('proposal_reminder', 'client', pr.client_id, null, pr.id, '{}'::jsonb, false,
          'proposal_reminder|' || pr.id || '|' || pr.version || '|' || (pr.chase_count + 1) || '|' || extract(epoch from coalesce(pr.chase_from, pr.sent_at))::bigint);
        update app.proposal set reminded_at = p_now, chase_count = chase_count + 1 where id = pr.id;
        n := n + 1;
      end if;
    elsif pr.call_on is null and pr.reminded_at <= p_now - interval '4 days' then
      select e.number, e.lead_id into v_number, v_lead from app.enquiry e where e.id = pr.enquiry_id;
      select name into v_name from app.client where id = pr.client_id;
      perform app.todo_open('proposal_quiet:' || pr.id, 'proposal', left('Write to ' || coalesce(v_name, 'the client'), 150) || ': proposal ' || v_number || ' is not accepted yet', 'sales', '/staff/proposals/' || pr.enquiry_id, 2);
      update app.todo t set assignee_id = pr.created_by from app.staff s where s.id = pr.created_by and s.active and not app._agent_is(pr.created_by) and t.subject = 'proposal_quiet:' || pr.id and t.done_at is null;
      update app.proposal set call_on = p_now where id = pr.id;
      perform app.live_bump(array['todos']);
    end if;
  end loop;
  return n;
end $$;
revoke all on function app.proposals_chase(timestamptz), app.proposal_chase_reset() from public, anon, authenticated, service_role;

-- the five-minute job of proposals calls it in place of its own one reminder
do $$
declare d text := pg_get_functiondef('app.r2_jobs()'::regprocedure);
  a integer := position('for pr in select * from app.proposal where status = ''sent'' and reminded_at is null' in d);
  b integer := position('-- an expired proposal goes back to the lead' in d);
begin
  if a = 0 or b <= a then raise exception 'the reminder of r2_jobs was not found'; end if;
  execute left(d, a - 1) || 'n_rem := app.proposals_chase(now());' || chr(10) || '  ' || substr(d, b);
end $$;
delete from app.setting where key = 'proposals.reminder_days';
update app.notice_topic set label = 'Your proposal is still open' where code = 'proposal_reminder';

-- ================================================================ two days between offers, and a greeting to referral partners
-- the partners it works with now; a client's own referral code (kind 'client') is greeted as the client
create function app.greeting_partners() returns table (email text, name text)
language sql stable security definer set search_path = app, pg_temp as $$
  select lower(btrim(p.email)), p.name from app.referral_partner p
   where p.kind = 'partner' and p.active and coalesce(btrim(p.email), '') <> ''
     and not exists (select 1 from app.staff s where lower(btrim(s.email)) = lower(btrim(p.email))) $$;

-- ================================================================ from the kit: greeting-partners.sql.tmpl
-- Suppliers are greeted too, and nobody gets two marketing emails within two days (REQ-132; reference platform REQ-1534,
-- REQ-1542 to 1544). After holiday-greetings.sql.tmpl, and after text-stop.sql.tmpl where the business has it. Needs
-- pg_temp.patch_fn (patch-fn.sql.tmpl). No placeholders.
--   * On a holiday each supplier gets the words of the day by itself: no discount, no points and nothing to buy. One who
--     unsubscribed, bounced or texted STOP gets nothing. Somebody who is a customer as well gets the customer's email only.
--   * app.marketing_rested(email): true when no marketing email went, or waits to go, to this address in the last two days. The
--     greeting asks it. EVERY OTHER MARKETING SENDER OF THE BUSINESS ASKS IT TOO, in the same migration: new products, order
--     again, a win-back. An email without a day of its own waits for its turn; it is not dropped.
-- THE BUSINESS WRITES ONE FUNCTION FIRST, above this text (language plpgsql, or sql after its tables):
--   app.greeting_partners() returns table (email text, name text)
--       the suppliers, partner companies or sellers it works with now. Leave out test rows, people on the team, and who left.
-- A business with its own page of email choices patches app.greeting_partner_may to ask it.
-- A business whose emails wait in a table of their own before the outbox patches app.marketing_rested to count those too.
create index if not exists notification_outbox_marketing_to on app.notification_outbox (lower(to_address), created_at desc) where category = 'marketing';
create function app.marketing_rested(p_email text, p_now timestamptz default now()) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select not exists (select 1 from app.notification_outbox o where o.category = 'marketing' and lower(o.to_address) = lower(btrim(p_email))
    and o.status not in ('suppressed', 'failed') and coalesce(o.sent_at, o.created_at) > p_now - interval '2 days') $$;

-- a supplier is greeted because we work together, so no consent to offers is asked; a no of any kind still counts
create function app.greeting_partner_may(p_email text) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select p_email is not null and not exists (select 1 from app.email_suppression s where s.address = lower(btrim(p_email)))
     and coalesce((select c.status = 'granted' from app.contact_consent c where lower(btrim(c.email)) = lower(btrim(p_email)) and c.channel = 'email' order by c.at desc, c.id desc limit 1), true) $$;
do $$
begin
  if to_regprocedure('app.email_texted_stop(text)') is not null then
    perform pg_temp.patch_fn('app.greeting_partner_may(text)'::regprocedure, $o$select p_email is not null and$o$, $n$select p_email is not null and not app.email_texted_stop(p_email) and$n$);
  end if;
end $$;

alter table app.greeting_send add column partner boolean not null default false;
select pg_temp.patch_fn('app.greeting_open(timestamptz)'::regprocedure, $o$  return h.code || ': ' || n;$o$, $n$  insert into app.greeting_send (run_id, email, name, partner)
  select distinct on (lower(btrim(p.email))) v_run, lower(btrim(p.email)), left(split_part(btrim(coalesce(p.name, '')), ' ', 1), 60), true
    from app.greeting_partners() p where app.greeting_partner_may(p.email) order by lower(btrim(p.email)), p.name on conflict do nothing;
  return h.code || ': ' || n;$n$);
select pg_temp.patch_fn('app.greeting_next(integer,timestamptz)'::regprocedure, $o$select q.run_id, q.email, q.name, q.points,$o$, $n$select q.run_id, q.email, q.name, q.points, q.partner,$n$);
select pg_temp.patch_fn('app.greeting_next(integer,timestamptz)'::regprocedure, $o$    if not app.greeting_may(w.email) then$o$, $n$    if not w.partner and not app.marketing_rested(w.email, p_now) then
      update app.greeting_send set status = 'skipped', reason = 'another offer went to them in the last two days', at = p_now where run_id = w.run_id and email = w.email;
      continue;
    end if;
    if not (w.partner and app.greeting_partner_may(w.email) or not w.partner and app.greeting_may(w.email)) then$n$);
select pg_temp.patch_fn('app.greeting_next(integer,timestamptz)'::regprocedure, $o$case when w.is_solemn or s.points = 0$o$, $n$case when w.partner or w.is_solemn or s.points = 0$n$);
select pg_temp.patch_fn('app.greeting_next(integer,timestamptz)'::regprocedure, $o$'points', w.points, 'offer', w.offer)$o$, $n$'points', w.points, 'partner', w.partner, 'offer', case when w.partner then '{}'::jsonb else w.offer end)$n$);

revoke all on function app.marketing_rested(text, timestamptz), app.greeting_partner_may(text), app.greeting_partners() from public, anon, authenticated;
grant execute on function app.marketing_rested(text, timestamptz), app.greeting_partner_may(text), app.greeting_partners() to service_role;

-- an offer of this business waits in app.email_job before it is in the outbox: it counts too
select pg_temp.patch_fn('app.marketing_rested(text,timestamptz)'::regprocedure, $o$> p_now - interval '2 days') $o$,
  $n$> p_now - interval '2 days')
    and not exists (select 1 from app.email_job j where j.category = 'marketing' and j.status = 'pending' and lower(j.to_address) = lower(btrim(p_email))
      and coalesce(j.send_after, j.created_at) > p_now - interval '2 days') $n$);

-- the two offers of 0141: each waits for its turn, the next run takes it while its days last
select pg_temp.patch_fn('app.offers_run(timestamptz)'::regprocedure, 'if not app.greeting_may(r.email) or ',
  'if not app.greeting_may(r.email) or not app.marketing_rested(r.email, p_at) or ');
-- the email an Admin scheduled (0166): who had an offer stays waiting, and no try is counted
select pg_temp.patch_fn('app.campaign_next(integer,timestamptz)'::regprocedure, $o$where s.status = 'waiting' and x.status = 'sending' order by$o$,
  $n$where s.status = 'waiting' and x.status = 'sending' and app.marketing_rested(s.email, p_now) order by$n$);
select pg_temp.patch_fn('app.campaign_queue(uuid,text,text,text,text,text,timestamptz)'::regprocedure, $o$or not app.campaign_may(p_email) then return false;$o$,
  $n$or not app.campaign_may(p_email) or not app.marketing_rested(p_email, p_now) then return false;$n$);

-- only the database itself calls these; the server's own call among the new ones is app.sign_docs_chase
revoke all on function app.marketing_rested(text, timestamptz), app.greeting_partner_may(text), app.greeting_partners() from public, anon, authenticated, service_role;

-- ================================================================ documents to sign are chased
-- the other half of app.sign_doc_todo (0118): the same subject, closed
create function app.sign_doc_todo_over(p_id uuid, p_title text) returns void language plpgsql security definer set search_path = app, pg_temp as $$
begin
  perform app.todo_done('sign_doc:' || p_id || ':' || left(md5(p_title), 8));
  perform app.live_bump(array['todos']);
end $$;

-- ================================================================ from the kit: sign-docs-chase.sql.tmpl
-- A document to sign is chased until it is signed, without a person (reference platform REQ-1565). After sign-docs.sql.tmpl.
-- The tick calls signDocs.chase() once a day, in the morning.
--   * Each signer who has not signed gets a reminder 2, 5 and 10 days after the first email. A reminder a person sent counts as
--     one of them. A link that ended starts again with the reminder.
--   * An email that did not go out (told_at is empty on a sent document) is tried again on the next three runs.
--   * Four days after the last reminder, or when no email gets through, the desk gets one To do to call them. It closes when
--     they sign or delete their account, and when the document is withdrawn or opened again.
--   * A document sent more than 45 days ago is left alone: a person decides about it.
-- THE BUSINESS WRITES ONE FUNCTION FIRST, above this text:
--   app.sign_doc_todo_over(p_id uuid, p_title text) returns void     closes the open To do of this document with this title, the
--                                                                   other half of app.sign_doc_todo
alter table app.sign_doc_signer add column call_on timestamptz, add column chase_tries smallint not null default 0;
create function app.sign_doc_call_title(p_name text, p_number text) returns text language sql immutable set search_path = app, pg_temp as $$
  select left('Call ' || p_name, 150) || ': ' || p_number || ' is not signed yet' $$;
create function app.sign_doc_call_over() returns trigger language plpgsql set search_path = app, pg_temp as $$
begin
  if tg_table_name = 'sign_doc_signer' then
    if new.call_on is not null and (new.signed_at is not null and old.signed_at is null or new.name <> old.name) then perform app.sign_doc_todo_over(d.id, app.sign_doc_call_title(old.name, d.number)) from app.sign_doc d where d.id = new.doc_id; end if;
  elsif old.status = 'sent' and new.status in ('withdrawn', 'draft') then
    perform app.sign_doc_todo_over(new.id, app.sign_doc_call_title(s.name, new.number)) from app.sign_doc_signer s where s.doc_id = new.id and s.call_on is not null;
    update app.sign_doc_signer set call_on = null, chase_tries = 0 where doc_id = new.id and signed_at is null and (call_on is not null or chase_tries > 0);
  end if;
  return null;
end $$;
create trigger sign_doc_call_over after update of signed_at, name on app.sign_doc_signer for each row execute function app.sign_doc_call_over();
create trigger sign_doc_call_over after update of status on app.sign_doc for each row execute function app.sign_doc_call_over();

create function app.sign_docs_chase(p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare r record; d app.sign_doc; v jsonb := '[]'; v_today date := (p_now at time zone 'America/Toronto')::date;
begin
  for r in select s.id, s.name, s.told_at, s.told_count, s.call_on, s.chase_tries as tries, x.id as doc, x.sent_at, x.number, x.desk,
             v_today - (s.told_at at time zone 'America/Toronto')::date as days
             from app.sign_doc_signer s join app.sign_doc x on x.id = s.doc_id
            where x.status = 'sent' and s.signed_at is null and s.email <> 'deleted@example.test' and x.sent_at > p_now - interval '45 days'
            order by x.sent_at, s.place for update of x, s skip locked loop
    if (r.told_at is null and r.tries < 3) or (r.told_at is not null and r.told_count < 4 and r.days >= case r.told_count when 1 then 2 when 2 then 3 else 5 end) then
      select * into d from app.sign_doc where id = r.doc;
      update app.sign_doc_signer set chase_tries = case when r.told_at is null then r.tries + 1 else 0 end where id = r.id;
      v := v || app.sign_doc_tell(d, array[r.id], case when r.told_count = 0 then 'document_to_sign' else 'document_reminder' end, null, 'admin');
      if r.told_count > 0 then perform app.sign_doc_said(d.id, d.number, 'reminder sent by itself', null); end if;
    elsif (r.told_at is null or (r.told_count >= 4 and r.days >= 4)) and r.call_on is null then
      update app.sign_doc_signer set call_on = p_now where id = r.id;
      perform app.sign_doc_todo(r.doc, app.sign_doc_call_title(r.name, r.number), r.desk);
    end if;
  end loop;
  return v;
end $$;
revoke all on function app.sign_docs_chase(timestamptz), app.sign_doc_call_title(text, text), app.sign_doc_call_over(), app.sign_doc_todo_over(uuid, text) from public, anon, authenticated;
revoke all on function app.sign_doc_call_over() from service_role;
grant execute on function app.sign_docs_chase(timestamptz), app.sign_doc_call_title(text, text), app.sign_doc_todo_over(uuid, text) to service_role;

-- TokenRocket has no phone line: the desk writes, it does not call
select pg_temp.patch_fn('app.sign_doc_call_title(text,text)'::regprocedure, $o$'Call ' || p_name$o$, $n$'Write to ' || p_name$n$);

revoke all on function app.sign_doc_todo_over(uuid, text), app.sign_doc_call_title(text, text) from public, anon, authenticated, service_role;

update app.schema_marker set version = 171, applied_at = now();
