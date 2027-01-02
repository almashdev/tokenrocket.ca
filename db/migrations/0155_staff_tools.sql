-- 0155_staff_tools: what a lead wrote and how hot it is reach the hub, only Admin and Sales write to leads, the hottest lead is first
-- and a waiting chat says the last three messages (platform REQ-046, REQ-141). Test: db/tests/99_zzz_staff_tools.sql. See docs/changes.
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

-- 1. The person's own words, folded and at most 500 characters. Without a message: what they asked for, in plain words.
create function app.asked_words(p_message text, p_services text[], p_chain text, p_launch date) returns text
language sql stable security definer set search_path = app, pg_temp as $$
  select nullif(case when length(w.t) > 500 then left(w.t, 497) || '...' else w.t end, '')
    from (select coalesce(nullif(btrim(regexp_replace(p_message, '\s+', ' ', 'g')), ''), concat_ws(' ',
      'Asks about ' || (select string_agg(coalesce(s.title, replace(x.slug, '-', ' ')), ', ' order by x.n) from unnest(p_services) with ordinality x(slug, n) left join app.service s on s.slug = x.slug) || '.',
      'Chain: ' || nullif(btrim(p_chain), '') || '.', 'Launch: ' || to_char(p_launch, 'FMMonth FMDD, YYYY') || '.')) as t) w $$;
revoke all on function app.asked_words(text, text[], text, date) from public, anon, authenticated;

select pg_temp.patch_fn(f, $o$'/staff/leads/' || l.id) order by$o$, $n$'/staff/leads/' || l.id, 'message', app.asked_words(l.message, l.services, l.chain, l.launch_date), 'heat', l.intent_score) order by$n$)
  from (values ('app.int_leads(integer,integer,text)'::regprocedure), ('app.int_leads_for(integer,integer,text,uuid)'::regprocedure)) x(f);
select pg_temp.patch_fn('app.int_orders(integer,integer)'::regprocedure, $o$'/staff/leads/' || e.lead_id) order by$o$,
  $n$'/staff/leads/' || e.lead_id, 'message', app.asked_words(e.message, e.services, e.chain, e.launch_date)) order by$n$);

-- 2. Every lead list: open leads before closed ones, the highest intent first, then the newest. In the database, so the cut never hides a hot one.
select pg_temp.patch_fn('app.leads_list(jsonb)'::regprocedure, $o$order by l.created_at desc), '[]')$o$,
  $n$order by l.status in ('won', 'lost', 'spam'), l.intent_score desc, l.created_at desc, l.id), '[]')$n$);
select pg_temp.patch_fn('app.leads_list(jsonb)'::regprocedure, $o$order by l.created_at desc limit$o$,
  $n$order by l.status in ('won', 'lost', 'spam'), l.intent_score desc, l.created_at desc, l.id limit$n$);

-- 3. Only Admin and Sales write to leads. Finance and Delivery could claim one, and then read its full email.
do $$
declare f text;
begin
  foreach f in array array['lead_claim', 'lead_hold', 'lead_release', 'lead_set_status', 'lead_add_note', 'lead_phone_ask'] loop
    perform pg_temp.patch_fn(('app.' || f || '(jsonb)')::regprocedure, E'\nbegin\n', E'\nbegin\n  perform app.need_role(''admin'', ''sales'');\n');
  end loop;
end $$;
select pg_temp.patch_fn('app.lead_email_to(uuid,text)'::regprocedure, E'\nbegin\n', E'\nbegin\n  perform app.need_role(''admin'', ''sales'');\n');
select pg_temp.patch_fn('app.int_action(text,uuid,text,jsonb,jsonb)'::regprocedure, $o$    when 'lead.assign' then
$o$, $n$    when 'lead.assign' then
      perform app.need_role('admin', 'sales');
      if not exists (select 1 from app.staff s where s.id = (p_params ->> 'staff_id')::uuid and s.active and (s.owner or s.role in ('admin', 'sales'))) then raise exception 'Choose an Admin or a Sales person.' using errcode = 'P0001'; end if;
$n$);

-- 4. "hello?" after a question no longer hides the question: the To do of a waiting chat says the last three messages of one day.
select pg_temp.patch_fn('app.reply_words(text)'::regprocedure, 'length(b) > 300 then left(b, 297)', 'length(b) > 400 then left(b, 397)');
select pg_temp.patch_fn('app.reply_watch(timestamptz)'::regprocedure,
  $o$(select m.body from app.chat_message m where m.conversation_id = c.id and m.sender = 'visitor' order by m.id desc limit 1)$o$,
  $n$(select string_agg(btrim(m.body), ' / ' order by m.id) from (select x.id, x.at, x.body, max(x.at) over () as last from app.chat_message x
                where x.conversation_id = c.id and x.sender = 'visitor' order by x.id desc limit 3) m where btrim(m.body) <> '' and m.at > m.last - interval '1 day')$n$);

update app.schema_marker set version = 155, applied_at = now();
