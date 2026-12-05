-- 0055 REQ-068: "What's new" marks. Each staff member has their own list; the release name is checked.
select test.suite('whats new');
select test.mk_staff('wnsal', 'sales') as sal \gset
select test.mk_staff('wndel', 'delivery') as del \gset
select test.eq('a new person has seen nothing', app.door(:'sal', 'aal2', 'staff_read', 'release_seen', '{}') -> 'seen', '[]'::jsonb);
select app.door(:'sal', 'aal2', 'staff_do', 'release_seen_mark', '{"release":"p2026-12-05"}');
select app.door(:'sal', 'aal2', 'staff_do', 'release_seen_mark', '{"release":"p2026-12-05"}');
select test.eq('marking twice keeps one mark', app.door(:'sal', 'aal2', 'staff_read', 'release_seen', '{}') -> 'seen', '["p2026-12-05"]'::jsonb);
select test.eq('another person is not marked', app.door(:'del', 'aal2', 'staff_read', 'release_seen', '{}') -> 'seen', '[]'::jsonb);
select test.throws('a bad release name is refused', format($$select app.door(%L, 'aal2', 'staff_do', 'release_seen_mark', '{"release":"No Good!"}')$$, :'sal'), '%not valid%');
select test.ok('no browser role or service role can read the table', not has_table_privilege('service_role', 'app.staff_release_seen', 'select') and not has_table_privilege('anon', 'app.staff_release_seen', 'select'));
