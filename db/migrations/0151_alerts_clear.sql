-- 0151_alerts_clear: every alert opens the page it is about and reads clearly (platform REQ-156). See docs/changes/2027-01-01-0151_alerts_clear.md.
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

-- what a phone says for each notice: a sentence, not the name of the code ("Sow Signed", "Crypto Seen")
update app.notice_topic t set label = v.label from (values
  ('proposal_ready', 'Your proposal is ready'),
  ('proposal_reminder', 'Your proposal closes soon'),
  ('proposal_start_near', 'Sign soon to start in time'),
  ('proposal_expired', 'Your proposal closed'),
  ('proposal_updated', 'Your proposal changed'),
  ('proposal_withdrawn', 'We withdrew a proposal'),
  ('proposal_accepted', 'Your project is booked'),
  ('sow_signed', 'Your statement of work is signed'),
  ('invoice_ready', 'A new invoice'),
  ('payment_receipt', 'Payment received'),
  ('crypto_awaiting', 'Your payment details are ready'),
  ('crypto_seen', 'We see your transfer'),
  ('crypto_underpaid', 'A transfer was less than asked'),
  ('crypto_overpaid', 'A transfer was more than asked'),
  ('crypto_quote_expired', 'The held amount ended'),
  ('crypto_dropped', 'A transfer did not complete'),
  ('refund_issued', 'Your refund was sent'),
  ('balance_overdue', 'An invoice is past due'),
  ('scope_change_quoted', 'The price of a change is ready'),
  ('milestone_done', 'A milestone is done'),
  ('deliverable_ready', 'Ready for your approval'),
  ('project_started', 'Work has started'),
  ('project_delivered', 'Your project is delivered'),
  ('project_cancelled', 'Your project was cancelled'),
  ('project_price_changed', 'The price of your project changed'),
  ('client_staff_message', 'A message from our team'),
  ('client_sign_in_link', 'Your sign-in link'),
  ('account_security_notice', 'New sign-in or account change'),
  ('push_stopped', 'Phone alerts stopped'),
  ('review_request', 'How did the project go?'),
  ('referral_reward_owed', 'Your referral reward is recorded'),
  ('referral_reward_paid', 'Your referral reward was sent'),
  ('report_ready', 'Your results report is ready'),
  ('case_study_ready', 'A case study waits for your approval'),
  ('client_data_check', 'Details to check on your account'),
  ('staff_enquiry_new', 'New enquiry'),
  ('staff_enquiry_waiting', 'An enquiry still waits'),
  ('staff_payment_received', 'A payment came in'),
  ('staff_approval_needed', 'Something waits for approval'),
  ('staff_ledger_statement', 'The books of the month'),
  ('staff_proposal_accepted', 'A proposal was accepted'),
  ('staff_client_message', 'A message from a client'),
  ('staff_change_request', 'A client asks for a change'),
  ('staff_change_answered', 'A change was answered'),
  ('staff_milestone_answered', 'A milestone was answered'),
  ('staff_review_received', 'A review came in'),
  ('staff_site_alert', 'The site check is failing'),
  ('staff_site_recovered', 'The site is back')) v (code, label) where t.code = v.code;
select pg_temp.patch_fn('app.push_due(integer)'::regprocedure, $o$'body', 'Open the TokenRocket app for details.'$o$, $n$'body', 'Open TokenRocket to see it.'$n$);
-- a proposal that has no project yet opens that proposal
select pg_temp.patch_fn('app.push_due(integer)'::regprocedure, $o$case when t.topic = 'proposals' then '/account' else$o$,
  $n$case when t.topic = 'proposals' then coalesce((select '/proposal/' || pr.link_token from app.proposal pr where pr.id = n.proposal_id and pr.link_token is not null), '/account') else$n$);

-- one sign-in email a day for each client: each sign-in, on the same phone too, sent one. A sign-in needs a link mailed to
-- the same address, so that mailbox still sees every sign-in
select pg_temp.patch_fn('app.client_session_start(uuid)'::regprocedure, $o$  perform app.notify('account_security_notice', 'client', p_client, null, null, jsonb_build_object('event', 'sign_in', 'at', now()), false, 'sec|' || v);$o$,
  $n$  if not exists (select 1 from app.notice where client_id = p_client and code = 'account_security_notice' and vars ->> 'event' = 'sign_in' and created_at > now() - interval '1 day') then
    perform app.notify('account_security_notice', 'client', p_client, null, null, jsonb_build_object('event', 'sign_in', 'at', now()), false, 'sec|' || v);
  end if;$n$);

-- every date and time a person reads: "January 2, 2:05 pm", never "Jan 02 14:05"
select pg_temp.patch_fn('app.notify_digest_sweep()'::regprocedure, $o$'Mon FMDD, HH24:MI'$o$, $n$'Mon FMDD, FMHH12:MI am'$n$);
select pg_temp.patch_fn('app.heal_signals(timestamp with time zone)'::regprocedure, $o$'Mon DD HH24:MI'$o$, $n$'FMMonth FMDD, FMHH12:MI am'$n$);
select pg_temp.patch_fn('app.heal_escalate(uuid,text,timestamp with time zone)'::regprocedure, $o$'Mon DD HH24:MI'$o$, $n$'FMMonth FMDD, FMHH12:MI am'$n$);
select pg_temp.patch_fn('app.reply_watch(timestamp with time zone)'::regprocedure, $o$'FMMonth FMDD, HH24:MI'$o$, $n$'FMMonth FMDD, FMHH12:MI am'$n$);

update app.schema_marker set version = 151, applied_at = now();
