-- Files sent in the background (REQ-112, 0100): a key is one save for one person, and nobody else's.
select test.eq('a new key may store', app.upload_claim('staff-a', 'bug-picture', '00000000-0000-4000-8000-000000000101') ->> 'state', 'new');
select test.eq('a second try waits while the first is at work', app.upload_claim('staff-a', 'bug-picture', '00000000-0000-4000-8000-000000000101') ->> 'state', 'busy');
select app.upload_done('staff-a', 'bug-picture', '00000000-0000-4000-8000-000000000101', '{"picture":"one"}');
select test.eq('sent again: the first answer', app.upload_claim('staff-a', 'bug-picture', '00000000-0000-4000-8000-000000000101') -> 'answer' ->> 'picture', 'one');
select test.eq('another person with the same key learns nothing', app.upload_claim('staff-b', 'bug-picture', '00000000-0000-4000-8000-000000000101') ->> 'state', 'new');
-- Pictures of a bug report nobody sent (REQ-112): only an old one that no report names goes, the file first and then its record.
insert into app.staff (id, email, name, role, owner) values ('00000000-0000-4000-8000-0000000113e1', 'pictures@example.test', 'Pia Pictures', 'sales', false);
insert into app.upload_receipt (owner, place, key, answer, created_at)
  select '00000000-0000-4000-8000-0000000113e1', x.place, x.key::uuid, x.answer::jsonb, now() - x.age::interval from (values
    ('bug-shot', '00000000-0000-4000-8000-000000000201', '{"shot":{"path":"bug-reports/00000000-0000-4000-8000-0000000113b1/00000000-0000-4000-8000-0000000113c1.png"}}', '9 days'),
    ('bug-shot', '00000000-0000-4000-8000-000000000202', '{"shot":{"path":"bug-reports/00000000-0000-4000-8000-0000000113b2/00000000-0000-4000-8000-0000000113c2.png"}}', '9 days'),
    ('bug-shot', '00000000-0000-4000-8000-000000000203', '{"shot":{"path":"bug-reports/00000000-0000-4000-8000-0000000113b3/00000000-0000-4000-8000-0000000113c3.png"}}', '7 days'),
    ('bug-picture', '00000000-0000-4000-8000-000000000204', '{"ok":true,"picture":"00000000-0000-4000-8000-000000000204.png"}', '9 days'),
    ('page-photo', '00000000-0000-4000-8000-000000000205', '{"ok":true}', '9 days')) x(place, key, answer, age);
select app.bug_report_create('00000000-0000-4000-8000-0000000113e1', '{"id":"00000000-0000-4000-8000-0000000113b2","happened":"The page stayed white after I pressed Save twice.","severity":"annoying","screenshots":[{"path":"bug-reports/00000000-0000-4000-8000-0000000113b2/00000000-0000-4000-8000-0000000113c2.png","mime":"image/png","bytes":100}]}');
set role service_role;
create temp table old_pictures as select app.bug_pictures_old() as d;
select test.eq('the website''s unsent picture and the app''s waiting one go; a sent one, a young one and other files stay',
  (select string_agg(x ->> 'path', ' ' order by x ->> 'path') from old_pictures, jsonb_array_elements(d) x),
  'bug-reports/00000000-0000-4000-8000-0000000113b1/00000000-0000-4000-8000-0000000113c1.png bug-reports/waiting/00000000-0000-4000-8000-0000000113e1/00000000-0000-4000-8000-000000000204.png');
select test.eq('their records go after the files', app.bug_pictures_gone((select d from old_pictures)), 2);
select test.eq('and never one that was not old', app.bug_pictures_gone('[{"owner":"00000000-0000-4000-8000-0000000113e1","place":"bug-shot","key":"00000000-0000-4000-8000-000000000203"},{"owner":"00000000-0000-4000-8000-0000000113e1","place":"page-photo","key":"00000000-0000-4000-8000-000000000205"}]'), 0);
reset role;
