-- 0171: a proposal and a document to sign are chased on the same days, offers leave two days between them, and referral
-- partners are greeted. The kit's own tests hold the rules of the two templates; here is what TokenRocket adds.
select test.suite('chase and rest');
begin;
select test.mk_staff('sal171', 'sales') as sal \gset
delete from app.todo where done_at is null;
update app.proposal set status = 'withdrawn' where status = 'sent';
insert into app.lead (form, name, email, project_name, owner_id, status) values ('contact', 'Cara Chase', 'chase171@example.test', 'Nova', :'sal', 'quoted') returning id as lid \gset
insert into app.enquiry (number, token_hash, lead_id, project_name, status) values ('TR-E171', app.sha256_hex('e171'), :'lid', 'Nova', 'proposal') returning id as eid \gset
insert into app.client (email, name) values ('chase171@example.test', 'Cara Chase') returning id as cid \gset
insert into app.proposal (enquiry_id, client_id, created_by, status, deposit_pct, sent_at, expires_at, token_sha256, link_token)
values (:'eid', :'cid', :'sal', 'sent', 50, '2027-03-01 15:00+00', '2027-04-01 15:00+00', app.sha256_hex('p171'), 'tokentokentokentokentoken71') returning id as pid \gset
create function pg_temp.mails() returns bigint language sql as $$ select count(*) from app.email_job where code = 'proposal_reminder' and to_address = 'chase171@example.test' $$;
create function pg_temp.asks(p uuid) returns bigint language sql as $$ select count(*) from app.todo where subject = 'proposal_quiet:' || p and done_at is null $$;

select test.eq('nothing before day 2', app.proposals_chase('2027-03-03 14:00+00') || '|' || pg_temp.mails(), '0|0');
select test.eq('day 2, once, also when the job runs again', (app.proposals_chase('2027-03-03 15:00+00') + app.proposals_chase('2027-03-03 15:05+00')) || '|' || pg_temp.mails(), '1|1');
select test.eq('day 5', app.proposals_chase('2027-03-06 15:00+00') || '|' || pg_temp.mails(), '1|2');
select test.eq('day 10', app.proposals_chase('2027-03-11 15:00+00') || '|' || pg_temp.mails(), '1|3');
select test.eq('no fourth email, and no To do before four days', app.proposals_chase('2027-03-14 15:00+00') || '|' || pg_temp.asks(:'pid'), '0|0');
select app.proposals_chase('2027-03-15 15:00+00');
select app.proposals_chase('2027-03-16 15:00+00');
select test.eq('then one To do for the writer, and still three emails', (select count(*) || '|' || bool_and(assignee_id = :'sal') from app.todo where subject = 'proposal_quiet:' || :'pid') || '|' || pg_temp.mails(), '1|true|3');
update app.proposal set status = 'accepted' where id = :'pid';
select test.eq('accepted closes it and nothing more goes', pg_temp.asks(:'pid') || '|' || app.proposals_chase('2027-03-25 15:00+00'), '0|0');
update app.proposal set status = 'sent', sent_at = '2027-03-02 15:00+00' where id = :'pid';
select test.eq('sent again: the days start again', (select chase_count from app.proposal where id = :'pid')::text, '0');
update app.proposal set status = 'withdrawn' where id = :'pid';
select test.eq('withdrawn: nothing goes', app.proposals_chase('2027-03-09 15:00+00'), 0);
update app.proposal set status = 'sent', expires_at = '2027-03-02 15:00+00' where id = :'pid';
select test.eq('past its end: nothing goes', app.proposals_chase('2027-03-09 15:00+00'), 0);

-- two days between offers: what waits in email_job counts
select test.ok('rested with nothing sent', app.marketing_rested('rest171@example.test'));
insert into app.email_job (code, to_address, category, data) values ('client_next_project', 'Rest171@example.test', 'marketing', '{}');
select test.ok('an offer that waits counts', not app.marketing_rested('rest171@example.test'));
select test.ok('two days later it is free to go', app.marketing_rested('rest171@example.test', now() + interval '49 hours'));
insert into app.email_job (code, to_address, category, data) values ('proposal_ready', 'tx171@example.test', 'transactional', '{}');
select test.ok('transactional email holds nothing back', app.marketing_rested('tx171@example.test'));

-- referral partners are greeted; a client's own code and a partner switched off are not partners
insert into app.referral_partner (code, kind, name, email) values ('PART171A', 'partner', 'Pia Partner', 'pia171@example.test');
insert into app.referral_partner (code, kind, name, email, active) values ('PART171B', 'partner', 'Off Partner', 'off171@example.test', false);
insert into app.referral_partner (code, kind, name, email, client_id) values ('PART171C', 'client', 'Cara Chase', 'chase171@example.test', :'cid');
select test.eq('who is a partner', (select string_agg(email, ',') from app.greeting_partners() where email like '%171@%'), 'pia171@example.test');


-- the greeting: a partner gets it, and a client who had an offer yesterday is not greeted today
delete from app.greeting_run where on_date = '2027-01-01';
update app.greeting_settings set enabled = true where id;
insert into app.contact_consent (email, brand_id, channel, status, basis) values ('chase171@example.test', 'tokenrocket', 'email', 'granted', 'express');
insert into app.notification_outbox (to_address, subject, html, body_text, category, template, unsubscribe_url, created_at)
values ('chase171@example.test', 'News', '<p>n</p>', 'n', 'marketing', 'campaign', 'https://tokenrocket.example.test/u', '2026-12-31 15:00+00');
select app.greeting_open('2027-01-01 15:30+00');
create temp table t171 as select x from jsonb_array_elements(app.greeting_next(200, '2027-01-01 15:30+00')) x;
select test.eq('the partner is greeted as a partner, with no offer', (select (x ->> 'partner') || '|' || (x ->> 'offer') from t171 where x ->> 'email' = 'pia171@example.test'), 'true|{}');
select test.eq('the client with an offer yesterday is left out', (select status || '|' || reason from app.greeting_send where email = 'chase171@example.test' order by at desc limit 1), 'skipped|another offer went to them in the last two days');

-- a document to sign: the reminder by itself, then one To do to write, gone when it is withdrawn
create function pg_temp.door(p_name text, p jsonb, p_call text default 'staff_do') returns jsonb language sql as $$ select app.door((select id from app.staff where email = 'sal171@example.test'), 'aal2', p_call, p_name, p) $$;
select pg_temp.door('sign_doc_new', jsonb_build_object('title', 'Terms', 'file_key', 'sign/2027/01/' || gen_random_uuid() || '.pdf', 'file_sha256', repeat('a', 64), 'bytes', 1000, 'pages', 1,
  'signers', jsonb_build_array(jsonb_build_object('name', 'Sid Signer', 'email', 'sid171@example.test', 'party_kind', 'other', 'party_id', '')))) ->> 'id' as doc \gset
select pg_temp.door('sign_doc_save', jsonb_build_object('id', :'doc', 'fields', jsonb_build_array(jsonb_build_object('id', 'a', 'kind', 'signature', 'who', 'signer', 'n', 0, 'page', 1, 'x', 0.1, 'y', 0.1, 'w', 0.3, 'h', 0.05))));
select pg_temp.door('sign_doc_send', jsonb_build_object('id', :'doc', 'updated_at', pg_temp.door('sign_doc', jsonb_build_object('id', :'doc'), 'staff_read') ->> 'updated_at', 'sent_key', 'sign/2027/01/' || gen_random_uuid() || '.pdf', 'sent_sha256', repeat('b', 64)));
create function pg_temp.to_sid(v jsonb) returns text language sql as $$ select count(*) || ':' || coalesce(string_agg(x ->> 'code', ','), '') from jsonb_array_elements(v) x where x ->> 'to' = 'sid171@example.test' $$;
select test.eq('nothing on the day it was sent', pg_temp.to_sid(app.sign_docs_chase(now())), '0:');
select test.eq('two days later one reminder', pg_temp.to_sid(app.sign_docs_chase(now() + interval '2 days')), '1:document_reminder');
update app.sign_doc_signer set told_count = 4, told_at = now() - interval '4 days' where email = 'sid171@example.test';
select app.sign_docs_chase(now());
select app.sign_docs_chase(now() + interval '1 day');
select test.eq('after the last one, one To do to write', (select count(*) from app.todo where title like 'Write to Sid Signer: %' and done_at is null), 1::bigint);
select pg_temp.door('sign_doc_act', jsonb_build_object('id', :'doc', 'what', 'withdraw'));
select test.eq('withdrawn: the To do closes', (select count(*) from app.todo where title like 'Write to Sid Signer: %' and done_at is null), 0::bigint);
select test.eq('the desk is asked to write: this business has no phone', app.sign_doc_call_title('Sid Signer', 'D-1'), 'Write to Sid Signer: D-1 is not signed yet');
set role anon;
select test.throws('a browser calls none of it', 'select app.proposals_chase()', 'permission denied');
reset role;
rollback;
