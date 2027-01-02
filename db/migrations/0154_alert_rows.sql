-- 0154_alert_rows: every alert, To do and notice opens the exact row it is about (platform REQ-156). See docs/changes.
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

select pg_temp.patch_fn('app.refund_ask_add(jsonb)'::regprocedure, $o$'/staff/approvals'$o$, $n$'/staff/approvals?on=' || a.id$n$);
select pg_temp.patch_fn('app.refund_decide(jsonb)'::regprocedure, $o$'/staff/approvals'$o$, $n$'/staff/approvals?on=' || a.id$n$);
select pg_temp.patch_fn('app.client_post(uuid,jsonb)'::regprocedure, $o$'/admin/clients'$o$, $n$'/admin/clients?on=' || p_client$n$);
select pg_temp.patch_fn('app.crypto_settle(uuid,uuid)'::regprocedure, $o$.decimals), '/staff/payments');
    perfo$o$, $n$.decimals), '/staff/payments?on=' || q.id);
    perfo$n$);
select pg_temp.patch_fn('app.crypto_settle(uuid,uuid)'::regprocedure, $o$'/staff/payments', 1);
  end $o$, $n$'/staff/payments?on=' || q.id, 1);
  end $n$);
select pg_temp.patch_fn('app.crypto_settle(uuid,uuid)'::regprocedure, $o$e client.', '/staff/payments');
    perfo$o$, $n$e client.', '/staff/payments' || coalesce('?on=' || v_pay, ''));
    perfo$n$);
select pg_temp.patch_fn('app.crypto_transfers_save(jsonb)'::regprocedure, $o$'/staff/payments'$o$, $n$'/staff/payments?on=' || t.id$n$);
select pg_temp.patch_fn('app.ledger_sweep(integer)'::regprocedure, $o$'/staff/accounting'$o$, $n$'/staff/accounting?on=' || v_key$n$);
select pg_temp.patch_fn('app.review_submit(text,jsonb,text)'::regprocedure, $o$'/staff/reviews'$o$, $n$'/staff/reviews?on=' || r.id$n$);
select pg_temp.patch_fn('app.report_save(jsonb)'::regprocedure, $o$'/staff/case-studies'$o$, $n$'/staff/case-studies' || coalesce('/' || (select cs.id from app.case_study cs where cs.project_id = pj.id limit 1), '')$n$);
select pg_temp.patch_fn('app.referral_sync(uuid)'::regprocedure, $o$'/staff/referrals'$o$, $n$'/staff/referrals?on=' || r.id$n$);
select pg_temp.patch_fn('app._agent_handback(app.agent_item)'::regprocedure, $o$'/staff/agents'$o$, $n$'/staff/agents?on=' || p_item.id$n$);

-- what is still open from before: the same rule, where the To do says which row it was made for
update app.todo t set url = split_part(t.url, '#', 1) || case when t.url like '%?%' then '&' else '?' end || 'on=' || split_part(t.subject, ':', 2) || coalesce('#' || nullif(split_part(t.url, '#', 2), ''), '')
  from (values ('refund_approval', '/staff/approvals'), ('refund_send', '/staff/approvals'), ('client_delete', '/admin/clients'), ('crypto_overpaid', '/staff/payments'), ('crypto_transfer', '/staff/payments'), ('ledger', '/staff/accounting'), ('review', '/staff/reviews')) v(made_for, page)
 where t.done_at is null and t.url = v.page and split_part(t.subject, ':', 1) = v.made_for and split_part(t.subject, ':', 2) not in ('', 'unproven');

update app.schema_marker set version = 154, applied_at = now();
