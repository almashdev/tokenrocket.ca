-- R2 core (0024): one proposal per enquiry, accept and sign, the deposit, invoices, refunds with approval, expiry,
-- notices and texts, client isolation.
select test.suite('r2 projects');
select test.mk_staff('r2sales', 'sales') as s1 \gset
select test.mk_staff('r2sales2', 'sales') as s2 \gset
select test.mk_staff('r2adm', 'admin') as adm \gset
select test.mk_staff('r2adm2', 'admin') as adm2 \gset
select test.mk_staff('r2fin', 'finance') as fin \gset
select test.mk_staff('r2del', 'delivery') as del \gset

insert into app.lead (form, name, email, phone, country, project_name) values ('contact', 'Nova Client', 'nova@example.test', '+15550100701', 'CA', 'Nova');
select id as lead from app.lead where email = 'nova@example.test' \gset
insert into app.enquiry (number, lead_id, project_name, token_hash, assignee_id) values ('TR-9001', :'lead', 'Nova', repeat('a', 64), :'s1');
select id as enq from app.enquiry where number = 'TR-9001' \gset
insert into app.lead (form, name, email, project_name) values ('contact', 'Other Client', 'other@example.test', 'Other');
insert into app.enquiry (number, lead_id, project_name, token_hash) select 'TR-9002', id, 'Other', repeat('b', 64) from app.lead where email = 'other@example.test';
select id as enq2 from app.enquiry where number = 'TR-9002' \gset

-- the price list (Admin only) and a proposal
select test.throws('Sales cannot change prices', format($$select app.door(%L, 'aal2', 'admin_do', 'price_save', '{"kind":"package","name":"Launch plan","usd":"9000"}')$$, :'s1'), '%administrators%');
select app.door(:'adm', 'aal2', 'admin_do', 'price_save', '{"kind":"package","name":"Launch plan","usd":"9000","cad":"12000","weeks":"6"}');
select id as item from app.price_item where name = 'Launch plan' \gset
select test.throws('a colleague cannot write the proposal on an enquiry they do not hold', format($$select app.door(%L, 'aal2', 'staff_do', 'proposal_save', '{"enquiry_id":"%s","lines":[{"item_id":"%s"}]}')$$, :'s2', :'enq', :'item'), '%colleague%');
select test.throws('Delivery does not write proposals', format($$select app.door(%L, 'aal2', 'staff_do', 'proposal_save', '{"enquiry_id":"%s","lines":[{"item_id":"%s"}]}')$$, :'del', :'enq', :'item'), '%Sales or an Admin%');
select test.throws('a proposal needs a line', format($$select app.door(%L, 'aal2', 'staff_do', 'proposal_save', '{"enquiry_id":"%s","lines":[]}')$$, :'s1', :'enq'), '%at least one line%');
select app.door(:'s1', 'aal2', 'staff_do', 'proposal_save', jsonb_build_object('enquiry_id', :'enq', 'canadian', true, 'summary', 'Launch the Nova token community.',
  'lines', jsonb_build_array(jsonb_build_object('item_id', :'item'), jsonb_build_object('name', 'KOL round', 'amount', '1000', 'qty', '2')),
  'milestones', jsonb_build_array(jsonb_build_object('title', 'Strategy', 'week', 1), jsonb_build_object('title', 'Launch week', 'week', 4))));
select id as prop from app.proposal where enquiry_id = :'enq' \gset
select test.eq('Canadian client: CAD prices and HST', (select currency || ':' || subtotal_cents || ':' || tax_cents || ':' || total_cents from app.proposal where id = :'prop'), 'cad:1400000:182000:1582000');
select test.throws('a second proposal on the same enquiry is refused', format($$insert into app.proposal (enquiry_id, deposit_pct) values (%L, 50)$$, :'enq'), '%proposal_one_live%');
select test.throws('send needs a link token', format($$select app.door(%L, 'aal2', 'staff_do', 'proposal_send', '{"id":"%s"}')$$, :'s1', :'prop'), '%did not work%');
select app.door(:'s1', 'aal2', 'staff_do', 'proposal_send', jsonb_build_object('id', :'prop', 'token', 'tokentokentokentokentoken01', 'token_sha256', repeat('c', 64)));
select test.ok('sent: the client account exists, the enquiry and lead move on', exists (select 1 from app.client where email = 'nova@example.test')
  and (select status from app.enquiry where id = :'enq') = 'proposal' and (select status from app.lead where id = :'lead') = 'quoted');
select test.eq('proposal_ready is emailed to the client with the link', (select data ->> 'token' from app.email_job where code = 'proposal_ready' and to_address = 'nova@example.test'), 'tokentokentokentokentoken01');
select test.throws('a sent proposal cannot be edited', format($$select app.door(%L, 'aal2', 'staff_do', 'proposal_save', '{"enquiry_id":"%s","lines":[{"item_id":"%s"}]}')$$, :'s1', :'enq', :'item'), '%already has a proposal%');
select test.eq('the page reads the proposal by its link only', (app.proposal_view(repeat('c', 64)) ->> 'number'), 'TR-9001');
select test.ok('a wrong link reads nothing', app.proposal_view(repeat('d', 64)) is null);
select test.ok('the statement of work is filled with the proposal', (app.proposal_view(repeat('c', 64)) -> 'sow' ->> 'total') = 'CAD 15,820.00' and (app.proposal_view(repeat('c', 64)) -> 'sow' ->> 'lines') like '%KOL round x 2%');

-- accept, sign, pay the deposit
select test.throws('accepting needs the terms ticked', format($$select app.proposal_accept(%L, '{}')$$, repeat('c', 64)), '%Tick the box%');
select app.proposal_accept(repeat('c', 64), '{"terms":true}') as acc \gset
select id as proj from app.project where proposal_id = :'prop' \gset
select test.ok('booked at acceptance: project accepted, enquiry and lead won', (select status from app.project where id = :'proj') = 'accepted'
  and (select status from app.enquiry where id = :'enq') = 'won' and (select status from app.lead where id = :'lead') = 'won');
select test.eq('accepting again returns the same project', (app.proposal_accept(repeat('c', 64), '{"terms":true}') ->> 'project_id'), :'proj');
select test.eq('the deposit invoice is half the price plus HST', (select total_cents from app.invoice where project_id = :'proj' and kind = 'deposit'), 791000::bigint);
select test.eq('milestones come from the proposal', (select count(*) from app.milestone where project_id = :'proj'), 2::bigint);
select test.ok('the client and staff are told', exists (select 1 from app.notice where code = 'proposal_accepted' and project_id = :'proj') and exists (select 1 from app.email_job where code = 'staff_proposal_accepted'));
select id as dep, number as depno from app.invoice where project_id = :'proj' and kind = 'deposit' \gset
select id as cl from app.client where email = 'nova@example.test' \gset
select test.throws('the deposit waits for the signature', format($$select app.invoice_pay_begin('{"invoice_id":"%s","client_id":"%s","token_sha256":"%s"}')$$, :'dep', :'cl', repeat('e', 64)), '%Sign the statement%');
-- the kit's sign flow (the server makes the request with the same fields and signs it)
select app.sign_request_create(null, jsonb_build_object('token_sha256', repeat('f', 64), 'kind', 'sow', 'subject', 'project:' || :'proj', 'party_id', :'cl', 'signer_name', 'Nova Client',
  'signer_email', 'nova@example.test', 'fields', app.sow_fields(:'prop'), 'content_sha256', repeat('1', 64))) as sreq \gset
select app.sign_complete(repeat('f', 64), jsonb_build_object('method', 'typed', 'signed_name', 'Nova Client', 'consent', true, 'consent_text', 'I agree to sign this document electronically.', 'content_sha256', repeat('1', 64)));
select test.ok('a signed statement moves the project to signed and queues the certified copy', (select status from app.project where id = :'proj') = 'signed'
  and exists (select 1 from app.pdf_job where ref = :'sreq' and kind = 'signed_copy') and exists (select 1 from app.notice where code = 'sow_signed'));
select test.throws('another client cannot pay this invoice', format($$select app.invoice_pay_begin('{"invoice_id":"%s","client_id":"%s","token_sha256":"%s"}')$$, :'dep', '00000000-0000-4000-8000-00000000dead', repeat('e', 64)), '%not found%');
select app.invoice_pay_begin(jsonb_build_object('invoice_id', :'dep', 'proposal_token_sha256', repeat('c', 64), 'token_sha256', repeat('e', 64))) ->> 'amount_cents' as due \gset
select test.eq('the pay link asks for what is due', :'due', '791000');
select id as preq from app.payment_request where token_sha256 = repeat('e', 64) \gset
select app.payreq_attach(:'preq', 'pi_test_r2_1');
select app.payreq_settle(:'preq', jsonb_build_object('id', 'pi_test_r2_1', 'status', 'succeeded', 'amount', 791000, 'amount_received', 791000, 'currency', 'cad', 'card', jsonb_build_object('last4', '4242')));
select test.ok('paid: the invoice is paid and the project is deposit paid with dated milestones', (select status from app.invoice where id = :'dep') = 'paid'
  and (select status from app.project where id = :'proj') = 'deposit_paid' and not exists (select 1 from app.milestone where project_id = :'proj' and due_on is null));
select test.ok('a receipt is emailed', exists (select 1 from app.email_job where code = 'payment_receipt' and to_address = 'nova@example.test'));
select test.ok('a webhook event applies once', app.payment_event_once('evt_r2_1', 'payment_intent.succeeded') and not app.payment_event_once('evt_r2_1', 'payment_intent.succeeded'));

-- client isolation
select app.client_link_begin('other@example.test', 'tokentokentokentokentoken02', repeat('2', 64), 'rk') as nobody \gset
select test.ok('an address with no account gets no link (and the answer does not say so)', not exists (select 1 from app.client_link where token_sha256 = repeat('2', 64)));
insert into app.client (email, name, activated_at) values ('other@example.test', 'Other Client', now());
select id as cl2 from app.client where email = 'other@example.test' \gset
select test.ok('a client cannot read another client''s project', app.client_project(:'cl2', :'proj') is null and app.client_project(:'cl', :'proj') is not null);
select test.throws('a client cannot write on another client''s project', format($$select app.client_post(%L, '{"kind":"message","project_id":"%s","body":"hi"}')$$, :'cl2', :'proj'), '%not found%');
select app.client_link_begin('nova@example.test', 'tokentokentokentokentoken03', repeat('3', 64), 'rk2');
select test.eq('a sign-in link works once', app.client_link_use(repeat('3', 64)), :'cl'::uuid);
select test.ok('and not twice', app.client_link_use(repeat('3', 64)) is null);

-- milestones, delivery, balance
select test.throws('Sales do not deliver milestones', format($$select app.door(%L, 'aal2', 'staff_do', 'milestone_deliver', '{"id":"%s"}')$$, :'s1', (select id from app.milestone where project_id = :'proj' order by sort limit 1)), '%Delivery or an Admin%');
select app.door(:'del', 'aal2', 'staff_do', 'milestone_deliver', jsonb_build_object('id', id, 'note', 'Plan attached')) from app.milestone where project_id = :'proj';
select test.ok('a delivered milestone that needs approval waits for the client, and the project is live', (select bool_and(status = 'review') from app.milestone where project_id = :'proj') and (select status from app.project where id = :'proj') = 'live');
select test.throws('delivered needs the milestones done', format($$select app.door(%L, 'aal2', 'staff_do', 'project_status', '{"id":"%s","status":"delivered"}')$$, :'del', :'proj'), '%open milestones%');
select app.client_post(:'cl', jsonb_build_object('kind', 'milestone_answer', 'id', id, 'approve', true)) from app.milestone where project_id = :'proj';
select app.door(:'del', 'aal2', 'staff_do', 'project_status', jsonb_build_object('id', :'proj', 'status', 'delivered'));
select test.eq('delivery issues the balance invoice', (select total_cents from app.invoice where project_id = :'proj' and kind = 'balance'), 791000::bigint);
select test.throws('a project skips no step', format($$select app.door(%L, 'aal2', 'staff_do', 'project_status', '{"id":"%s","status":"closed"}')$$, :'fin', :'proj'), '%invoice is still open%');
select test.ok('every status move is in the history', (select count(*) from app.status_log where entity_id = :'proj') = 5);

-- refunds: within the Finance limit at once; above it an Admin who did not ask decides
select id as pay from app.payment where reference = :'depno' and kind = 'charge' \gset
select test.throws('Sales cannot refund', format($$select app.door(%L, 'aal2', 'staff_do', 'refund_ask', '{"payment_id":"%s","amount":"10","reason":"test"}')$$, :'s1', :'pay'), '%Finance or an Admin%');
select test.throws('a refund is never above what was taken', format($$select app.door(%L, 'aal2', 'staff_do', 'refund_ask', '{"payment_id":"%s","amount":"9000","reason":"too much"}')$$, :'fin', :'pay'), '%Refund up to%');
select test.eq('within the limit it is ready at once', (app.door(:'fin', 'aal2', 'staff_do', 'refund_ask', jsonb_build_object('payment_id', :'pay', 'amount', '100', 'reason', 'Goodwill')) ->> 'ready'), 'true');
select test.eq('above the limit it waits', (app.door(:'fin', 'aal2', 'staff_do', 'refund_ask', jsonb_build_object('payment_id', :'pay', 'amount', '2000', 'reason', 'Scope cut')) ->> 'ready'), 'false');
select id as ask from app.refund_ask where status = 'waiting' \gset
select test.throws('Finance cannot approve', format($$select app.door(%L, 'aal2', 'admin_do', 'refund_decide', '{"id":"%s","approve":true}')$$, :'fin', :'ask'), '%administrators%');
select app.door(:'adm', 'aal2', 'staff_do', 'refund_ask', jsonb_build_object('payment_id', :'pay', 'amount', '1500', 'reason', 'Admin ask'));
select test.throws('nobody approves their own refund', format($$select app.door(%L, 'aal2', 'admin_do', 'refund_decide', '{"id":"%s","approve":true}')$$, :'adm',
  (select id from app.refund_ask where asked_by = :'adm')), '%another Admin%');
select test.eq('another Admin approves', (app.door(:'adm2', 'aal2', 'admin_do', 'refund_decide', jsonb_build_object('id', :'ask', 'approve', true)) ->> 'ready'), 'true');
select app.refund_event(jsonb_build_object('refund_id', 're_r2_1', 'status', 'succeeded', 'amount', 200000, 'intent_id', 'pi_test_r2_1'));
select test.ok('a refund tells the client and closes the ask', exists (select 1 from app.notice where code = 'refund_issued') and (select status from app.refund_ask where id = :'ask') = 'done');
select test.ok('a manual payment needs a role with a limit', (select max_cents from app.manual_payment_limit where role = 'finance') > 0 and not exists (select 1 from app.manual_payment_limit where role = 'sales'));

-- expiry becomes a lead
select app.door(:'adm', 'aal2', 'staff_do', 'proposal_save', jsonb_build_object('enquiry_id', :'enq2', 'lines', jsonb_build_array(jsonb_build_object('name', 'Audit', 'amount', '500'))));
select app.door(:'adm', 'aal2', 'staff_do', 'proposal_send', jsonb_build_object('id', (select id from app.proposal where enquiry_id = :'enq2'), 'token', 'tokentokentokentokentoken04', 'token_sha256', repeat('4', 64)));
update app.proposal set expires_at = now() + interval '1 day' where enquiry_id = :'enq2';
select app.r2_jobs();
select test.ok('one reminder before it expires', (select reminded_at is not null from app.proposal where enquiry_id = :'enq2') and exists (select 1 from app.email_job where code = 'proposal_reminder'));
update app.proposal set expires_at = now() - interval '1 minute' where enquiry_id = :'enq2';
select app.r2_jobs();
select test.ok('an expired proposal emails the client and goes back to the lead with a to-do', (select status from app.proposal where enquiry_id = :'enq2') = 'expired'
  and exists (select 1 from app.email_job where code = 'proposal_expired') and (select status from app.enquiry where id = :'enq2') = 'reviewing'
  and exists (select 1 from app.todo where subject like 'proposal_expired:%' and done_at is null));
select test.throws('an expired proposal cannot be accepted', format($$select app.proposal_accept(%L, '{"terms":true}')$$, repeat('4', 64)), '%no longer open%');
select test.lives('it can be reopened as a new draft', format($$select app.door(%L, 'aal2', 'staff_do', 'proposal_reopen', '{"id":"%s"}')$$, :'adm', (select id from app.proposal where enquiry_id = :'enq2')));

-- urgent texts: email always; a text only when allowed, signed by a person, capped, STOP respected
update app.setting set value = '"+15550100999"' where key = 'phone.shared_number';
select app.notify('payment_failed', 'client', :'cl', :'proj', null, '{}'::jsonb, true, 't1');
select app.notify('payment_failed', 'client', :'cl', :'proj', null, '{}'::jsonb, true, 't2');
select app.notify('payment_failed', 'client', :'cl', :'proj', null, '{}'::jsonb, true, 't3');
select test.eq('texts due carry the person who signs them', (select jsonb_array_length(app.notice_texts_due(10))), 3);
select app.notice_texted(id, true) from app.notice where dedupe in ('t1', 't2');
update app.notice set text_state = 'due' where dedupe = 't3';
select app.notice_texts_due(10);
select test.eq('the daily cap holds', (select text_note from app.notice where dedupe = 't3'), 'daily text limit reached');
insert into app.phone_thread (phone, marketing_opt_out) values ('+15550100701', true) on conflict (phone) do update set marketing_opt_out = true;
update app.notice set texted_at = now() - interval '2 days' where dedupe in ('t1', 't2');
select app.notify('balance_overdue', 'client', :'cl', :'proj', null, '{}'::jsonb, true, 't4');
select app.notice_texts_due(10);
select test.eq('a number that sent STOP gets no text', (select text_note from app.notice where dedupe = 't4'), 'the number sent STOP');
select test.ok('the email still went', exists (select 1 from app.email_job where dedupe_key like 'notice|' || (select id from app.notice where dedupe = 't4') || '%'));

-- the hub sees the project on the phone line
select test.ok('a caller''s live project is on the pop-up with the delivery lane', (app.int_customer_lookup('+15550100701', null) -> 'customers' -> 0 -> 'open_items') @> '[{"kind":"project","lane":"delivery"}]');
select test.ok('data health runs clean on this data', jsonb_array_length(app.data_health(true)) = 0);
select test.ok('Finance reads payments, open invoices and disputes', (app.door(:'fin', 'aal2', 'staff_read', 'payments', '{}') -> 'rows') is not null);
select test.throws('Sales cannot read payments', format($$select app.door(%L, 'aal2', 'staff_read', 'payments', '{}')$$, :'s1'), '%Finance or an Admin%');
select test.lives('every staff read of a project works for every role', format($$select app.door(%L, 'aal2', 'staff_read', 'project', '{"id":"%s"}'), app.door(%L, 'aal2', 'staff_read', 'projects', '{}'), app.door(%L, 'aal2', 'staff_read', 'approvals', '{}')$$, :'del', :'proj', :'s1', :'fin'));
