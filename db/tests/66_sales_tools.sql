-- 0164: the preview of a proposal, discount codes and the value of a prize code, Sales collecting on their own projects,
-- a statement of work signed another way, and new leads offered to one person after another.
select test.suite('sales tools');
select test.mk_staff('stadm', 'admin') as adm \gset
select test.mk_staff('sts1', 'sales') as s1 \gset
select test.mk_staff('sts2', 'sales') as s2 \gset
select test.mk_staff('stfin', 'finance') as fin \gset
select test.mk_staff('stdel', 'delivery') as del \gset
create function pg_temp.d(p_who uuid, p_call text, p_name text, p jsonb default '{}') returns jsonb language sql as $$ select app.door(p_who, 'aal2', p_call, p_name, p) $$;
-- an enquiry held by p_who, with a proposal of p_amount in USD or CAD; a letter makes its ids and its link
create function pg_temp.offer(p_key text, p_who uuid, p_amount text, p_cad boolean default false, p_email text default null, p_send boolean default true) returns uuid language plpgsql as $$
declare v_lead uuid := test.id('stl' || p_key); v_enq uuid := test.id('ste' || p_key); v_prop uuid;
begin
  insert into app.lead (id, form, name, email, project_name, owner_id, status) values (v_lead, 'contact', 'Client ' || p_key, coalesce(p_email, 'st-' || p_key || '@example.test'), 'Project ' || p_key, p_who, 'qualified');
  insert into app.enquiry (id, number, lead_id, project_name, token_hash, assignee_id) values (v_enq, 'TR-660' || p_key, v_lead, 'Project ' || p_key, md5('st' || p_key) || md5('e'), p_who);
  perform pg_temp.d(p_who, 'staff_do', 'proposal_save', jsonb_build_object('enquiry_id', v_enq, 'canadian', p_cad, 'summary', 'Work for ' || p_key, 'weeks', '4', 'lines', jsonb_build_array(jsonb_build_object('name', 'Launch', 'amount', p_amount))));
  select id into v_prop from app.proposal where enquiry_id = v_enq;
  if p_send then perform pg_temp.d(p_who, 'staff_do', 'proposal_send', jsonb_build_object('id', v_prop, 'token', 'token' || md5(p_key), 'token_sha256', md5('st' || p_key) || md5('p'))); end if;
  return v_prop;
end $$;
create function pg_temp.link(p_key text) returns text language sql as $$ select md5('st' || p_key) || md5('p') $$;

-- ---------------------------------------------------------------- 1. the preview
select pg_temp.offer('01', :'s1', '1000', false, null, false) as p01 \gset
select pg_temp.d(:'s1', 'staff_read', 'proposal_preview', jsonb_build_object('enquiry_id', test.id('ste01'))) as prev \gset
select test.ok('the preview of a draft is the page the client gets: number, lines, the statement of work with their name', (:'prev'::jsonb ->> 'number') = 'TR-66001' and (:'prev'::jsonb ->> 'preview') = 'draft'
  and (:'prev'::jsonb ->> 'total_cents')::int = 100000 and (:'prev'::jsonb #>> '{sow,client_name}') = 'Client 01' and (:'prev'::jsonb #>> '{sow,lines}') like '%Launch%');
select test.ok('it sends nothing, counts no view and makes no link or account', (select status = 'draft' and token_sha256 is null and sent_at is null from app.proposal where id = :'p01')
  and not exists (select 1 from app.client where email = 'st-01@example.test') and not exists (select 1 from app.email_job where to_address = 'st-01@example.test'));
select test.throws('a colleague in Sales does not see it', format($$select pg_temp.d(%L, 'staff_read', 'proposal_preview', '{"enquiry_id":"%s"}')$$, :'s2', test.id('ste01')), '%who holds the enquiry%');
select test.throws('nor does Delivery', format($$select pg_temp.d(%L, 'staff_read', 'proposal_preview', '{"enquiry_id":"%s"}')$$, :'del', test.id('ste01')), '%who holds the enquiry%');
select test.lives('an Admin does', format($$select pg_temp.d(%L, 'staff_read', 'proposal_preview', '{"enquiry_id":"%s"}')$$, :'adm', test.id('ste01')));
select pg_temp.d(:'s1', 'staff_do', 'proposal_send', jsonb_build_object('id', :'p01', 'token', 'token' || md5('01'), 'token_sha256', pg_temp.link('01')));
-- what stands on the page is the same before and after sending
select test.ok('after sending, the client''s page says what the preview said', (app.proposal_view(pg_temp.link('01')) -> 'lines') = (:'prev'::jsonb -> 'lines') and (app.proposal_view(pg_temp.link('01')) #> '{sow,lines}') = (:'prev'::jsonb #> '{sow,lines}')
  and (app.proposal_view(pg_temp.link('01')) -> 'total_cents') = (:'prev'::jsonb -> 'total_cents'));
select md5(pr::text) as before from app.proposal pr where id = :'p01' \gset
select pg_temp.d(:'s1', 'staff_read', 'proposal_preview', jsonb_build_object('enquiry_id', test.id('ste01'))) ->> 'preview' as look \gset
select test.ok('a look at a sent one changes nothing', :'look' = 'sent' and (select md5(pr::text) = :'before' from app.proposal pr where id = :'p01'));

-- ---------------------------------------------------------------- 2. discount codes
select test.eq('no code exists until an Admin makes one', (select count(*)::int from app.discount_code), 0);
select test.throws('Sales makes no code', format($$select pg_temp.d(%L, 'admin_do', 'discount_code_make', '{"code":"LAUNCH10","percent":"10"}')$$, :'s1'), '%administrators%');
select test.throws('a code says what it takes off', format($$select pg_temp.d(%L, 'admin_do', 'discount_code_make', '{"code":"LAUNCH10"}')$$, :'adm'), '%a percent, or an amount%');
select test.throws('a percent or an amount, not both', format($$select pg_temp.d(%L, 'admin_do', 'discount_code_make', '{"code":"LAUNCH10","percent":"10","usd":"50"}')$$, :'adm'), '%not both%');
select test.throws('at most 90 percent', format($$select pg_temp.d(%L, 'admin_do', 'discount_code_make', '{"code":"LAUNCH10","percent":"95"}')$$, :'adm'), '%at most 90%');
select test.throws('a code has a clear form', format($$select pg_temp.d(%L, 'admin_do', 'discount_code_make', '{"code":"a_b","percent":"10"}')$$, :'adm'), '%3 to 24 letters%');
select test.throws('an amount is a number', format($$select pg_temp.d(%L, 'admin_do', 'discount_code_make', '{"code":"LAUNCH10","usd":"fifty"}')$$, :'adm'), '%amounts as numbers%');
select test.throws('not below zero', format($$select pg_temp.d(%L, 'admin_do', 'discount_code_make', '{"code":"LAUNCH10","usd":"-5"}')$$, :'adm'), '%above zero%');
select test.throws('the last day is not in the past', format($$select pg_temp.d(%L, 'admin_do', 'discount_code_make', '{"code":"LAUNCH10","percent":"10","last_day":"2020-01-01"}')$$, :'adm'), '%passed already%');
select test.throws('a limit is at least 1', format($$select pg_temp.d(%L, 'admin_do', 'discount_code_make', '{"code":"LAUNCH10","percent":"10","max_uses":"0"}')$$, :'adm'), '%1 or more%');
select pg_temp.d(:'adm', 'admin_do', 'discount_code_make', '{"code":"launch 10","percent":"10","max_uses":"2","max_per_client":"1","min_usd":"500","note":"For the spring"}');
select test.ok('the code is made, written in capitals, and the audit log has it', exists (select 1 from app.discount_code where code = 'LAUNCH10' and percent_bp = 1000) and exists (select 1 from app.audit_log where action = 'discount_code_make' and subject = 'LAUNCH10'));
select test.throws('a code is made once', format($$select pg_temp.d(%L, 'admin_do', 'discount_code_make', '{"code":"LAUNCH10","percent":"20"}')$$, :'adm'), '%used before%');
select pg_temp.d(:'adm', 'admin_do', 'discount_code_make', '{"code":"USDONLY","usd":"50"}');
select pg_temp.d(:'adm', 'admin_do', 'discount_code_make', '{"code":"BOTH","usd":"100","cad":"130"}');
select test.ok('a code says only the currencies it works in', (select app.discount_words(d) = 'USD 50.00 off' from app.discount_code d where code = 'USDONLY') and (select app.discount_words(d) = 'USD 100.00 or CAD 130.00 off' from app.discount_code d where code = 'BOTH'));
select pg_temp.d(:'adm', 'admin_do', 'discount_code_make', '{"code":"ENDED","percent":"5"}');
update app.discount_code set ends_at = '2026-06-02T04:00:00Z' where code = 'ENDED';

select pg_temp.offer('02', :'s1', '1000', false, null, false) as p02 \gset
select pg_temp.d(:'s1', 'staff_do', 'proposal_code', jsonb_build_object('id', :'p02', 'code', ' launch10 ')) as c02 \gset
select test.ok('Sales puts it on a draft: its own line, and the price follows', (select discount_cents = 10000 and discount_code = 'LAUNCH10' and subtotal_cents = 90000 and total_cents = 90000 from app.proposal where id = :'p02') and (:'c02'::jsonb ->> 'note') like '%takes USD 100.00 off%');
select test.ok('the lines keep their price, and the statement of work names the code', (select sum(amount_cents) from app.proposal_line where proposal_id = :'p02') = 100000 and (app.sow_fields(:'p02') ->> 'lines') like '%code LAUNCH10: minus USD 100.00%');
select test.throws('one code on one proposal', format($$select pg_temp.d(%L, 'staff_do', 'proposal_code', '{"id":"%s","code":"BOTH"}')$$, :'s1', :'p02'), '%takes one code%');
select test.throws('a colleague does not put one on', format($$select pg_temp.d(%L, 'staff_do', 'proposal_code', '{"id":"%s","code":"BOTH"}')$$, :'s2', :'p02'), '%');
select pg_temp.d(:'s1', 'staff_do', 'proposal_save', jsonb_build_object('enquiry_id', test.id('ste02'), 'summary', 'More', 'lines', jsonb_build_array(jsonb_build_object('name', 'Launch', 'amount', '2000'))));
select test.ok('written again, the discount follows the new lines and is counted once', (select discount_cents = 20000 and total_cents = 180000 from app.proposal where id = :'p02') and (select count(*) = 1 from app.discount_use where proposal_id = :'p02' and released_at is null));
select test.throws('a new price the code does not fit is refused and says what to do', format($$select pg_temp.d(%L, 'staff_do', 'proposal_save', '{"enquiry_id":"%s","lines":[{"name":"Small","amount":"400"}]}')$$, :'s1', test.id('ste02')), '%500.00 or more%Take the code off first%');
select pg_temp.d(:'s1', 'staff_do', 'proposal_code', jsonb_build_object('id', :'p02', 'do', 'off'));
select test.ok('taken off: the full price again, and the code is given back', (select discount_cents = 0 and discount_code is null and total_cents = 200000 from app.proposal where id = :'p02') and (select app.discount_used(id) = 0 from app.discount_code where code = 'LAUNCH10'));
select test.throws('nothing to take off twice', format($$select pg_temp.d(%L, 'staff_do', 'proposal_code', '{"id":"%s","do":"off"}')$$, :'s1', :'p02'), '%no code on this proposal%');

-- the client types it on the proposal
select pg_temp.offer('03', :'s1', '1000') as p03 \gset
create function pg_temp.typed(p_key text, p_code text, p_rate text default 'st') returns text language sql as $$ select (j ->> 'ok') || ': ' || (j ->> 'message') from app.proposal_code_apply(pg_temp.link(p_key), p_code, p_rate || p_key) j $$;
select test.ok('an unknown code is refused in plain words', pg_temp.typed('03', 'NOPE') like 'false: We do not know the code NOPE%');
select test.ok('an ended one names its last day', pg_temp.typed('03', 'ended') = 'false: The code ENDED ended on June 1, 2026.');
select test.ok('an empty one asks for the code', pg_temp.typed('03', ' ') = 'false: Type the code first.');
select test.ok('a wrong link does nothing', app.proposal_code_apply(repeat('0', 64), 'LAUNCH10', 'st0') ->> 'message' like '%link is not valid%');
select test.ok('the right one takes the money off and says the new total', pg_temp.typed('03', 'launch10') = 'true: The code LAUNCH10 takes USD 100.00 off. The new total is USD 900.00.');
select test.ok('a second one is refused', pg_temp.typed('03', 'BOTH') like 'false: %takes one code%');
select test.ok('the page shows it as a line of its own, in a new version', (app.proposal_view(pg_temp.link('03')) ->> 'discount_cents')::int = 10000 and (app.proposal_view(pg_temp.link('03')) ->> 'discount_code') = 'LAUNCH10' and (select version = 2 from app.proposal where id = :'p03'));
select test.throws('so a page opened before is not signed', format($$select app.proposal_accept(%L, '{"terms":true,"version":1}')$$, pg_temp.link('03')), '%changed while the page was open%');
select pg_temp.offer('04', :'s1', '1000', true) as p04 \gset
select test.ok('the wrong currency is refused', pg_temp.typed('04', 'USDONLY') = 'false: The code USDONLY works on proposals in USD. This one is in CAD.');
select test.ok('the minimum is for the currency it was written in', pg_temp.typed('04', 'BOTH') like 'true: The code BOTH takes CAD 130.00 off%');
select test.ok('the tax follows what is left', (select tax_cents = 11310 and total_cents = 98310 from app.proposal where id = :'p04'));
select pg_temp.offer('05', :'s1', '1000', false, 'ST-03@example.test') as p05 \gset
select test.ok('once per client, whatever the capitals of the address', pg_temp.typed('05', 'LAUNCH10') = 'false: The code LAUNCH10 was already used on a proposal of yours.');
select pg_temp.offer('06', :'s1', '450') as p06 \gset
select test.ok('below the minimum', pg_temp.typed('06', 'LAUNCH10') like 'false: The code LAUNCH10 is for a project price of USD 500.00 or more%');
select pg_temp.offer('07', :'s1', '1000') as p07 \gset
select test.ok('the second and last use', pg_temp.typed('07', 'LAUNCH10') like 'true:%');
select pg_temp.offer('08', :'s1', '1000') as p08 \gset
select test.ok('then it is used up', pg_temp.typed('08', 'LAUNCH10') = 'false: The code LAUNCH10 was used as often as it can be.');
select pg_temp.d(:'s1', 'staff_do', 'proposal_withdraw', jsonb_build_object('id', :'p07', 'reason', 'Not needed'));
select test.ok('a withdrawn proposal gives it back, with the reason', (select released_at is not null and release_why like '%withdrawn%' from app.discount_use where proposal_id = :'p07') and pg_temp.typed('08', 'LAUNCH10') like 'true:%');
select test.ok('not on a proposal that is closed', pg_temp.typed('07', 'BOTH') like 'false: A code goes on before you accept%');
do $$ begin perform pg_temp.typed('06', 'NO' || n) from generate_series(1, 10) n; end $$;
select test.ok('guessing stops after ten tries an hour', pg_temp.typed('06', 'NO99') like 'false: That is a lot of tries%');
update app.proposal set expires_at = now() - interval '1 minute' where id = :'p08';
select test.throws('no code on an expired proposal', format($$select pg_temp.d(%L, 'staff_do', 'proposal_code', '{"id":"%s","do":"off"}')$$, :'s1', :'p08'), '%not open any more%');

-- accepted: the deposit is counted from what is left, and a cancelled project gives the code back
select app.proposal_accept(pg_temp.link('03'), '{"terms":true,"version":2}');
select pj.id as j03, i.id as i03 from app.project pj join app.invoice i on i.project_id = pj.id where pj.proposal_id = :'p03' \gset
select test.eq('the deposit is half of the price after the code', (select total_cents from app.invoice where id = :'i03'), 45000::bigint);
select pj.client_id as c03 from app.project pj where pj.id = :'j03' \gset
select test.ok('the client sees the code on the project and under their codes', (app.client_project(:'c03', :'j03') #>> '{proposal,discount_code}') = 'LAUNCH10' and (app.client_home(:'c03') #>> '{codes,0,state}') = 'used' and (app.client_home(:'c03') #>> '{codes,0,code}') = 'LAUNCH10');
select pg_temp.d(:'s1', 'staff_read', 'discount_codes') as codes \gset
select test.ok('staff see which codes are open, used or ended, and where', (select r ->> 'state' from jsonb_array_elements(:'codes'::jsonb -> 'rows') r where r ->> 'code' = 'LAUNCH10') = 'used' and (select r ->> 'state' from jsonb_array_elements(:'codes'::jsonb -> 'rows') r where r ->> 'code' = 'USDONLY') = 'open'
  and (select r ->> 'state' from jsonb_array_elements(:'codes'::jsonb -> 'rows') r where r ->> 'code' = 'ENDED') = 'ended' and :'codes' like '%TR-66003%');
select test.throws('Delivery does not see them', format($$select pg_temp.d(%L, 'staff_read', 'discount_codes')$$, :'del'), '%');
select pg_temp.d(:'adm', 'admin_do', 'discount_code_stop', jsonb_build_object('id', id, 'stop', true)) from app.discount_code where code = 'USDONLY';
select test.ok('a stopped code is refused', (select pg_temp.typed('05', 'USDONLY')) = 'false: The code USDONLY is not in use any more.');
select test.throws('only an Admin stops one', format($$select pg_temp.d(%L, 'admin_do', 'discount_code_stop', '{"id":"%s"}')$$, :'s1', (select id from app.discount_code where code = 'USDONLY')), '%administrators%');
update app.project set status = 'cancelled' where id = :'j03';
select test.ok('a cancelled project gives the code back', (select release_why = 'The project was cancelled' from app.discount_use where proposal_id = :'p03'));

-- the prize code of the game
create temp table st_set as select key, value from app.setting where key like 'game.%';
update app.setting set value = 'true' where key = 'game.on';
update app.setting set value = '"10 percent off a launch"' where key = 'game.prize';
delete from app.rate_limit_hits where key like 'typed_address_all%';   -- the tests before this one wrote to many addresses
create function pg_temp.win(p_email text) returns text language sql as $$ select app.game_claim(jsonb_build_object('token', app.game_start(jsonb_build_object('visitor', gen_random_uuid()), 'st' || p_email) ->> 'token', 'name', 'Win Example', 'email', p_email), 'st' || p_email) ->> 'code' $$;
select pg_temp.win('st-win0@example.test') as w0 \gset
select pg_temp.offer('10', :'s1', '1000', false, 'st-win0@example.test') as p10 \gset
select test.ok('a prize without a value: the client is told we set it by hand', (app.proposal_code_apply(pg_temp.link('10'), :'w0', 'st10') ->> 'message') like '%we set its value by hand%');
select test.throws('and Sales is told where an Admin writes it', format($$select pg_temp.d(%L, 'staff_do', 'proposal_code', '{"id":"%s","code":"%s"}')$$, :'s1', :'p10', :'w0'), '%has no value yet%');
select test.throws('the value is from 0 to 90 percent', format($$select pg_temp.d(%L, 'admin_do', 'setting_set', '{"key":"game.code_percent","value":95}')$$, :'adm'), '%0 to 90%');
select pg_temp.d(:'adm', 'admin_do', 'setting_set', '{"key":"game.code_percent","value":10}');
select pg_temp.win('st-win1@example.test') as w1 \gset
select test.ok('the winner gets one email with the code, its worth and its last day', (select count(*) = 1 and bool_and(data ->> 'code' = :'w1' and data ->> 'worth' = '10% off' and data ->> 'valid_until' is not null) from app.email_job where code = 'game_code' and to_address = 'st-win1@example.test'));
select pg_temp.offer('11', :'s1', '1000', false, 'st-win1@example.test') as p11 \gset
select test.ok('somebody else cannot use it', (app.proposal_code_apply(pg_temp.link('10'), :'w1', 'st10') ->> 'message') like '%another email address%');
select test.ok('the winner can', (app.proposal_code_apply(pg_temp.link('11'), :'w1', 'st11') ->> 'message') like '%takes USD 100.00 off%');
select test.ok('a prize won before the value was written works too, when the prize is the same', (app.proposal_code_apply(pg_temp.link('10'), :'w0', 'st10') ->> 'ok') = 'true');
select pg_temp.offer('12', :'s1', '1000', false, 'st-win1@example.test') as p12 \gset
select test.ok('once', (app.proposal_code_apply(pg_temp.link('12'), :'w1', 'st12') ->> 'message') like '%was already used.');
select pg_temp.win('st-win2@example.test') as w2 \gset
update app.game_play set valid_until = now() - interval '2 days' where code = :'w2';
update app.discount_code set ends_at = now() - interval '1 day' where code = :'w2';
select test.ok('a prize past its last day is refused', (app.proposal_code_apply(pg_temp.link('12'), :'w2', 'st12') ->> 'message') like '% ended on %');
update app.setting s set value = q.value from st_set q where q.key = s.key;

-- ---------------------------------------------------------------- 3. Sales collects on their own projects
select pg_temp.offer('20', :'s1', '1000') as p20 \gset
select app.proposal_accept(pg_temp.link('20'), '{"terms":true}');
select pj.id as j20, pj.client_id as c20, i.id as i20 from app.project pj join app.invoice i on i.project_id = pj.id where pj.proposal_id = :'p20' \gset
-- Tuesday 5 January 2027: 11:00, 20:30 and 8:59 in Toronto
create function pg_temp.remind(p_who uuid, p_invoice uuid, p_at timestamptz) returns jsonb language plpgsql as $$ begin
  perform pg_temp.d(p_who, 'staff_read', 'todos');   -- who acts, as the door sets it
  return app.invoice_remind(jsonb_build_object('invoice_id', p_invoice), p_at); end $$;
select test.throws('no pay link before the statement of work is signed', format($$select pg_temp.d(%L, 'staff_do', 'invoice_link', '{"invoice_id":"%s","token_sha256":"%s"}')$$, :'s1', :'i20', repeat('5', 64)), '%signs the statement of work first%');
update app.project set status = 'signed', signed_at = now() where id = :'j20';
select test.throws('a colleague in Sales makes no link', format($$select pg_temp.d(%L, 'staff_do', 'invoice_link', '{"invoice_id":"%s","token_sha256":"%s"}')$$, :'s2', :'i20', repeat('5', 64)), '%Only the person in Sales whose project%');
select test.throws('nor does Delivery', format($$select pg_temp.d(%L, 'staff_do', 'invoice_link', '{"invoice_id":"%s","token_sha256":"%s"}')$$, :'del', :'i20', repeat('5', 64)), '%Only the person in Sales whose project%');
select pg_temp.d(:'s1', 'staff_do', 'invoice_link', jsonb_build_object('invoice_id', :'i20', 'token_sha256', repeat('5', 64)));
select test.ok('the link opens the pay page with what is due, and the audit log says who made it', (app.crypto_pay_view(repeat('5', 64)) ->> 'due_cents') = '50000' and exists (select 1 from app.audit_log where action = 'pay_link_made' and actor = :'s1'));
select test.throws('Sales records no money', format($$select pg_temp.d(%L, 'staff_do', 'payment_manual', '{"invoice_id":"%s"}')$$, :'s1', :'i20'), '%');
select test.throws('no reminder in the evening', format($$select pg_temp.remind(%L, %L, '2027-01-06T01:30:00Z')$$, :'s1', :'i20'), '%between 9:00 and 19:00%');
select test.throws('nor before 9', format($$select pg_temp.remind(%L, %L, '2027-01-05T13:59:00Z')$$, :'s1', :'i20'), '%between 9:00 and 19:00%');
select test.throws('a colleague sends none', format($$select pg_temp.remind(%L, %L, '2027-01-05T16:00:00Z')$$, :'s2', :'i20'), '%Only the person in Sales whose project%');
select pg_temp.remind(:'s1', :'i20', '2027-01-05T16:00:00Z');
select test.ok('the reminder goes to the client once, and the one that goes by itself counts it', (select count(*) = 1 from app.email_job where code = 'payment_reminder' and to_address = 'st-20@example.test') and (select chase_count = 1 from app.invoice where id = :'i20'));
select test.throws('one a day for a client', format($$select pg_temp.remind(%L, %L, '2027-01-05T18:00:00Z')$$, :'s1', :'i20'), '%already got a reminder today%');
select test.throws('also for somebody else', format($$select pg_temp.remind(%L, %L, '2027-01-05T18:00:00Z')$$, :'fin', :'i20'), '%already got a reminder today%');
update app.setting set value = '1' where key = 'billing.reminders_per_person';
insert into app.invoice_reminder (at, invoice_id, client_id, staff_id) values ('2027-01-06T15:00:00Z', :'i20', (select id from app.client where email = 'st-10@example.test' or email = 'st-win0@example.test' limit 1), :'s1');
select test.throws('and a limit for each person', format($$select pg_temp.remind(%L, %L, '2027-01-06T16:00:00Z')$$, :'s1', :'i20'), '%the most in one day%');
update app.setting set value = '20' where key = 'billing.reminders_per_person';
select test.throws('a stop needs what the client said', format($$select pg_temp.d(%L, 'staff_do', 'invoice_stop', '{"invoice_id":"%s","kind":"refused","why":""}')$$, :'s1', :'i20'), '%what the client said%');
select pg_temp.d(:'s1', 'staff_do', 'invoice_stop', jsonb_build_object('invoice_id', :'i20', 'kind', 'refused', 'why', 'They say the work is not what they asked for'));
select test.throws('no reminder after a refusal to pay', format($$select pg_temp.remind(%L, %L, '2027-01-07T16:00:00Z')$$, :'s1', :'i20'), '%will not pay this invoice%');
update app.invoice set due_on = (now() at time zone 'America/Toronto')::date - 3, chased_at = null, chase_count = 0 where id = :'i20';
select app.r2_jobs();
select test.eq('nor by itself', (select chase_count from app.invoice where id = :'i20'), 0);
select test.ok('Finance has a To do', exists (select 1 from app.todo where subject = 'invoice_stop:' || :'i20' and role = 'finance' and done_at is null));
select test.throws('Sales does not end it', format($$select pg_temp.d(%L, 'staff_do', 'invoice_stop', '{"invoice_id":"%s","kind":"end","why":"All fine"}')$$, :'s1', :'i20'), '%Finance%');
select pg_temp.d(:'fin', 'staff_do', 'invoice_stop', jsonb_build_object('invoice_id', :'i20', 'kind', 'end', 'why', 'We agreed on the scope'));
select test.ok('Finance ends it: the To do is done and a reminder can go out', not exists (select 1 from app.todo where subject = 'invoice_stop:' || :'i20' and done_at is null));
select test.lives('the next day', format($$select pg_temp.remind(%L, %L, '2027-01-08T16:00:00Z')$$, :'s1', :'i20'));
select pg_temp.d(:'s1', 'staff_do', 'invoice_stop', jsonb_build_object('invoice_id', :'i20', 'kind', 'disputed', 'why', 'They dispute the amount'));
select test.throws('nor after a dispute', format($$select pg_temp.remind(%L, %L, '2027-01-09T16:00:00Z')$$, :'s1', :'i20'), '%disputes this invoice%');
select test.ok('the project shows it to who may collect', (pg_temp.d(:'s1', 'staff_read', 'project', jsonb_build_object('id', :'j20')) ->> 'may_collect') = 'true' and (pg_temp.d(:'s1', 'staff_read', 'project', jsonb_build_object('id', :'j20')) #>> array['stops', :'i20', 'kind']) = 'disputed'
  and (pg_temp.d(:'del', 'staff_read', 'project', jsonb_build_object('id', :'j20')) ->> 'may_collect') = 'false');
update app.invoice set status = 'void' where id = :'i20';
select test.ok('a void invoice ends the stop and its To do', not exists (select 1 from app.invoice_stop where invoice_id = :'i20' and ended_at is null) and not exists (select 1 from app.todo where subject = 'invoice_stop:' || :'i20' and done_at is null));
select test.throws('nothing is due on it any more', format($$select pg_temp.remind(%L, %L, '2027-01-10T16:00:00Z')$$, :'s1', :'i20'), '%Nothing is due%');

-- ---------------------------------------------------------------- 4. signed another way
select pg_temp.offer('30', :'s1', '1000') as p30 \gset
select jsonb_build_object('proposal_id', :'p30', 'signed_on', (now() at time zone 'America/Toronto')::date, 'why', 'Their lawyer signs on paper', 'storage_key', 'signed-copies/' || test.id('stdoc') || '.pdf', 'sha256', repeat('7', 64), 'bytes', 5000) as so \gset
create function pg_temp.sign(p_who uuid, p jsonb) returns jsonb language sql as $$ select pg_temp.d(p_who, 'admin_do', 'sow_signed_outside', p) $$;
select test.throws('Sales cannot say it', format($$select pg_temp.sign(%L, %L)$$, :'s1', :'so'), '%administrators%');
select test.throws('it needs a reason', format($$select pg_temp.sign(%L, %L)$$, :'adm', :'so'::jsonb || '{"why":""}'), '%why it was signed another way%');
select test.throws('and a day', format($$select pg_temp.sign(%L, %L)$$, :'adm', :'so'::jsonb || '{"signed_on":""}'), '%the day it was signed%');
select test.throws('not in the future', format($$select pg_temp.sign(%L, %L)$$, :'adm', :'so'::jsonb || '{"signed_on":"2099-01-01"}'), '%in the future%');
select test.throws('not before the proposal', format($$select pg_temp.sign(%L, %L)$$, :'adm', :'so'::jsonb || '{"signed_on":"2020-01-01"}'), '%before the proposal was written%');
select test.throws('and the signed copy', format($$select pg_temp.sign(%L, %L)$$, :'adm', :'so'::jsonb || '{"storage_key":""}'), '%signed copy as a PDF%');
select pg_temp.sign(:'adm', :'so');
select pj.id as j30, pj.client_id as c30 from app.project pj where pj.proposal_id = :'p30' \gset
select test.ok('the proposal is accepted and the project is signed, as if the client signed here', (select status = 'accepted' from app.proposal where id = :'p30') and (select status = 'signed' and signed_at is not null and signed_outside_by = :'adm' from app.project where id = :'j30'));
select test.ok('the page of the client says it is signed, and another way', (app.proposal_view(pg_temp.link('30')) #>> '{project,signed}') = 'true' and (app.proposal_view(pg_temp.link('30')) #>> '{project,signed_outside,on}') is not null and (app.proposal_view(pg_temp.link('30')) #>> '{project,signed_outside,why}') is null
  and (app.client_project(:'c30', :'j30') #>> '{signed_outside,on}') is not null);
select test.ok('staff see the reason and who said it', (pg_temp.d(:'s1', 'staff_read', 'project', jsonb_build_object('id', :'j30')) #>> '{signed_outside,why}') = 'Their lawyer signs on paper');
select test.ok('the signed copy is kept and checks out as real', exists (select 1 from app.document where kind = 'signed_sow_other' and party_id = :'c30' and sha256 = repeat('7', 64)) and app.document_verify(repeat('7', 64)) is not null);
select test.ok('it is in the audit log with the reason', exists (select 1 from app.audit_log where action = 'sow_signed_outside' and detail ->> 'why' = 'Their lawyer signs on paper' and actor = :'adm'));
select test.eq('the client is told once', (select count(*)::int from app.email_job where code = 'sow_signed' and to_address = 'st-30@example.test'), 1);
-- a proposal that ran out after the client signed the paper: accepted when the day is inside its days
select pg_temp.offer('39', :'s1', '500') as p39 \gset
update app.proposal set status = 'expired', sent_at = now() - interval '20 days', created_at = now() - interval '20 days', expires_at = now() - interval '5 days' where id = :'p39';
select test.throws('signed after the last day of the offer: no', format($$select pg_temp.sign(%L, %L)$$, :'adm', :'so'::jsonb || jsonb_build_object('proposal_id', :'p39', 'signed_on', (now() at time zone 'America/Toronto')::date - 1)), '%');
select test.lives('signed inside it: yes', format($$select pg_temp.sign(%L, %L)$$, :'adm', :'so'::jsonb || jsonb_build_object('proposal_id', :'p39', 'storage_key', 'signed-copies/' || test.id('stdoclate') || '.pdf', 'sha256', repeat('9e', 32), 'signed_on', (now() at time zone 'America/Toronto')::date - 8)));
select test.eq('and it is accepted', (select status from app.proposal where id = :'p39'), 'accepted');
update app.proposal set token_sha256 = null where id = :'p39';
select test.eq('an accepted proposal with no link of its own still has a preview', pg_temp.d(:'adm', 'staff_read', 'proposal_preview', jsonb_build_object('enquiry_id', (select enquiry_id from app.proposal where id = :'p39'))) ->> 'preview', 'accepted');
select test.throws('it is signed once', format($$select pg_temp.sign(%L, %L)$$, :'adm', :'so'), '%signed already%');
select test.lives('the deposit can be paid now', format($$select pg_temp.d(%L, 'staff_do', 'invoice_link', '{"invoice_id":"%s","token_sha256":"%s"}')$$, :'s1', (select id from app.invoice where project_id = :'j30'), repeat('6', 64)));
-- accepted here, signed elsewhere: the link to sign stops
select pg_temp.offer('31', :'s1', '1000') as p31 \gset
select app.proposal_accept(pg_temp.link('31'), '{"terms":true}');
select pj.id as j31, pj.client_id as c31 from app.project pj where pj.proposal_id = :'p31' \gset
select app.sign_request_create(null, jsonb_build_object('token_sha256', repeat('9', 64), 'kind', 'sow', 'subject', 'project:' || :'j31', 'party_id', :'c31', 'signer_name', 'Client 31', 'signer_email', 'st-31@example.test', 'fields', app.sow_fields(:'p31'), 'content_sha256', repeat('1', 64))) as q31 \gset
select pg_temp.sign(:'adm', :'so'::jsonb || jsonb_build_object('proposal_id', :'p31', 'storage_key', 'signed-copies/' || test.id('stdoc2') || '.pdf', 'sha256', repeat('b', 64)));
select test.eq('the open request to sign here is void', (select status from app.sign_request where id = :'q31'), 'void');
select pg_temp.offer('32', :'s1', '1000', false, null, false) as p32 \gset
select test.throws('a draft is with nobody', format($$select pg_temp.sign(%L, %L)$$, :'adm', :'so'::jsonb || jsonb_build_object('proposal_id', :'p32')), '%with the client%');

-- ---------------------------------------------------------------- 5. a lead is offered to one person after another
-- only these people are in Sales for this part, and nobody has quiet hours now
create temp table st_was as select id, active from app.staff where role = 'sales';
update app.staff set active = false where role = 'sales' and id not in (:'s1', :'s2');
insert into app.alert_prefs (staff_id, quiet_on) select id, false from app.staff where id in (:'s1', :'s2') on conflict (staff_id) do update set quiet_on = false, focus_until = null;
create function pg_temp.lead(p_key text) returns uuid language sql as $$ insert into app.lead (id, form, name, email, status) values (test.id('stw' || p_key), 'contact', 'Lead ' || p_key, 'st-w' || p_key || '@example.test', 'new') returning id $$;
create function pg_temp.told(p_key text) returns text language sql as $$ select coalesce(string_agg(s.name, ',' order by a.created_at, s.name), '') from app.alert a join app.staff s on s.id = a.staff_id where a.code = 'lead_offered' and a.url = '/staff/leads/' || test.id('stw' || p_key) $$;
create function pg_temp.holds(p_key text) returns uuid language sql as $$ select staff_id from app.lead_offer where lead_id = test.id('stw' || p_key) and ended_at is null $$;
select pg_temp.lead('1');
select app.lead_waves();
select test.ok('off by default: no lead is offered', app.setting('leads.waves_on') = 'false'::jsonb and not exists (select 1 from app.lead_offer));
select test.throws('an Admin sets sensible minutes', format($$select pg_temp.d(%L, 'admin_do', 'setting_set', '{"key":"leads.wave_minutes","value":0}')$$, :'adm'), '%1 to 240%');
select pg_temp.d(:'adm', 'admin_do', 'setting_set', '{"key":"leads.waves_on","value":true}');
update app.lead set waves_done_at = now() where waves_done_at is null and id <> test.id('stw1');
select app.lead_waves();
select pg_temp.holds('1') as h1 \gset
select test.ok('on: the lead is offered to one person, who is told', :'h1' in (:'s1', :'s2') and (select count(*) = 1 from app.lead_offer where lead_id = test.id('stw1')) and pg_temp.told('1') <> '' and pg_temp.told('1') not like '%,%');
select app.lead_waves(); select app.tick_minute(); select app.tick_minute();
select test.ok('runs again and again alert nobody twice', pg_temp.told('1') not like '%,%' and not exists (select 1 from app.alert where code = 'lead_unassigned' and url = '/staff/leads/' || test.id('stw1')));
select test.throws('only one person can hold it', format($$insert into app.lead_offer (lead_id, staff_id, until) values (%L, %L, now())$$, test.id('stw1'), case when :'h1' = :'s1' then :'s2' else :'s1' end), '%lead_offer_one%');
select test.ok('the list says to whom and until when', (pg_temp.d(:'h1', 'staff_read', 'leads', '{}')::text) like '%"mine": true, "name"%' or exists (select 1 from jsonb_array_elements(pg_temp.d(:'h1', 'staff_read', 'leads', '{}') -> 'rows') r where (r #>> '{offer,mine}') = 'true'));
select pg_temp.lead('2'); select app.lead_waves();
select test.ok('the next lead goes to the other person: round robin', pg_temp.holds('2') is distinct from :'h1'::uuid and pg_temp.holds('2') is not null);
select app.lead_waves(now() + interval '9 minutes');
select test.eq('within the minutes it stays', pg_temp.holds('1'), :'h1'::uuid);
select app.lead_waves(now() + interval '11 minutes');
select test.ok('after them it goes to the next person', pg_temp.holds('1') is distinct from :'h1'::uuid and pg_temp.holds('1') is not null and (select result = 'timed_out' from app.lead_offer where lead_id = test.id('stw1') and staff_id = :'h1'));
select app.lead_waves(now() + interval '22 minutes');
select test.ok('then to everyone', pg_temp.holds('1') is null and (select waves_done_at is not null from app.lead where id = test.id('stw1')));
select app.tick_minute(); select app.tick_minute();
select test.ok('with one alert each', (select count(*) = count(distinct staff_id) and bool_or(staff_id = :'s1') and bool_or(staff_id = :'s2') from app.alert where code = 'lead_unassigned' and url = '/staff/leads/' || test.id('stw1')));
select app.lead_waves(now() + interval '40 minutes');
select test.eq('and no new offer', (select count(*)::int from app.lead_offer where lead_id = test.id('stw1')), 2);
-- a claim by anybody ends it
select pg_temp.lead('3'); select app.lead_waves();
select pg_temp.holds('3') as h3 \gset
select case when :'h3' = :'s1' then :'s2' else :'s1' end as other \gset
select pg_temp.d(:'other', 'staff_do', 'lead_claim', jsonb_build_object('id', test.id('stw3')));
select test.ok('a claim by somebody else ends the offer', (select result = 'taken' from app.lead_offer where lead_id = test.id('stw3')) and pg_temp.holds('3') is null and not exists (select 1 from app.alert where code = 'lead_offered' and url = '/staff/leads/' || test.id('stw3') and read_at is null));
select pg_temp.lead('4'); select app.lead_waves();
select pg_temp.d(pg_temp.holds('4'), 'staff_do', 'lead_claim', jsonb_build_object('id', test.id('stw4')));
select test.eq('a claim by the person it was offered to', (select result from app.lead_offer where lead_id = test.id('stw4')), 'claimed');
-- who is away or in quiet hours gets none
select test.throws('a colleague does not say that another is away', format($$select pg_temp.d(%L, 'staff_do', 'lead_away', '{"staff_id":"%s","last_day":"%s"}')$$, :'s1', :'s2', (now() at time zone 'America/Toronto')::date), '%Only an Admin%');
select test.throws('away is not in the past', format($$select pg_temp.d(%L, 'staff_do', 'lead_away', '{"last_day":"2020-01-01"}')$$, :'s1'), '%from today%');
select pg_temp.d(:'s1', 'staff_do', 'lead_away', jsonb_build_object('last_day', (now() at time zone 'America/Toronto')::date));
select pg_temp.lead('5'); select app.lead_waves(); select pg_temp.lead('6'); select app.lead_waves();
select test.ok('who is away is passed over, twice', pg_temp.holds('5') = :'s2' and pg_temp.holds('6') = :'s2');
update app.alert_prefs set focus_until = now() + interval '1 hour' where staff_id = :'s2';
select pg_temp.lead('7'); select app.lead_waves();
select test.ok('nobody free: everyone sees it at once, as before', pg_temp.holds('7') is null and (select waves_done_at is not null from app.lead where id = test.id('stw7')));
select pg_temp.d(:'adm', 'staff_do', 'lead_away', jsonb_build_object('staff_id', :'s1', 'last_day', ''));
select test.ok('an Admin says somebody is back', not exists (select 1 from app.staff_off where staff_id = :'s1'));
-- a new enquiry from the site: one person is told, not everybody
select app.capture_enquiry('{"form":"contact","name":"Wave Example","email":"st-wave@example.test","project_name":"Wave","stage":"pre-launch","budget_band":"50k-100k"}', 'stwave', 'CA') as cap \gset
select test.ok('a new enquiry is offered when it arrives', exists (select 1 from app.lead_offer o join app.lead l on l.id = o.lead_id where l.email = 'st-wave@example.test' and o.staff_id = :'s1') and not exists (select 1 from app.alert a join app.lead l on a.url = '/staff/leads/' || l.id where l.email = 'st-wave@example.test' and a.code in ('lead_new', 'lead_hot')));
update app.setting set value = 'false' where key = 'leads.waves_on';
select app.lead_waves();
select test.ok('switched off again: open offers end', not exists (select 1 from app.lead_offer where ended_at is null));
update app.staff s set active = w.active from st_was w where w.id = s.id;
update app.alert_prefs set focus_until = null where staff_id = :'s2';
