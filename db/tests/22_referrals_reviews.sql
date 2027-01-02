-- 0048 REQ-068: referrals (a code, attribution on the lead, a reward recorded once and paid by hand) and reviews (an emailed link, one rating, an Admin publishes).
select test.suite('referrals and reviews');
select test.mk_staff('rradm', 'admin') as adm \gset
select test.mk_staff('rrsal', 'sales') as sal \gset
select test.mk_staff('rrfin', 'finance') as fin \gset
select test.mk_staff('rrdel', 'delivery') as del \gset
insert into app.client (id, email, name, activated_at) values (test.id('rrc'), 'ref.client@example.test', 'Rae Referrer', now());

select app.client_referral(test.id('rrc')) ->> 'code' as code \gset
select test.ok('a client gets one 8 character code, the same on every visit', length(:'code') = 8 and app.client_referral(test.id('rrc')) ->> 'code' = :'code');
select test.throws('a closed account has no referral page', format($$select app.client_referral(%L)$$, gen_random_uuid()), '%do not have access%');

select test.lives('Sales adds a partner with no reward', format($$select app.door(%L, 'aal2', 'staff_do', 'referral_partner_add', '{"name":"Pat Partner","email":"pat@example.test"}')$$, :'sal'));
select test.throws('Sales cannot set a reward', format($$select app.door(%L, 'aal2', 'staff_do', 'referral_partner_add', '{"name":"Quinn Partner","reward_bp":500}')$$, :'sal'), '%Only an Admin sets a reward%');
select test.throws('a reward above 30 percent is refused', format($$select app.door(%L, 'aal2', 'staff_do', 'referral_partner_add', '{"name":"Quinn Partner","reward_bp":3500}')$$, :'adm'), '%between 0 and 30 percent%');
select id as pid, code as pcode from app.referral_partner where kind = 'partner' \gset
select app.door(:'adm', 'aal2', 'admin_do', 'referral_partner_set', jsonb_build_object('id', :'pid', 'reward_bp', 1000));

-- a referred enquiry carries the code; a code of the sender's own is dropped; an unknown code is dropped
select app.capture_enquiry(jsonb_build_object('name', 'Ned New', 'email', 'ned.new@example.test', 'project_name', 'Nova', 'stage', 'pre-launch', 'budget_band', '50k-100k', 'timeline', '3 months', 'chain', 'Solana', 'ref', :'pcode', 'services', jsonb_build_array('community-growth')), 'rr-key-1') ->> 'ok';
select app.capture_enquiry(jsonb_build_object('name', 'Rae Self', 'email', 'ref.client@example.test', 'project_name', 'Selfie', 'stage', 'pre-launch', 'budget_band', '50k-100k', 'timeline', '3 months', 'chain', 'Solana', 'ref', :'code', 'services', jsonb_build_array('community-growth')), 'rr-key-2') ->> 'ok';
select app.capture_enquiry(jsonb_build_object('name', 'Una Known', 'email', 'una.known@example.test', 'project_name', 'Nope', 'stage', 'pre-launch', 'budget_band', '50k-100k', 'timeline', '3 months', 'chain', 'Solana', 'ref', 'ZZZZZZZZ', 'services', jsonb_build_array('community-growth')), 'rr-key-3') ->> 'ok';
select test.eq('the referred lead is tied to the partner', (select count(*) from app.lead where email = 'ned.new@example.test' and ref_code = :'pcode'), 1::bigint);
select test.eq('a person cannot refer themselves', (select count(*) from app.lead where email = 'ref.client@example.test' and ref_code is not null), 0::bigint);
select test.eq('an unknown code is dropped', (select count(*) from app.lead where email = 'una.known@example.test' and ref_code is not null), 0::bigint);
select test.eq('Sales sees the partners but no money', app.door(:'sal', 'aal2', 'staff_read', 'referrals', '{}') -> 'rewards', '[]'::jsonb);
select test.ok('Finance sees no partner email', (select bool_and(x -> 'email' = 'null'::jsonb) from jsonb_array_elements(app.door(:'fin', 'aal2', 'staff_read', 'referrals', '{}') -> 'partners') x));

-- a paid, referred project earns once
select e.id as enq, e.lead_id as lid from app.enquiry e join app.lead l on l.id = e.lead_id where l.email = 'ned.new@example.test' \gset
insert into app.client (id, email, name, activated_at) values (test.id('rrn'), 'ned.new@example.test', 'Ned New', now());
insert into app.proposal (id, enquiry_id, client_id, status, deposit_pct, currency) values (test.id('rrprop'), :'enq', test.id('rrn'), 'accepted', 50, 'usd');
insert into app.project (id, number, proposal_id, enquiry_id, client_id, status, project_name, currency, sales_id) values (test.id('rrpj'), 'TR-9801', test.id('rrprop'), :'enq', test.id('rrn'), 'accepted', 'Nova', 'usd', :'sal');
select test.throws('a reward waits for the deposit', format($$select app.door(%L, 'aal2', 'staff_do', 'referral_reward_add', '{"project_id":"%s"}')$$, :'fin', test.id('rrpj')), '%once the client has paid the deposit%');
update app.project set status = 'signed' where id = test.id('rrpj');
update app.project set status = 'deposit_paid' where id = test.id('rrpj');
select test.throws('a reward needs money in', format($$select app.door(%L, 'aal2', 'staff_do', 'referral_reward_add', '{"project_id":"%s"}')$$, :'fin', test.id('rrpj')), '%not paid anything%');
insert into app.invoice (number, project_id, client_id, kind, label, currency, subtotal_cents, total_cents, paid_cents, status, due_on) values ('TR-9801-1', test.id('rrpj'), test.id('rrn'), 'deposit', 'Deposit', 'usd', 600000, 600000, 600000, 'paid', (now() at time zone 'America/Toronto')::date);
select test.throws('Sales cannot record a reward', format($$select app.door(%L, 'aal2', 'staff_do', 'referral_reward_add', '{"project_id":"%s"}')$$, :'sal', test.id('rrpj')), '%Finance or an Admin%');
-- the reward counts what was paid for our work: no tax, and less after a refund (0086)
begin;
update app.invoice set tax_cents = 78000, total_cents = 678000, paid_cents = 678000 where number = 'TR-9801-1';
select test.eq('tax is left out', app.referral_base(test.id('rrpj')), 600000::bigint);
select app.door(:'fin', 'aal2', 'staff_do', 'referral_reward_add', jsonb_build_object('project_id', test.id('rrpj')));
update app.invoice set paid_cents = 339000 where number = 'TR-9801-1';
select app.referral_sync(test.id('rrpj'));
select test.eq('a refund of half halves the reward still owed', (select amount_cents from app.referral_reward where project_id = test.id('rrpj')), 30000::bigint);
update app.invoice set paid_cents = 0 where number = 'TR-9801-1';
select app.referral_sync(test.id('rrpj'));
select test.eq('a full refund voids it', (select status || amount_cents from app.referral_reward where project_id = test.id('rrpj')), 'void0');
update app.invoice set paid_cents = 678000 where number = 'TR-9801-1';
select app.referral_sync(test.id('rrpj'));
select test.eq('it comes back when the client pays again, not above what was recorded', (select status || amount_cents from app.referral_reward where project_id = test.id('rrpj')), 'owed60000');
update app.invoice set paid_cents = 339000 where number = 'TR-9801-1';
select app.referral_sync(test.id('rrpj'));
update app.referral_reward set status = 'paid', paid_at = now() where project_id = test.id('rrpj');
update app.invoice set paid_cents = 0 where number = 'TR-9801-1';
select app.referral_sync(test.id('rrpj'));
select test.ok('a reward already sent stays, and Finance gets a to-do', (select amount_cents from app.referral_reward where project_id = test.id('rrpj')) = 30000 and exists (select 1 from app.todo where subject like 'referral_refund:%' and role = 'finance' and done_at is null));
rollback;
select app.door(:'fin', 'aal2', 'staff_do', 'referral_reward_add', jsonb_build_object('project_id', test.id('rrpj')));
select test.eq('10 percent of 6000.00 is 600.00', (select amount_cents from app.referral_reward where project_id = test.id('rrpj')), 60000::bigint);
select test.throws('one reward a project', format($$select app.door(%L, 'aal2', 'staff_do', 'referral_reward_add', '{"project_id":"%s"}')$$, :'fin', test.id('rrpj')), '%already recorded%');
select test.eq('the partner is emailed that a reward is owed', (select count(*) from app.email_job where code = 'referral_reward_owed' and to_address = 'pat@example.test'), 1::bigint);
select id as rid from app.referral_reward \gset
select test.throws('paying needs a note on how it was sent', format($$select app.door(%L, 'aal2', 'staff_do', 'referral_reward_decide', '{"id":"%s","to":"paid"}')$$, :'fin', :'rid'), '%how it was sent%');
select app.door(:'fin', 'aal2', 'staff_do', 'referral_reward_decide', jsonb_build_object('id', :'rid', 'to', 'paid', 'note', 'Sent by e-transfer on the 5th'));
select test.ok('paid is stamped, audited and emailed', (select status = 'paid' and paid_at is not null from app.referral_reward where id = :'rid') and exists (select 1 from app.audit_log where action = 'referral_reward_paid') and exists (select 1 from app.email_job where code = 'referral_reward_paid' and to_address = 'pat@example.test'));
select test.throws('a paid reward cannot be paid again', format($$select app.door(%L, 'aal2', 'staff_do', 'referral_reward_decide', '{"id":"%s","to":"void"}')$$, :'fin', :'rid'), '%not waiting%');
select test.eq('the client referrer sees their own page with sent and won counts', (app.client_referral(test.id('rrc')) ->> 'sent')::int, 0);

-- reviews
update app.project set status = 'live' where id = test.id('rrpj');
update app.project set status = 'delivered', delivered_at = now() where id = test.id('rrpj');
select test.throws('Finance does not ask for reviews', format($$select app.door(%L, 'aal2', 'staff_do', 'review_ask', '{"project_id":"%s"}')$$, :'fin', test.id('rrpj')), '%Sales, Delivery or an Admin%');
select app.door(:'sal', 'aal2', 'staff_do', 'review_ask', jsonb_build_object('project_id', test.id('rrpj')));
select test.throws('one ask a project', format($$select app.door(%L, 'aal2', 'staff_do', 'review_ask', '{"project_id":"%s"}')$$, :'sal', test.id('rrpj')), '%already asked%');
select data ->> 'review_token' as rtok from app.email_job where code = 'review_request' and to_address = 'ned.new@example.test' \gset
select test.ok('the client is emailed a link and only its hash is stored', length(:'rtok') = 64 and exists (select 1 from app.review where token_sha256 = app.sha256_hex(:'rtok')));
select test.ok('the page reads the project name from the link', app.review_view(app.sha256_hex(:'rtok')) ->> 'project' = 'Nova' and (app.review_view(repeat('f', 64)) ->> 'ok')::boolean is false);
select test.throws('a rating is needed', format($$select app.review_submit(%L, '{"body":"Great"}', 'rk')$$, app.sha256_hex(:'rtok')), '%rating from 1 to 5%');
select app.review_submit(app.sha256_hex(:'rtok'), '{"rating":5,"body":"A calm, well planned launch.","show_name":true}', 'rk');
select test.throws('a link works once', format($$select app.review_submit(%L, '{"rating":1}', 'rk')$$, app.sha256_hex(:'rtok')), '%already with us%');
select test.ok('staff are told and an Admin task waits', exists (select 1 from app.email_job where code = 'staff_review_received') and exists (select 1 from app.todo where subject like 'review:%' and done_at is null));
select test.throws('Sales cannot publish', format($$select app.door(%L, 'aal2', 'admin_do', 'review_decide', '{"to":"published"}')$$, :'sal'), '%administrators%');
-- the hub decides it too (0155): an Admin hides it with a reason, or publishes it
select test.eq('a received review waits in the hub, with no client name', (select a ->> 'kind' || ':' || (a ->> 'decide') || ':' || (a ->> 'requested_by') from jsonb_array_elements(app.internal_approvals()) a where a ->> 'id' = 'review:' || (select id from app.review)), 'review:hub:Client');
select test.throws('Sales cannot publish it from the hub', format($$select app.internal_approval_decide(%L, 'review:%s', true, null)$$, :'sal', (select id from app.review)), '%administrators%');
select test.throws('hiding it from the hub needs a reason', format($$select app.internal_approval_decide(%L, 'review:%s', false, null)$$, :'adm', (select id from app.review)), '%why%');
select app.internal_approval_decide(:'adm', 'review:' || (select id from app.review), false, 'Names a partner');
select test.eq('the hub hides it', (select status from app.review), 'hidden');
select test.throws('one decided already is not decided again from an old hub card', format($$select app.internal_approval_decide(%L, 'review:%s', true, null)$$, :'adm', (select id from app.review)), '%already decided%');
update app.review set status = 'received';
select app.internal_approval_decide(:'adm', 'review:' || (select id from app.review), true, null);
select test.ok('the hub publishes it and it leaves the queue', (select status from app.review) = 'published' and not exists (select 1 from jsonb_array_elements(app.internal_approvals()) a where a ->> 'kind' = 'review'));
select app.door(:'adm', 'aal2', 'admin_do', 'review_decide', jsonb_build_object('id', (select id from app.review), 'to', 'published'));
select test.ok('published closes the task and shows in the counts', not exists (select 1 from app.todo where subject like 'review:%' and done_at is null) and (app.door(:'adm', 'aal2', 'staff_read', 'reviews', '{}') -> 'counts' ->> 'published')::int = 1);
select test.throws('Finance cannot open Reviews', format($$select app.door(%L, 'aal2', 'staff_read', 'reviews', '{}')$$, :'fin'), '%Admin, Sales and Delivery%');
select test.ok('the service role holds no table or desk access', not has_table_privilege('service_role', 'app.review', 'select') and not has_function_privilege('service_role', 'app.d_reviews(jsonb)', 'execute') and has_function_privilege('service_role', 'app.review_submit(text, jsonb, text)', 'execute'));
