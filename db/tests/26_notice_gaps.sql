-- 0056: the client is told about security changes on their account.
select test.suite('notice gaps');
insert into app.client (id, email, name, activated_at) values (test.id('ng-client'), 'ng-client@example.test', 'Nova Example', now());
select app.client_session_start(test.id('ng-client')) as sid \gset
select test.ok('a new sign-in is emailed as a security notice', exists (select 1 from app.notice where code = 'account_security_notice' and client_id = test.id('ng-client') and vars ->> 'event' = 'sign_in')
  and exists (select 1 from app.email_job where code = 'account_security_notice' and to_address = 'ng-client@example.test'));
select app.client_post(test.id('ng-client'), '{"kind":"profile","company":"Orbit","second_email":"second-ng@example.test"}'::jsonb);
select test.ok('a changed second contact is emailed', exists (select 1 from app.notice where code = 'account_security_notice' and vars ->> 'event' = 'second_contact'));
select app.client_post(test.id('ng-client'), '{"kind":"profile","company":"Orbit","second_email":"second-ng@example.test"}'::jsonb);
select test.eq('saving the same contact again says nothing more', (select count(*) from app.notice where vars ->> 'event' = 'second_contact'), 1::bigint);
select app.client_post(test.id('ng-client'), '{"kind":"delete"}'::jsonb);
select test.ok('a deletion request is emailed', exists (select 1 from app.notice where code = 'account_security_notice' and vars ->> 'event' = 'delete_asked'));
