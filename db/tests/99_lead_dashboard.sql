-- The leads dashboard (REQ-112): every lead, request and win of the range counted once, with its money; Sales see their own leads and the
-- open pool, as in the leads list; a role that does not work leads or money is refused; a hot visitor alert says why the visitor is hot.
select test.suite('lead dashboard');
select test.mk_staff('ld_a', 'sales');
select test.mk_staff('ld_b', 'sales');
select test.mk_staff('ld_adm', 'admin');
select test.mk_staff('ld_del', 'delivery');
create temp table ld_before as select app.door(test.id('staff:ld_a'), 'aal2', 'staff_read', 'lead_dashboard', '{"range":"today"}') as sales, app.door(test.id('staff:ld_adm'), 'aal2', 'staff_read', 'lead_dashboard', '{"range":"today"}') as adm;
insert into app.lead (id, form, name, email, owner_id) values (test.id('ld:l1'), 'contact', 'Dana Dash', 'ld-dana@example.test', test.id('staff:ld_a')), (test.id('ld:l2'), 'contact', 'Hal Held', 'ld-hal@example.test', test.id('staff:ld_b'));
insert into app.enquiry (id, number, lead_id, project_name, token_hash, assignee_id) values (test.id('ld:enq'), 'TR-9797', test.id('ld:l1'), 'Dash', repeat('a', 63) || '7', test.id('staff:ld_a'));
select app.door(test.id('staff:ld_adm'), 'aal2', 'staff_do', 'proposal_save', jsonb_build_object('enquiry_id', test.id('ld:enq'), 'lines', jsonb_build_array(jsonb_build_object('name', 'Launch', 'amount', '1000'))));
select app.door(test.id('staff:ld_adm'), 'aal2', 'staff_do', 'proposal_send', jsonb_build_object('id', (select id from app.proposal where enquiry_id = test.id('ld:enq')), 'token', 'tokentokentokentokenld71', 'token_sha256', repeat('8', 63) || '7'));
select app.proposal_accept(repeat('8', 63) || '7', '{"terms":true}');
update app.project set status = 'signed', signed_at = now() where enquiry_id = test.id('ld:enq');
insert into app.invoice (number, project_id, client_id, kind, label, currency, subtotal_cents, total_cents, paid_cents, due_on)
  select 'INV-LD-1', id, client_id, 'other', 'Dashboard test', 'usd', 100000, 100000, 100000, (now() at time zone 'America/Toronto')::date from app.project where enquiry_id = test.id('ld:enq');
create temp table ld_after as select app.door(test.id('staff:ld_a'), 'aal2', 'staff_read', 'lead_dashboard', '{"range":"today"}') as sales, app.door(test.id('staff:ld_adm'), 'aal2', 'staff_read', 'lead_dashboard', '{"range":"today"}') as adm;
create function pg_temp.up(p_who text, p_key text) returns bigint language sql as $$
  select case p_who when 'sales' then (a.sales #>> array['totals', p_key])::bigint - (b.sales #>> array['totals', p_key])::bigint else (a.adm #>> array['totals', p_key])::bigint - (b.adm #>> array['totals', p_key])::bigint end from ld_after a, ld_before b $$;
select test.eq('Sales count their own lead, not the one a colleague holds', pg_temp.up('sales', 'captured'), 1::bigint);
select test.eq('an Admin counts both leads', pg_temp.up('adm', 'captured'), 2::bigint);
select test.eq('the proposal counts once', pg_temp.up('adm', 'requested'), 1::bigint);
select test.eq('and as one project', pg_temp.up('adm', 'booked'), 1::bigint);
select test.eq('with its money', pg_temp.up('adm', 'revenue_cents'), 100000::bigint);
select test.ok('the source is named in words', exists (select 1 from ld_after, jsonb_array_elements(adm -> 'sources') x where x ->> 'label' = 'Contact'));
select test.eq('30 days has a bar a day', jsonb_array_length(app.door(test.id('staff:ld_adm'), 'aal2', 'staff_read', 'lead_dashboard', '{"range":"30"}') -> 'series'), 30);
select test.ok('all time adds up to at least today', (app.door(test.id('staff:ld_adm'), 'aal2', 'staff_read', 'lead_dashboard', '{"range":"all"}') #>> '{totals,captured}')::bigint >= (select (adm #>> '{totals,captured}')::bigint from ld_after));
select test.throws('Delivery cannot open it', $$select app.door(test.id('staff:ld_del'), 'aal2', 'staff_read', 'lead_dashboard', '{"range":"today"}')$$, '%This is for%');
select test.eq('the server role cannot read it around the door', has_function_privilege('service_role', 'app.lead_dashboard(jsonb)', 'execute'), false);
-- a hot visitor alert says why
insert into app.visitor_signal (visitor, kind, path) values ('ld-visitor-0001', 'contact_click', '/'), ('ld-visitor-0001', 'page_view', '/'), ('ld-visitor-0001', 'page_view', '/contact');
select test.eq('the reasons, strongest first', app.hot_reasons('ld-visitor-0001', 82), 'Score 82: Tapped to call or write; Looked at 2 pages');
