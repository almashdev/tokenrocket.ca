-- Release 46 port (0020): an Admin shows a lead's phone to one salesperson, audited, hidden again or on reassignment;
-- Sales ask for it with one Admin to-do per lead.
select test.suite('r46 phone unlock');
select test.mk_staff('r46a', 'sales') as a \gset
select test.mk_staff('r46b', 'sales') as b \gset
select test.mk_staff('r46adm', 'admin') as adm \gset
insert into app.lead (form, name, email, phone) values ('contact', 'Una Lock', 'una46@example.test', '+15550100601');
select id as lead from app.lead where email = 'una46@example.test' \gset
select test.ok('a pool lead shows Sales a masked number', app.door(:'a', 'aal2', 'staff_read', 'lead', jsonb_build_object('id', :'lead')) ->> 'phone' <> '+15550100601');
select app.door(:'a', 'aal2', 'staff_do', 'lead_phone_ask', jsonb_build_object('id', :'lead'));
select app.door(:'a', 'aal2', 'staff_do', 'lead_phone_ask', jsonb_build_object('id', :'lead'));
select test.eq('asking twice makes one Admin to-do', (select count(*) from app.todo where source = 'lead_phone_ask:' || :'lead' || ':' || :'a' and done_at is null and role = 'admin'), 1::bigint);
select test.throws('Sales cannot show a number', format($$select app.door(%L, 'aal2', 'admin_do', 'lead_phone_unlock', '{"id":"%s","to":"%s"}')$$, :'a', :'lead', :'a'), 'administrators');
select app.door(:'adm', 'aal2', 'admin_do', 'lead_phone_unlock', jsonb_build_object('id', :'lead', 'to', :'a', 'reason', 'Asked for a call back'));
select test.eq('the unlocked person sees the full number', app.door(:'a', 'aal2', 'staff_read', 'lead', jsonb_build_object('id', :'lead')) ->> 'phone', '+15550100601');
select test.ok('a colleague still sees it masked', app.door(:'b', 'aal2', 'staff_read', 'lead', jsonb_build_object('id', :'lead')) ->> 'phone' <> '+15550100601');
select test.ok('the unlocked person may call it through the shared line', app.door(:'a', 'aal2', 'staff_read', 'lead_call', jsonb_build_object('id', :'lead')) ->> 'phone' = '+15550100601');
select test.ok('the ask is done, an alert went to the person and it is audited', not exists (select 1 from app.todo where source like 'lead_phone_ask:%' and done_at is null)
  and exists (select 1 from app.alert where staff_id = :'a' and code = 'lead_phone_shown') and exists (select 1 from app.audit_log where action = 'lead_phone_unlock'));
select app.door(:'adm', 'aal2', 'admin_do', 'lead_phone_hide', jsonb_build_object('id', :'lead', 'to', :'a'));
select test.ok('Hide it again masks it and is audited', app.door(:'a', 'aal2', 'staff_read', 'lead', jsonb_build_object('id', :'lead')) ->> 'phone' <> '+15550100601' and exists (select 1 from app.audit_log where action = 'lead_phone_hide'));
select app.door(:'adm', 'aal2', 'admin_do', 'lead_phone_unlock', jsonb_build_object('id', :'lead', 'to', :'a'));
select app.door(:'b', 'aal2', 'staff_do', 'lead_claim', jsonb_build_object('id', :'lead'));
select test.ok('the unlock is hidden by itself when the lead goes to someone else', exists (select 1 from app.lead_phone_unlock where lead_id = :'lead' and hidden_why = 'reassigned') and not app.phone_unlocked_for(:'a', :'lead'));
