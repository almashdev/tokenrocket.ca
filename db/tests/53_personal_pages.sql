-- 0083 REQ-115: personal pages. Who may have one, what it may say, publish and takedown, whose lead it is, the Admin's grant, own domains.
select test.suite('53 personal pages');
select test.mk_staff('ppadm', 'admin') as adm \gset
select test.mk_staff('ppsal', 'sales') as sal \gset
select test.mk_staff('ppsal2', 'sales') as sal2 \gset
select test.mk_staff('ppdel', 'delivery') as del \gset
select test.mk_staff('ppfin', 'finance') as fin \gset
create function pg_temp.door(p_staff uuid, p_call text, p_name text, p jsonb default '{}') returns jsonb language sql as $$ select app.door(p_staff, 'aal2', p_call, p_name, p) $$;
create function pg_temp.pg(p jsonb default '{}') returns jsonb language sql as $$ select '{"handle":"sam-example","name":"Sam Example","headline":"Token launches","bio":"I plan launches.","items":["community-growth","token-launch-strategy"]}'::jsonb || p $$;
create function pg_temp.ask(p_email text, p jsonb default '{}') returns jsonb language sql as $$ select jsonb_build_object('page', 'sam-example', 'name', 'Pat Visitor', 'email', p_email, 'project_name', 'Comet', 'stage', 'idea', 'budget_band', '10k-25k', 'message', 'Hello') || p $$;

-- who may have a page, and what it may hold
select test.throws('Delivery has no page', format($$select pg_temp.door(%L, 'staff_do', 'page_save', pg_temp.pg())$$, :'del'), '%for Sales and administrators%');
select test.throws('Finance cannot open the editor', format($$select pg_temp.door(%L, 'staff_read', 'my_page')$$, :'fin'), '%Your role cannot do this%');
select test.throws('nothing to publish before the first save', format($$select pg_temp.door(%L, 'staff_do', 'page_publish', '{"live":"on"}')$$, :'sal'), '%Save your page first%');
select test.eq('Sales saves a page as a draft', pg_temp.door(:'sal', 'staff_do', 'page_save', pg_temp.pg()) #>> '{page,status}', 'draft');
select test.ok('a draft is not public', app.page_public('{"handle":"sam-example"}') is null and app.site_public() -> 'team' = '[]');
select test.throws('an address is one person''s', format($$select pg_temp.door(%L, 'staff_do', 'page_save', pg_temp.pg())$$, :'sal2'), '%address is taken%');
select test.throws('a reserved address is refused', format($$select pg_temp.door(%L, 'staff_do', 'page_save', pg_temp.pg('{"handle":"tokenrocket"}'))$$, :'sal2'), '%address is taken%');
select test.throws('a wrong address is refused', format($$select pg_temp.door(%L, 'staff_do', 'page_save', pg_temp.pg('{"handle":"-x"}'))$$, :'sal2'), '%3 to 30 small letters%');
select test.throws('markup is refused', format($$select pg_temp.door(%L, 'staff_do', 'page_save', pg_temp.pg('{"bio":"<b>hi</b>"}'))$$, :'sal'), '%plain text%');
select test.throws('a service we do not sell is refused', format($$select pg_temp.door(%L, 'staff_do', 'page_save', pg_temp.pg('{"items":["made-up"]}'))$$, :'sal'), '%from the list%');
select test.throws('a photo in somebody else''s folder is refused', format($$select pg_temp.door(%L, 'staff_do', 'page_save', pg_temp.pg('{"photo_key":"pages/%s/a.jpg"}'))$$, :'sal', :'sal2'), '%Upload the photo again%');
select test.lives('their own photo is kept', format($$select pg_temp.door(%L, 'staff_do', 'page_save', pg_temp.pg('{"photo_key":"pages/%s/a.jpg"}'))$$, :'sal', :'sal'));
select test.ok('a save without a photo keeps the one there', pg_temp.door(:'sal', 'staff_do', 'page_save', pg_temp.pg()) #>> '{page,photo_key}' like 'pages/%/a.jpg');
update app.setting set value = '["badword"]' where key = 'pages.blocked_words';
select test.throws('a blocked word is refused', format($$select pg_temp.door(%L, 'staff_do', 'page_save', pg_temp.pg('{"headline":"The Bad Word way"}'))$$, :'sal'), '%cannot be used%');
update app.setting set value = '[]' where key = 'pages.blocked_words';

-- live
select test.ok('publish puts it on the site', (pg_temp.door(:'sal', 'staff_do', 'page_publish', '{"live":"on"}') #>> '{page,live}')::boolean);
select test.eq('the public page', (select string_agg(k, ',' order by k) from jsonb_object_keys(app.page_public('{"handle":"SAM-example"}')) k), 'badge,bio,domain,handle,headline,items,kind,name,photo_key,updated_at');
select test.eq('the site lists it, with the photo''s name only', app.site_public() #>> '{team,0,handle}' || ' ' || (app.site_public() #>> '{team,0,photo}'), 'sam-example a.jpg');
select test.throws('a live page keeps its address', format($$select pg_temp.door(%L, 'staff_do', 'page_save', pg_temp.pg('{"handle":"sam-two"}'))$$, :'sal'), '%Unpublish the page before%');

-- the enquiry belongs to the person
select app.page_lead(pg_temp.ask('pp1@example.test', '{"consent_marketing":true}'), 'k-pp1', 'CA') as r \gset
select test.ok('the form is an enquiry with a number', (:'r'::jsonb ->> 'ok')::boolean and :'r'::jsonb ->> 'number' like 'TR-%');
select test.ok('the lead is that person''s at once, named after the page', (select owner_id = :'sal' and source = 'page:sam-example' and form = 'page' from app.lead where id = (:'r'::jsonb ->> 'lead_id')::uuid));
select test.ok('so are the enquiry and the to-do', (select assignee_id = :'sal' from app.enquiry where id = (:'r'::jsonb ->> 'enquiry_id')::uuid) and (select assignee_id = :'sal' from app.todo where subject = 'lead_reply:' || (:'r'::jsonb ->> 'lead_id')));
select test.eq('only that person is alerted', (select string_agg(s.name, ',') from app.alert x join app.staff s on s.id = x.staff_id where x.url = '/staff/leads/' || (:'r'::jsonb ->> 'lead_id') and x.code = 'lead_new'), 'ppsal');
select test.ok('the visitor and the person are emailed', (select count(*) from app.email_job where dedupe_key = 'enquiry_received|' || (:'r'::jsonb ->> 'enquiry_id')) = 1
  and exists (select 1 from app.email_job where code = 'staff_enquiry_new' and to_address = 'ppsal@example.test' and data ->> 'lead_id' = :'r'::jsonb ->> 'lead_id'));
select test.eq('consent is kept as on every form', (select basis from app.contact_consent where email = 'pp1@example.test'), 'express');
update app.lead set created_at = now() - interval '1 day' where id = (:'r'::jsonb ->> 'lead_id')::uuid;
select app.tick_minute();
select test.eq('it never falls back to the open pool', (select owner_id from app.lead where id = (:'r'::jsonb ->> 'lead_id')::uuid), :'sal'::uuid);
select test.eq('no email: refused', app.page_lead(pg_temp.ask(''), 'k-pp2', 'CA') ->> 'message', 'Still needed: your email address.');
select test.eq('a country on the sanctions list: refused', app.page_lead(pg_temp.ask('pp3@example.test'), 'k-pp3', (select value ->> 0 from app.setting where key = 'compliance.refused_countries')) ->> 'code', 'region');
select test.eq('a page that does not exist takes no message', app.page_lead(pg_temp.ask('pp3@example.test', '{"page":"nobody-here"}'), 'k-pp3', 'CA') ->> 'code', 'gone');
select count(app.page_lead(pg_temp.ask('pp4@example.test'), 'k-pp4', 'CA')) from generate_series(1, 5);
select test.eq('five an hour from one address', app.page_lead(pg_temp.ask('pp4@example.test'), 'k-pp4', 'CA') ->> 'code', 'rate');
select app.capture_enquiry(pg_temp.ask('pp5@example.test'), 'k-pp5', 'CA') ->> 'lead_id' as later \gset
select test.eq('an enquiry sent later from another form keeps the page that sent the visitor', (select owner_id from app.lead where id = :'later'), :'sal'::uuid);
select app.capture_enquiry(pg_temp.ask('pp6@example.test') - 'page', 'k-pp6', 'CA') ->> 'lead_id' as pool \gset
select test.ok('an enquiry with no page goes to the open pool as before', (select owner_id is null and source = 'website' from app.lead where id = :'pool'));
select app.page_lead(pg_temp.ask('pp6@example.test'), 'k-pp6', 'CA');
select test.eq('sent again through the page the same day: the waiting lead is theirs', (select owner_id from app.lead where id = :'pool'), :'sal'::uuid);
update app.lead set owner_id = :'sal2' where id = :'pool';
select app.page_lead(pg_temp.ask('pp6@example.test'), 'k-pp6', 'CA');
select test.eq('a lead a colleague has stays with them', (select owner_id from app.lead where id = :'pool'), :'sal2'::uuid);

-- the Admin's grant: nothing is sold
select test.throws('Sales cannot grant', format($$select pg_temp.door(%L, 'admin_do', 'plan_grant', jsonb_build_object('subject', %L))$$, :'sal', :'sal'), '%administrators%');
select test.throws('nor by calling the function', format($$select app.plan_grant(%L, jsonb_build_object('subject', %L))$$, :'sal', :'sal'), '%administrators%');
select test.throws('nor take a page down', format($$select app.page_takedown(%L, '{"handle":"sam-example","reason":"test"}')$$, :'sal2'), '%administrators%');
select test.throws('Delivery cannot be given a page', format($$select pg_temp.door(%L, 'admin_do', 'plan_grant', jsonb_build_object('subject', %L))$$, :'adm', :'del'), '%Sales or an Admin%');
update app.setting set value = '1' where key = 'pages.items';
select test.throws('the free page has a limit', format($$select pg_temp.door(%L, 'staff_do', 'page_save', pg_temp.pg())$$, :'sal'), '%Choose at most 1 %');
select test.ok('and shows the first ones, with the TokenRocket line', (select jsonb_array_length(x -> 'items') = 1 and (x ->> 'badge')::boolean from app.page_public('{"handle":"sam-example"}') x));
select test.throws('no own domain without the grant', format($$select pg_temp.door(%L, 'staff_do', 'page_domain', '{"domain":"www.sam.example"}')$$, :'sal'), '%Ask an Admin%');
select pg_temp.door(:'adm', 'admin_do', 'plan_grant', jsonb_build_object('subject', :'sal', 'until', ((now() at time zone 'America/Toronto')::date + 30)::text));
select test.ok('granted: every service, no TokenRocket line', (select jsonb_array_length(x -> 'items') = 2 and not (x ->> 'badge')::boolean from app.page_public('{"handle":"sam-example"}') x));
select test.ok('still no own domain while the server is not ready', not (pg_temp.door(:'sal', 'staff_read', 'my_page') ->> 'own_domain')::boolean);
update app.setting set value = '"pages.example.test"' where key = 'pages.domain_target';
select pg_temp.door(:'sal', 'staff_do', 'page_domain', '{"domain":"https://WWW.Sam.Example/x"}') #>> '{page,domain,token}' as token \gset
select test.ok('a domain is off until its record is found', not app.page_host_allowed('www.sam.example') and app.page_domains_due() @> jsonb_build_array(jsonb_build_object('domain', 'www.sam.example', 'token', :'token')));
select app.page_domain_result(jsonb_build_object('id', (select id from app.personal_page where subject = :'sal'), 'domain', 'www.sam.example', 'found', true));
select test.ok('then the page answers there', app.page_host_allowed('WWW.sam.example') and app.page_public('{"host":"www.sam.example"}') ->> 'handle' = 'sam-example');
update app.plan_subscription set period_end = now() - interval '1 minute' where subject = :'sal' and status = 'active';
select test.ok('an ended grant ends all of it', not app.page_host_allowed('www.sam.example') and (app.page_public('{"handle":"sam-example"}') ->> 'badge')::boolean);
select pg_temp.door(:'adm', 'admin_do', 'plan_grant', jsonb_build_object('subject', :'sal'));
select test.eq('one live grant a person', (select count(*) from app.plan_subscription where subject = :'sal' and status = 'active'), 1::bigint);
select test.ok('the Admin''s list says so', (select (x ->> 'full')::boolean and (x ->> 'live')::boolean and (x ->> 'leads')::int >= 3 from jsonb_array_elements(pg_temp.door(:'adm', 'admin_read', 'pages') -> 'rows') x where x ->> 'handle' = 'sam-example'));
select pg_temp.door(:'adm', 'admin_do', 'plan_grant_end', jsonb_build_object('subject', :'sal'));
select test.ok('the Admin ends it', (app.page_public('{"handle":"sam-example"}') ->> 'badge')::boolean);

-- the photo alone: it can always be changed or taken away, whatever the rest of the page holds
update app.setting set value = 'false' where key = 'pages.on';
select test.ok('the photo comes off while pages are switched off', pg_temp.door(:'sal', 'staff_do', 'page_photo', '{"photo_key":null}') #>> '{page,photo_key}' is null);
update app.setting set value = 'true' where key = 'pages.on';
select test.throws('never a photo from another folder', format($$select pg_temp.door(%L, 'staff_do', 'page_photo', '{"photo_key":"pages/%s/a.jpg"}')$$, :'sal', :'sal2'), '%Upload the photo again%');
-- an address that was live stays with its person
select pg_temp.door(:'sal', 'staff_do', 'page_publish', '{"live":"off"}');
select pg_temp.door(:'sal', 'staff_do', 'page_save', pg_temp.pg('{"handle":"sam-new","items":["community-growth"]}'));
select test.throws('a colleague never gets an address that was live', format($$select pg_temp.door(%L, 'staff_do', 'page_save', pg_temp.pg())$$, :'sal2'), '%address is taken%');
select pg_temp.door(:'sal', 'staff_do', 'page_save', pg_temp.pg('{"items":["community-growth"]}'));
select pg_temp.door(:'sal', 'staff_do', 'page_publish', '{"live":"on"}');

-- off at once: suspended, another role, taken down, switched off
update app.staff set active = false where id = :'sal';
select test.ok('a suspended person''s page is off at once', app.page_public('{"handle":"sam-example"}') is null and app.site_public() -> 'team' = '[]' and app.page_lead(pg_temp.ask('pp7@example.test'), 'k-pp7', 'CA') ->> 'code' = 'gone');
select app.capture_enquiry(pg_temp.ask('pp8@example.test'), 'k-pp8', 'CA') ->> 'lead_id' as old \gset
select test.eq('and an old visit gives them no lead', (select source from app.lead where id = :'old' and owner_id is null), 'website');
select app.tick_minute();
select test.ok('an unanswered lead of someone who left goes back to the pool', (select owner_id is null from app.lead where id = :'later'));
update app.staff set active = true, role = 'delivery' where id = :'sal';
select test.ok('so is the page of a person who left Sales', app.page_public('{"handle":"sam-example"}') is null);
update app.staff set role = 'sales' where id = :'sal';
select test.ok('and it is back with the role', app.page_public('{"handle":"sam-example"}') is not null);
update app.setting set value = 'false' where key = 'pages.on';
select test.ok('the switch turns every page off', app.page_public('{"handle":"sam-example"}') is null);
update app.setting set value = 'true' where key = 'pages.on';
select test.throws('a takedown needs its reason', format($$select pg_temp.door(%L, 'admin_do', 'page_takedown', '{"handle":"sam-example"}')$$, :'adm'), '%Write the reason%');
select pg_temp.door(:'adm', 'admin_do', 'page_takedown', '{"handle":"sam-example","reason":"Wrong claim about results"}');
select test.ok('taken down is off at once and recorded', app.page_public('{"handle":"sam-example"}') is null and exists (select 1 from app.audit_log where action = 'page.takedown' and subject = :'sal'));
select test.throws('the person reads why and cannot publish', format($$select pg_temp.door(%L, 'staff_do', 'page_publish', '{"live":"on"}')$$, :'sal'), '%Wrong claim about results%');
select pg_temp.door(:'adm', 'admin_do', 'page_takedown', '{"handle":"sam-example","on":"false"}');
select test.ok('lifted, the person publishes again', app.page_public('{"handle":"sam-example"}') is null and (pg_temp.door(:'sal', 'staff_do', 'page_publish', '{"live":"on"}') #>> '{page,live}')::boolean);
select test.ok('the privacy policy names the page cookie', (select body like '%ak_page%' from app.legal_text where code = 'privacy' order by version desc limit 1));

delete from app.personal_page where subject = :'sal';
update app.setting set value = '10' where key = 'pages.items'; update app.setting set value = '""' where key = 'pages.domain_target';
