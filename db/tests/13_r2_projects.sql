-- R2 core (0024): one proposal per enquiry, accept and sign, the deposit, invoices, refunds with approval, expiry,
-- notices (email and the account, never a text), client isolation. Paid in crypto (see 14_crypto.sql for the watcher).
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
select test.ok('sent: the client account exists with the name the lead gave, the enquiry and lead move on', exists (select 1 from app.client where email = 'nova@example.test' and company = 'Nova')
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
select test.throws('the deposit waits for the signature', format($$select app.crypto_pay_begin('{"invoice_id":"%s","client_id":"%s","token_sha256":"%s"}')$$, :'dep', :'cl', repeat('e', 64)), '%Sign the statement%');
-- the kit's sign flow (the server makes the request with the same fields and signs it)
select app.sign_request_create(null, jsonb_build_object('token_sha256', repeat('f', 64), 'kind', 'sow', 'subject', 'project:' || :'proj', 'party_id', :'cl', 'signer_name', 'Nova Client',
  'signer_email', 'nova@example.test', 'fields', app.sow_fields(:'prop'), 'content_sha256', repeat('1', 64))) as sreq \gset
select app.sign_complete(repeat('f', 64), jsonb_build_object('method', 'typed', 'signed_name', 'Nova Client', 'consent', true, 'consent_text', 'I agree to sign this document electronically.', 'content_sha256', repeat('1', 64)));
select test.ok('a signed statement moves the project to signed and queues the certified copy', (select status from app.project where id = :'proj') = 'signed'
  and exists (select 1 from app.pdf_job where ref = :'sreq' and kind = 'signed_copy') and exists (select 1 from app.notice where code = 'sow_signed'));
select test.throws('another client cannot pay this invoice', format($$select app.crypto_pay_begin('{"invoice_id":"%s","client_id":"%s","token_sha256":"%s"}')$$, :'dep', '00000000-0000-4000-8000-00000000dead', repeat('e', 64)), '%not found%');
select app.crypto_pay_begin(jsonb_build_object('invoice_id', :'dep', 'proposal_token_sha256', repeat('c', 64), 'token_sha256', repeat('e', 64)));
select test.eq('the pay page asks for what is due', (app.crypto_pay_view(repeat('e', 64)) ->> 'due_cents'), '791000');
select test.eq('no coin is offered before an Admin adds a wallet', jsonb_array_length(app.crypto_pay_view(repeat('e', 64)) -> 'offered'), 0);
select app.door(:'adm', 'aal2', 'admin_do', 'wallet_save', '{"chain":"tron","address":"TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE"}');
-- a CAD invoice paid in USDT on Tron at 1.40 CAD per USDT: 7910.00 / 1.40 = 5650.000000, plus a tag in the cents
select (app.crypto_quote_prepare(repeat('e', 64), 'usdt-tron') ->> 'wallet_id') as wal \gset
select app.crypto_quote_make(repeat('e', 64), jsonb_build_object('asset_code', 'usdt-tron', 'wallet_id', :'wal', 'rate', '1.4', 'rate_source', 'test', 'base_units', '5650000000')) ->> 'id' as q1 \gset
select (select amount_units from app.crypto_quote where id = :'q1') as units \gset
select 'a' || substr(md5('r2dep'), 1, 63) as tx \gset
select app.crypto_transfers_save(jsonb_build_object('transfers', jsonb_build_array(jsonb_build_object('asset_code', 'usdt-tron', 'tx_hash', substr(md5('r2dep') || md5('r2dep2'), 1, 64),
  'to', 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE', 'units', :'units', 'confirmations', 25))));
select test.ok('paid: the invoice is paid and the project is deposit paid with dated milestones', (select status from app.invoice where id = :'dep') = 'paid'
  and (select status from app.project where id = :'proj') = 'deposit_paid' and not exists (select 1 from app.milestone where project_id = :'proj' and due_on is null));
select test.ok('a receipt is emailed with the transaction', exists (select 1 from app.email_job where code = 'payment_receipt' and to_address = 'nova@example.test' and data -> 'paid' -> 0 ->> 'tx_hash' is not null));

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
-- 0082: the Almash login opens the same accounts as the emailed link, and only those
select test.eq('the Almash login finds an open account by its proven address', app.client_for_almash((select upper(email) from app.client where id = :'cl')), :'cl'::uuid);
select test.ok('an address with no account opens nothing and makes nothing', app.client_for_almash('nobody-here@example.test') is null and not exists (select 1 from app.client where email = 'nobody-here@example.test'));
do $$ begin insert into app.client (email, name) values ('not-active@example.test', 'Nia Example'); insert into app.client (email, name, activated_at, closed_at) values ('closed-acct@example.test', 'Cal Example', now(), now()); end $$;
select test.ok('an account that was never opened, or is closed, stays shut', app.client_for_almash('not-active@example.test') is null and app.client_for_almash('closed-acct@example.test') is null);

-- milestones, delivery, balance
select test.throws('Sales do not deliver milestones', format($$select app.door(%L, 'aal2', 'staff_do', 'milestone_deliver', '{"id":"%s"}')$$, :'s1', (select id from app.milestone where project_id = :'proj' order by sort limit 1)), '%Delivery or an Admin%');
select app.door(:'del', 'aal2', 'staff_do', 'milestone_deliver', jsonb_build_object('id', id, 'note', 'Plan attached')) from app.milestone where project_id = :'proj';
select test.ok('a delivered milestone that needs approval waits for the client, and the project is live', (select bool_and(status = 'review') from app.milestone where project_id = :'proj') and (select status from app.project where id = :'proj') = 'live');
-- staff see that a client's email comes back (0128)
select test.eq('email to the client arrives', app.door(:'del', 'aal2', 'staff_read', 'project', jsonb_build_object('id', :'proj')) #>> '{client,email_ok}', 'true');
select app.email_suppress('nova@example.test', 'bounce');
select test.eq('and says so when it came back', app.door(:'del', 'aal2', 'staff_read', 'project', jsonb_build_object('id', :'proj')) #>> '{client,email_ok}', 'false');
delete from app.email_suppression where address = 'nova@example.test';
-- a plan that moves (0128): the client hears of a new date and of a milestone taken out, with the reason
select id as ms1 from app.milestone where project_id = :'proj' order by sort limit 1 \gset
select test.throws('Sales do not change milestones', format($$select app.door(%L, 'aal2', 'staff_do', 'milestone_change', '{"id":"%s","do":"take_back"}')$$, :'s1', :'ms1'), '%Delivery or an Admin%');
select test.throws('one that is with the client is not removed under their hands', format($$select app.door(%L, 'aal2', 'staff_do', 'milestone_change', '{"id":"%s","do":"remove","why":"Not needed"}')$$, :'del', :'ms1'), '%back from the client%');
select app.door(:'del', 'aal2', 'staff_do', 'milestone_change', jsonb_build_object('id', :'ms1', 'do', 'take_back'));
select test.ok('taken back: open again, without the note', (select status = 'open' and note is null and sent_at is null from app.milestone where id = :'ms1'));
select test.throws('a moved date needs a reason', format($$select app.door(%L, 'aal2', 'staff_do', 'milestone_change', '{"id":"%s","do":"save","title":"Strategy","due_on":"2031-03-05","needs_approval":true}')$$, :'del', :'ms1'), '%why the date moves%');
insert into app.project_message (project_id, author, body, at) values (:'proj', 'client', 'Why does the plan take longer?', now() - interval '1 second');
select app.door(:'del', 'aal2', 'staff_do', 'milestone_change', jsonb_build_object('id', :'ms1', 'title', 'Strategy', 'due_on', '2031-03-05', 'needs_approval', true, 'why', 'The brand files came late.'));
select test.ok('news of a date is no answer: the client still waits', app.door((select id from app.staff where role = 'admin' and active limit 1), 'aal2', 'staff_read', 'unanswered', '{}') -> 'messages' @> jsonb_build_array(jsonb_build_object('excerpt', 'Why does the plan take longer?'))
  and exists (select 1 from app.reply_event where channel = 'project' and ref = :'proj' and replied_at is null));
select app.door(:'del', 'aal2', 'staff_do', 'project_message', jsonb_build_object('project_id', :'proj', 'body', 'We waited for your brand files.'));
select test.ok('the answer itself ends the wait', not exists (select 1 from app.reply_event where channel = 'project' and ref = :'proj' and replied_at is null));
select test.ok('the client is told the new date and why', exists (select 1 from app.project_message where project_id = :'proj' and author = 'staff' and body like 'The date of "Strategy" moves from % to March 5, 2031. The brand files came late.'));
select app.door(:'del', 'aal2', 'staff_do', 'milestone_change', jsonb_build_object('id', :'ms1', 'title', 'Strategy plan', 'due_on', '2031-03-05', 'needs_approval', true));
select test.eq('a new title alone sends nothing', (select count(*) from app.project_message where project_id = :'proj' and author = 'staff'), 2::bigint);
select app.door(:'del', 'aal2', 'staff_do', 'milestone_save', jsonb_build_object('project_id', :'proj', 'title', 'Extra week'));
select app.door(:'del', 'aal2', 'staff_do', 'milestone_change', jsonb_build_object('id', (select id from app.milestone where project_id = :'proj' and title = 'Extra week'), 'do', 'remove', 'why', 'Not needed any more.'));
select test.ok('a removed one is gone and the client knows', not exists (select 1 from app.milestone where project_id = :'proj' and title = 'Extra week') and exists (select 1 from app.project_message where project_id = :'proj' and body like '%"Extra week" out of your plan. Not needed any more.'));
select app.door(:'del', 'aal2', 'staff_do', 'milestone_deliver', jsonb_build_object('id', :'ms1', 'note', 'Plan attached'));
select test.throws('delivered needs the milestones done', format($$select app.door(%L, 'aal2', 'staff_do', 'project_status', '{"id":"%s","status":"delivered"}')$$, :'del', :'proj'), '%open milestones%');
select app.client_post(:'cl', jsonb_build_object('kind', 'milestone_answer', 'id', id, 'approve', true)) from app.milestone where project_id = :'proj';
select app.door(:'del', 'aal2', 'staff_do', 'project_status', jsonb_build_object('id', :'proj', 'status', 'delivered'));
select test.eq('delivery issues the balance invoice', (select total_cents from app.invoice where project_id = :'proj' and kind = 'balance'), 791000::bigint);
select test.throws('a project skips no step', format($$select app.door(%L, 'aal2', 'staff_do', 'project_status', '{"id":"%s","status":"closed"}')$$, :'fin', :'proj'), '%invoice is still open%');
select test.ok('every status move is in the history', (select count(*) from app.status_log where entity_id = :'proj') = 5);

-- refunds: within the Finance limit at once; above it an Admin who did not ask decides; nothing sends funds: a person
-- sends it from the wallet and records the hash
select id as pay from app.payment where reference = :'depno' and kind = 'crypto' \gset
select test.throws('Sales cannot refund', format($$select app.door(%L, 'aal2', 'staff_do', 'refund_ask', '{"payment_id":"%s","amount":"10","reason":"test","to_address":"TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7"}')$$, :'s1', :'pay'), '%Finance or an Admin%');
select test.throws('a refund is never above what was taken', format($$select app.door(%L, 'aal2', 'staff_do', 'refund_ask', '{"payment_id":"%s","amount":"9000","reason":"too much","to_address":"TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7"}')$$, :'fin', :'pay'), '%Refund up to%');
select test.throws('a refund needs the client''s address on the right network', format($$select app.door(%L, 'aal2', 'staff_do', 'refund_ask', '{"payment_id":"%s","amount":"10","reason":"Goodwill","to_address":"0x52908400098527886E0F7030069857D2E4169EE7"}')$$, :'fin', :'pay'), '%Tron address%');
select test.throws('a refund never goes to our own wallet', format($$select app.door(%L, 'aal2', 'staff_do', 'refund_ask', '{"payment_id":"%s","amount":"10","reason":"Goodwill","to_address":"TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE"}')$$, :'fin', :'pay'), '%our own%');
select test.eq('within the limit it is approved at once', (app.door(:'fin', 'aal2', 'staff_do', 'refund_ask', jsonb_build_object('payment_id', :'pay', 'amount', '100', 'reason', 'Goodwill', 'to_address', 'TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7')) ->> 'waiting'), 'false');
select test.ok('and waits for someone to send it, with a to-do', exists (select 1 from app.todo where subject like 'refund_send:%' and done_at is null) and not exists (select 1 from app.payment where kind = 'refund'));
select test.eq('above the limit it waits', (app.door(:'fin', 'aal2', 'staff_do', 'refund_ask', jsonb_build_object('payment_id', :'pay', 'amount', '2000', 'reason', 'Scope cut', 'to_address', 'TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7')) ->> 'waiting'), 'true');
select id as ask from app.refund_ask where status = 'waiting' \gset
select test.throws('Finance cannot approve', format($$select app.door(%L, 'aal2', 'admin_do', 'refund_decide', '{"id":"%s","approve":true}')$$, :'fin', :'ask'), '%administrators%');
select test.throws('a waiting refund cannot be marked sent', format($$select app.door(%L, 'aal2', 'staff_do', 'refund_sent', '{"id":"%s","tx_hash":"%s"}')$$, :'fin', :'ask', repeat('ab', 32)), '%Only an approved%');
select app.door(:'adm', 'aal2', 'staff_do', 'refund_ask', jsonb_build_object('payment_id', :'pay', 'amount', '1500', 'reason', 'Admin ask', 'to_address', 'TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7'));
select test.throws('nobody approves their own refund', format($$select app.door(%L, 'aal2', 'admin_do', 'refund_decide', '{"id":"%s","approve":true}')$$, :'adm',
  (select id from app.refund_ask where asked_by = :'adm')), '%another Admin%');
select test.eq('another Admin approves', (app.door(:'adm2', 'aal2', 'admin_do', 'refund_decide', jsonb_build_object('id', :'ask', 'approve', true)) ->> 'ok'), 'true');
select test.throws('the hash must be a Tron transaction', format($$select app.door(%L, 'aal2', 'staff_do', 'refund_sent', '{"id":"%s","tx_hash":"0x12"}')$$, :'fin', :'ask'), '%hash of Tron%');
select app.door(:'fin', 'aal2', 'staff_do', 'refund_sent', jsonb_build_object('id', :'ask', 'tx_hash', repeat('cd', 32), 'units', '1428.57'));
select test.ok('a refund sent tells the client with the hash and closes the ask', exists (select 1 from app.notice where code = 'refund_issued' and vars ->> 'tx_hash' = repeat('cd', 32))
  and (select status from app.refund_ask where id = :'ask') = 'done' and (select refunded_cents from app.payment where id = :'pay') = 200000);
select test.throws('the same refund hash is recorded once', format($$select app.door(%L, 'aal2', 'staff_do', 'refund_sent', '{"id":"%s","tx_hash":"%s"}')$$, :'fin',
  (select id from app.refund_ask where status = 'approved' and amount_cents = 10000), repeat('cd', 32)), '%payment_refund_once%');
-- the Finance limit counts in total: small asks that add up past it wait for an Admin (audit 2026-11)
update app.setting set value = '15000' where key = 'billing.refund_finance_limit_cents';
select test.eq('a small ask that keeps the Finance total within the limit is approved at once', (app.door(:'fin', 'aal2', 'staff_do', 'refund_ask', jsonb_build_object('payment_id', :'pay', 'amount', '40', 'reason', 'Small goodwill', 'to_address', 'TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7')) ->> 'waiting'), 'false');
select test.eq('a small ask that takes the Finance total past the limit waits for an Admin', (app.door(:'fin', 'aal2', 'staff_do', 'refund_ask', jsonb_build_object('payment_id', :'pay', 'amount', '20', 'reason', 'Split goodwill', 'to_address', 'TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7')) ->> 'waiting'), 'true');
update app.refund_ask set status = 'declined' where reason in ('Small goodwill', 'Split goodwill');
update app.setting set value = '100000' where key = 'billing.refund_finance_limit_cents';
select test.ok('a manual payment needs a role with a limit', (select max_cents from app.manual_payment_limit where role = 'finance') > 0 and not exists (select 1 from app.manual_payment_limit where role = 'sales'));

-- expiry becomes a lead
select app.door(:'adm', 'aal2', 'staff_do', 'proposal_save', jsonb_build_object('enquiry_id', :'enq2', 'lines', jsonb_build_array(jsonb_build_object('name', 'Audit', 'amount', '500'))));
select app.door(:'adm', 'aal2', 'staff_do', 'proposal_send', jsonb_build_object('id', (select id from app.proposal where enquiry_id = :'enq2'), 'token', 'tokentokentokentokentoken04', 'token_sha256', repeat('4', 64)));
-- sent three days ago: the first of the reminders is due (0171)
update app.proposal set sent_at = now() - interval '3 days', expires_at = now() + interval '1 day' where enquiry_id = :'enq2';
select app.r2_jobs();
select test.ok('one reminder before it expires', (select reminded_at is not null from app.proposal where enquiry_id = :'enq2') and exists (select 1 from app.email_job where code = 'proposal_reminder'));
update app.proposal set expires_at = now() - interval '1 minute' where enquiry_id = :'enq2';
select app.r2_jobs();
select test.ok('an expired proposal emails the client and goes back to the lead with a to-do', (select status from app.proposal where enquiry_id = :'enq2') = 'expired'
  and exists (select 1 from app.email_job where code = 'proposal_expired') and (select status from app.enquiry where id = :'enq2') = 'reviewing'
  and exists (select 1 from app.todo where subject like 'proposal_expired:%' and done_at is null));
select test.throws('an expired proposal cannot be accepted', format($$select app.proposal_accept(%L, '{"terms":true}')$$, repeat('4', 64)), '%no longer open%');
select test.lives('it can be reopened as a new draft', format($$select app.door(%L, 'aal2', 'staff_do', 'proposal_reopen', '{"id":"%s"}')$$, :'adm', (select id from app.proposal where enquiry_id = :'enq2')));

-- notices: email and the client's account; TokenRocket never texts
select app.notify('balance_overdue', 'client', :'cl', :'proj', null, '{}'::jsonb, true, 't4');
select test.ok('an urgent notice is emailed and in the account', exists (select 1 from app.email_job where dedupe_key like 'notice|' || (select id from app.notice where dedupe = 't4') || '%')
  and (app.client_home(:'cl') -> 'updates') @> '[{"code":"balance_overdue"}]');
select test.ok('a notice has no text state any more', not exists (select 1 from information_schema.columns where table_schema = 'app' and table_name = 'notice' and column_name like 'text%'));

-- the hub sees the project on the customer card, found by email (a phone number finds nothing here)
select test.ok('a client''s live project is on the card with the delivery lane', (app.int_customer_lookup(null, 'nova@example.test') -> 'customers' -> 0 -> 'open_items') @> '[{"kind":"project","lane":"delivery"}]');
select test.ok('data health runs clean on this data', jsonb_array_length(app.data_health(true)) = 0);
select test.ok('Finance reads payments, open invoices and unmatched transfers', (app.door(:'fin', 'aal2', 'staff_read', 'payments', '{}') -> 'rows') is not null);
select test.throws('Sales cannot read payments', format($$select app.door(%L, 'aal2', 'staff_read', 'payments', '{}')$$, :'s1'), '%Finance or an Admin%');
select test.lives('every staff read of a project works for every role', format($$select app.door(%L, 'aal2', 'staff_read', 'project', '{"id":"%s"}'), app.door(%L, 'aal2', 'staff_read', 'projects', '{}'), app.door(%L, 'aal2', 'staff_read', 'approvals', '{}')$$, :'del', :'proj', :'s1', :'fin'));
