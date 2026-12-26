-- 0067 REQ-029: the data check registry. Each check shows for a test client and project, the client's own pop-up reads the
-- same rule, staff answer warnings and remind once a day; a blocking check cannot be put off.
select test.suite('49 data checks');
select test.mk_staff('dcsales', 'sales') as s1 \gset
select test.mk_staff('dcadm', 'admin') as adm \gset
select test.mk_staff('dcdel', 'delivery') as del \gset
insert into app.lead (form, name, email, country, project_name) values ('contact', 'Dana Checks', 'dana-dc@example.test', 'US', 'Comet');
select id as lead from app.lead where email = 'dana-dc@example.test' \gset
insert into app.enquiry (number, lead_id, project_name, token_hash, assignee_id) values ('TR-9701', :'lead', 'Comet', encode(sha256('dc-enquiry-49'::bytea), 'hex'), :'s1');
select id as enq from app.enquiry where number = 'TR-9701' \gset
select app.door(:'adm', 'aal2', 'admin_do', 'price_save', '{"kind":"package","name":"Check plan","usd":"5000","cad":"7000","weeks":"4"}');
select app.door(:'s1', 'aal2', 'staff_do', 'proposal_save', jsonb_build_object('enquiry_id', :'enq', 'canadian', true, 'summary', 'Comet launch.',
  'lines', jsonb_build_array(jsonb_build_object('item_id', (select id from app.price_item where name = 'Check plan')))));
select id as prop from app.proposal where enquiry_id = :'enq' \gset
select app.door(:'s1', 'aal2', 'staff_do', 'proposal_send', jsonb_build_object('id', :'prop', 'token', 'dctokendctokendctokendc0001', 'token_sha256', encode(sha256('dc-proposal-49'::bytea), 'hex')));
select app.proposal_accept(encode(sha256('dc-proposal-49'::bytea), 'hex'), '{"terms":true}');
select id as proj from app.project where proposal_id = :'prop' \gset
select id as cl from app.client where email = 'dana-dc@example.test' \gset
update app.client set company = null where id = :'cl';   -- a client who took the name out of their profile (the lead's own name is carried over since 0128)

select test.eq('every check in the registry has its function', (select count(*) from app.data_check_unwired()), 0::bigint);
select test.eq('the client misses the company', (select string_agg(i ->> 'key', ',' order by i ->> 'key') from jsonb_array_elements(app.data_issues_of('client', :'cl')) i), 'client_company');
select test.eq('the project is accepted and not signed (blocking), with Canadian tax for a client in another country',
  (select string_agg((i ->> 'key') || ':' || (i ->> 'severity'), ',' order by i ->> 'key') from jsonb_array_elements(app.data_issues_of('project', :'proj')) i), 'project_agreement:blocking,project_tax_region:warning');
update app.client set country = null where id = :'cl';
select test.eq('a missing country is blocking, as in the client pop-up', (select i ->> 'severity' from jsonb_array_elements(app.data_issues_of('client', :'cl')) i where i ->> 'key' = 'client_country'), 'blocking');
update app.client set country = 'US', name = 'dana@example.test' where id = :'cl';
select test.ok('a name that is an email address is a warning', exists (select 1 from jsonb_array_elements(app.data_issues_of('client', :'cl')) i where i ->> 'key' = 'client_name'));
update app.client set name = 'Dana Checks' where id = :'cl';
select test.ok('the staff project page reads the project and the client checks', (select count(*) from jsonb_array_elements(app.door(:'del', 'aal2', 'staff_read', 'project', jsonb_build_object('id', :'proj')) -> 'data_checks')) = 3);
select test.ok('the staff list shows the project and the client', app.door(:'del', 'aal2', 'staff_read', 'data_checks', '{}') @> jsonb_build_object('projects', jsonb_build_array(jsonb_build_object('id', :'proj')), 'clients', jsonb_build_array(jsonb_build_object('id', :'cl'))));

select app.sign_request_create(null, jsonb_build_object('token_sha256', encode(sha256('dc-sow-49'::bytea), 'hex'), 'kind', 'sow', 'subject', 'project:' || :'proj', 'party_id', :'cl', 'signer_name', 'Lee Other',
  'signer_email', 'dana-dc@example.test', 'fields', app.sow_fields(:'prop'), 'content_sha256', repeat('1', 64)));
select app.sign_complete(encode(sha256('dc-sow-49'::bytea), 'hex'), jsonb_build_object('method', 'typed', 'signed_name', 'Lee Other', 'consent', true, 'consent_text', 'I agree to sign this document electronically.', 'content_sha256', repeat('1', 64)));
select test.eq('signed: the agreement check closes and a name that is not the client''s shows',
  (select string_agg(i ->> 'key', ',' order by i ->> 'key') from jsonb_array_elements(app.data_issues_of('project', :'proj')) i), 'project_signer_name,project_tax_region');

select test.throws('a blocking check cannot be put off', format($$select app.door(%L, 'aal2', 'staff_do', 'data_check_answer', jsonb_build_object('key', 'client_country', 'subject_id', %L, 'answer', 'later'))$$, :'adm', :'cl'), '%has to be fixed%');
select test.throws('It is correct needs a reason', format($$select app.door(%L, 'aal2', 'staff_do', 'data_check_answer', jsonb_build_object('key', 'client_company', 'subject_id', %L, 'answer', 'correct'))$$, :'s1', :'cl'), '%Say why%');
select test.ok('the client pop-up shows the company before the answer', exists (select 1 from jsonb_array_elements(app.client_checks(:'cl')) x where x ->> 'code' = 'company_missing'));
select app.door(:'s1', 'aal2', 'staff_do', 'data_check_answer', jsonb_build_object('key', 'client_company', 'subject_id', :'cl', 'answer', 'correct', 'reason', 'A person, not a company'));
select app.door(:'del', 'aal2', 'staff_do', 'data_check_answer', jsonb_build_object('key', 'project_signer_name', 'subject_id', :'proj', 'answer', 'later'));
select test.ok('marked correct: it leaves the staff list and the client pop-up', not exists (select 1 from jsonb_array_elements(app.data_issues_of('client', :'cl')) i where i ->> 'key' = 'client_company')
  and not exists (select 1 from jsonb_array_elements(app.client_checks(:'cl')) x where x ->> 'code' = 'company_missing'));
select test.ok('put off: it leaves the list for now', not exists (select 1 from jsonb_array_elements(app.data_issues_of('project', :'proj')) i where i ->> 'key' = 'project_signer_name'));
update app.client set company = 'X' where id = :'cl';
update app.client set company = null where id = :'cl';
select test.ok('the same value stays answered', not exists (select 1 from jsonb_array_elements(app.data_issues_of('client', :'cl')) i where i ->> 'key' = 'client_company'));

select app.door(:'s1', 'aal2', 'staff_do', 'data_check_remind', jsonb_build_object('id', :'proj', 'subject', 'project'));
select test.ok('the reminder emails the client the open list', exists (select 1 from app.email_job where code = 'client_data_check' and to_address = 'dana-dc@example.test' and jsonb_array_length(data -> 'check_items') = 2));
select test.ok('the reminder reopens a put off warning', exists (select 1 from jsonb_array_elements(app.data_issues_of('project', :'proj')) i where i ->> 'key' = 'project_signer_name'));
select test.throws('one reminder a day', format($$select app.door(%L, 'aal2', 'staff_do', 'data_check_remind', jsonb_build_object('id', %L, 'subject', 'project'))$$, :'s1', :'proj'), '%in the last day%');
-- 0068: the limit is on the client, whichever path staff use
select test.throws('the same client through the client path waits a day', format($$select app.door(%L, 'aal2', 'staff_do', 'data_check_remind', jsonb_build_object('id', %L, 'subject', 'client'))$$, :'s1', :'cl'), '%in the last day%');
select test.eq('so the client got one email', (select count(*) from app.email_job where code = 'client_data_check' and to_address = 'dana-dc@example.test'), 1::bigint);
update app.data_check_reminder set sent_at = now() - interval '21 hours' where subject = 'project' and subject_id = :'proj';
select test.throws('nothing open, nothing sent', format($$select app.door(%L, 'aal2', 'staff_do', 'data_check_remind', jsonb_build_object('id', %L, 'subject', 'client'))$$, :'s1', :'cl'), '%Nothing is open%');
select test.eq('no browser or web role runs the functions or reads the tables', has_function_privilege('service_role', 'app.data_check_answer_staff(jsonb)', 'execute') or has_function_privilege('anon', 'app.data_issues_of(text, uuid)', 'execute')
  or has_table_privilege('service_role', 'app.data_check_answer', 'select') or has_table_privilege('authenticated', 'app.data_check', 'select'), false);
