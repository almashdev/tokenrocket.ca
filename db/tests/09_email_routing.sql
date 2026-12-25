select test.suite('email routing');
-- every email leaves through SES (kit 0.3.0, 0108); marketing needs an unsubscribe link
update app.setting set value = '"1 Test Street, Toronto"' where key = 'brand.mailing_address';
insert into app.notification_outbox (to_address, subject, html, body_text, category, unsubscribe_url) values ('news@example.test', 'News', '<p>x</p>', 'x', 'marketing', 'https://tokenrocket.example.test/u');
insert into app.notification_outbox (to_address, subject, html, body_text, category, unsubscribe_url) values ('sent@example.test', 'News', '<p>x</p>', 'x', 'marketing', 'https://tokenrocket.example.test/u');
select test.lives('a marketing row is marked sent by SES, so it is not sent again', $$update app.notification_outbox set status = 'sent', provider = 'ses' where to_address = 'sent@example.test'$$);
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
