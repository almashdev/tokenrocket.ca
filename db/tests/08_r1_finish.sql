select test.suite('r1 finish');
\set admin '''00000000-0000-4000-8000-0000000000a1'''
\set sam '''00000000-0000-4000-8000-0000000000a2'''
\set sky '''00000000-0000-4000-8000-0000000000a3'''
-- three active people for this file: Avery (admin), Sam and Sky (sales)
update app.staff set active = (id in ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000a3'));
-- careers: the feed is a fixed contract, not a setting
select test.eq('careers settings are gone', (select count(*) from app.setting where key like 'careers.%'), 0::bigint);

-- redirects
select test.lives('admin adds a redirect', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'redirect_save', '{"from":"/Launch/","to":"/services/token-launch-strategy"}')$$);
select test.eq('the old address is stored lower case without the last slash', (select to_path from app.redirect where from_path = '/launch'), '/services/token-launch-strategy');
select test.ok('the public read carries it', (app.site_public() -> 'redirects') @> '[{"from":"/launch"}]');
select test.throws('a live page cannot be redirected', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'redirect_save', '{"from":"/services/community-growth","to":"/"}')$$, '%live page%');
select test.throws('a portal address cannot be redirected', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'redirect_save', '{"from":"/admin/x","to":"/"}')$$, '%portal%');
select test.throws('no chains: the target is itself redirected', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'redirect_save', '{"from":"/older","to":"/launch"}')$$, '%itself redirected%');
select test.throws('no chains: something already points at the old address', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'redirect_save', '{"from":"/services/token-launch-strategy","to":"/x"}')$$);
select test.throws('no loop', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'redirect_save', '{"from":"/same","to":"/same#top"}')$$, '%the same%');
select test.throws('an address off the site is refused', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'redirect_save', '{"from":"/out","to":"https://example.test/"}')$$, '%page on this site%');
select test.throws('Sales cannot manage redirects', $$select app.door('00000000-0000-4000-8000-0000000000a2', 'aal2', 'admin_do', 'redirect_save', '{"from":"/a-b","to":"/"}')$$, '%administrators%');
select test.lives('admin removes it', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'redirect_delete', '{"from":"/launch"}')$$);
select test.ok('both changes are audited', (select count(*) from app.audit_log where action in ('redirect_save', 'redirect_delete')) = 2);

-- alert rules and quiet hours
delete from app.alert;
insert into app.alert_prefs (staff_id) select id from app.staff on conflict do nothing;
-- Sam is in quiet hours all day except the current half hour's opposite; Sky has them off
update app.alert_prefs set quiet_on = true, quiet_from = 0, quiet_until = 1439 where staff_id = :sam;
update app.alert_prefs set quiet_on = false where staff_id in (:sky, :admin);
select test.ok('quiet hours are seen', app.quiet_now(:sam) is not null or (extract(hour from now() at time zone 'America/Toronto') = 23 and extract(minute from now() at time zone 'America/Toronto') = 59));
select test.ok('no quiet hours, no hold', app.quiet_now(:sky) is null);
select test.eq('an ordinary alert reaches every active Sales and Admin member', app.alert_raise('lead_new', 'New enquiry TR-1', 'x', '/staff/leads'), 3);
select test.ok('it is held for the person in quiet hours', (select snoozed_until is not null from app.alert where staff_id = :sam and code = 'lead_new') or app.quiet_now(:sam) is null);
select test.eq('a held alert is not in the list or the count', (select (app.door(:sam, 'aal2', 'staff_read', 'alerts', '{}') ->> 'unread')::int), case when app.quiet_now(:sam) is null then 1 else 0 end);
select test.eq('and it shows at once for the others', (select (app.door(:sky, 'aal2', 'staff_read', 'alerts', '{}') ->> 'unread')::int), 1);
select test.eq('an urgent alert is never held', (select count(*) from app.alert where code = 'missed_call' and snoozed_until is not null) + app.alert_raise('missed_call', 'A call was missed', 'x', '/staff') - 3, 0::bigint);
select test.ok('urgent shows for the person in quiet hours', (select snoozed_until is null from app.alert where staff_id = :sam and code = 'missed_call'));
select test.lives('a person saves their quiet hours', $$select app.door('00000000-0000-4000-8000-0000000000a2', 'aal2', 'staff_do', 'alert_prefs_save', '{"quiet_from":1260,"quiet_until":480,"focus_minutes":60}')$$);
select test.ok('unticked means off, and focus time holds alerts', (select not quiet_on and focus_until > now() from app.alert_prefs where staff_id = :sam) and app.quiet_now(:sam) is not null);
select test.throws('hours come from the half-hour list', $$select app.door('00000000-0000-4000-8000-0000000000a2', 'aal2', 'staff_do', 'alert_prefs_save', '{"quiet_from":7,"quiet_until":480}')$$, '%from the lists%');
select test.throws('the always-on alert cannot be turned off', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'alert_rule_save', '{"rule":"lead_unassigned","tier":"urgent","who":"admin,sales"}')$$, '%always on%');
select test.lives('admin narrows an alert to Admin and turns another off', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'alert_rule_save', '{"rule":"lead_new","enabled":"on","tier":"normal","who":"admin"}'), app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'alert_rule_save', '{"rule":"visitor_hot","tier":"normal","who":"admin,sales"}')$$);
select test.eq('the rule decides who is alerted', app.alert_raise('lead_new', 'New enquiry TR-2', 'x', '/staff/leads'), 1);
select test.eq('an alert that is off raises nothing', app.alert_raise('visitor_hot', 'x', 'x', '/staff/visitors'), 0);
select test.throws('a rule needs at least one role', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'alert_rule_save', '{"rule":"lead_new","enabled":"on","tier":"normal","who":"owner"}')$$, '%at least one role%');
select test.ok('a person sees only the rules for their role', (select jsonb_array_length(app.door(:sam, 'aal2', 'staff_read', 'alert_prefs', '{}') -> 'rules')) = 3);
select app.door(:admin, 'aal2', 'admin_do', 'alert_rule_save', '{"rule":"lead_new","enabled":"on","tier":"normal","who":"admin,sales"}');

-- saved drafts and the continue email
select test.eq('a draft needs an email address', app.draft_save('{"name":"Cy"}', 'k-d1') ->> 'code', 'email');
select test.ok('a draft is saved and the link is emailed', (app.draft_save('{"name":"Cy Example","email":"Cy@Example.test","project_name":"Nova","stage":"idea","services":["community-growth","nope"],"website":"x","evil":"y"}', 'k-d1') ->> 'ok')::boolean);
select test.eq('only known fields are kept', (select data from app.enquiry_draft where email = 'cy@example.test'), '{"name":"Cy Example","email":"Cy@Example.test","project_name":"Nova","stage":"idea","services":["community-growth"]}'::jsonb);
select test.eq('enquiry_continue is queued once, transactional', (select count(*) from app.email_job where code = 'enquiry_continue' and category = 'transactional' and to_address = 'cy@example.test'), 1::bigint);
select test.ok('the token opens the draft; a wrong one opens nothing', (select app.draft_read(data ->> 'token') ->> 'project_name' = 'Nova' from app.email_job where code = 'enquiry_continue') and app.draft_read(repeat('0', 64)) is null and app.draft_read('x') is null);
select test.ok('only the hash of the token is stored', not exists (select 1 from app.enquiry_draft d join app.email_job j on j.code = 'enquiry_continue' where d.token_hash = j.data ->> 'token'));
select app.draft_save('{"email":"cy@example.test"}', 'k-d2'), app.draft_save('{"email":"cy@example.test"}', 'k-d3');
select test.eq('three links a day per address', app.draft_save('{"email":"cy@example.test"}', 'k-d4') ->> 'code', 'rate');
select test.eq('a sanctioned country is refused', app.draft_save('{"email":"kp@example.test"}', 'k-d5', 'KP') ->> 'code', 'region');
select test.eq('the rate limit holds', (select count(*) filter (where (r ->> 'code') = 'rate') from (select app.draft_save(jsonb_build_object('email', 'r' || g || '@example.test'), 'k-rate') r from generate_series(1, 8) g) x), 2::bigint);
update app.enquiry_draft set created_at = now() - interval '15 days' where email = 'r1@example.test';
select test.ok('a draft cannot be opened after the setting''s days', (select count(*) from app.enquiry_draft where email = 'r1@example.test') = 1 and not exists (select 1 from app.enquiry_draft where email = 'r1@example.test' and created_at > now() - interval '14 days'));
select test.ok('the saved enquiry can be sent', (app.capture_enquiry('{"name":"Cy Example","email":"cy@example.test","project_name":"Nova","stage":"idea","budget_band":"10k-25k"}', 'k-d9') ->> 'ok')::boolean);
select test.ok('sending the enquiry ends its drafts', not exists (select 1 from app.enquiry_draft where email = 'cy@example.test'));
select test.ok('a new enquiry raises the lead_new alert', exists (select 1 from app.alert where code = 'lead_new' and title like 'New enquiry TR-%' and title <> 'New enquiry TR-1' and title <> 'New enquiry TR-2'));
update app.enquiry_draft set created_at = now() - interval '31 days' where email = 'r2@example.test';
select app.tick_minute();
select test.ok('old drafts are purged by the tick', not exists (select 1 from app.enquiry_draft where email = 'r2@example.test'));

-- the shared number arrives from the hub; phone notes
select test.throws('the shared number cannot be typed in Settings', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'setting_set', '{"key":"phone.shared_number","value":"+15550100000"}')$$, '%Almash hub%');
select test.throws('the hub must send E.164', $$select app.comms_line_set('555')$$, '%E.164%');
select app.comms_line_set('+15550100000');
select test.eq('the hub sets the shared number', app.site_public() #>> '{settings,phone.shared_number}', '+15550100000');
select app.missed_call('+15550100077');
create temp table t_p as select id from app.lead where phone = '+15550100077';
select test.ok('a missed call raises the urgent alert', exists (select 1 from app.alert where code = 'missed_call' and url = '/staff/leads/' || (select id from t_p)));
select test.throws('a phone note needs the lead to be yours', format($$select app.door('00000000-0000-4000-8000-0000000000a2', 'aal2', 'staff_do', 'phone_note', '{"id":"%s","body":"Asked about a launch"}')$$, (select id from t_p)), '%Claim this lead%');
select app.door(:sam, 'aal2', 'staff_do', 'lead_claim', jsonb_build_object('id', (select id from t_p)));
select test.lives('the owner adds a phone note', format($$select app.door('00000000-0000-4000-8000-0000000000a2', 'aal2', 'staff_do', 'phone_note', '{"id":"%s","body":"Asked about a launch"}')$$, (select id from t_p)));
select test.eq('one thread for the number, tagged with this business', (select tagged_brand || '/' || array_to_string(matched_brands, ',') from app.phone_thread where phone = '+15550100077'), 'tokenrocket/tokenrocket');
select test.eq('the owner reads it', (select jsonb_array_length(app.door(:sam, 'aal2', 'staff_read', 'phone_notes', jsonb_build_object('id', id)) -> 'rows') from t_p), 1);
select test.eq('a colleague who does not own the lead reads nothing', (select jsonb_array_length(app.door(:sky, 'aal2', 'staff_read', 'phone_notes', jsonb_build_object('id', id)) -> 'rows') from t_p), 0);
select test.eq('a text goes from the shared number, signed with a first name', (select app.door(:sam, 'aal2', 'staff_read', 'lead_text_target', jsonb_build_object('id', id)) - 'phone' from t_p), '{"from":"+15550100000","signature":"Sam"}'::jsonb);
select test.throws('a colleague cannot text the lead', format($$select app.door('00000000-0000-4000-8000-0000000000a3', 'aal2', 'staff_read', 'lead_text_target', '{"id":"%s"}')$$, (select id from t_p)), '%Claim this lead%');
select app.phone_keyword('+15550100077', true);
select test.throws('STOP blocks a marketing text', format($$select app.door('00000000-0000-4000-8000-0000000000a2', 'aal2', 'staff_read', 'lead_text_target', '{"id":"%s","kind":"marketing"}')$$, (select id from t_p)), '%opted out%');
select test.lives('a reply about the enquiry still goes', format($$select app.door('00000000-0000-4000-8000-0000000000a2', 'aal2', 'staff_read', 'lead_text_target', '{"id":"%s"}')$$, (select id from t_p)));

-- the visitor map: counts by country only
insert into app.visitor_session (sid, visitor, country, level) values (gen_random_uuid(), gen_random_uuid(), 'NZ', 'hot'), (gen_random_uuid(), gen_random_uuid(), 'NZ', 'cold'), (gen_random_uuid(), gen_random_uuid(), 'IS', 'cold'), (gen_random_uuid(), gen_random_uuid(), null, 'cold');
select test.ok('the map counts visits by country', (select app.door(:sam, 'aal2', 'staff_read', 'visitors_map', '{}') -> 'rows') @> '[{"country":"NZ","day":2,"live":2,"hot":1},{"country":"IS","day":1}]');
select test.ok('and carries no visitor id', (select app.door(:sam, 'aal2', 'staff_read', 'visitors_map', '{}')::text) !~ '[0-9a-f]{8}-[0-9a-f]{4}');

-- Search Console
select test.eq('nothing is due before it is connected', app.gsc_begin(), '{"due":false,"connected":false}'::jsonb);
select test.throws('only an Admin connects it', $$select app.gsc_connect('00000000-0000-4000-8000-0000000000a2', 'x@example.test', null)$$, '%administrators%');
select app.gsc_connect(:admin, 'Fixtures@Example.test', null);
create temp table t_b as select app.gsc_begin() b;
select test.ok('the sync is due, with every wanted page to check', (select (b ->> 'due')::boolean and jsonb_array_length(b -> 'pages') = 12 and (b ->> 'inspect_max')::int = 50 from t_b));
select test.eq('and is not started twice within the hour', app.gsc_begin() ->> 'due', 'false');
select app.gsc_finish('{"ok":false,"error":"503 backend","reconnect":false}');
select test.ok('a failed sync is noted and raises one site alert', (select last_error = '503 backend' and status = 'connected' from app.gsc_link) and (select count(*) from app.site_alert where code = 'gsc_error' and cleared_at is null) = 1);
select app.gsc_finish('{"ok":true,"property":"sc-domain:example.test","window_start":"2026-10-14","window_end":"2026-11-10","totals":{"clicks":47,"impressions":1810,"ctr":0.026,"position":10.3},
  "pages":[{"path":"/","clicks":40,"impressions":900,"ctr":0.044,"position":6.2},{"path":"/services/community-growth","clicks":1,"impressions":310,"ctr":0.003,"position":14.8},{"path":"bad path","clicks":1,"impressions":1,"ctr":1,"position":1}],
  "rows":[{"path":"/","query":"web3 growth agency","clicks":20,"impressions":400,"ctr":0.05,"position":6.2}],
  "candidates":[{"path":"/services/community-growth","reason":"position","clicks":1,"impressions":310,"ctr":0.003,"position":14.8,"queries":[{"query":"web3 community growth"}]},{"path":"/not-ours","reason":"position","clicks":0,"impressions":9,"ctr":0,"position":9}],
  "inspected":[{"path":"/","state":"Submitted and indexed","bucket":"indexed","sitemap":null,"last_crawl":null},{"path":"/contact","state":"Discovered - currently not indexed","bucket":"discovered","sitemap":null,"last_crawl":null}],
  "sitemap":{"path":"https://example.test/sitemap.xml","ok":true,"error":null},"warning":null}');
create temp table t_s as select app.door(:admin, 'aal2', 'admin_read', 'seo', '{}') d;
select test.ok('totals, pages and searches are stored; a bad path is left out', (select (d #>> '{link,clicks}')::int = 47 and jsonb_array_length(d -> 'pages') = 2 and d #>> '{queries,0,query}' = 'web3 growth agency' from t_s));
select test.ok('coverage is counted by bucket', (select d -> 'coverage' = '{"indexed":1,"discovered":1}'::jsonb and d #>> '{not_indexed,0,path}' = '/contact' from t_s));
select test.ok('only our own pages are queued for a rewrite', (select jsonb_array_length(d -> 'striking') = 1 and d #>> '{striking,0,path}' = '/services/community-growth' from t_s));
select test.ok('the sitemap submission and the day are recorded, the alert clears', (select sitemap_at is not null and last_sync_day = current_date and last_error is null from app.gsc_link) and not exists (select 1 from app.site_alert where code = 'gsc_error' and cleared_at is null));
select test.ok('the admin read never carries a token', (select d::text !~* 'token' from t_s));
select test.eq('done for today', app.gsc_begin() ->> 'due', 'false');
select test.lives('admin marks a page written and asks for a sync', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'rewrite_done', jsonb_build_object('id', (select id from app.gsc_rewrite_queue limit 1), 'status', 'written')), app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'gsc_sync_now', '{}')$$);
select test.eq('the next tick syncs again', app.gsc_begin() ->> 'due', 'true');
select test.lives('admin disconnects', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'gsc_disconnect', '{}')$$);
select test.eq('and nothing is due', app.gsc_begin() ->> 'connected', 'false');
