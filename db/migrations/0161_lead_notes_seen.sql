-- 0161 The notes and the visits of a lead are for Sales and Admin (REQ-150). Delivery and Finance open a lead from Enquiries to read what the
-- client asked for; what Sales wrote about the person was there too, though their menu has no Leads.
-- Test: db/tests/65_lead_notes_seen.sql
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
select pg_temp.patch_fn('app.lead_get(jsonb)'::regprocedure, 'from app.lead_note n where n.lead_id = l.id)', $n$from app.lead_note n where n.lead_id = l.id and app.my_role() in ('admin', 'sales'))$n$);
select pg_temp.patch_fn('app.lead_get(jsonb)'::regprocedure, 'where visitor = l.visitor order by at desc limit 50)', $n$where visitor = l.visitor and app.my_role() in ('admin', 'sales') order by at desc limit 50)$n$);
select pg_temp.patch_fn('app.lead_get(jsonb)'::regprocedure, '''outcome_reason'', l.outcome_reason', $n$'outcome_reason', case when app.my_role() in ('admin', 'sales') then l.outcome_reason end$n$);
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$when 'staff_do:lead_note' then return$o$, $n$when 'staff_do:lead_note' then perform app.need_role('admin', 'sales'); return$n$);

update app.schema_marker set version = 161, applied_at = now();
