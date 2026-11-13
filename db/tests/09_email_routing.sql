select test.suite('email routing');
-- kit 0.1.2: the category picks the provider; marketing never leaves through SES
update app.setting set value = '"1 Test Street, Toronto"' where key = 'brand.mailing_address';
insert into app.notification_outbox (to_address, subject, html, body_text, category, unsubscribe_url) values ('news@example.test', 'News', '<p>x</p>', 'x', 'marketing', 'https://tokenrocket.example.test/u');
select test.throws('a marketing row cannot be marked sent by SES', $$update app.notification_outbox set status = 'sent', provider = 'ses' where to_address = 'news@example.test'$$);
select test.throws('a marketing row needs an unsubscribe link', $$insert into app.notification_outbox (to_address, subject, html, body_text, category) values ('n2@example.test', 'News', '<p>x</p>', 'x', 'marketing')$$);
select test.throws('an unknown category is refused', $$insert into app.notification_outbox (to_address, subject, html, body_text, category) values ('n3@example.test', 'x', '<p>x</p>', 'x', 'newsletter')$$);
select test.throws('an unknown provider is refused', $$update app.notification_outbox set provider = 'other' where to_address = 'news@example.test'$$);
insert into app.notification_outbox (to_address, subject, html, body_text, category) values ('news@example.test', 'Receipt', '<p>x</p>', 'x', 'transactional');
select app.unsubscribe('News@Example.test');
select test.eq('unsubscribing suppresses the queued marketing mail', (select status from app.notification_outbox where to_address = 'news@example.test' and category = 'marketing'), 'suppressed');
select test.eq('and leaves the transactional mail queued', (select status from app.notification_outbox where to_address = 'news@example.test' and category = 'transactional'), 'queued');
insert into app.notification_outbox (to_address, subject, html, body_text, category, unsubscribe_url) values ('news@example.test', 'More news', '<p>x</p>', 'x', 'marketing', 'https://tokenrocket.example.test/u');
select test.eq('new marketing mail to an unsubscribed address is suppressed as it is queued', (select status from app.notification_outbox where subject = 'More news'), 'suppressed');
select test.eq('a bounce suppresses everything queued for the address', app.email_suppress('news@example.test', 'bounce'), 1);
select test.ok('the fallback for transactional mail is off by default', not (app.outbox_due(1) ->> 'transactional_fallback')::boolean);
select test.ok('the server role cannot call the helper it does not need', not has_function_privilege('service_role', 'app.email_may_send(text, text)', 'execute'));
delete from app.notification_outbox where to_address = 'news@example.test';
