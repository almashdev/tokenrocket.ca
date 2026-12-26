-- Documents to sign (REQ-112). The rules and the evidence are the kit's own test; here is what TokenRocket adds: who sees what,
-- whom each role may pick, the limits of Settings, the emails, and what happens when leads are merged or an account is removed.
select test.suite('documents to sign');
select test.mk_staff('sal59', 'sales') as sal, test.mk_staff('oth59', 'sales') as oth, test.mk_staff('pro59', 'delivery') as pro, test.mk_staff('fin59', 'finance') as fin, test.mk_staff('own59', 'admin') as own \gset
insert into app.client (email, name, company) values ('guest99@example.test', 'Gina Signer', 'Orbit Example') returning id as gid \gset
insert into app.client (email, name) values ('owes99@example.test', 'Olaf Signer') returning id as oid \gset
insert into app.lead (form, name, email, project_name, owner_id, status) values ('contact', 'Bea Signlead', 'lead99@example.test', 'Pulsar', :'sal', 'contacted') returning id as bid \gset
insert into app.lead (form, name, email, project_name, owner_id, status) values ('contact', 'Gina Signer', 'guest99@example.test', 'Orbit', :'sal', 'contacted') returning id as gl \gset
insert into app.referral_partner (code, kind, name, email) values ('SIGN99', 'partner', 'Pia Signpartner', 'partner99@example.test') returning id as pid \gset
create function pg_temp.door(p_staff uuid, p_call text, p_name text, p jsonb) returns jsonb language sql as $$ select app.door(p_staff, 'aal2', p_call, p_name, p) $$;
create function pg_temp.new(p_staff uuid, p_kind text, p_party text, p_email text, p_after text default null) returns uuid language plpgsql as $$
declare d uuid := (pg_temp.door(p_staff, 'staff_do', 'sign_doc_new', jsonb_build_object('title', 'Wholesale terms', 'file_key', 'sign/2026/12/' || gen_random_uuid() || '.pdf', 'file_sha256', repeat('a', 64), 'bytes', 1000, 'pages', 2,
    'signers', jsonb_build_array(jsonb_build_object('name', 'Sid Signer', 'email', p_email, 'party_kind', p_kind, 'party_id', p_party)))) ->> 'id')::uuid;
begin
  perform pg_temp.door(p_staff, 'staff_do', 'sign_doc_save', jsonb_build_object('id', d, 'after_note', p_after, 'fields', jsonb_build_array(jsonb_build_object('id', 'a', 'kind', 'signature', 'who', 'signer', 'n', 0, 'page', 1, 'x', 0.1, 'y', 0.1, 'w', 0.3, 'h', 0.05))));
  return d;
end $$;
create function pg_temp.send(p_staff uuid, p_doc uuid) returns jsonb language sql as $$
  select pg_temp.door(p_staff, 'staff_do', 'sign_doc_send', jsonb_build_object('id', p_doc, 'updated_at', pg_temp.door(p_staff, 'staff_read', 'sign_doc', jsonb_build_object('id', p_doc)) ->> 'updated_at', 'sent_key', 'sign/2026/12/' || gen_random_uuid() || '.pdf', 'sent_sha256', repeat('b', 64))) $$;
create function pg_temp.finds(p_staff uuid) returns text language sql as $$ select string_agg(x ->> 'kind', ',' order by x ->> 'kind') from jsonb_array_elements(pg_temp.door(p_staff, 'staff_read', 'sign_people', '{"q": "99@example.test"}')) x where x ->> 'name' like '%Sign%' $$;
create function pg_temp.sees(p_staff uuid, variadic p uuid[]) returns bigint language sql as $$ select count(*) from jsonb_array_elements(pg_temp.door(p_staff, 'staff_read', 'sign_docs', '{}')) x where (x ->> 'id')::uuid = any (p) $$;
create function pg_temp.opens(p_staff uuid, p_doc uuid) returns boolean language sql as $$ select count(*) > 0 from jsonb_array_elements(pg_temp.door(p_staff, 'staff_read', 'activity', '{"limit": 100, "_role": "admin"}') -> 'rows') r where r ->> 'url' = '/staff/to-sign/' || p_doc $$;
create function pg_temp.page(p_token text) returns jsonb language sql as $$ select app.sign_page(p_token, false) $$;

select test.eq('every desk finds clients; Sales its own leads and partners; Finance partners; an Admin everyone; a lead who is a client once', concat_ws('|', pg_temp.finds(:'pro'), pg_temp.finds(:'fin'), pg_temp.finds(:'sal'), pg_temp.finds(:'oth'), pg_temp.finds(:'own')),
  'client,client|client,client,partner|client,client,lead,partner|client,client,partner|client,client,lead,partner');
select test.throws('Delivery cannot send to a partner by its id', format('select pg_temp.new(%L, ''partner'', %L, ''partner99@example.test'')', :'pro', :'pid'), 'Type their name');

select pg_temp.new(:'pro', 'other', '', 'vera99@example.test') as d1, pg_temp.new(:'fin', 'other', '', 'other99@example.test') as d2, pg_temp.new(:'sal', 'client', :'oid', 'owes99@example.test', 'Open the account') as d3, pg_temp.new(:'own', 'lead', :'bid', 'lead99@example.test') as d4, pg_temp.new(:'pro', 'client', :'gid', 'guest99@example.test') as d5 \gset
select test.eq('each desk sees its own, Sales also what an Admin sends to a lead, and an Admin sees all', concat_ws(',', pg_temp.sees(:'pro', :'d1', :'d2', :'d3', :'d4', :'d5'), pg_temp.sees(:'fin', :'d1', :'d2', :'d3', :'d4', :'d5'), pg_temp.sees(:'sal', :'d1', :'d2', :'d3', :'d4', :'d5'), pg_temp.sees(:'own', :'d1', :'d2', :'d3', :'d4', :'d5')), '2,1,2,5');
select test.throws('another desk cannot open it by its address', format('select pg_temp.door(%L, ''staff_read'', ''sign_doc'', %L)', :'fin', jsonb_build_object('id', :'d1')), 'not found');
select test.throws('nor without the second step', format('select app.door(%L, ''aal1'', ''staff_read'', ''sign_docs'', ''{}'')', :'pro'), 'second step');

select pg_temp.send(:'pro', :'d1') as sent \gset
select substr(:'sent'::jsonb -> 'mail' -> 0 -> 'vars' ->> 'path', 7) as token \gset
select test.eq('the email goes to the signer, with a link at /sign', (:'sent'::jsonb -> 'mail' -> 0 ->> 'to') || ' ' || left(:'sent'::jsonb -> 'mail' -> 0 -> 'vars' ->> 'path', 6) || ' ' || length(:'token'), 'vera99@example.test /sign/ 64');
select test.eq('the activity list has it, with who did it', (select count(*) from app.activity where url = '/staff/to-sign/' || :'d1' and summary like '%sent to be signed' and actor = :'pro'), 1::bigint);
select test.eq('its line opens the document for its desk and an Admin, not for another desk, whatever it asks', pg_temp.opens(:'pro', :'d1') || ',' || pg_temp.opens(:'own', :'d1') || ',' || pg_temp.opens(:'fin', :'d1'), 'true,true,false');
select test.eq('the site opens the page by the link', pg_temp.page(:'token') ->> 'status', 'open');
select test.eq('a wrong link shows nothing', pg_temp.page(repeat('0', 64)), null::jsonb);
set role anon;
select test.throws('a browser reads no table of it', 'select 1 from app.sign_doc_signer', 'permission denied');
select test.throws('and calls no function of it, not even with a link', format('select app.sign_page(%L)', :'token'), 'permission denied');
reset role;
set role service_role;
select test.eq('the site opens the page with its own role', app.sign_page(:'token', false) ->> 'status', 'open');
select test.throws('and reads no table of it', 'select 1 from app.sign_doc_signature', 'permission denied');
select test.throws('nor calls the door part past the door', format('select app.sign_docs_door(''sign_doc'', %L, null, ''admin'')', jsonb_build_object('id', :'d1')), 'permission denied');
reset role;
select test.eq('the statement of work keeps its own functions', (select count(*) from pg_proc p where p.pronamespace = 'app'::regnamespace and p.proname in ('sign_request_create', 'sign_request_facts', 'sign_complete', 'sign_certificate') and has_function_privilege('service_role', p.oid, 'execute')), 4::bigint);

-- signed, with what we asked for afterwards as a To do of the desk
select substr(pg_temp.send(:'sal', :'d3') -> 'mail' -> 0 -> 'vars' ->> 'path', 7) as t3 \gset
select app.sign_sign(:'t3', jsonb_build_object('method', 'typed', 'signed_name', 'Sid Signer', 'consent', true, 'consent_text', 'I agree to sign electronically.', 'file_sha256', repeat('b', 64), 'values', '{}'::jsonb)) is not null;
select test.eq('it is signed, at the time of the database', (select status || ' ' || (signed_at > now() - interval '1 minute') from app.sign_doc where id = :'d3'), 'signed true');
select test.eq('the desk has its To do', (select role || '|' || url from app.todo where subject like 'sign_doc:%' and title like '%Open the account' and done_at is null), 'sales|/staff/to-sign/' || :'d3');
select test.throws('a signed one cannot be withdrawn', format('select pg_temp.door(%L, ''staff_do'', ''sign_doc_act'', %L)', :'own', jsonb_build_object('id', :'d3', 'what', 'withdraw', 'note', 'Wrong')), 'signed');
select app.sign_doc_todo(:'d2', 'Look at this one', 'finance'); select app.sign_doc_todo(:'d2', 'Look at this one', 'finance');
select test.eq('the same To do is not made twice', (select count(*) from app.todo where title = 'Look at this one'), 1::bigint);
select app.sign_doc_todo(:'d4', 'An Admin document', 'admin');
select test.eq('the To do of an Admin''s own document stays with the Admin', (select role from app.todo where title = 'An Admin document'), 'admin');

-- the emails: written and queued in one step, no job waits with the link, and the outbox forgets it once it is sent
select test.eq('an email to sign is queued', app.sign_tell('document_to_sign', 'guest99@example.test', 'Please sign', 'https://x.example.test/sign/secret', 'https://x.example.test/sign/secret', 'sd99-1'), true);
select id as mail from app.notification_outbox where template = 'document_to_sign' and to_address = 'guest99@example.test' \gset
select test.eq('no job row holds the link', (select count(*) from app.email_job where code like 'document%'), 0::bigint);
select test.eq('the client''s account shows no notice of it', (select count(*) from app.notice where code like 'document%'), 0::bigint);
select app.sign_tell('document_to_sign', 'guest99@example.test', 'Please sign', 'x', 'x', 'sd99-1');
select test.eq('the same email is queued once', (select count(*) from app.notification_outbox where template = 'document_to_sign' and to_address = 'guest99@example.test'), 1::bigint);
select app.outbox_result(jsonb_build_array(jsonb_build_object('id', :'mail', 'status', 'retry', 'retryAt', 1, 'error', 'busy')));
select test.eq('a try that failed keeps the link', (select html like '%secret' and body_text like '%secret' from app.notification_outbox where id = :'mail'), true);
select app.outbox_result(jsonb_build_array(jsonb_build_object('id', :'mail', 'status', 'sent', 'provider', 'ses', 'messageId', 'm1')));
select test.eq('a sent one keeps no link', (select status || (concat(html, body_text) like '%secret%') from app.notification_outbox where id = :'mail'), 'sentfalse');
select app.sign_tell('document_to_sign', 'guest99@example.test', 'S', '/sign/secret', '/sign/secret', 'sd99-1f'), app.sign_tell('document_to_sign', 'guest99@example.test', 'S', '/sign/secret', '/sign/secret', 'sd99-1s');
select app.outbox_result((select jsonb_agg(jsonb_build_object('id', id, 'status', case when dedupe_key = 'sd99-1f' then 'failed' else 'suppressed' end, 'error', 'timeout')) from app.notification_outbox where dedupe_key in ('sd99-1f', 'sd99-1s')));
select test.eq('a stopped one keeps no link; a failed one keeps it, because it may be sent again', (select string_agg(status || length(html || body_text), ',' order by status) from app.notification_outbox where dedupe_key in ('sd99-1f', 'sd99-1s')), 'failed24,suppressed0');
select app.heal_run_action('requeue_outbox', '{}', jsonb_populate_record(null::app.heal_incident, '{"source":"outbox","key":"sd99","money":false}'), now()) is not null;
select test.eq('self-healing sends it again with its link', (select status || (html = '/sign/secret') from app.notification_outbox where dedupe_key = 'sd99-1f'), 'queuedtrue');
update app.notification_outbox set status = 'failed', created_at = now() - interval '25 hours' where dedupe_key = 'sd99-1f';
select count(*) from app.sign_notices_take(1);
select test.eq('after a day the link leaves it', (select status || length(html || body_text) from app.notification_outbox where dedupe_key = 'sd99-1f'), 'failed0');
insert into app.email_suppression (address, reason) values ('bounce99@example.test', 'bounce');
select test.eq('an address that bounced gets nothing, and the answer says so', app.sign_tell('document_to_sign', 'bounce99@example.test', 'S', 'h', 't', 'sd99-2'), false);
select test.throws('the entry sends these five emails only', $$select app.sign_tell('client_message', 'bounce99@example.test', 'S', 'h', 't', 'sd99-3')$$, 'Unknown email');
select app.sign_tell('staff_document_signed', (select email from app.staff where id = :'sal'), 'Signed', 'h', 't', 'sd99-4', jsonb_build_object('id', :'d3', 'number', 'DOC-3', 'title', 'Site form')) from generate_series(1, 2);
select test.eq('the person who made it, and nobody else, has one alert that opens the document', (select string_agg(title || ' ' || url || ' ' || (staff_id = :'sal'), ';') from app.alert where code = 'staff_document_signed'), 'Signed: DOC-3, Site form /staff/to-sign/' || :'d3' || ' true');

-- the daily limit, and people who are merged or removed
update app.setting set value = '1' where key = 'documents.daily_emails';
select pg_temp.send(:'fin', :'d2') is not null;
select test.throws('the daily limit of Settings holds', format('select pg_temp.send(%L, pg_temp.new(%L, ''other'', '''', ''more99@example.test''))', :'fin', :'fin'), 'limit');
update app.setting set value = '60' where key = 'documents.daily_emails';
insert into app.lead (form, name, email, project_name, owner_id, status) values ('contact', 'Bea Signlead', 'lead99b@example.test', 'Pulsar', :'sal', 'contacted') returning id as b2 \gset
select pg_temp.door(:'own', 'staff_do', 'lead_merge', jsonb_build_object('from', :'bid', 'into', :'b2')) is not null;
select test.eq('two leads of one person: the document follows', (select party_id::text from app.sign_doc_signer where doc_id = :'d4'), :'b2');
insert into app.lead (form, name, email, source, status) values ('contact', 'Lara Late', 'late99@example.test', 'unfinished_form', 'new') returning id as ul \gset
select pg_temp.new(:'own', 'lead', :'ul', 'late99@example.test') as dl \gset
select pg_temp.send(:'own', :'dl') is not null;
insert into app.client (email, name) values ('late99@example.test', 'Lara Late') returning id as lid \gset
insert into app.greeting_run (code, on_date) values ('new_year', '2036-01-01') returning id as grun \gset
insert into app.greeting_send (run_id, email, name, status) values (:'grun', 'late99@example.test', 'Lara', 'queued');
insert into app.client_delete_ask (client_id, token_sha256, expires_at) values (:'lid', repeat('7', 64), now() + interval '1 hour');
select app.client_delete_finish(repeat('7', 64)) is not null;
select test.eq('nor does the list of who was greeted', (select count(*) from app.greeting_send where email = 'late99@example.test'), 0::bigint);
delete from app.greeting_run where id = :'grun';
insert into app.client_delete_ask (client_id, token_sha256, expires_at) values (:'gid', repeat('5', 64), now() + interval '1 hour'), (:'oid', repeat('6', 64), now() + interval '1 hour');
select app.client_delete_finish(repeat('5', 64)) is not null and app.client_delete_finish(repeat('6', 64)) is not null;
select test.eq('and a document sent when they had only begun a form keeps nothing of them', (select status || ' ' || (select string_agg(name || email || array_length(link_hashes, 1)::text, '') is null and bool_and(email = 'deleted@example.test') from app.sign_doc_signer where doc_id = :'dl')::text from app.sign_doc where id = :'dl'), 'withdrawn true');
select test.eq('a removed account: the unsigned one is withdrawn, the signed one stays', (select string_agg(status, ',' order by status) from app.sign_doc where id in (:'d3', :'d5')), 'signed,withdrawn');
select test.eq('and who signed is still on the signed one', (select signer_name || ' ' || signer_email from app.sign_doc_signature where doc_id = :'d3'), 'Sid Signer owes99@example.test');
select test.eq('the chain of signatures is whole', app.sign_docs_chain_check(), null::bigint);
select test.eq('the activity list of every desk does not say who signed', (select count(*) filter (where summary ~ '^DOC-[0-9]+: signed$') > 0 and count(*) filter (where summary ~ 'DOC-[0-9]+: (signed|opened) by') = 0 from app.activity), true);
