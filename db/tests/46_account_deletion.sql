-- Delete my account (migration 0059, REQ-094): typed DELETE, an emailed one-time link, refused while money or work is open,
-- personal data removed, business records kept, every session and phone ended, a confirmation email. Investor app sessions.
select test.suite('account deletion');

insert into app.lead (form, name, email, phone, project_name) values ('contact', 'Del Client', 'del@example.test', '+15550100761', 'Gone');
select id as lead from app.lead where email = 'del@example.test' \gset
insert into app.client (id, email, name, company, phone, second_name, second_email, lead_id, activated_at)
  values (test.id('del-c'), 'del@example.test', 'Del Client', 'Del Co', '+15550100761', 'Second Person', 'second@example.test', :'lead', now());
insert into app.enquiry (number, lead_id, project_name, token_hash) values ('TR-9761', :'lead', 'Gone', repeat('7', 64));
insert into app.proposal (id, enquiry_id, client_id, deposit_pct, status) select test.id('del-pr'), id, test.id('del-c'), 50, 'accepted' from app.enquiry where number = 'TR-9761';
insert into app.project (id, number, proposal_id, enquiry_id, client_id, status, project_name, currency)
  select test.id('del-pj'), 'TR-9761', test.id('del-pr'), id, test.id('del-c'), 'live', 'Gone', 'usd' from app.enquiry where number = 'TR-9761';
insert into app.invoice (id, number, project_id, client_id, kind, label, currency, subtotal_cents, total_cents, due_on)
  values (test.id('del-inv'), 'TR-9761-1', test.id('del-pj'), test.id('del-c'), 'deposit', 'Deposit', 'usd', 1000, 1000, (now() at time zone 'America/Toronto')::date);
select app.client_session_start(test.id('del-c')) as sid \gset
select app.client_native_push_put(test.id('del-c'), 'push-token-for-the-deleted-client-0001', 'ios');
insert into app.chat_conversation (name, email) values ('Del Client', 'del@example.test');

-- step 1: typed DELETE, nothing open
select test.throws('a signed-out or unknown client cannot start', format($$select app.client_delete_begin(%L, 'DELETE', 'tokentokentokentokentoken61', %L)$$, gen_random_uuid(), repeat('a', 64)), '%Sign in again%');
select test.throws('DELETE must be typed', format($$select app.client_delete_begin(%L, 'delete', 'tokentokentokentokentoken61', %L)$$, test.id('del-c'), repeat('a', 64)), '%Type DELETE%');
select test.throws('an unpaid invoice stops it', format($$select app.client_delete_begin(%L, 'DELETE', 'tokentokentokentokentoken61', %L)$$, test.id('del-c'), repeat('a', 64)), '%unpaid invoice%');
select test.eq('the profile shows the same reason first', app.client_delete_state(test.id('del-c')) ->> 'blocker', app.client_delete_blocker(test.id('del-c')));
update app.invoice set status = 'paid', paid_cents = total_cents, paid_at = now() where id = test.id('del-inv');
select test.throws('a project in progress stops it', format($$select app.client_delete_begin(%L, 'DELETE', 'tokentokentokentokentoken61', %L)$$, test.id('del-c'), repeat('a', 64)), '%project in progress%');
update app.project set status = 'delivered', delivered_at = now() where id = test.id('del-pj');
update app.project set status = 'closed', closed_at = now() where id = test.id('del-pj');
select test.ok('nothing stops it now', app.client_delete_state(test.id('del-c')) ->> 'blocker' is null);
select app.client_delete_begin(test.id('del-c'), ' DELETE ', 'tokentokentokentokentoken61', repeat('a', 64));
select test.eq('the link is emailed to the account address', (select data ->> 'token' from app.email_job where code = 'client_delete_confirm' and to_address = 'del@example.test'), 'tokentokentokentokentoken61');
select test.ok('the profile shows the link was sent', app.client_delete_state(test.id('del-c')) ->> 'sent_at' is not null);
select app.client_delete_begin(test.id('del-c'), 'DELETE', 'tokentokentokentokentoken62', repeat('b', 64));
select test.throws('a newer link replaces the older one', format($$select app.client_delete_finish(%L)$$, repeat('a', 64)), '%used already or ran out%');
select test.throws('a made-up link does nothing', format($$select app.client_delete_finish(%L)$$, repeat('c', 64)), '%used already or ran out%');
select test.ok('and the account is still open', (select closed_at is null from app.client where id = test.id('del-c')));

-- step 2: the emailed link deletes it
select test.eq('the link deletes the account', app.client_delete_finish(repeat('b', 64)) ->> 'ok', 'true');
select test.ok('the account is closed', (select closed_at is not null from app.client where id = test.id('del-c')));
select test.ok('its email, phone and second contact are gone', (select email like 'deleted-%@tokenrocket.invalid' and phone is null and second_name is null and second_email is null from app.client where id = test.id('del-c')));
select test.eq('the billing name stays for the invoice', (select name || '|' || company from app.client where id = test.id('del-c')), 'Del Client|Del Co');
select test.ok('the lead behind it is anonymised', (select name is null and email is null and phone is null from app.lead where id = :'lead'));
select test.ok('the chat contact is anonymised', not exists (select 1 from app.chat_conversation where email = 'del@example.test'));
select test.eq('every session ends', app.client_session_client(:'sid'), null::uuid);
select test.ok('every phone is removed', not exists (select 1 from app.native_push where client_id = test.id('del-c')));
select test.ok('earlier emails no longer hold the address', not exists (select 1 from app.email_job where to_address = 'del@example.test' and code <> 'client_deleted'));
select test.eq('one confirmation email goes to the old address', (select count(*) from app.email_job where code = 'client_deleted' and to_address = 'del@example.test'), 1::bigint);
select test.ok('the invoice, project and proposal are kept', exists (select 1 from app.invoice where id = test.id('del-inv')) and exists (select 1 from app.project where id = test.id('del-pj')));
select test.ok('it is in the audit log', exists (select 1 from app.audit_log where action = 'client_deleted' and subject = test.id('del-c')::text));
select test.throws('the link works once', format($$select app.client_delete_finish(%L)$$, repeat('b', 64)), '%used already or ran out%');
select test.eq('a deleted account gets no new session', app.client_session_start(test.id('del-c')), null::uuid);
select test.eq('and no sign-in link', (select count(*) from app.client_link where client_id = test.id('del-c')), 0::bigint);

-- an account with no invoice or project loses its name too; a sent proposal is withdrawn
insert into app.lead (form, name, email, project_name) values ('contact', 'Bare Client', 'bare@example.test', 'Bare');
insert into app.enquiry (number, lead_id, project_name, token_hash) select 'TR-9762', id, 'Bare', repeat('8', 64) from app.lead where email = 'bare@example.test';
insert into app.client (id, email, name, company, activated_at) values (test.id('bare-c'), 'bare@example.test', 'Bare Client', 'Bare Co', now());
insert into app.proposal (id, enquiry_id, client_id, deposit_pct, status) select test.id('bare-pr'), id, test.id('bare-c'), 50, 'sent' from app.enquiry where number = 'TR-9762';
select app.client_delete_begin(test.id('bare-c'), 'DELETE', 'tokentokentokentokentoken63', repeat('d', 64));
select app.client_delete_finish(repeat('d', 64));
select test.eq('with no business record the name goes too', (select name || '|' || coalesce(company, '-') from app.client where id = test.id('bare-c')), 'Deleted client|-');
select test.eq('a proposal still open is withdrawn', (select status from app.proposal where id = test.id('bare-pr')), 'withdrawn');

-- the functions are the server's only
select test.eq('the table has no browser grant', has_table_privilege('anon', 'app.client_delete_ask', 'select') or has_table_privilege('authenticated', 'app.client_delete_ask', 'select'), false);
select test.eq('no browser role can call them', has_function_privilege('anon', 'app.client_delete_finish(text)', 'execute') or has_function_privilege('authenticated', 'app.client_delete_begin(uuid, text, text, text)', 'execute'), false);
select test.eq('the blocker is internal', has_function_privilege('service_role', 'app.client_delete_blocker(uuid)', 'execute'), false);

-- investor sign-in from the app holds 30 days, the web 14
insert into app.investor (id, name, email) values (test.id('inv-m'), 'Ivy Investor', 'ivy@example.test');
insert into app.investor_link (token_sha256, investor_id, expires_at) values (repeat('e', 64), test.id('inv-m'), now() + interval '10 minutes'), (repeat('f', 64), test.id('inv-m'), now() + interval '10 minutes');
select app.investor('sign_in_use', jsonb_build_object('link_sha256', repeat('e', 64), 'session_sha256', repeat('1', 64), 'days', '30'));
select app.investor('sign_in_use', jsonb_build_object('link_sha256', repeat('f', 64), 'session_sha256', repeat('2', 64)));
select test.ok('the app session lasts 30 days', (select expires_at > now() + interval '29 days' from app.investor_session where token_sha256 = repeat('1', 64)));
select test.ok('the web session stays 14 days', (select expires_at < now() + interval '15 days' from app.investor_session where token_sha256 = repeat('2', 64)));
delete from app.investor where id = test.id('inv-m');
