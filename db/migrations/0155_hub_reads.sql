-- 0155_hub_reads: pages the hub could not show yet are on its list (platform REQ-038). See docs/changes/.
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

-- every read still runs through the door as the person who asks: their role decides, as on the page itself
insert into app.hub_door_allow (call, name, area, label, path) values
  ('admin_read', 'kpis', 'running', 'Team numbers', '/admin/kpis'),
  ('staff_read', 'data_checks', 'work', 'Data checks', '/staff/data-checks'),
  ('staff_read', 'live', 'running', 'Live now', '/staff/live'),
  ('staff_read', 'reports', 'running', 'Reports', '/staff/reports'),
  ('staff_read', 'reviews', 'content', 'Reviews', '/staff/reviews'),
  ('admin_do', 'review_decide', 'content', 'Publish or hide a review', '/staff/reviews')
on conflict do nothing;

-- a review that came back waits in the hub's Inbox too: an Admin publishes it, or hides it with a reason
select pg_temp.patch_fn('app.internal_approvals()'::regprocedure, $o$    select a from app.bug_report_approvals() a$o$,
$n$    select jsonb_build_object('id', 'review:' || r.id, 'kind', 'review', 'title', r.rating || ' star review on ' || p.number, 'detail', left(r.body, 280),
             'amount_cents', null, 'currency', null, 'money', false, 'decide', 'hub', 'role', 'admin', 'requested_by', 'Client',
             'url', '/staff/reviews?on=' || r.id, 'raised_at', r.received_at, 'due_at', null)
      from app.review r join app.project p on p.id = r.project_id where r.status = 'received'
    union all
    select a from app.bug_report_approvals() a$n$);
select pg_temp.patch_fn('app.internal_approval_decide(uuid, text, boolean, text, text)'::regprocedure, $o$    when 'bug_report' then perform$o$,
$n$    when 'review' then
      -- the hub shows a copy: one decided on the page in the meantime stays as it was decided
      perform 1 from app.review where id::text = v_ref::text and status = 'received' for update;
      if not found then raise exception 'This review was already decided.' using errcode = 'P0001'; end if;
      perform app._hub_door(p_staff, 'admin_do', 'review_decide', jsonb_build_object('id', v_ref, 'to', case when p_approve then 'published' else 'hidden' end));
    when 'bug_report' then perform$n$);

update app.schema_marker set version = 155, applied_at = now();
