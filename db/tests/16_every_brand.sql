-- 0033 every-brand: notification preferences route a notice (send, hold, skip, after quiet hours) and never touch a locked
-- one; a daily digest carries what was held; stale and failed mail fall back; the social plan waits for approval; a
-- duplicate lead merges; data checks name what is missing.
select test.suite('every_brand');
select test.mk_staff('ebadm', 'admin') as adm \gset
select test.mk_staff('ebsal', 'sales') as sal \gset
insert into app.client (id, email, name, country) values (test.id('ebc'), 'eb@example.test', 'Eb Client', null);

select test.eq('a locked notice always goes, whatever the preference', app._notify_route('client', test.id('ebc'), 'payment_receipt') ->> 'action', 'send');
select app.client_notify_set(test.id('ebc'), '{"email_topics":"proposals","frequency":"instant"}');
select test.eq('a topic switched off is skipped', app._notify_route('client', test.id('ebc'), 'milestone_done') ->> 'action', 'skip');
select test.eq('a topic left on is sent', app._notify_route('client', test.id('ebc'), 'proposal_ready') ->> 'action', 'send');
select test.eq('a locked topic stays locked after the save', app._notify_route('client', test.id('ebc'), 'invoice_ready') ->> 'action', 'send');
select test.throws('quiet hours need both ends', format($$select app.client_notify_set(%L, '{"quiet_from":22}')$$, test.id('ebc')), '%both the start and the end%');
select app.client_notify_set(test.id('ebc'), '{"email_topics":"proposals,projects","frequency":"daily"}');
select test.eq('a daily person has it held', app._notify_route('client', test.id('ebc'), 'milestone_done') ->> 'action', 'hold');
select test.eq('a stranger to the topic list gets mail as before', app._notify_route('client', test.id('ebc'), 'no_such_code') ->> 'action', 'send');
select test.throws('a closed account cannot save preferences', format($$select app.client_notify_set(%L, '{}')$$, gen_random_uuid()), '%do not have access%');

-- notify holds the email and the digest sends one
select app.notify('milestone_done', 'client', test.id('ebc'), null, null, '{"milestone":"Launch"}', false, 'eb|1');
select test.eq('no email was queued for the held notice', (select count(*) from app.email_job where to_address = 'eb@example.test' and code = 'milestone_done'), 0::bigint);
select test.eq('the notice is held for the digest', (select count(*) from app.notify_held where owner_key = test.id('ebc')::text and digested_at is null), 1::bigint);
update app.notify_held set created_at = now() - interval '2 days';
select test.ok('the digest sweep is a function of the clock (runs without error)', app.notify_digest_sweep() >= 0);

-- quiet hours: inside the window the email waits until it ends
select app.client_notify_set(test.id('ebc'), format('{"email_topics":"proposals,projects","frequency":"instant","quiet_from":%s,"quiet_to":%s}', extract(hour from now() at time zone 'America/Toronto')::int, ((extract(hour from now() at time zone 'America/Toronto')::int + 2) % 24))::jsonb);
select test.ok('inside quiet hours the email is sent after they end', (app._notify_route('client', test.id('ebc'), 'milestone_done') ->> 'at')::timestamptz > now());
select test.ok('urgent mail ignores quiet hours', app._notify_route('client', test.id('ebc'), 'milestone_done', true) ->> 'at' is null);

-- staff preferences through the door
select test.lives('staff save their own preferences', format($$select app.door(%L, 'aal2', 'staff_do', 'notify_prefs_set', '{"email_topics":"leads","frequency":"weekly"}')$$, :'sal'));
select test.eq('and read them back', app.door(:'sal', 'aal2', 'staff_read', 'notify_prefs', '{}') ->> 'frequency', 'weekly');

-- fallbacks
insert into app.notification_outbox (to_address, subject, html, body_text, category, status, last_error) values ('fail@example.test', 's', 'h', 't', 'transactional', 'failed', 'boom');
select test.eq('a failed email becomes one to-do', (app.comms_sweep() ->> 'failed_todos')::int, 1);
select test.eq('and only once', (select count(*) from app.todo where kind = 'email' and done_at is null), 1::bigint);
update app.todo set done_at = now() where kind = 'email' and done_at is null;
select test.eq('a to-do an Admin closed stays closed', (app.comms_sweep() ->> 'failed_todos')::int, 0);
insert into app.notification_outbox (to_address, subject, html, body_text, category, status, last_error) select 'staff' || n || '@example.test', 's', 'h', 't', case when n < 3 then 'staff' else 'transactional' end, 'failed', 'SES 400 MessageRejected: Email address is not verified.' from generate_series(1, 4) n;
select app.comms_sweep();
select test.eq('one cause is one to-do, however many emails', (select string_agg(subject, ',') from app.todo where kind = 'email' and done_at is null), 'email_failed:all');
insert into app.notification_outbox (to_address, subject, html, body_text, category, status, sent_at) values ('ok@example.test', 's', 'h', 't', 'transactional', 'sent', now() + interval '1 second');
select app.comms_sweep();
select test.eq('it closes when emails go out again', (select count(*) from app.todo where kind = 'email' and done_at is null), 0::bigint);
insert into app.email_job (code, to_address, category, data, send_after) values ('milestone_done', 'old@example.test', 'transactional', '{}', now() - interval '7 hours'), ('payment_receipt', 'old2@example.test', 'transactional', '{}', now() - interval '7 hours');
select app.comms_sweep();
select test.eq('a stale reminder is dropped', (select status from app.email_job where to_address = 'old@example.test'), 'skipped');
select test.eq('a stale receipt still goes', (select status from app.email_job where to_address = 'old2@example.test'), 'pending');

-- social plan
select test.ok('the monthly plan drafts posts for each channel', app.social_plan_month(date '2027-02-10') > 0);
select test.eq('the same month is planned once', app.social_plan_month(date '2027-02-10'), 0);
select test.eq('every post starts as a draft', (select count(*) from app.social_plan_post where status <> 'draft'), 0::bigint);
select id as sp from app.social_plan_post order by day, channel limit 1 \gset
select test.throws('a draft cannot be marked posted', format($$select app.door(%L, 'aal2', 'staff_do', 'social_decide', '{"id":"%s","action":"posted"}')$$, :'sal', :'sp'), 'Approve');
select app.door(:'sal', 'aal2', 'staff_do', 'social_decide', format('{"id":"%s","action":"approve"}', :'sp')::jsonb);
select test.eq('approving records who', (select decided_by from app.social_plan_post where id = :'sp'), :'sal'::uuid);
select app.door(:'sal', 'aal2', 'staff_do', 'social_decide', format('{"id":"%s","action":"save","title":"A new title","body":"New words for the post."}', :'sp')::jsonb);
select test.eq('an edit sends it back to draft', (select status || ' ' || pillar || ' ' || caption from app.social_plan_post where id = :'sp'), 'draft A new title New words for the post.');
-- 0069: the kit's rules through the same door name
select app.door(:'sal', 'aal2', 'staff_do', 'social_decide', format('{"id":"%s","action":"skip"}', :'sp')::jsonb);
select test.eq('skip sets the post aside', (select status from app.social_plan_post where id = :'sp'), 'rejected');
select app.door(:'sal', 'aal2', 'staff_do', 'social_decide', format('{"id":"%s","do":"regenerate"}', :'sp')::jsonb);
select test.ok('writing again changes the words and makes it a draft', (select status = 'draft' and caption <> 'New words for the post.' from app.social_plan_post where id = :'sp'));
select test.throws('not even straight in the table', format($$update app.social_plan_post set status = 'posted' where id = %L$$, :'sp'), 'Approve');
select app.door(:'sal', 'aal2', 'staff_do', 'social_decide', format('{"id":"%s","do":"approve_all"}', :'sp')::jsonb);
select test.ok('approve all closes the To do', not exists (select 1 from app.todo where subject = 'social_plan:2027-02' and done_at is null));
select test.eq('the reader keeps the old fields', (select r ->> 'approved_by' is not null and r ->> 'title' = r ->> 'pillar' from jsonb_array_elements(app.door(:'sal', 'aal2', 'staff_read', 'social', '{"month":"2027-02-01"}') -> 'rows') r where r ->> 'id' = :'sp'), true);

-- duplicate leads
insert into app.lead (id, name, email) values (test.id('lda'), 'Dup One', 'dup@example.test'), (test.id('ldb'), 'Dup Two', 'DUP@example.test');
select test.eq('the duplicate is found by email', jsonb_array_length(app.door(:'sal', 'aal2', 'staff_read', 'lead_dupes', '{}') -> 'rows'), 1);
select app.door(:'sal', 'aal2', 'staff_do', 'lead_merge', jsonb_build_object('from', test.id('ldb'), 'into', test.id('lda')));
select test.eq('the merged lead points at the survivor and is closed', (select merged_into from app.lead where id = test.id('ldb')), test.id('lda'));
select test.throws('a lead cannot be merged into itself', format($$select app.door(%L, 'aal2', 'staff_do', 'lead_merge', '{"from":"%s","into":"%s"}')$$, :'sal', test.id('lda'), test.id('lda')), '%two different%');

-- data checks
select test.ok('a missing country is a blocking check', exists (select 1 from jsonb_array_elements(app.client_checks(test.id('ebc'))) c where c ->> 'code' = 'country_missing' and c ->> 'severity' = 'block'));
select app.client_post(test.id('ebc'), '{"kind":"profile","company":"Eb Co","country":"ca"}');
select test.eq('the profile form keeps the country', (select country from app.client where id = test.id('ebc')), 'CA');
select test.eq('then no check is left', jsonb_array_length(app.client_checks(test.id('ebc'))), 0);
