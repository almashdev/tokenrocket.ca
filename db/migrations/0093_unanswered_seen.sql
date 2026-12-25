-- 0093 Unanswered (and Needs you now on Today) listed every new lead to Sales, also a lead that belongs to a colleague:
-- the page behind it answers "not found", because a lead with an owner is open to that person and Admin only. The list now follows the same rule.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void
language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;
select pg_temp.patch_fn('app.d_unanswered(jsonb)'::regprocedure, 'l.first_reply_at is null and l.merged_into is null order by', 'l.first_reply_at is null and l.merged_into is null and app.lead_seen(l.owner_id) order by');
-- the number on the Live page counts the same leads
select pg_temp.patch_fn('app.d_live(jsonb)'::regprocedure, $o$where status = 'new' and first_reply_at is null and merged_into is null) end$o$, $n$where status = 'new' and first_reply_at is null and merged_into is null and app.lead_seen(owner_id)) end$n$);

-- enquiries, projects, proposals and visitors name their lead only to a person who may open it; the page then shows no link
create function app._lead_open(p_lead uuid) returns uuid language sql stable security definer set search_path = app, pg_temp as $$ select id from app.lead where id = p_lead and app.lead_seen(owner_id) $$;
revoke all on function app._lead_open(uuid) from public, anon, authenticated;
select pg_temp.patch_fn('app.enquiries_list(jsonb)'::regprocedure, $o$'lead_id', e.lead_id$o$, $n$'lead_id', app._lead_open(e.lead_id)$n$);
select pg_temp.patch_fn('app.proposal_editor(jsonb)'::regprocedure, $o$'lead_id', e.lead_id$o$, $n$'lead_id', app._lead_open(e.lead_id)$n$);
select pg_temp.patch_fn('app.project_get(jsonb)'::regprocedure, $o$'lead_id', (select lead_id from$o$, $n$'lead_id', (select app._lead_open(lead_id) from$n$);
select pg_temp.patch_fn('app.visitors_live(jsonb)'::regprocedure, $o$'lead_id', s.lead_id$o$, $n$'lead_id', app._lead_open(s.lead_id)$n$);

update app.schema_marker set version = 93, applied_at = now();
