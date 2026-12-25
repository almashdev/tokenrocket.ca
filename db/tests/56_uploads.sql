-- Files sent in the background (REQ-112, 0100): a key is one save for one person, and nobody else's.
select test.eq('a new key may store', app.upload_claim('staff-a', 'bug-picture', '00000000-0000-4000-8000-000000000101') ->> 'state', 'new');
select test.eq('a second try waits while the first is at work', app.upload_claim('staff-a', 'bug-picture', '00000000-0000-4000-8000-000000000101') ->> 'state', 'busy');
select app.upload_done('staff-a', 'bug-picture', '00000000-0000-4000-8000-000000000101', '{"picture":"one"}');
select test.eq('sent again: the first answer', app.upload_claim('staff-a', 'bug-picture', '00000000-0000-4000-8000-000000000101') -> 'answer' ->> 'picture', 'one');
select test.eq('another person with the same key learns nothing', app.upload_claim('staff-b', 'bug-picture', '00000000-0000-4000-8000-000000000101') ->> 'state', 'new');
