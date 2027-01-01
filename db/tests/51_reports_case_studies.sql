-- 0078: results reports (REQ-031), case studies and published reviews (REQ-030), and what the client's pay page and account read.
select test.suite('51 reports, case studies, reviews');
select test.mk_staff('rcadm', 'admin') as adm \gset
select test.mk_staff('rcdel', 'delivery') as del \gset
select test.mk_staff('rcdel2', 'delivery') as del2 \gset
select test.mk_staff('rcsal', 'sales') as sal \gset
select test.mk_staff('rcfin', 'finance') as fin \gset
create function pg_temp.door(p_staff uuid, p_call text, p_name text, p jsonb) returns jsonb language sql as $$ select app.door(p_staff, 'aal2', p_call, p_name, p) $$;
create function pg_temp.fig(p_label text, p_value text, p_unit text, p_source text) returns jsonb language sql as $$ select jsonb_build_object('label', p_label, 'value', p_value, 'unit', p_unit, 'source', p_source) $$;
create function pg_temp.pj(p_key text, p_status text, p_lead uuid, p_company text) returns uuid language plpgsql as $$
declare v_lead uuid; v_enq uuid; v_id uuid := test.id('rcpj' || p_key);
begin
  insert into app.lead (form, name, email, project_name) values ('contact', 'Cleo ' || p_key, 'rc.' || p_key || '@example.test', 'Orbit' || p_key) returning id into v_lead;
  insert into app.enquiry (number, lead_id, project_name, token_hash) values ('TR-61' || p_key, v_lead, 'Orbit' || p_key, md5(p_key) || md5(p_key || 'x')) returning id into v_enq;
  insert into app.client (id, email, name, company, activated_at) values (test.id('rcc' || p_key), 'rc.' || p_key || '@example.test', 'Cleo Client' || p_key, p_company, now());
  insert into app.proposal (id, enquiry_id, client_id, status, deposit_pct, currency) values (test.id('rcp' || p_key), v_enq, test.id('rcc' || p_key), 'accepted', 50, 'usd');
  insert into app.project (id, number, proposal_id, enquiry_id, client_id, status, project_name, currency, delivery_id, started_at) values (v_id, 'TR-61' || p_key, test.id('rcp' || p_key), v_enq, test.id('rcc' || p_key), 'accepted', 'Orbit' || p_key, 'usd', p_lead, now() - interval '30 days');
  update app.project set status = 'signed' where id = v_id; update app.project set status = 'deposit_paid' where id = v_id;
  if p_status <> 'deposit_paid' then update app.project set status = 'live' where id = v_id; end if;
  if p_status = 'delivered' then update app.project set status = 'delivered', delivered_at = now() where id = v_id; end if;
  return v_id;
end $$;
select pg_temp.pj('01', 'live', :'del', 'Orbit Labs') as p1 \gset
select pg_temp.pj('02', 'live', :'del2', 'Kite Works') as p2 \gset
update app.project set started_at = now() - interval '30 days' where id in (:'p1', :'p2');
select test.id('rcc01') as c1, test.id('rcc02') as c2, date_trunc('week', now() at time zone 'America/Toronto')::date as wk \gset

-- the reminder: due once, for the lead, and gone when the report is out
select app.r2_jobs();
select test.ok('a live project with no report for the setting''s days gets a to-do for its lead', exists (select 1 from app.todo where subject = 'report_due:' || :'p1' and assignee_id = :'del' and role = 'delivery' and done_at is null));
select app.r2_jobs();
select test.eq('and only one', (select count(*) from app.todo where subject = 'report_due:' || :'p1'), 1::bigint);

-- who writes, and what a figure needs
select jsonb_build_object('project_id', :'p1', 'week', :'wk', 'summary', 'A steady first week.', 'next_steps', 'Two calls next week.', 'figures', jsonb_build_array(pg_temp.fig('Community members', '1,250', 'members', 'https://example.test/dashboard'), pg_temp.fig('Engagement rate', '3.5', 'percent', 'Community dashboard export'))) as good \gset
select test.throws('another delivery person cannot write', format($$select pg_temp.door(%L, 'staff_do', 'report_save', %L)$$, :'del2', :'good'), '%delivery lead of this project%');
select test.throws('Sales cannot write', format($$select pg_temp.door(%L, 'staff_do', 'report_save', %L)$$, :'sal', :'good'), '%delivery lead of this project%');
select test.throws('a figure with no source is refused', format($$select pg_temp.door(%L, 'staff_do', 'report_save', %L)$$, :'del', jsonb_set(:'good', '{figures,0,source}', '""')), '%Say where Community members comes from%');
select test.throws('a figure with no unit is refused', format($$select pg_temp.door(%L, 'staff_do', 'report_save', %L)$$, :'del', jsonb_set(:'good', '{figures,0,unit}', '""')), '%Write the unit%');
select test.throws('a figure that is not a number is refused', format($$select pg_temp.door(%L, 'staff_do', 'report_save', %L)$$, :'del', jsonb_set(:'good', '{figures,0,value}', '"lots"')), '%in digits%');
select test.throws('a link must be https', format($$select pg_temp.door(%L, 'staff_do', 'report_save', %L)$$, :'del', jsonb_set(:'good', '{figures,0,source}', '"http://example.test/x"')), '%must start with https%');
select test.throws('a week in the future is refused', format($$select pg_temp.door(%L, 'staff_do', 'report_save', %L)$$, :'del', :'good'::jsonb || jsonb_build_object('week', :'wk'::date + 7)), '%has not started%');
select pg_temp.door(:'del', 'staff_do', 'report_save', :'good') ->> 'id' as r1 \gset
select test.throws('one report a week', format($$select pg_temp.door(%L, 'staff_do', 'report_save', %L)$$, :'del', :'good'), '%already a report for that week%');
select test.throws('the table itself refuses a figure without a source', format($$insert into app.report_figure (report_id, label, value, unit) values (%L, 'Bare', 1, 'x')$$, :'r1'), '%report_figure_has_source%');

-- a draft is staff only
select test.eq('the client reads no draft', app.client_reports(:'c1', :'p1') -> 'reports', '[]'::jsonb);
select test.eq('nor its trace on the home page', app.client_home(:'c1') -> 'projects' -> 0 -> 'report', 'null'::jsonb);
select test.ok('nobody was told', not exists (select 1 from app.notice where code = 'report_ready' and project_id = :'p1'));
select test.throws('another delivery person cannot publish', format($$select pg_temp.door(%L, 'staff_do', 'report_publish', '{"id":"%s"}')$$, :'del2', :'r1'), '%delivery lead of this project%');
select pg_temp.door(:'del', 'staff_do', 'report_publish', jsonb_build_object('id', :'r1'));
select test.eq('published: the client reads it, exact numbers and sources', (select string_agg((f ->> 'label') || '=' || (f ->> 'value') || ' ' || (f ->> 'unit') || ' ' || coalesce(f ->> 'source_url', f ->> 'source_note'), '; ') from jsonb_array_elements(app.client_reports(:'c1', :'p1') -> 'reports' -> 0 -> 'figures') f),
  'Community members=1250 members https://example.test/dashboard; Engagement rate=3.5 percent Community dashboard export');
select test.ok('another client reads none of it', app.client_reports(:'c2', :'p1') is null);
select test.ok('the client is emailed and told in the account, the to-do is done', exists (select 1 from app.email_job where code = 'report_ready' and to_address = 'rc.01@example.test') and exists (select 1 from app.notice where code = 'report_ready' and client_id = :'c1') and not exists (select 1 from app.todo where subject = 'report_due:' || :'p1' and done_at is null));
select app.r2_jobs();
select test.ok('no new reminder right after a report', not exists (select 1 from app.todo where subject = 'report_due:' || :'p1' and done_at is null));

-- published: only a correction with a note
select test.throws('the summary cannot be changed directly', format($$update app.project_report set summary = 'Better' where id = %L$$, :'r1'), '%only with a correction note%');
select test.throws('a figure cannot be changed directly', format($$update app.report_figure set value = 9999 where report_id = %L$$, :'r1'), '%only with a correction note%');
select test.throws('nor removed', format($$delete from app.report_figure where report_id = %L$$, :'r1'), '%only with a correction note%');
select test.throws('nor the report', format($$delete from app.project_report where id = %L$$, :'r1'), '%only with a correction note%');
select (:'good'::jsonb || jsonb_build_object('id', :'r1', 'figures', (select jsonb_agg(jsonb_build_object('id', f ->> 'id', 'label', f ->> 'label', 'value', case when f ->> 'label' = 'Community members' then '1240' else f ->> 'value' end, 'unit', f ->> 'unit', 'source', coalesce(f ->> 'source_url', f ->> 'source_note'))) from jsonb_array_elements(app.client_reports(:'c1', :'p1') -> 'reports' -> 0 -> 'figures') f))) as fix \gset
select test.throws('a correction needs a note', format($$select pg_temp.door(%L, 'staff_do', 'report_save', %L)$$, :'del', :'fix'), '%what you corrected%');
select pg_temp.door(:'del', 'staff_do', 'report_save', :'fix'::jsonb || '{"note":"Ten members were counted twice."}');
select test.ok('the client sees the new number and the note', (select r -> 'figures' -> 0 ->> 'value' = '1240' and r -> 'corrections' -> 0 ->> 'note' = 'Ten members were counted twice.' from (select app.client_reports(:'c1', :'p1') -> 'reports' -> 0 r) x));
select test.eq('the old number is kept', (select before -> 'figures' -> 0 ->> 'value' from app.report_correction where report_id = :'r1'), '1250');
select test.throws('a correction that changes nothing is refused', format($$select pg_temp.door(%L, 'staff_do', 'report_save', %L)$$, :'del', :'fix'::jsonb || '{"note":"Nothing here."}'), '%Nothing changed%');
select test.eq('the client is told again', (select count(*) from app.notice where code = 'report_ready' and project_id = :'p1'), 2::bigint);
select test.throws('the correction pass ends with it', format($$update app.report_figure set value = 1 where report_id = %L$$, :'r1'), '%only with a correction note%');
-- the client's choice of emails holds
select app.client_notify_set(:'c1', '{"email_topics":"reviews"}');
select test.ok('the choices page names the topic', app.client_notify_get(:'c1')::text like '%Weekly results reports%');

-- case studies: delivered work, published figures, the client's own approval
select test.throws('not before delivery', format($$select pg_temp.door(%L, 'staff_do', 'case_start', '{"project_id":"%s"}')$$, :'sal', :'p1'), '%once the project is delivered%');
update app.project set status = 'delivered', delivered_at = now() where id = :'p1';
select test.throws('Finance does not write them', format($$select pg_temp.door(%L, 'staff_do', 'case_start', '{"project_id":"%s"}')$$, :'fin', :'p1'), '%Admin, Sales and Delivery%');
select pg_temp.door(:'sal', 'staff_do', 'case_start', jsonb_build_object('project_id', :'p1')) ->> 'id' as cs \gset
select f ->> 'id' as f1 from jsonb_array_elements(app.client_reports(:'c1', :'p1') -> 'reports' -> 0 -> 'figures') f limit 1 \gset
select jsonb_build_object('id', :'cs', 'title', 'A community built before the launch', 'challenge', 'The team had a product and no community to tell about it yet.', 'work', 'We ran a weekly plan of calls, answers and events with the team.', 'quote', 'Orbit Labs would do it again.', 'quote_by', 'Cleo', 'figures', jsonb_build_array(:'f1')) as cj \gset
select pg_temp.door(:'del2', 'staff_do', 'report_save', jsonb_build_object('project_id', :'p2', 'week', :'wk', 'summary', '', 'next_steps', '', 'figures', jsonb_build_array(pg_temp.fig('Members', '10', 'members', 'Counted by hand')))) ->> 'id' as r2 \gset
select id as f2 from app.report_figure where report_id = :'r2' \gset
select test.throws('a figure of another project, or of a draft, is refused', format($$select pg_temp.door(%L, 'staff_do', 'case_save', %L)$$, :'sal', :'cj'::jsonb || jsonb_build_object('figures', jsonb_build_array(:'f2'))), '%published reports only%');
select pg_temp.door(:'sal', 'staff_do', 'case_save', :'cj');
select test.throws('no publishing without the client', format($$select pg_temp.door(%L, 'admin_do', 'case_publish', '{"id":"%s"}')$$, :'adm', :'cs'), '%has not approved%');
select test.throws('not even by writing the table', format($$update app.case_study set status = 'published', slug = 'x', published_at = now(), approved_sha256 = repeat('a', 64) where id = %L$$, :'cs'), '%has not approved%');
select pg_temp.door(:'sal', 'staff_do', 'case_send', jsonb_build_object('id', :'cs'));
select data ->> 'case_token' as ct from app.email_job where code = 'case_study_ready' and to_address = 'rc.01@example.test' \gset
select app.sha256_hex(:'ct') as ch \gset
select test.ok('the client is emailed a private link', length(:'ct') = 64 and app.case_view(:'ch') ->> 'title' = 'A community built before the launch' and app.case_view(repeat('0', 64)) is null);
select test.throws('staff cannot change what the client is reading', format($$select pg_temp.door(%L, 'staff_do', 'case_save', %L)$$, :'sal', :'cj'), '%Take it back first%');
select test.ok('the account home asks for the answer', app.client_home(:'c1') -> 'projects' -> 0 -> 'waiting' @> '[{"kind":"case_study"}]');
select :'cj'::jsonb || jsonb_build_object('do', 'approve', 'show_name', false, 'sha256', app.case_view(:'ch') ->> 'sha256') as ans \gset
select test.throws('an old page cannot approve', format($$select app.case_answer(%L, %L, 'k1')$$, :'ch', :'ans'::jsonb || jsonb_build_object('sha256', repeat('b', 64))), '%changed while the page was open%');
select test.throws('anonymous means the name is not in the text', format($$select app.case_answer(%L, %L, 'k1')$$, :'ch', :'ans'), '%take "Orbit Labs" out%');
select app.case_answer(:'ch', :'ans'::jsonb || '{"quote":"We would do it again."}', 'k1');
select test.ok('approved in the client''s words, staff told, an Admin to-do waits', (select status = 'approved' and quote = 'We would do it again.' and quote_by = '' from app.case_study where id = :'cs') and exists (select 1 from app.email_job where code = 'staff_case_study_answered') and exists (select 1 from app.todo where subject = 'case_study:' || :'p1' and role = 'admin' and done_at is null));
select test.throws('Sales cannot publish', format($$select pg_temp.door(%L, 'admin_do', 'case_publish', '{"id":"%s"}')$$, :'sal', :'cs'), '%administrators%');
select test.eq('nothing public yet', app.site_public() -> 'case_studies', '[]'::jsonb);
select pg_temp.door(:'adm', 'admin_do', 'case_publish', jsonb_build_object('id', :'cs'));
select app.case_public('a-community-built-before-the-launch') as pub \gset
select test.ok('published: no name, and an anonymous client''s source link stays private', :'pub'::jsonb ->> 'title' = 'A community built before the launch' and :'pub'::jsonb -> 'name' = 'null'::jsonb and :'pub' not like '%Orbit%' and :'pub'::jsonb -> 'results' -> 0 ->> 'value' = '1240' and :'pub'::jsonb -> 'results' -> 0 -> 'source_url' = 'null'::jsonb);
select test.ok('the site lists it once', jsonb_array_length(app.site_public() -> 'case_studies') = 1 and exists (select 1 from app.seo_paths() p where p::text like '%/case-studies/a-community%'));
select test.throws('published text cannot change', format($$update app.case_study set work = 'Something the client never read at all, written later.' where id = %L$$, :'cs'), '%has not approved%');
-- a corrected figure is new text: off the site until the client approves again
select pg_temp.door(:'del', 'staff_do', 'report_save', jsonb_set(:'fix', '{figures,0,value}', '"1230"') || '{"note":"Bots were removed."}');
select test.ok('a corrected figure takes it off the site and asks for a new approval', app.case_public('a-community-built-before-the-launch') is null and (select status from app.case_study where id = :'cs') = 'draft' and exists (select 1 from app.todo where subject = 'case_study:' || :'p1' and done_at is null));
select test.eq('reports switched off: the correction is in the account, with no third email', (select count(*) || ':' || (select count(*) from app.email_job where code = 'report_ready' and to_address = 'rc.01@example.test') from app.notice where code = 'report_ready' and project_id = :'p1'), '3:2');
select test.throws('a figure in a case study cannot be dropped', format($$select pg_temp.door(%L, 'staff_do', 'report_save', %L)$$, :'del', jsonb_set(:'fix', '{figures}', (:'fix'::jsonb -> 'figures') - 0) || '{"note":"Dropped one."}'), '%used in the case study%');
select pg_temp.door(:'sal', 'staff_do', 'case_send', jsonb_build_object('id', :'cs'));
select app.case_answer(:'ch', app.case_view(:'ch') || '{"do":"approve","show_name":true,"public_name":"Orbit Labs"}', 'k2');
select pg_temp.door(:'adm', 'admin_do', 'case_publish', jsonb_build_object('id', :'cs'));
select test.ok('named, at the same address, with the source', app.case_public('a-community-built-before-the-launch') ->> 'name' = 'Orbit Labs' and app.case_public('a-community-built-before-the-launch') -> 'results' -> 0 ->> 'source_url' = 'https://example.test/dashboard');
select app.case_answer(:'ch', '{"do":"withdraw"}', 'k2');
select test.ok('the client withdraws it: gone at once', app.case_public('a-community-built-before-the-launch') is null and app.site_public() -> 'case_studies' = '[]'::jsonb and (select status from app.case_study where id = :'cs') = 'withdrawn');

-- reviews: nothing under the minimum; names only as allowed
create function pg_temp.review(p_key text, p_name boolean, p_company boolean) returns void language plpgsql as $$
declare v uuid := pg_temp.pj(p_key, 'delivered', null, 'Firm ' || p_key);
begin insert into app.review (project_id, client_id, status, rating, body, show_name, show_company, received_at, token_sha256) values (v, test.id('rcc' || p_key), 'published', 4, 'Good work ' || p_key, p_name, p_company, now(), md5(p_key) || md5(p_key)); end $$;
update app.review set status = 'hidden' where status = 'published';
select pg_temp.review('11', true, false); select pg_temp.review('12', false, true);
select test.eq('two published reviews are not shown', app.site_public() -> 'reviews', 'null'::jsonb);
select pg_temp.review('13', false, false);
select test.eq('three are, each with only what was allowed', (select string_agg(coalesce(x ->> 'name', 'none'), '|' order by x ->> 'body') from jsonb_array_elements(app.site_public() -> 'reviews' -> 'rows') x), 'Cleo|Firm 12|none');

-- the account and the statement
select test.ok('the statement is the client''s own', app.client_statement(:'c1') ->> 'client_email' = 'rc.01@example.test' and app.client_statement(gen_random_uuid()) is null);
select test.ok('a link token never sits in the updates list', app.client_home(:'c1') -> 'updates' #>> '{}' not like '%case_token%');

-- the pay page: exact amounts, and the amount already sent for comes first
select test.eq('18 decimals print exactly', app.units_text(1000000000000000001, 18), '1.000000000000000001');
select test.eq('6 decimals', app.units_text(4000120000, 6), '4000.12');
select test.eq('8 decimals, small', app.units_text(1, 8), '0.00000001');
select test.eq('a whole number', app.units_text(5000000, 6), '5');
insert into app.invoice (id, number, project_id, client_id, kind, label, currency, subtotal_cents, total_cents, status, due_on) values (test.id('rcinv'), 'TR-6101-9', :'p1', :'c1', 'other', 'Extra', 'usd', 10000, 10000, 'open', (now() at time zone 'America/Toronto')::date);
select app.crypto_pay_begin(jsonb_build_object('invoice_id', test.id('rcinv'), 'client_id', :'c1', 'token_sha256', repeat('7', 64)));
insert into app.crypto_wallet (chain, address, label) values ('ethereum', '0x52908400098527886E0F7030069857D2E4169EE7', 'rc') on conflict do nothing;
select id as wal from app.crypto_wallet where chain = 'ethereum' and active \gset
select app.crypto_quote_make(repeat('7', 64), jsonb_build_object('asset_code', 'usdc-ethereum', 'wallet_id', :'wal', 'rate', '1', 'rate_source', 'peg', 'base_units', '100000000')) ->> 'id' as qa \gset
select app.crypto_quote_make(repeat('7', 64), jsonb_build_object('asset_code', 'usdt-ethereum', 'wallet_id', :'wal', 'rate', '1', 'rate_source', 'peg', 'base_units', '100000000')) ->> 'id' as qb \gset
select test.eq('the page shows the newest amount', app.crypto_pay_view(repeat('7', 64)) -> 'quote' ->> 'asset_code', 'usdt-ethereum');
select app.crypto_transfers_save(jsonb_build_object('transfers', jsonb_build_array(jsonb_build_object('asset_code', 'usdc-ethereum', 'tx_hash', '0x' || md5('rc1') || md5('rc2'), 'to', '0x52908400098527886E0F7030069857D2E4169EE7', 'units', (select (amount_units / 2)::bigint::text from app.crypto_quote where id = :'qa'), 'confirmations', 0))));
select test.eq('money on its way for the first coin: the page shows that, and does not ask again', app.crypto_pay_view(repeat('7', 64)) -> 'quote' ->> 'status', 'seen');
select test.throws('help needs a hash or a word', format($$select app.crypto_help(%L, '{}', 'k3')$$, repeat('7', 64)), '%Paste the transaction hash%');
select app.crypto_help(repeat('7', 64), jsonb_build_object('tx_hash', '0x' || repeat('ab', 32), 'note', 'Sent on the wrong network'), 'k3');
select test.ok('the report reaches the project and Finance, and credits nothing', exists (select 1 from app.project_message where project_id = :'p1' and author = 'client' and body like '%Sent on the wrong network%') and exists (select 1 from app.todo where subject = 'payment_help:' || test.id('rcinv') and role = 'finance') and (select paid_cents from app.invoice where id = test.id('rcinv')) = 0);

select test.ok('the new tables are closed to every role', not exists (select 1 from unnest(array['project_report', 'report_figure', 'report_correction', 'case_study', 'case_study_result']) t, unnest(array['anon', 'authenticated', 'service_role']) r where has_table_privilege(r, 'app.' || t, 'select') or has_table_privilege(r, 'app.' || t, 'insert')));
