-- 0122 all lower prices of a project together above 30 percent need an Admin (REQ-112)
select test.suite('price guard');
select test.mk_staff('pgadm', 'admin') as adm \gset
select test.mk_staff('pgsal', 'sales') as sal \gset
select test.mk_staff('pgdel', 'delivery') as del \gset
insert into app.price_item (kind, name, detail, usd_cents, cad_cents) values ('package', 'Guard pack', 'As listed', 100000, 130000) returning id as pack \gset
insert into app.lead (form, name, email, project_name, country) values ('contact', 'Guard Client', 'guard@example.test', 'TR-9791', 'US') returning id as lead \gset
insert into app.enquiry (number, lead_id, project_name, token_hash, assignee_id) values ('TR-9791', :'lead', 'Project guard', md5('g') || md5('g'), :'sal') returning id as enq \gset
select app.door(:'sal', 'aal2', 'staff_do', 'proposal_save', jsonb_build_object('enquiry_id', :'enq', 'lines', jsonb_build_array(jsonb_build_object('item_id', :'pack'))));
select id as pro from app.proposal where enquiry_id = :'enq' and status = 'draft' \gset
select app.door(:'sal', 'aal2', 'staff_do', 'proposal_send', jsonb_build_object('id', :'pro', 'token', 'tokentokentokentokenguard', 'token_sha256', md5('guard') || md5('guard')));
select app.proposal_accept(md5('guard') || md5('guard'), '{"terms": true}') ->> 'project_id' as proj \gset
select client_id as cl from app.project where id = :'proj' \gset
create function pg_temp.ask(p_staff uuid, p_proj uuid, p_amount text, p_id uuid default null) returns uuid language sql as $$
  select (app.door(p_staff, 'aal2', 'staff_do', 'change_quote', jsonb_build_object('project_id', p_proj, 'body', 'A smaller plan', 'amount', p_amount, 'id', coalesce(p_id::text, ''))) ->> 'id')::uuid $$;
create function pg_temp.yes(p_client uuid, p_id uuid) returns jsonb language sql as $$
  select app.client_post(p_client, jsonb_build_object('kind', 'change_answer', 'id', p_id, 'accept', true, 'amount_cents', (select amount_cents from app.scope_change where id = p_id))) $$;

select test.throws('800 typed for 80: Sales cannot', format($$select pg_temp.ask(%L, %L, '-800')$$, :'sal', :'proj'), 'needs an Admin');
select test.ok('and the client hears nothing', not exists (select 1 from app.scope_change where project_id = :'proj'));
select test.throws('nor Delivery', format($$select pg_temp.ask(%L, %L, '-301')$$, :'del', :'proj'), 'needs an Admin');
select pg_temp.ask(:'del', :'proj', '-200') as c1 \gset
select test.throws('an open cut counts', format($$select pg_temp.ask(%L, %L, '-150')$$, :'sal', :'proj'), 'needs an Admin');
select pg_temp.ask(:'sal', :'proj', '-300', :'c1');
select test.eq('the same change can go to 30 percent', (select amount_cents from app.scope_change where id = :'c1')::bigint, -30000::bigint);
select pg_temp.yes(:'cl', :'c1');
select test.throws('an accepted cut counts', format($$select pg_temp.ask(%L, %L, '-1')$$, :'sal', :'proj'), 'needs an Admin');
select pg_temp.ask(:'adm', :'proj', '-100') as c2 \gset
select pg_temp.ask(:'sal', :'proj', '-100', :'c2');
select test.eq('an Admin gives more, and Sales can send that price again', (select amount_cents from app.scope_change where id = :'c2')::bigint, -10000::bigint);
select pg_temp.ask(:'sal', :'proj', '-50', :'c2');
select test.eq('a smaller cut is always theirs', (select amount_cents from app.scope_change where id = :'c2')::bigint, -5000::bigint);
select pg_temp.ask(:'sal', :'proj', '500');
select test.eq('a dearer change needs nobody', (select count(*) from app.scope_change where project_id = :'proj')::bigint, 3::bigint);
select id as c3 from app.scope_change where project_id = :'proj' and amount_cents = 50000 \gset
select test.throws('5 typed for 500 on a change that is out', format($$select pg_temp.ask(%L, %L, '5', %L)$$, :'sal', :'proj', :'c3'), 'needs an Admin');
select pg_temp.ask(:'sal', :'proj', '350', :'c3');

-- a sent proposal
insert into app.lead (form, name, email, project_name, country) values ('contact', 'Guard Second', 'guard2@example.test', 'TR-9792', 'US') returning id as lead2 \gset
insert into app.enquiry (number, lead_id, project_name, token_hash, assignee_id) values ('TR-9792', :'lead2', 'Project guard two', md5('g2') || md5('g2'), :'sal') returning id as enq2 \gset
create function pg_temp.write(p_staff uuid, p_enq uuid, p_call text, p_amount text) returns jsonb language sql as $$
  select app.door(p_staff, 'aal2', 'staff_do', p_call, jsonb_build_object('enquiry_id', p_enq, 'lines', jsonb_build_array(jsonb_build_object('name', 'Own work', 'amount', p_amount), jsonb_build_object('name', 'Second part', 'amount', '1000')))) $$;
select pg_temp.write(:'sal', :'enq2', 'proposal_save', '4000');
select id as pro2 from app.proposal where enquiry_id = :'enq2' and status = 'draft' \gset
select app.door(:'sal', 'aal2', 'staff_do', 'proposal_send', jsonb_build_object('id', :'pro2', 'token', 'tokentokentokentokenguard2', 'token_sha256', md5('guard2') || md5('guard2')));
select test.throws('40 typed for 4000 on a sent proposal', format($$select pg_temp.write(%L, %L, 'proposal_update', '40')$$, :'sal', :'enq2'), 'needs an Admin');
select pg_temp.write(:'sal', :'enq2', 'proposal_update', '2500');
select test.eq('30 percent of the whole is still theirs', (select subtotal_cents from app.proposal where id = :'pro2')::bigint, 350000::bigint);
select pg_temp.write(:'adm', :'enq2', 'proposal_update', '500');
select test.eq('an Admin gives more', (select subtotal_cents from app.proposal where id = :'pro2')::bigint, 150000::bigint);
-- two lines of one name
create function pg_temp.two(p_staff uuid, p_enq uuid, a text, s text) returns jsonb language sql as $$
  select app.door(p_staff, 'aal2', 'staff_do', 'proposal_update', jsonb_build_object('enquiry_id', p_enq, 'summary', s, 'lines', jsonb_build_array(jsonb_build_object('name', 'Own work', 'amount', a), jsonb_build_object('name', 'Own work', 'amount', '200')))) $$;
select pg_temp.two(:'adm', :'enq2', '1000', 'Two parts');
select pg_temp.two(:'sal', :'enq2', '1000', 'Two parts, one after the other');
select test.throws('one of two lines of the same name typed too low', format($$select pg_temp.two(%L, %L, '10', 'x')$$, :'sal', :'enq2'), 'needs an Admin');
