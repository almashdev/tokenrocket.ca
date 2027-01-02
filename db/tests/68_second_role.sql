-- REQ-150 (0164): a second role. One is active at a time, only another Admin gives it, the hub stays the source of the main role, and a
-- role "none" from the hub ends both.
select test.suite('second role');
begin;
insert into app.staff (id, email, name, role) values ('00000000-0000-4000-8000-0000000068a1', 'twoadmin@example.test', 'Ann Admin', 'admin'), ('00000000-0000-4000-8000-0000000068a2', 'two@example.test', 'Tia Two', 'sales'), ('00000000-0000-4000-8000-0000000068a3', 'two2@example.test', 'Ben Admin', 'admin');
create function pg_temp.d(p_id text, p_call text, p_name text, p jsonb default '{}') returns jsonb language sql as $$ select app.door(('00000000-0000-4000-8000-0000000068' || p_id)::uuid, 'aal2', p_call, p_name, p) $$;
create function pg_temp.give(p_by text, p_to text, p_role text) returns jsonb language sql as $$ select pg_temp.d(p_by, 'admin_do', 'staff_role_set', jsonb_build_object('id', '00000000-0000-4000-8000-0000000068' || p_to, 'role', p_role)) $$;
create function pg_temp.is() returns text language sql as $$ select concat_ws(' ', main_role, coalesce(extra_role, '-'), role) from app.staff where id = '00000000-0000-4000-8000-0000000068a2' $$;
create function pg_temp.hub(p_role text) returns integer language sql as $$ select app.staff_sync(jsonb_build_object('staff', jsonb_build_array(jsonb_build_object('staff_id', '00000000-0000-4000-8000-0000000068a2', 'email', 'two@example.test', 'name', 'Tia Two', 'role', p_role)))) $$;

select test.throws('Sales cannot give roles', $$select pg_temp.give('a2', 'a2', 'finance')$$, '%administrators%');
select set_config('app.staff_role', 'sales', true);
select test.throws('the function itself refuses too', $$select app.staff_role_set('{"id":"00000000-0000-4000-8000-0000000068a2","role":"finance"}')$$, '%An Admin gives%');
select test.throws('an Admin does not change their own', $$select pg_temp.give('a1', 'a1', 'finance')$$, '%their own roles%');
select test.throws('another Admin has everything already', $$select pg_temp.give('a1', 'a3', 'finance')$$, '%can do everything%');
select test.throws('nobody becomes an Admin here', $$select pg_temp.give('a1', 'a2', 'admin')$$, '%Only the hub%');
select test.throws('the main role twice', $$select pg_temp.give('a1', 'a2', 'sales')$$, '%main role already%');
select test.throws('a role nobody gave cannot be taken', $$select pg_temp.d('a2', 'staff_do', 'role_switch', '{"role":"finance"}')$$, '%do not have that role%');
select test.throws('nor Admin', $$select pg_temp.d('a2', 'staff_do', 'role_switch', '{"role":"admin"}')$$, '%do not have that role%');
select test.throws('nor nothing', $$select pg_temp.d('a2', 'staff_do', 'role_switch', '{}')$$, '%do not have that role%');
select test.throws('the column takes no Admin either', $$update app.staff set extra_role = 'admin' where id = '00000000-0000-4000-8000-0000000068a2'$$, '%check%');

select pg_temp.give('a1', 'a2', 'finance');
select test.eq('an Admin gives Finance: she still works in Sales', pg_temp.is(), 'sales finance sales');
select test.eq('with a line in the audit log', (select detail ->> 'new' from app.audit_log where action = 'staff_role_set' order by id desc limit 1), 'finance');
select test.throws('in Sales, money stays closed', $$select pg_temp.d('a2', 'staff_read', 'money')$$, '%Admin and Finance%');
select pg_temp.d('a2', 'staff_do', 'role_switch', '{"role":"finance"}');
select test.eq('she switches', pg_temp.is(), 'sales finance finance');
select test.lives('in Finance, money opens', $$select pg_temp.d('a2', 'staff_read', 'money')$$);
select test.throws('and Admin pages do not', $$select pg_temp.d('a2', 'admin_read', 'staff')$$, '%administrators%');
select test.eq('the session says where she works', app.staff_session('sid-68', '00000000-0000-4000-8000-0000000068a2') ->> 'extra', 'finance');
select test.eq('the portal names both', pg_temp.d('a2', 'staff_read', 'whoami') -> 'roles', '["sales", "finance"]'::jsonb);
select test.ok('she can still be picked and told as Sales', app.staff_holds('00000000-0000-4000-8000-0000000068a2', '{sales}') and app.page_subject_ok('00000000-0000-4000-8000-0000000068a2'));
select test.eq('an alert for her alone still comes', app.alert_raise('lead_answered', 'Answer', null, '/staff/leads', '00000000-0000-4000-8000-0000000068a2'), 1);
select test.eq('the hub reads the main role', (select x ->> 'role' from jsonb_array_elements(app.int_staff(1000, 0)) x where x ->> 'staff_id' = '00000000-0000-4000-8000-0000000068a2'), 'sales');

select app.staff_sign_in('00000000-0000-4000-8000-0000000068a2', 'two@example.test', 'Tia Two', 'sales', false, 'sid-68b');
select pg_temp.hub('sales');
select test.eq('a sign-in and a sync leave her where she works', pg_temp.is(), 'sales finance finance');
select pg_temp.hub('delivery');
select test.eq('the hub changes the main role only', pg_temp.is(), 'delivery finance finance');
select pg_temp.hub('finance');
select test.eq('the main role becomes the second one: one is left', pg_temp.is(), 'finance - finance');
select pg_temp.hub('sales'); select pg_temp.give('a1', 'a2', 'delivery'); select pg_temp.d('a2', 'staff_do', 'role_switch', '{"role":"delivery"}');
select pg_temp.give('a1', 'a2', '');
select test.eq('taken away while she is in it: back to the main role', pg_temp.is(), 'sales - sales');
select pg_temp.give('a1', 'a2', 'delivery'); select pg_temp.d('a2', 'staff_do', 'role_switch', '{"role":"delivery"}');
select pg_temp.hub('admin');
select test.eq('made an Admin by the hub: no second role', pg_temp.is(), 'admin - admin');
select pg_temp.hub('sales'); select pg_temp.give('a1', 'a2', 'delivery'); select pg_temp.d('a2', 'staff_do', 'role_switch', '{"role":"delivery"}');
select pg_temp.hub('none');
select test.throws('"none" from the hub ends all', $$select pg_temp.d('a2', 'staff_read', 'whoami')$$, '%do not have access%');
select test.ok('the session too', app.staff_session('sid-68b', '00000000-0000-4000-8000-0000000068a2') is null);
select test.throws('and no second role without access', $$select pg_temp.give('a1', 'a2', 'finance')$$, '%has no access%');
select pg_temp.hub('sales');
select test.eq('back from the hub: the second role is not', pg_temp.is(), 'sales - sales');
select pg_temp.give('a1', 'a2', 'finance'); select app.session_revoke('sid-68c', 'test');
select test.ok('a revoked session is over', app.staff_session('sid-68c', '00000000-0000-4000-8000-0000000068a2') is null);
rollback;
