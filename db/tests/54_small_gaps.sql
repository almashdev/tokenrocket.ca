-- 0086: a merge respects who holds a lead, a closed lead is not claimed, an unpaid deposit is reminded once it can be paid.
select test.suite('small gaps');
select test.mk_staff('sgadm', 'admin') as adm \gset
select test.mk_staff('sga', 'sales') as a \gset
select test.mk_staff('sgb', 'sales') as b \gset
insert into app.lead (id, form, name, email, owner_id, status) values (test.id('sg1'), 'contact', 'One', 'sg1@example.test', :'a', 'contacted'), (test.id('sg2'), 'contact', 'Two', 'sg2@example.test', :'b', 'contacted'),
  (test.id('sg3'), 'contact', 'Three', 'sg3@example.test', null, 'new'), (test.id('sg4'), 'contact', 'Four', 'sg4@example.test', null, 'lost');
select test.throws('Sales cannot merge a colleague''s lead into theirs', format($$select app.door(%L, 'aal2', 'staff_do', 'lead_merge', '{"from":"%s","into":"%s"}')$$, :'a', test.id('sg2'), test.id('sg1')), '%colleague holds%');
select app.door(:'a', 'aal2', 'staff_do', 'lead_merge', jsonb_build_object('from', test.id('sg1'), 'into', test.id('sg3')));
select test.eq('merging your lead into a free one keeps it yours', (select owner_id from app.lead where id = test.id('sg3')), :'a'::uuid);
select test.throws('a merged lead is not claimed', format($$select app.door(%L, 'aal2', 'staff_do', 'lead_claim', '{"id":"%s"}')$$, :'b', test.id('sg1')), '%was merged%');
select test.throws('Sales does not claim a closed lead', format($$select app.door(%L, 'aal2', 'staff_do', 'lead_claim', '{"id":"%s"}')$$, :'b', test.id('sg4')), '%lead is closed%');
insert into app.lead (id, form, name, email, owner_id, status) values (test.id('sg5'), 'contact', 'Five', 'sg5@example.test', :'a', 'contacted');
select test.throws('nor takes it by merging into it', format($$select app.door(%L, 'aal2', 'staff_do', 'lead_merge', '{"from":"%s","into":"%s"}')$$, :'a', test.id('sg5'), test.id('sg4')), '%lead you keep is closed%');
select test.lives('an Admin can open it again', format($$select app.door(%L, 'aal2', 'staff_do', 'lead_claim', '{"id":"%s"}')$$, :'adm', test.id('sg4')));

insert into app.enquiry (id, number, lead_id, project_name, token_hash, assignee_id) values (test.id('sge'), 'TR-9540', test.id('sg3'), 'Gap', repeat('a', 62) || '54', :'a');
select app.door(:'adm', 'aal2', 'staff_do', 'proposal_save', jsonb_build_object('enquiry_id', test.id('sge'), 'lines', jsonb_build_array(jsonb_build_object('name', 'Launch', 'amount', '1000'))));
select app.door(:'adm', 'aal2', 'staff_do', 'proposal_send', jsonb_build_object('id', (select id from app.proposal where enquiry_id = test.id('sge')), 'token', 'tokentokentokentokensg01', 'token_sha256', repeat('8', 62) || '54'));
select app.proposal_accept(repeat('8', 62) || '54', '{"terms":true}');
select i.id as dep, i.project_id as proj from app.invoice i join app.project pj on pj.id = i.project_id where pj.enquiry_id = test.id('sge') and i.kind = 'deposit' \gset
update app.invoice set due_on = (now() at time zone 'America/Toronto')::date - 3 where id = :'dep';
select app.r2_jobs();
select test.eq('no reminder while the statement of work waits for a signature', (select chase_count from app.invoice where id = :'dep'), 0);
update app.project set status = 'signed', signed_at = now() where id = :'proj';
select app.r2_jobs();
select test.ok('once signed, the unpaid deposit is reminded', (select chase_count from app.invoice where id = :'dep') = 1 and exists (select 1 from app.notice where code = 'balance_overdue' and project_id = :'proj'));
select app.r2_jobs();
select test.eq('and not again the same day', (select chase_count from app.invoice where id = :'dep'), 1);

-- 0094: the self-healing step that clears old limits runs, and a limit that still counts stays
insert into app.rate_limit_hits (key, window_start, window_length, hits) values
  ('sg:over', now() - interval '2 hours', '1 hour', 5), ('sg:counts', now() - interval '30 hours', '2 days', 5);
select app.heal_run_action('purge_expired', '{}', jsonb_populate_record(null::app.heal_incident, '{"source":"tick","key":"sg","money":false}'), now());
select test.eq('self-healing removes a limit whose time is over', (select count(*)::int from app.rate_limit_hits where key = 'sg:over'), 0);
select test.eq('and keeps one that still counts', (select count(*)::int from app.rate_limit_hits where key = 'sg:counts'), 1);

-- 0095: a To do only an Admin can act on shows to Admins and to the person it is given to
insert into app.todo (id, title, source) values (test.id('sgt1'), 'Bug to read', 'bug:sg'), (test.id('sgt2'), 'For everyone', 'sg:any');
insert into app.todo (id, title, source, assignee_id) values (test.id('sgt3'), 'Crash given to Sales', 'crash:sg', :'a');
select app.door(:'a', 'aal2', 'staff_read', 'todos', '{}') as sg_mine \gset
select app.door(:'adm', 'aal2', 'staff_read', 'todos', '{}') as sg_admin \gset
select test.ok('Sales does not see the bug To do', :'sg_mine' not like '%Bug to read%');
select test.ok('Sales sees a To do for everyone, and the one given to them', :'sg_mine' like '%For everyone%' and :'sg_mine' like '%Crash given to Sales%');
select test.ok('an Admin sees all three', :'sg_admin' like '%Bug to read%' and :'sg_admin' like '%For everyone%' and :'sg_admin' like '%Crash given to Sales%');
