-- Phone alerts (0090): a phone that changes hands gets none of the previous person's waiting alerts, and an alert that waited
-- for quiet hours is sent when they end, however long they were.
select test.suite('phone alerts');

insert into app.client (id, email, name, activated_at) values
  (test.id('po-a'), 'push-a@example.test', 'Push A', now()), (test.id('po-b'), 'push-b@example.test', 'Push B', now());
update app.notice set pushed_at = now() where pushed_at is null;
select extract(hour from now() at time zone 'America/Toronto')::int as h \gset
create function pg_temp.due(p uuid) returns integer language sql as $$ select count(*)::int from jsonb_array_elements(app.push_due(200)) x join app.notice n on n.id = (x ->> 'notice_id')::uuid where n.client_id = p $$;
create function pg_temp.quiet(p uuid, f integer, t integer) returns void language sql as $$
  insert into app.notify_setting (owner_kind, owner_id, quiet_from, quiet_to, frequency) values ('client', p, (f + 48) % 24, (t + 48) % 24, 'instant')
    on conflict (owner_kind, owner_id) do update set quiet_from = excluded.quiet_from, quiet_to = excluded.quiet_to $$;

-- the same phone, first A, then B
select app.client_native_push_put(test.id('po-a'), 'push-token-that-changes-hands-0001', 'ios');
insert into app.notice (id, audience, client_id, code, created_at) values (test.id('po-n1'), 'client', test.id('po-a'), 'client_staff_message', now() - interval '20 minutes');
select test.eq('A has one alert waiting', pg_temp.due(test.id('po-a')), 1);
select app.client_native_push_put(test.id('po-b'), 'push-token-that-changes-hands-0001', 'ios');
select test.eq('the phone has one owner', (select count(*)::int from app.native_push where token = 'push-token-that-changes-hands-0001' and client_id = test.id('po-b')), 1);
select test.ok('nothing of A goes to the phone B signed in on', not exists (select 1 from jsonb_array_elements(app.push_due(200)) x where x ->> 'notice_id' = test.id('po-n1')::text));
select test.ok('A has no phone left, so the waiting alert is closed', (select pushed_at is not null from app.notice where id = test.id('po-n1')));
select app.client_native_push_put(test.id('po-a'), 'push-token-that-changes-hands-0001', 'ios');
select test.eq('and it does not come back when A signs in again', pg_temp.due(test.id('po-a')), 0);

-- quiet hours of 9 hours that just ended: the alert made 8 hours ago is sent now
select pg_temp.quiet(test.id('po-a'), :h - 9, :h);
insert into app.notice (id, audience, client_id, code, created_at) values (test.id('po-n2'), 'client', test.id('po-a'), 'client_staff_message', now() - interval '8 hours');
select test.eq('an alert that waited 8 hours for quiet hours is due when they end', pg_temp.due(test.id('po-a')), 1);
-- made just before the quiet hours began and still waiting: also sent when they end
insert into app.notice (id, audience, client_id, code, created_at) values (test.id('po-n3'), 'client', test.id('po-a'), 'client_staff_message', now() - interval '10 hours');
select test.eq('an alert from just before quiet hours is due too', pg_temp.due(test.id('po-a')), 2);
-- quiet now: it waits, also when the emails of the topic are off
select pg_temp.quiet(test.id('po-a'), :h, :h + 1);
select test.eq('inside quiet hours nothing is due', pg_temp.due(test.id('po-a')), 0);
insert into app.notify_pref (owner_kind, owner_id, topic, channel, enabled) select 'client', test.id('po-a'), topic, 'email', false from app.notice_topic where code = 'client_staff_message' and audience = 'client';
select test.eq('nor when the emails of that topic are off', pg_temp.due(test.id('po-a')), 0);
select test.ok('and quiet hours close nothing for its age', (select bool_and(pushed_at is null) from app.notice where id in (test.id('po-n2'), test.id('po-n3'))));
-- after 30 hours an alert is closed in any case
insert into app.notice (id, audience, client_id, code, created_at) values (test.id('po-n4'), 'client', test.id('po-a'), 'client_staff_message', now() - interval '31 hours');
select app.push_due(200);
select test.ok('an alert 31 hours old is closed', (select pushed_at is not null from app.notice where id = test.id('po-n4')));
-- without quiet hours an alert older than 6 hours is closed, not sent
delete from app.notify_setting where owner_id = test.id('po-a');
select test.eq('an alert 8 hours old without quiet hours is not sent', pg_temp.due(test.id('po-a')), 0);
select test.ok('and it is closed', (select pushed_at is not null from app.notice where id = test.id('po-n2')));
insert into app.notice (audience, client_id, code) values ('client', test.id('po-b'), 'referral_reward_paid'), ('client', test.id('po-b'), 'proposal_ready'), ('client', test.id('po-b'), 'account_security_notice');
select app.client_native_push_put(test.id('po-b'), 'push-token-of-b-alone-00000000001', 'ios');
select test.eq('a tap opens the page of the alert', (select string_agg(x ->> 'path', ' ' order by x ->> 'path') from jsonb_array_elements(app.push_due(200)) x where x ->> 'token' = 'push-token-of-b-alone-00000000001'), '/account /account/rewards /account/updates');
delete from app.native_push where client_id in (test.id('po-a'), test.id('po-b'));
