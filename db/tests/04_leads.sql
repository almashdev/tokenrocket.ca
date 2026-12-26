select test.suite('leads');
create temp table t_l as select id from app.lead where email = 'ada@example.test';
select test.eq('Sales sees a masked email before claiming', (select app.door('00000000-0000-4000-8000-0000000000a2', 'aal2', 'staff_read', 'lead', jsonb_build_object('id', id)) ->> 'email' from t_l), 'a***@example.test');
select test.eq('Admin sees it in full', (select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'staff_read', 'lead', jsonb_build_object('id', id)) ->> 'email' from t_l), 'ada@example.test');
select test.throws('status needs a claim first', format($$select app.door('00000000-0000-4000-8000-0000000000a2', 'aal2', 'staff_do', 'lead_status', '{"id":"%s","status":"contacted"}')$$, (select id from t_l)), '%Claim this lead%');
-- unassigned alert after the setting's minutes
select test.eq('no alert before the setting''s minutes', (app.tick_minute() ->> 'unassigned_alerts')::int, 0);
update app.lead set created_at = now() - interval '11 minutes' where id = (select id from t_l);
select test.eq('an unclaimed lead raises the alert', (app.tick_minute() ->> 'unassigned_alerts')::int, 1);
select test.ok('every active Sales and Admin member is alerted, a suspended one is not', (select count(*) from app.alert where code = 'lead_unassigned') = (select count(*) from app.staff where active and role in ('admin', 'sales')));
select test.eq('the alert is raised once', (app.tick_minute() ->> 'unassigned_alerts')::int, 0);
select test.eq('staff_enquiry_waiting is queued', (select count(*) from app.email_job where code = 'staff_enquiry_waiting'), 1::bigint);
-- claims
select test.lives('Sam claims', format($$select app.door('00000000-0000-4000-8000-0000000000a2', 'aal2', 'staff_do', 'lead_claim', '{"id":"%s"}')$$, (select id from t_l)));
select test.eq('Sam now sees the email', (select app.door('00000000-0000-4000-8000-0000000000a2', 'aal2', 'staff_read', 'lead', jsonb_build_object('id', id)) ->> 'email' from t_l), 'ada@example.test');
select test.throws('a colleague cannot claim it too', format($$select app.door('00000000-0000-4000-8000-0000000000a3', 'aal2', 'staff_do', 'lead_claim', '{"id":"%s"}')$$, (select id from t_l)), '%already claimed%');
select app.tick_minute();
select test.eq('the waiting to-do closes itself once claimed', (select count(*) from app.todo where kind = 'lead_unassigned' and done_at is null), 0::bigint);
update app.lead set claimed_at = now() - interval '46 minutes' where id = (select id from t_l);
select test.eq('a claim with no reply runs out', (app.tick_minute() ->> 'claims_released')::int, 1);
select test.ok('and the lead is back in the pool', (select owner_id is null from app.lead where id = (select id from t_l)));
select app.door('00000000-0000-4000-8000-0000000000a3', 'aal2', 'staff_do', 'lead_claim', jsonb_build_object('id', (select id from t_l)));
select test.throws('lost needs a reason', format($$select app.door('00000000-0000-4000-8000-0000000000a3', 'aal2', 'staff_do', 'lead_status', '{"id":"%s","status":"lost"}')$$, (select id from t_l)), '%reason%');
select test.lives('contacted', format($$select app.door('00000000-0000-4000-8000-0000000000a3', 'aal2', 'staff_do', 'lead_status', '{"id":"%s","status":"contacted"}')$$, (select id from t_l)));
select test.ok('first reply time is recorded and the reply to-do closes', (select first_reply_at is not null from app.lead where id = (select id from t_l)) and not exists (select 1 from app.todo where kind = 'lead_reply' and done_at is null));
select test.throws('an empty note is refused', format($$select app.door('00000000-0000-4000-8000-0000000000a3', 'aal2', 'staff_do', 'lead_note', '{"id":"%s","body":" "}')$$, (select id from t_l)), '%Write the note%');
select test.lives('a note is saved', format($$select app.door('00000000-0000-4000-8000-0000000000a3', 'aal2', 'staff_do', 'lead_note', '{"id":"%s","body":"Called, proposal next week"}')$$, (select id from t_l)));
select test.throws('snooze is capped at 7 days', $$select app.door('00000000-0000-4000-8000-0000000000a3', 'aal2', 'staff_do', 'todo_snooze', '{"id":"00000000-0000-4000-8000-000000000000","days":30}')$$, '%1 to 7 days%');
select test.lives('won closes the enquiry', format($$select app.door('00000000-0000-4000-8000-0000000000a3', 'aal2', 'staff_do', 'lead_status', '{"id":"%s","status":"won","reason":"signed"}')$$, (select id from t_l)));
select test.eq('enquiry follows the lead', (select status from app.enquiry where lead_id = (select id from t_l)), 'won');
select test.ok('writes are audited by person', (select count(*) from app.audit_log where actor = '00000000-0000-4000-8000-0000000000a3' and action = 'staff_do') >= 4);
-- hold while with a lead
insert into app.lead (phone, form, brand_id) values ('+15550100002', 'contact', 'tokenrocket');
select app.door('00000000-0000-4000-8000-0000000000a2', 'aal2', 'staff_do', 'lead_hold', jsonb_build_object('id', (select id from app.lead where phone = '+15550100002'), 'minutes', 10));
select test.throws('a held lead cannot be claimed by someone else', format($$select app.door('00000000-0000-4000-8000-0000000000a3', 'aal2', 'staff_do', 'lead_claim', '{"id":"%s"}')$$, (select id from app.lead where phone = '+15550100002')), '%is with this lead%');
