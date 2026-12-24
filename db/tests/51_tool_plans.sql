select test.suite('tool plans');
create temp table t_plan as select '{"tool":"launch-timeline","title":"Launch timeline: June 30, 2027","query":"date=2027-06-30&scope=audit","lines":["June 1, 2027: Audit","June 30, 2027: Launch day"],"evil":"x"}'::jsonb as p;
select test.eq('a plan keeps only its known parts', (select string_agg(k, ',' order by k) from t_plan, jsonb_object_keys(app.enquiry_plan(p)) k), 'lines,query,title,tool');
select test.ok('an unknown tool, a wrong shape or no plan is dropped', app.enquiry_plan('{"tool":"x","title":"a","query":"","lines":[]}') is null and app.enquiry_plan('"x"') is null and app.enquiry_plan(null) is null
  and app.enquiry_plan('{"tool":"launch-timeline","title":"a","query":"","lines":"no"}') is null and app.enquiry_plan('{"tool":"launch-timeline","title":5,"query":"","lines":[]}') is null);
select test.ok('lines, titles and addresses are cut to their limits', (select jsonb_array_length(r -> 'lines') = 40 and length(r -> 'lines' ->> 0) = 240 and length(r ->> 'title') = 160 and r ->> 'query' = '' and r ->> 'title' !~ '[\r\n]'
  from (select app.enquiry_plan(jsonb_build_object('tool', 'unlock-schedule', 'title', E'a\r\nBcc: ' || repeat('t', 300), 'query', '"><script>', 'lines', (select jsonb_agg(repeat('l', 500)) from generate_series(1, 90)))) r) x));
create temp table t_sent as select app.capture_enquiry(jsonb_build_object('name', 'Pia Test', 'email', 'pia@example.test', 'project_name', 'Comet', 'stage', 'idea', 'budget_band', '10k-25k', 'plan', p), 'k-pia', 'CA') as r from t_plan;
select test.eq('the enquiry keeps the plan', (select plan ->> 'title' from app.enquiry e, t_sent where e.id = (r ->> 'enquiry_id')::uuid), 'Launch timeline: June 30, 2027');
select test.eq('both enquiry emails name it', (select count(*) from app.email_job where data ->> 'plan' = 'Launch timeline: June 30, 2027' and code in ('enquiry_received', 'staff_enquiry_new')), 2::bigint);
select test.ok('a broken plan never stops an enquiry', (app.capture_enquiry('{"name":"Pia Test","email":"pia2@example.test","project_name":"Comet","stage":"idea","budget_band":"10k-25k","plan":{"tool":"x"}}', 'k-pia', 'CA') ->> 'ok')::boolean);
select test.ok('and it is stored without one', (select e.plan is null from app.enquiry e join app.lead l on l.id = e.lead_id where l.email = 'pia2@example.test'));
select test.eq('a plan sent after the first enquiry of the day joins it', (select (app.capture_enquiry(jsonb_build_object('name', 'Pia Test', 'email', 'pia2@example.test', 'project_name', 'Comet', 'stage', 'idea', 'budget_band', '10k-25k', 'plan', p), 'k-pia', 'CA') ->> 'duplicate') from t_plan), 'true');
select test.eq('and is kept', (select count(*) from app.enquiry where plan is not null and lead_id = (select id from app.lead where email = 'pia2@example.test')), 1::bigint);
select test.throws('the table refuses a plan that skipped the check', $$update app.enquiry set plan = '{"tool":"x"}' where plan is not null$$);
select test.eq('Sales read it on the lead', (select app.door('00000000-0000-4000-8000-0000000000a2', 'aal2', 'staff_read', 'lead', jsonb_build_object('id', r ->> 'lead_id')) #>> '{enquiries,0,plan,lines,1}' from t_sent), 'June 30, 2027: Launch day');
select app.draft_save(jsonb_build_object('email', 'pia3@example.test', 'plan', p), 'k-pia3') from t_plan;
select test.eq('a saved draft keeps the plan', (select data #>> '{plan,tool}' from app.enquiry_draft where email = 'pia3@example.test'), 'launch-timeline');
-- prices on the site
insert into app.price_item (service_slug, kind, name, usd_cents, active) values ('community-growth', 'package', 'Test A', 900000, true), ('community-growth', 'package', 'Test B', 700000, true),
  ('community-growth', 'package', 'Test off', 100, false), ('community-growth', 'addon', 'Test add-on', 500, true), (null, 'package', 'Test any', 300, true);
select test.eq('no price is public until an Admin turns it on', jsonb_array_length(app.site_public() -> 'price_from'), 0);
update app.setting set value = 'true' where key = 'pricing.show_on_site';
select test.eq('then the lowest active package per service shows, no add-on and nothing else', (app.site_public() -> 'price_from')::text, '[{"slug": "community-growth", "cents": 700000}]');
update app.setting set value = 'false' where key = 'pricing.show_on_site';
delete from app.price_item where name like 'Test %';
