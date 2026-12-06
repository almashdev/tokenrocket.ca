-- 0043: site errors, self-healing and the Admin's quiet inbox, as the site calls them (service_role). The kit's own tests
-- (node_modules/@almash/kit/src/sql/tests/16 to 18) cover each rule; this checks the wiring here.
select test.suite('r5 self heal');
insert into app.staff (id, email, name, role, owner, active) values
  ('00000000-0000-4000-8000-0000000005a1', 'heal-admin@example.test', 'Hana Admin', 'admin', false, true),
  ('00000000-0000-4000-8000-0000000005a2', 'heal-staff@example.test', 'Sol Staff', 'sales', false, true);
select test.ok('crypto jobs are money', app.heal_is_money('tick', 'crypto_watch', null));
set role service_role;
select test.eq('a crash is logged', app.site_error_log('{"kind": "crash", "path": "/x?y=1", "message": "Minified React error #418"}'), 'ok');
select test.eq('noise is skipped', app.site_error_log('{"kind": "network", "path": "/", "message": "Failed to fetch"}'), 'skipped');
select test.eq('the Admin read groups it', jsonb_array_length(app.site_errors_read('{}')), 1);
select test.eq('the tick report hands back reruns', app.heal_tick_report('[{"name": "search_console", "ok": false, "error": "timeout"}]'), '[]'::jsonb);
select test.ok('the engine runs', app.job_heal() ? 'ran');
select test.eq('the job is queued to run again', app.heal_tick_report('[]'), '["search_console"]'::jsonb);
select test.ok('an Admin reads self-healing', jsonb_array_length(app.heal_status('00000000-0000-4000-8000-0000000005a1') -> 'playbooks') > 10);
select test.throws('staff cannot', $$select app.heal_status('00000000-0000-4000-8000-0000000005a2')$$, 'Only an Admin');
select test.eq('the sweep runs', app.crash_todos_sweep(), 0);
select test.ok('an Admin reads the email rules', jsonb_typeof(app.admin_email_rules_read('00000000-0000-4000-8000-0000000005a1')) = 'array');
select test.eq('nothing waits for the daily email yet', (select count(*)::int from app.admin_digest_due()), 0);
select test.throws('the server role cannot reach the internals', $$select app.heal_escalate(gen_random_uuid(), 'x')$$, 'permission denied');
select test.throws('nor read the tables', $$select count(*) from app.heal_incident$$, 'permission denied');
reset role;
set role anon;
select test.throws('a browser role cannot log errors', $$select app.site_error_log('{"kind": "crash", "path": "/", "message": "x"}')$$, 'permission denied');
reset role;
-- the outbox names its email in code: an Admin's ordinary staff email waits; an urgent one and other staff go
insert into app.notification_outbox (to_address, subject, html, body_text, category, code) values
  ('heal-admin@example.test', 'A proposal was accepted', 'x', 'x', 'staff', 'staff_proposal_accepted'),
  ('heal-admin@example.test', 'Site alert: emails waiting', 'x', 'x', 'staff', 'staff_site_alert'),
  ('heal-staff@example.test', 'A proposal was accepted', 'x', 'x', 'staff', 'staff_proposal_accepted');
select test.eq('an Admin''s ordinary staff email waits for the daily email', (select status || ' ' || last_error from app.notification_outbox where to_address = 'heal-admin@example.test' and code = 'staff_proposal_accepted'), 'suppressed admin digest');
select test.eq('as one line', (select count(*)::int from app.admin_digest_line where subject = 'A proposal was accepted'), 1);
select test.eq('a site alert goes at once', (select status from app.notification_outbox where to_address = 'heal-admin@example.test' and code = 'staff_site_alert'), 'queued');
select test.eq('other staff are untouched', (select status from app.notification_outbox where to_address = 'heal-staff@example.test'), 'queued');
delete from app.site_error;
update app.admin_digest_line set created_at = now() - interval '2 days' where subject = 'A proposal was accepted';
select jsonb_agg(id)::text as tr_ids from app.admin_digest_line where subject = 'A proposal was accepted' \gset
set role service_role;
select test.eq('the daily email is queued as an email job', app.admin_digest_queue('00000000-0000-4000-8000-0000000005a1', 'heal-admin@example.test',
  '{"items": [{"line": "A proposal was accepted", "more": 0}], "count": 1}'::jsonb, (:'tr_ids')::jsonb), 1);
select test.eq('once only', app.admin_digest_queue('00000000-0000-4000-8000-0000000005a1', 'heal-admin@example.test', '{}'::jsonb, (:'tr_ids')::jsonb), 0);
reset role;
select test.eq('in this brand''s template, as staff mail', (select count(*)::int from app.email_job where code = 'admin_digest' and category = 'staff' and to_address = 'heal-admin@example.test'), 1);
insert into app.notification_outbox (to_address, subject, html, body_text, category, code) values ('heal-admin@example.test', 'Your daily summary', 'x', 'x', 'staff', 'admin_digest');
select test.eq('and it is not held back', (select status from app.notification_outbox where code = 'admin_digest' and to_address = 'heal-admin@example.test'), 'queued');

-- 0044 (REQ-178): Admin > Clients shows the terms each client accepted
select test.suite('r6 terms shown');
insert into app.client (id, email, name, terms_version, terms_accepted_at) values ('00000000-0000-4000-8000-0000000005c1', 'terms-client@example.test', 'Tara Client', 'old-1', now() - interval '3 days');
select test.eq('the old version shows as not current', (select (x ->> 'terms_current') || ' ' || (x ->> 'terms_version') from jsonb_array_elements(app.admin_clients('{}') -> 'rows') x where x ->> 'id' = '00000000-0000-4000-8000-0000000005c1'), 'false old-1');
update app.client set terms_version = app.setting_text('billing.terms_version'), terms_accepted_at = now() where id = '00000000-0000-4000-8000-0000000005c1';
select test.eq('after the one tap it is current', (select x ->> 'terms_current' from jsonb_array_elements(app.admin_clients('{}') -> 'rows') x where x ->> 'id' = '00000000-0000-4000-8000-0000000005c1'), 'true');
