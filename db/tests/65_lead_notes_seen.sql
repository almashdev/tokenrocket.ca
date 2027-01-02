-- 0161: what Sales wrote about a lead is for Sales and Admin; the request itself stays readable from Enquiries.
select test.suite('lead notes seen');
begin;
insert into app.staff (id, email, name, role, active) values
  ('00000000-0000-4000-8000-00000000f5a1', 'ln-admin@example.test', 'Lena Admin', 'admin', true), ('00000000-0000-4000-8000-00000000f5a2', 'ln-sales@example.test', 'Lou Sales', 'sales', true),
  ('00000000-0000-4000-8000-00000000f5a4', 'ln-delivery@example.test', 'Dee Delivery', 'delivery', true), ('00000000-0000-4000-8000-00000000f5a5', 'ln-finance@example.test', 'Fay Finance', 'finance', true);
insert into app.lead (id, name, email, message, source, status) values ('00000000-0000-4000-8000-00000000f5b1', 'Nora Note', 'nora@example.test', 'We launch in May', 'form', 'new');
insert into app.lead_note (lead_id, body, author) values ('00000000-0000-4000-8000-00000000f5b1', 'Haggles hard', '00000000-0000-4000-8000-00000000f5a2');
create function pg_temp.l(p_last text) returns jsonb language sql as $$ select app.door(('00000000-0000-4000-8000-00000000f5' || p_last)::uuid, 'aal2', 'staff_read', 'lead', '{"id":"00000000-0000-4000-8000-00000000f5b1"}') $$;
select test.eq('Sales and Admin read the note', jsonb_array_length(pg_temp.l('a1') -> 'notes') || '/' || jsonb_array_length(pg_temp.l('a2') -> 'notes'), '1/1');
select test.eq('Delivery and Finance do not', jsonb_array_length(pg_temp.l('a4') -> 'notes') || '/' || jsonb_array_length(pg_temp.l('a5') -> 'notes'), '0/0');
select test.eq('the request itself stays readable for Delivery', pg_temp.l('a4') ->> 'message', 'We launch in May');
select test.throws('and Delivery cannot write one that nobody shows them', $$select app.door('00000000-0000-4000-8000-00000000f5a4', 'aal2', 'staff_do', 'lead_note', '{"id":"00000000-0000-4000-8000-00000000f5b1","body":"x"}')$$, '%');
-- the inbox search (0157): an address that is masked for Sales is not found letter by letter; an Admin finds it
create function pg_temp.f(p_last text, p_q text) returns integer language sql as $$ select jsonb_array_length(app.door(('00000000-0000-4000-8000-00000000f5' || p_last)::uuid, 'aal2', 'staff_read', 'inbox', jsonb_build_object('q', p_q)) -> 'rows') $$;
select test.eq('Sales does not find the masked address, an Admin does', pg_temp.f('a2', 'nora@exam') || '/' || pg_temp.f('a1', 'nora@exam'), '0/1');
select test.throws('Finance has no inbox, not even the number', $$select app.door('00000000-0000-4000-8000-00000000f5a5', 'aal2', 'staff_read', 'inbox_count', '{}')$$, '%');
rollback;
