-- Release 44 port (0017): Sales read the leads they claimed and the open pool, never a lead a colleague claimed; the hub
-- list follows the rule; a Call reads the number on the server for the person who claimed the lead.
select test.suite('r44 port');
select test.mk_staff('r44a', 'sales') as a \gset
select test.mk_staff('r44b', 'sales') as b \gset
select test.mk_staff('r44adm', 'admin') as adm \gset
insert into app.lead (form, name, email, phone) values ('contact', 'Pool Person', 'pool44@example.test', '+15550100501'), ('contact', 'Held Person', 'held44@example.test', '+15550100502');
update app.lead set owner_id = :'b' where email = 'held44@example.test';
select id as pool from app.lead where email = 'pool44@example.test' \gset
select id as held from app.lead where email = 'held44@example.test' \gset
select test.ok('Sales sees the open pool', app.door(:'a', 'aal2', 'staff_read', 'leads', '{}')::text like '%Pool Person%');
select test.ok('but not a lead a colleague claimed', app.door(:'a', 'aal2', 'staff_read', 'leads', '{}')::text not like '%Held Person%');
select test.ok('the lead does not open for them', app.door(:'a', 'aal2', 'staff_read', 'lead', jsonb_build_object('id', :'held')) is null);
select test.throws('nor takes a note', format($$select app.door(%L, 'aal2', 'staff_do', 'lead_note', '{"id":"%s","body":"x"}')$$, :'a', :'held'), 'not found');
select test.throws('there is no Call: TokenRocket does not use the shared line', format($$select app.door(%L, 'aal2', 'staff_read', 'lead_call', '{"id":"%s"}')$$, :'a', :'pool'), 'not available');
select app.door(:'a', 'aal2', 'staff_do', 'lead_claim', jsonb_build_object('id', :'pool'));
select test.eq('once claimed, the lead shows its number to its owner', app.door(:'a', 'aal2', 'staff_read', 'lead', jsonb_build_object('id', :'pool')) ->> 'phone', '+15550100501');
select test.ok('an Admin sees every lead', app.door(:'adm', 'aal2', 'staff_read', 'leads', '{}')::text like '%Held Person%');
select test.ok('the hub list for a Sales actor leaves out a colleague''s leads', app.int_leads_for(100, 0, null, :'a')::text not like '%Held Person%');
