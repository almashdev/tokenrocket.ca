-- 0163: view as, email from the record, correct a step, files on a project, join two accounts.
select test.suite('view as');
insert into app.staff (id, email, name, role, owner, active) values
  (test.id('cs-admin'), 'cs-admin@example.test', 'Ari Admin', 'admin', false, true), (test.id('cs-admin2'), 'cs-admin2@example.test', 'Ada Admin', 'admin', false, true),
  (test.id('cs-sales'), 'cs-sales@example.test', 'Sol Sales', 'sales', false, true), (test.id('cs-sales2'), 'cs-sales2@example.test', 'Sky Sales', 'sales', false, true),
  (test.id('cs-del'), 'cs-del@example.test', 'Dee Delivery', 'delivery', false, true), (test.id('cs-del2'), 'cs-del2@example.test', 'Dov Delivery', 'delivery', false, true),
  (test.id('cs-fin'), 'cs-fin@example.test', 'Fay Finance', 'finance', false, true) on conflict (id) do nothing;
-- one project in one call: a lead, an enquiry, a signed proposal, the project and its deposit
create function pg_temp.pj(k text, p_client uuid, p_status text, p_paid boolean default true) returns uuid language plpgsql as $$
declare v_lead uuid := test.id(k || '-lead'); v_e uuid := test.id(k || '-e'); v_num text := 'TR-' || (880000 + (select count(*) from app.project));
begin
  insert into app.lead (id, form, name, email, project_name, status) select v_lead, 'contact', c.name, c.email, k, 'won' from app.client c where c.id = p_client;
  insert into app.enquiry (id, number, lead_id, project_name, token_hash) values (v_e, v_num, v_lead, k, encode(sha256(k::bytea), 'hex'));
  insert into app.proposal (id, enquiry_id, client_id, deposit_pct, status, subtotal_cents, total_cents, link_token, token_sha256) values (test.id(k || '-pr'), v_e, p_client, 50, 'accepted', 100000, 100000, 'secret-link-of-' || k, encode(sha256(('t' || k)::bytea), 'hex'));
  insert into app.project (id, number, proposal_id, enquiry_id, client_id, status, project_name, currency, sales_id, delivery_id, signed_at)
    values (test.id(k), v_num, test.id(k || '-pr'), v_e, p_client, p_status, k, 'usd', test.id('cs-sales'), test.id('cs-del'), case when p_status <> 'accepted' then now() end);
  insert into app.invoice (id, number, project_id, client_id, kind, label, currency, subtotal_cents, total_cents, paid_cents, status, paid_at, due_on)
    values (test.id(k || '-inv'), v_num || '-1', test.id(k), p_client, 'deposit', 'Deposit', 'usd', 50000, 50000, case when p_paid then 50000 else 0 end, case when p_paid then 'paid' else 'open' end, case when p_paid then now() end, current_date + 5);
  return test.id(k);
end $$;
create function pg_temp.d(p_who text, p_call text, p_name text, p jsonb default '{}') returns jsonb language sql as $$ select app.door(test.id('cs-' || p_who), 'aal2', p_call, p_name, p) $$;
insert into app.client (id, email, name, company, country, activated_at, terms_version) values (test.id('cs-c'), 'view@example.test', 'Vera View', 'View Co', 'CA', now(), app.setting_text('billing.terms_version'));
insert into app.client (id, email, name, activated_at) values (test.id('cs-staffc'), 'cs-sales@example.test', 'Sol Sales', now());
insert into app.client (id, email, name) values (test.id('cs-new'), 'notyet@example.test', 'Not Yet');
select pg_temp.pj('cs-pj', test.id('cs-c'), 'live', false);
insert into app.milestone (id, project_id, title, status) values (test.id('cs-ms'), test.id('cs-pj'), 'Landing page', 'review');
insert into app.scope_change (id, project_id, asked_by, body, status, amount_cents) values (test.id('cs-sc'), test.id('cs-pj'), 'staff', 'One more page', 'quoted', 1000);
insert into app.case_study (project_id, title, status, link_token, token_sha256) values (test.id('cs-pj'), 'A case', 'sent', 'secret-case', repeat('9', 64));
insert into app.investor (id, name, email) values (test.id('cs-inv'), 'Ivy Investor', 'ivy@example.test');
select app.client_session_start(test.id('cs-c')) as sid \gset

-- who may start it
select test.throws(r || ' cannot view as a client', format($$select app.door(%L, 'aal2', 'admin_do', 'view_as_start', %L)$$, test.id('cs-' || r), jsonb_build_object('id', test.id('cs-c'))), '%administrators%') from unnest(array['sales', 'del', 'fin']) r;
select test.throws('a staff member is not an account to view', format($$select app.door(%L, 'aal2', 'admin_do', 'view_as_start', %L)$$, test.id('cs-admin'), jsonb_build_object('id', test.id('cs-sales'))), '%no open account%');
select test.throws('nor is there a kind for staff', format($$select app.door(%L, 'aal2', 'admin_do', 'view_as_start', %L)$$, test.id('cs-admin'), jsonb_build_object('id', test.id('cs-sales'), 'kind', 'staff')), '%client or an investor%');
select test.throws('the own client account of a colleague is theirs', format($$select app.door(%L, 'aal2', 'admin_do', 'view_as_start', %L)$$, test.id('cs-admin'), jsonb_build_object('id', test.id('cs-staffc'))), '%colleague%');
select test.throws('an account nobody opened yet cannot be viewed', format($$select app.door(%L, 'aal2', 'admin_do', 'view_as_start', %L)$$, test.id('cs-admin'), jsonb_build_object('id', test.id('cs-new'))), '%no open account%');
select pg_temp.d('admin', 'admin_do', 'view_as_start', jsonb_build_object('id', test.id('cs-c'))) ->> 'id' as v \gset
select test.eq('it is in the log with who, whose and until when', (select count(*) from app.audit_log where action = 'view_as_start' and actor = test.id('cs-admin')::text and subject = test.id('cs-c')::text and detail ->> 'until' is not null), 1::bigint);
select test.ok('it lasts 30 minutes', (select expires_at - created_at = interval '30 minutes' from app.view_as where id = :'v'));
select test.throws('and cannot be made longer', format($$update app.view_as set expires_at = now() + interval '2 hours' where id = %L$$, :'v'));

-- what it reads is what the client reads
create function pg_temp.v(p_view uuid, p_name text, p jsonb default '{}', p_who text default 'admin') returns jsonb language sql as $$ select app.view_as_read(p_view, test.id('cs-' || p_who), p_name, p) $$;
select test.eq('the start page is the client''s own', pg_temp.v(:'v', 'home'), app._view_hide(app.client_home(test.id('cs-c'))));
select test.eq('so is a project', pg_temp.v(:'v', 'project', jsonb_build_object('id', test.id('cs-pj'))), app._view_hide(app.client_project(test.id('cs-c'), test.id('cs-pj'))));
select test.ok('the other pages open', pg_temp.v(:'v', n, jsonb_build_object('id', test.id('cs-pj'))) is not null) from unnest(array['who', 'me', 'checks', 'reports', 'notify', 'delete_state', 'statement', 'referral']) n;
select test.eq('an invoice is read', pg_temp.v(:'v', 'invoice', jsonb_build_object('id', test.id('cs-pj-inv'))) ->> 'number', (select number from app.invoice where id = test.id('cs-pj-inv')));
select test.ok('no private link leaves the database', (pg_temp.v(:'v', 'home')::text || pg_temp.v(:'v', 'project', jsonb_build_object('id', test.id('cs-pj')))::text) !~ 'secret-');
select test.eq('the server gets the id of the view, never the account''s', pg_temp.v(:'v', 'me') ->> 'id', :'v');
select test.ok('and it is nowhere in the page', pg_temp.v(:'v', 'home')::text || pg_temp.v(:'v', 'me')::text || pg_temp.v(:'v', 'project', jsonb_build_object('id', test.id('cs-pj')))::text !~ test.id('cs-c')::text);
select test.ok('looking makes no referral link for the client', not exists (select 1 from app.referral_partner where client_id = test.id('cs-c')));
select test.eq('another person''s project is not found in it', pg_temp.v(:'v', 'project', jsonb_build_object('id', gen_random_uuid())), null::jsonb);
select test.throws('another Admin cannot use it', format($$select app.view_as_read(%L, %L, 'home')$$, :'v', test.id('cs-admin2')), '%has ended%');
select test.throws('nor Sales with its id', format($$select app.view_as_read(%L, %L, 'home')$$, :'v', test.id('cs-sales')), '%has ended%');

-- every write is refused: by name in the view, and with the id the server holds
select test.throws('there is no write in a view: ' || n, format($$select app.view_as_read(%L, %L, %L, '{}')$$, :'v', test.id('cs-admin'), n), '%Nothing can be changed%')
  from unnest(array['client_post', 'post', 'notify_set', 'pay', 'delete_begin', 'terms', 'session_start', 'push', 'notices_read', 'sign_out', 'investor_library']) n;
select test.throws('a client cannot ' || k || ' in a view', format('select app.client_post(%L, %L)', :'v', jsonb_build_object('kind', k, 'project_id', test.id('cs-pj'), 'id', case k when 'milestone_answer' then test.id('cs-ms') else test.id('cs-sc') end, 'body', 'Hello there', 'approve', true, 'accept', true, 'amount_cents', 1000)), '%Nothing can be changed%')
  from unnest(array['message', 'change', 'change_answer', 'milestone_answer', 'terms', 'profile', 'delete']) k;
select test.throws('no choice of notifications', format($$select app.client_notify_set(%L, '{"email_topics":""}')$$, :'v'), '%Nothing can be changed%');
select test.throws('no payment link', format('select app.crypto_pay_begin(%L)', jsonb_build_object('invoice_id', test.id('cs-pj-inv'), 'client_id', :'v', 'token_sha256', repeat('a', 64))), '%Nothing can be changed%');
select test.throws('no delete of the account', format($$select app.client_delete_begin(%L, 'DELETE', 'tokentokentokentokentoken61', %L)$$, :'v', repeat('a', 64)), '%Nothing can be changed%');
select test.throws('no sign-in', format('select app.client_session_start(%L)', :'v'), '%Nothing can be changed%');
select test.throws('no sign-out everywhere', format('select app.client_session_end_all(%L)', :'v'), '%Nothing can be changed%');
select test.throws('no phone added', format($$select app.client_native_push_put(%L, 'push-token-of-an-admin-000001', 'ios')$$, :'v'), '%Nothing can be changed%');
select test.throws('no phone removed', format('select app.client_native_push_remove(%L, null)', :'v'), '%Nothing can be changed%');
select test.throws('no file added', format('select app.client_file_add(%L, %L, %L)', :'v', test.id('cs-pj'), '{"type":"image/png","bytes":10}'), '%Nothing can be changed%');
select test.throws('no referral link made', format('select app.client_referral(%L)', :'v'), '%Nothing can be changed%');
-- a new function with a client's id must be thought of here: it reads (view_as_read names it) or it is tried above
select test.eq('every callable function that takes a client is a read of the view or refused above', (select string_agg(p.proname, ',' order by p.proname) from pg_proc p where p.pronamespace = 'app'::regnamespace and has_function_privilege('service_role', p.oid, 'execute') and 'p_client' = any (p.proargnames)),
  'client_checks,client_delete_begin,client_delete_state,client_document,client_file,client_file_add,client_glance,client_home,client_me,client_native_push_put,client_native_push_remove,client_notify_get,client_notify_set,client_post,client_project,client_referral,client_reports,client_session_end_all,client_session_start,client_statement,invoice_doc');
select test.eq('nothing changed', (select m.status || s.status || (select count(*) from app.project_message where project_id = test.id('cs-pj')) || (select count(*) from app.pay_link where client_id = test.id('cs-c')) from app.milestone m, app.scope_change s where m.id = test.id('cs-ms') and s.id = test.id('cs-sc')), 'reviewquoted00');
select test.eq('the client''s own session is as it was, and the only one', (select count(*) || '/' || count(*) filter (where ended_at is null and last_seen_at = created_at) from app.client_session where client_id = test.id('cs-c')), '1/1');
select test.ok('the last sign-in did not move', (select last_sign_in_at is null from app.client where id = test.id('cs-c')));

-- the end: by hand, by a second view, by the clock, by the role
select test.throws('a view that ran out reads nothing', format($f$do $d$ begin update app.view_as set created_at = now() - interval '31 minutes', expires_at = now() - interval '1 minute' where id = %1$L; perform app.view_as_read(%1$L, %2$L, 'home'); end $d$ $f$, :'v', test.id('cs-admin')), '%has ended%');
select test.throws('nor does one of an Admin who became Sales', format($f$do $d$ begin update app.staff set role = 'sales' where id = %2$L; perform app.view_as_read(%1$L, %2$L, 'home'); end $d$ $f$, :'v', test.id('cs-admin')), '%has ended%');
select test.throws('nor does one of a suspended Admin', format($f$do $d$ begin update app.staff set active = false where id = %2$L; perform app.view_as_read(%1$L, %2$L, 'home'); end $d$ $f$, :'v', test.id('cs-admin')), '%has ended%');
select pg_temp.d('admin2', 'admin_do', 'view_as_end', jsonb_build_object('id', :'v'));
select test.ok('only the person who started it ends it', (select ended_at is null from app.view_as where id = :'v'));
select pg_temp.d('admin', 'admin_do', 'view_as_start', jsonb_build_object('id', test.id('cs-inv'), 'kind', 'investor')) ->> 'id' as vi \gset
select test.throws('a new view ends the one before', format($$select app.view_as_read(%L, %L, 'home')$$, :'v', test.id('cs-admin')), '%has ended%');

-- an investor, by the same way
insert into app.investor_notice (investor_id, item_id, version, title) select test.id('cs-inv'), i.id, 1, 'A document' from app.investor_library_item i limit 1;
select test.eq('the investor''s page opens', pg_temp.v(:'vi', 'investor_me') ->> 'name', 'Ivy Investor');
select test.eq('and the library', pg_temp.v(:'vi', 'investor_library'), app.investor_library_json(false));
select test.throws('an investor view reads no client page', format($$select app.view_as_read(%L, %L, 'home')$$, :'vi', test.id('cs-admin')), '%Nothing can be changed%');
select test.throws('and marks nothing as read', format($$select app.view_as_read(%L, %L, 'notices_read')$$, :'vi', test.id('cs-admin')), '%Nothing can be changed%');
select test.throws('the id of the view is no investor session', format($$select app.investor('notices_read', %L)$$, jsonb_build_object('session', :'vi')), '%Sign in%');
select test.ok('nothing of the investor moved', (select last_seen_at is null from app.investor where id = test.id('cs-inv')) and not exists (select 1 from app.investor_session where investor_id = test.id('cs-inv')) and not exists (select 1 from app.investor_notice where investor_id = test.id('cs-inv') and read_at is not null));
select pg_temp.d('admin', 'admin_do', 'view_as_end', jsonb_build_object('id', :'vi'));
select test.throws('Stop ends it', format($$select app.view_as_read(%L, %L, 'investor_me')$$, :'vi', test.id('cs-admin')), '%has ended%');
select test.eq('and is in the log', (select count(*) from app.audit_log where action = 'view_as_end' and actor = test.id('cs-admin')::text), 1::bigint);

-- ---------------------------------------------------------------- 2. an email from the project or the client page
select test.suite('client email');
insert into app.client (id, email, name, company, activated_at) values (test.id('cs-cem'), 'cleo@example.test', 'Cleo Client', 'Cleo Co', now());
select pg_temp.pj('cs-em', test.id('cs-cem'), 'live');
create function pg_temp.mail(k text, who text, subj text default 'The plan') returns jsonb language sql as $$ select pg_temp.d(who, 'staff_do', 'client_email', jsonb_build_object('id', test.id(k), 'subject', subj, 'body', 'Here is the plan for next week.', 'html', '<p>x</p>', 'text', 'x')) $$;
select test.throws('Finance does not write to a client here', $$select pg_temp.mail('cs-cem', 'fin')$$, '%seller or the delivery lead%');
select test.throws('nor Sales of another client', $$select pg_temp.mail('cs-cem', 'sales2')$$, '%seller or the delivery lead%');
select test.throws('nor Delivery of another project', $$select pg_temp.mail('cs-cem', 'del2')$$, '%seller or the delivery lead%');
select test.throws('a client that does not exist', $$select pg_temp.d('admin', 'staff_do', 'client_email', jsonb_build_object('id', gen_random_uuid(), 'subject', 'Hi', 'body', 'Hello', 'html', 'x', 'text', 'x'))$$, '%not found%');
select test.throws('an empty message', $$select pg_temp.d('sales', 'staff_do', 'client_email', jsonb_build_object('id', test.id('cs-cem'), 'subject', 'Hi', 'body', '', 'html', 'x', 'text', 'x'))$$, '%2 to 20,000%');
select test.eq('the delivery lead writes', pg_temp.mail('cs-cem', 'del') ->> 'ok', 'true');
select test.eq('the same email twice is one', pg_temp.mail('cs-cem', 'del') ->> 'again', 'true');
select test.eq('the seller writes', pg_temp.mail('cs-cem', 'sales', 'The price') ->> 'ok', 'true');
select test.eq('an Admin writes to any client', pg_temp.mail('cs-c', 'admin') ->> 'ok', 'true');
select test.ok('it is in the client''s one conversation', pg_temp.d('admin', 'staff_read', 'inbox', jsonb_build_object('what', 'history', 'person', test.id('cs-cem')))::text like '%Here is the plan for next week.%');
select test.eq('and in the log', (select count(*) from app.audit_log where action = 'inbox.email' and subject = test.id('cs-cem')::text), 2::bigint);
select test.ok('the project page offers the box to its own people only', (pg_temp.d('del', 'staff_read', 'project', jsonb_build_object('id', test.id('cs-em'))) ->> 'may_email')::boolean
  and not (pg_temp.d('del2', 'staff_read', 'project', jsonb_build_object('id', test.id('cs-em'))) ->> 'may_email')::boolean and not (pg_temp.d('fin', 'staff_read', 'project', jsonb_build_object('id', test.id('cs-em'))) ->> 'may_email')::boolean);
-- the answer
update app.notification_outbox o set message_id = 'cs-message-number-0001', status = 'sent' from app.lead_email_sent x where x.outbox_id = o.id and x.staff_id = test.id('cs-del') and x.lead_id = 'inbox:' || test.id('cs-cem');
create function pg_temp.back(id text, words text, more jsonb default '{}') returns text language sql as $$ select app.inbox_mail_in(jsonb_build_object('message_id', id, 'from', (select email from app.client where id = test.id('cs-cem')), 'from_name', 'Cleo Client', 'to', 'hello@example.test', 'subject', 'Re: The plan', 'body', words, 'words', words, 'at', now(), 'proven', true, 'in_reply_to', '<cs-message-number-0001@example.test>') || more) $$;
create function pg_temp.open_answers() returns text language sql as $$ select string_agg(assignee_id::text || title || url, ',') from app.todo where kind = 'mail_answer' and done_at is null $$;
select pg_temp.back('<cs-auto@example.test>', 'I am away until Monday.', '{"automated":true}');
select test.eq('an automatic answer opens nothing', pg_temp.open_answers(), null);
select pg_temp.back('<cs-re1@example.test>', 'Can we move the call to Friday?');
select test.eq('an answer opens a To do for the person who wrote, and only them', pg_temp.open_answers(), test.id('cs-del') || 'Cleo Client, Cleo Co answered your email/staff/inbox?c=' || test.id('cs-cem'));
select pg_temp.back('<cs-re2@example.test>', 'Or would Thursday work better?');
select test.eq('two answers are one To do', (select count(*) from app.todo where kind = 'mail_answer' and done_at is null), 1::bigint);
select pg_temp.mail('cs-cem', 'sales', 'Friday is fine');
select test.eq('a colleague who answers closes it', pg_temp.open_answers(), null);
select pg_temp.back('<cs-re3@example.test>', 'And who is on the call from your side?');
select pg_temp.d('del', 'staff_do', 'inbox_do', jsonb_build_object('do', 'done', 'c', test.id('cs-cem')));
select test.eq('so does No answer needed', pg_temp.open_answers(), null);

-- ---------------------------------------------------------------- 3. a step put right
select test.suite('step fix');
insert into app.client (id, email, name, company, activated_at) values (test.id('cs-cf'), 'fix@example.test', 'Fay Fix', 'Fix Co', now());
select pg_temp.pj('cs-fx', test.id('cs-cf'), 'live');
update app.project set started_at = now() - interval '10 days', signed_at = now() - interval '20 days' where id = test.id('cs-fx');
insert into app.milestone (id, project_id, title, status, needs_approval, done_at, sort) values (test.id('cs-fx1'), test.id('cs-fx'), 'Strategy', 'open', false, null, 1), (test.id('cs-fx2'), test.id('cs-fx'), 'Brief', 'open', true, null, 2);
create function pg_temp.fx(who text, do_ text, step text default 'project', more jsonb default '{}', k text default 'cs-fx') returns jsonb language plpgsql as $$
begin return pg_temp.d(who, 'staff_do', 'step_fix', jsonb_build_object('id', test.id(k), 'step', step, 'do', do_, 'reason', 'Marked on the wrong project',
  'sent', (select jsonb_array_length(app._step_sent(j, m)) from app.project j left join app.milestone m on m.id::text = step where j.id = test.id(k))) || more); end $$;
create function pg_temp.mails() returns bigint language sql as $$ select count(*) from app.email_job where to_address = 'fix@example.test' $$;
create function pg_temp.opts(who text, step text default 'project', k text default 'cs-fx') returns text language sql as $$ select string_agg(x ->> 'key', ',' order by x ->> 'key') from jsonb_array_elements(pg_temp.d(who, 'staff_read', 'step_fix', jsonb_build_object('id', test.id(k), 'step', step)) -> 'options') x $$;
select pg_temp.d('del', 'staff_do', 'milestone_deliver', jsonb_build_object('id', test.id('cs-fx1'), 'note', 'The plan'));
select pg_temp.d('del', 'staff_do', 'milestone_deliver', jsonb_build_object('id', test.id('cs-fx2'), 'note', 'The brief'));
select test.eq('the page says what the client was sent about it', pg_temp.d('del', 'staff_read', 'step_fix', jsonb_build_object('id', test.id('cs-fx'), 'step', test.id('cs-fx1'))) -> 'sent' -> 0 ->> 'code', 'milestone_done');
select test.eq('and that it was emailed', pg_temp.d('del', 'staff_read', 'step_fix', jsonb_build_object('id', test.id('cs-fx'), 'step', test.id('cs-fx1'))) #>> '{sent,0,emailed}', 'true');
select pg_temp.mails() as n \gset
select test.throws('Sales does not put a step right', $$select pg_temp.fx('sales', 'ms_undo', test.id('cs-fx1')::text)$$, '%');
select test.throws('Finance does not undo a milestone', $$select pg_temp.fx('fin', 'ms_undo', test.id('cs-fx1')::text)$$, '%not by you%');
select test.throws('no reason, no change', $$select pg_temp.fx('del', 'ms_undo', test.id('cs-fx1')::text, '{"reason":" no "}')$$, '%Write why%');
select test.throws('something was sent meanwhile', $$select pg_temp.fx('del', 'ms_undo', test.id('cs-fx1')::text, '{"sent":0}')$$, '%since you opened the page%');
select test.throws('told, but with no words for the client', $$select pg_temp.fx('del', 'ms_undo', test.id('cs-fx1')::text, '{"tell":true}')$$, '%what the client reads%');
select test.throws('a day in the future', format($$select pg_temp.fx('del', 'ms_date', test.id('cs-fx1')::text, '{"day":"%s"}')$$, current_date + 3), '%Pick a day%');
select test.throws('a day before the signature', format($$select pg_temp.fx('del', 'ms_date', test.id('cs-fx1')::text, '{"day":"%s"}')$$, current_date - 40), '%Pick a day%');
select test.throws('no day', $$select pg_temp.fx('del', 'ms_date', test.id('cs-fx1')::text)$$, '%Pick a day%');
select test.throws('a milestone of another project', $$select pg_temp.d('del', 'staff_do', 'step_fix', jsonb_build_object('id', test.id('cs-fx'), 'step', test.id('cs-ms'), 'do', 'ms_undo', 'reason', 'Marked wrongly', 'sent', 0))$$, '%not found%');
select test.throws('only an Admin answers for the client', $$select pg_temp.fx('del', 'ms_done', test.id('cs-fx2')::text)$$, '%not by you%');
select pg_temp.fx('del', 'ms_date', test.id('cs-fx1')::text, jsonb_build_object('day', current_date - 4));
select test.eq('the milestone has its real day', (select (done_at at time zone 'America/Toronto')::date from app.milestone where id = test.id('cs-fx1')), current_date - 4);
select pg_temp.fx('del', 'ms_undo', test.id('cs-fx1')::text);
select test.eq('the milestone is open again', (select status || coalesce(done_at::text, '') from app.milestone where id = test.id('cs-fx1')), 'open');
select pg_temp.fx('admin', 'ms_done', test.id('cs-fx2')::text);
select test.eq('an Admin answered for the client', (select status from app.milestone where id = test.id('cs-fx2')), 'done');
select test.throws('the start is not undone under a finished milestone', $$select pg_temp.fx('del', 'start_undo')$$, '%cannot be changed%');
select pg_temp.fx('del', 'start_date', 'project', jsonb_build_object('day', current_date - 12));
select test.throws('Delivery does not pass an open milestone', $$select pg_temp.fx('del', 'deliver_anyway')$$, '%not by you%');
select pg_temp.fx('admin', 'deliver_anyway');
select test.eq('delivered by an Admin, with its balance invoice', (select j.status || (select count(*) from app.invoice where project_id = j.id and kind = 'balance') from app.project j where id = test.id('cs-fx')), 'delivered1');
select test.throws('a finished milestone of a delivered project waits for the project', $$select pg_temp.fx('del', 'ms_undo', test.id('cs-fx2')::text)$$, '%cannot be changed%');
select test.throws('back to live needs its reason on the old way too', $$select pg_temp.d('del', 'staff_do', 'project_status', jsonb_build_object('id', test.id('cs-fx'), 'status', 'live'))$$, '%Write why%');
select pg_temp.fx('del', 'deliver_date', 'project', jsonb_build_object('day', current_date - 1));
select pg_temp.fx('del', 'deliver_undo');
select test.eq('live again, and the invoice stays', (select j.status || coalesce(j.delivered_at::text, '') || (select count(*) from app.invoice where project_id = j.id and kind = 'balance' and status = 'open') from app.project j where id = test.id('cs-fx')), 'live1');
select test.eq('nobody was emailed by any of it', pg_temp.mails(), :n::bigint);
select pg_temp.fx('del', 'ms_undo', test.id('cs-fx2')::text, '{"tell":true,"say":"We marked the brief done too early."}');
select test.eq('ticked, the client is told in those words', (select data ->> 'say' from app.email_job where to_address = 'fix@example.test' and code = 'project_step_corrected'), 'We marked the brief done too early.');
select pg_temp.fx('del', 'start_undo');
select test.eq('the work has not started', (select status || coalesce(started_at::text, '') from app.project where id = test.id('cs-fx')), 'deposit_paid');
select test.throws('a paid deposit is not undone here', $$select pg_temp.fx('admin', 'start_undo')$$, '%Money goes back with a refund%');
select test.eq('nor offered', pg_temp.opts('admin'), null);
select test.eq('each has who, what, when and why in the log', (select count(*) from app.audit_log where action = 'step_fix' and subject = 'project:' || test.id('cs-fx') and detail ->> 'reason' = 'Marked on the wrong project'), 9::bigint);
select test.ok('and on the project', jsonb_array_length(pg_temp.d('fin', 'staff_read', 'project', jsonb_build_object('id', test.id('cs-fx'))) -> 'fixes') = 9);
select test.ok('no status slips by without the fix', coalesce(current_setting('app.step_fix', true), '') = '' and coalesce(current_setting('app.quiet', true), '') = '');
select test.throws('a project still skips no step', format('update app.project set status = ''closed'' where id = %L', test.id('cs-fx')), '%cannot go from%');
-- closed, and the unpaid deposit
select pg_temp.pj('cs-fc', test.id('cs-cf'), 'closed');
update app.project set closed_at = now(), delivered_at = now() - interval '5 days', started_at = now() - interval '9 days', signed_at = now() - interval '12 days' where id = test.id('cs-fc');
select test.eq('Delivery does not open a closed project', pg_temp.opts('del', 'project', 'cs-fc'), null);
select pg_temp.fx('fin', 'close_date', 'project', jsonb_build_object('day', current_date - 2), 'cs-fc');
select pg_temp.fx('fin', 'close_undo', 'project', '{}', 'cs-fc');
select test.eq('Finance opens it again', (select status || coalesce(closed_at::text, '') from app.project where id = test.id('cs-fc')), 'delivered');
select pg_temp.pj('cs-fs', test.id('cs-cf'), 'signed', false);
select test.throws('Delivery waits for the deposit', $$select pg_temp.fx('del', 'start_anyway', 'project', '{}', 'cs-fs')$$, '%not by you%');
select pg_temp.fx('admin', 'start_anyway', 'project', '{}', 'cs-fs');
select test.eq('an Admin starts before the deposit, which stays open', (select j.status || i.status from app.project j join app.invoice i on i.project_id = j.id where j.id = test.id('cs-fs')), 'liveopen');
select pg_temp.fx('admin', 'start_undo', 'project', '{}', 'cs-fs');
select test.eq('undone, it waits for the deposit again', (select status from app.project where id = test.id('cs-fs')), 'signed');
update app.project set status = 'cancelled', cancel_reason = 'Stopped' where id = test.id('cs-fs');
select test.throws('a cancelled project is not undone here', $$select pg_temp.fx('admin', 'close_undo', 'project', '{}', 'cs-fs')$$, '%not undone here%');

-- ---------------------------------------------------------------- files a client puts on their project
select test.suite('client files');
insert into app.client (id, email, name, activated_at) values (test.id('cs-fl'), 'files@example.test', 'Fia Files', now()), (test.id('cs-fl2'), 'other@example.test', 'Otto Other', now());
select pg_temp.pj('cs-f1', test.id('cs-fl'), 'live');
select pg_temp.pj('cs-f2', test.id('cs-fl2'), 'live');
create function pg_temp.add(k text, more jsonb default '{}', c text default 'cs-fl', pj text default 'cs-f1') returns jsonb language sql as $$
  select app.client_file_add(test.id(c), test.id(pj), jsonb_build_object('type', 'application/pdf', 'bytes', 1200, 'sha256', encode(sha256(k::bytea), 'hex'), 'storage_key', 'projects/' || test.id(pj) || '/' || k) || more) $$;
select pg_temp.add('one') ->> 'id' as f1 \gset
select test.eq('the same file again is the same file', pg_temp.add('one') ->> 'id', :'f1');
select test.eq('each person of the project has an alert that opens the file', (select string_agg(s.name, ',' order by s.name) from app.alert a join app.staff s on s.id = a.staff_id where a.code = 'client_file' and a.url = '/staff/projects/' || test.id('cs-f1') || '#file-' || :'f1' and s.id::text in (select test.id('cs-' || x)::text from unnest(array['admin', 'sales', 'sales2', 'del', 'del2', 'fin']) x)), 'Ari Admin,Dee Delivery,Sol Sales');
select pg_temp.add('two', '{"type":"image/png"}') ->> 'id' as f2 \gset
select test.eq('a second one joins the alert', (select string_agg(title, '/') from app.alert where code = 'client_file' and staff_id = test.id('cs-del') and url like '/staff/projects/' || test.id('cs-f1') || '#%'), '2 files on ' || (select number from app.project where id = test.id('cs-f1')));
select test.throws('a type that is not read from the list', $$select pg_temp.add('x', '{"type":"image/svg+xml"}')$$, '%Only a PDF, JPG or PNG%');
select test.throws('no type', $$select pg_temp.add('x', '{"type":null}')$$, '%Only a PDF, JPG or PNG%');
select test.throws('an empty file', $$select pg_temp.add('x', '{"bytes":0}')$$, '%empty%');
select test.throws('a file over 20 MB', $$select pg_temp.add('x', '{"bytes":20971521}')$$, '%over 20 MB%');
select test.throws('a project of somebody else', $$select pg_temp.add('x', '{}', 'cs-fl2', 'cs-f1')$$, '%not found%');
select test.throws('nobody', $$select app.client_file_add(gen_random_uuid(), test.id('cs-f1'), '{}')$$, '%Sign in again%');
select test.eq('the client opens it', app.client_file(test.id('cs-fl'), :'f1') ->> 'filename', (select number || '-file-1.pdf' from app.project where id = test.id('cs-f1')));
select test.eq('another client does not', app.client_file(test.id('cs-fl2'), :'f1'), null::jsonb);
select test.ok(x || ' of the project opens it', app.staff_file(test.id('cs-' || x), :'f1') is not null) from unnest(array['admin', 'sales', 'del']) x;
select test.eq(x || ' does not', app.staff_file(test.id('cs-' || x), :'f1'), null::jsonb) from unnest(array['sales2', 'del2', 'fin']) x;
select test.eq('the page lists them for its people', jsonb_array_length(pg_temp.d('del', 'staff_read', 'project', jsonb_build_object('id', test.id('cs-f1'))) -> 'files'), 2);
select test.eq('and not for Finance', pg_temp.d('fin', 'staff_read', 'project', jsonb_build_object('id', test.id('cs-f1'))) ->> 'files', null);
select test.eq('the client sees both, newest first', (select string_agg(x ->> 'type', ',') from jsonb_array_elements(app.client_project(test.id('cs-fl'), test.id('cs-f1')) -> 'files') x), 'image/png,application/pdf');
select pg_temp.d('admin', 'admin_do', 'view_as_start', jsonb_build_object('id', test.id('cs-fl'))) ->> 'id' as vf \gset
select test.eq('a view opens it as the client does', pg_temp.v(:'vf', 'file', jsonb_build_object('id', :'f1')) ->> 'content_type', 'application/pdf');
select pg_temp.d('admin', 'admin_do', 'view_as_end', jsonb_build_object('id', :'vf'));
insert into app.project_file (project_id, n, content_type, bytes, sha256, storage_key) select test.id('cs-f2'), g, 'image/png', 5, repeat('a', 64), 'projects/full/' || g from generate_series(1, 100) g;
select test.throws('a hundred files is the most', $$select pg_temp.add('x', '{}', 'cs-fl2', 'cs-f2')$$, '%100 files%');
update app.project_file set removed_at = now(), removed_why = 'retention' where project_id = test.id('cs-f2');
select app.rate_check('client_file:' || test.id('cs-fl'), 60, '1 hour') from generate_series(1, 60);
select test.throws('too many in an hour', $$select pg_temp.add('x')$$, '%a lot of files%');
-- how long they stay
create function pg_temp.due(k text default 'cs-f1') returns bigint language sql as $$ select count(*) from jsonb_array_elements(app.project_files_due()) x join app.project_file f on f.id = (x ->> 'id')::uuid and f.project_id = test.id(k) $$;
create function pg_temp.go_todo() returns bigint language sql as $$ select count(*) from app.todo where subject = 'files_go:' || test.id('cs-f1') and done_at is null $$;
select pg_temp.pj('cs-f3', test.id('cs-fl'), 'closed');
select test.throws('no file on a closed project', $$select pg_temp.add('x', '{}', 'cs-fl', 'cs-f3')$$, '%closed%');
set session_replication_role = replica;
update app.project set status = 'closed', closed_at = now() - interval '5 years' where id = test.id('cs-f1');
set session_replication_role = origin;
select test.eq('the clean-up is off at first', app.setting('files.retention_on'), 'false'::jsonb);
select test.eq('so nothing goes, however old', pg_temp.due() + pg_temp.go_todo(), 0::bigint);
select test.throws('Sales does not switch it on', $$select pg_temp.d('sales', 'admin_do', 'setting_set', '{"key":"files.retention_on","value":true}')$$, '%administrators%');
select test.throws('zero months is refused', $$select pg_temp.d('admin', 'admin_do', 'setting_set', '{"key":"files.retention_months","value":0}')$$, '%1 to 120%');
select pg_temp.d('admin', 'admin_do', 'setting_set', '{"key":"files.retention_on","value":true}');
select test.eq('switched on: a warning first, no file', pg_temp.due(), 0::bigint);
select test.eq('to the delivery lead, 14 days ahead', (select assignee_id::text || title from app.todo where subject = 'files_go:' || test.id('cs-f1') and done_at is null), test.id('cs-del') || 'The client''s files on ' || (select number from app.project where id = test.id('cs-f1')) || ' are deleted on ' || to_char((now() + interval '14 days') at time zone 'America/Toronto', 'FMMonth FMDD, YYYY'));
update app.project set files_warned_at = now() - interval '13 days' where id = test.id('cs-f1');
select test.eq('not on day 13', pg_temp.due(), 0::bigint);
update app.setting set value = 'false' where key = 'files.retention_on';
select test.eq('switched off: the warning goes', pg_temp.due() + pg_temp.go_todo(), 0::bigint);
update app.setting set value = 'true' where key = 'files.retention_on';
select pg_temp.due();
select test.ok('on again: 14 new days', (select files_warned_at > now() - interval '1 minute' from app.project where id = test.id('cs-f1')));
update app.project set files_warned_at = now() - interval '15 days' where id = test.id('cs-f1');
select test.eq('after that both go', pg_temp.due(), 2::bigint);
select test.eq('the app says which it deleted', app.project_files_gone(jsonb_build_array(jsonb_build_object('id', :'f1', 'storage_key', 'projects/' || test.id('cs-f1') || '/one'), jsonb_build_object('id', :'f2', 'storage_key', 'another key'))), 1);
select test.eq('a file that is gone opens for nobody', coalesce(app.client_file(test.id('cs-fl'), :'f1'), app.staff_file(test.id('cs-admin'), :'f1')), null::jsonb);
select test.eq('one is left, so the To do stays', pg_temp.go_todo(), 1::bigint);
select app.project_files_gone(app.project_files_due());
select test.eq('the last one ends it', pg_temp.due() + pg_temp.go_todo(), 0::bigint);
select test.eq('the client reads that they are deleted', app.client_project(test.id('cs-fl'), test.id('cs-f1')) #>> '{files_note,gone}', '2');
select test.eq('it is in the log', (select sum((detail ->> 'files')::int) from app.audit_log where action = 'client_files_deleted' and subject = 'project:' || test.id('cs-f1')), 2::bigint);
select test.ok('the rows stay', (select count(*) = 2 from app.project_file where project_id = test.id('cs-f1')));
select test.ok('no function of it names a document or an invoice', (select bool_and(prosrc !~ 'app\.(document|invoice)') from pg_proc where proname in ('project_files_due', 'project_files_gone')));
update app.setting set value = 'false' where key = 'files.retention_on';
-- an account that is deleted
insert into app.project_file (project_id, n, content_type, bytes, sha256, storage_key) values (test.id('cs-f3'), 1, 'image/png', 5, repeat('a', 64), 'projects/f3/1');
select app.client_delete_begin(test.id('cs-fl'), 'DELETE', repeat('t', 43), encode(sha256(convert_to(repeat('t', 43), 'UTF8')), 'hex'));
select app.client_delete_finish(encode(sha256(convert_to(repeat('t', 43), 'UTF8')), 'hex'));
select test.eq('a deleted account takes its files with it, with the clean-up off', pg_temp.due('cs-f3'), 1::bigint);
