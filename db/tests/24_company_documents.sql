-- 0053 REQ-068: company documents desk. Admin only, numbered versions, an archive, every change audited.
select test.suite('company documents');
select test.mk_staff('cdadm', 'admin') as adm \gset
select test.mk_staff('cdsal', 'sales') as sal \gset
select test.mk_staff('cdfin', 'finance') as fin \gset

select test.throws('Sales cannot read the documents', format($$select app.door(%L, 'aal2', 'admin_read', 'company_documents', '{}')$$, :'sal'), '%');
select test.throws('Finance cannot add a document', format($$select app.door(%L, 'aal2', 'admin_do', 'company_document_add', '{"title":"Nope","file_path":"company-documents/00000000-0000-4000-8000-000000000001.pdf","bytes":100,"sha256":"%s"}')$$, :'fin', repeat('a', 64)), '%');

select app.door(:'adm', 'aal2', 'admin_do', 'company_document_add', jsonb_build_object('title', 'Terms of work', 'kind', 'terms', 'file_path', 'company-documents/00000000-0000-4000-8000-000000000001.pdf', 'bytes', 1200, 'sha256', repeat('a', 64))) ->> 'id' as did \gset
select test.eq('a new document starts at version 1', (app.door(:'adm', 'aal2', 'admin_read', 'company_documents', jsonb_build_object('id', :'did')) ->> 'current_version')::int, 1);
select test.throws('a title is needed', format($$select app.door(%L, 'aal2', 'admin_do', 'company_document_add', '{"title":" ","file_path":"company-documents/00000000-0000-4000-8000-000000000002.pdf","bytes":100,"sha256":"%s"}')$$, :'adm', repeat('b', 64)), '%Give the document a title%');
select test.throws('a file path outside the documents folder is refused', format($$select app.door(%L, 'aal2', 'admin_do', 'company_document_add', '{"title":"Bad path","file_path":"../etc/passwd","bytes":100,"sha256":"%s"}')$$, :'adm', repeat('b', 64)), '%');
select test.throws('a kind that does not exist is refused', format($$select app.door(%L, 'aal2', 'admin_do', 'company_document_add', '{"title":"Odd","kind":"secret","file_path":"company-documents/00000000-0000-4000-8000-000000000003.pdf","bytes":100,"sha256":"%s"}')$$, :'adm', repeat('b', 64)), '%');

select test.eq('a new version is numbered 2', (app.door(:'adm', 'aal2', 'admin_do', 'company_document_version_add', jsonb_build_object('id', :'did', 'note', 'Second draft', 'file_path', 'company-documents/00000000-0000-4000-8000-000000000004.pdf', 'bytes', 1300, 'sha256', repeat('c', 64))) ->> 'version')::int, 2);
select test.eq('the history lists both versions, newest first', (select array_agg((v ->> 'version')::int) from jsonb_array_elements(app.door(:'adm', 'aal2', 'admin_read', 'company_documents', jsonb_build_object('id', :'did')) -> 'versions') v), array[2, 1]);

select app.door(:'adm', 'aal2', 'admin_do', 'company_document_set', jsonb_build_object('id', :'did', 'archived', true));
select test.eq('an archived document leaves the default list', jsonb_array_length(app.door(:'adm', 'aal2', 'admin_read', 'company_documents', '{}') -> 'documents'), 0);
select test.eq('and shows when archived ones are asked for', jsonb_array_length(app.door(:'adm', 'aal2', 'admin_read', 'company_documents', '{"archived":true}') -> 'documents'), 1);
select test.throws('an archived document takes no new version', format($$select app.door(%L, 'aal2', 'admin_do', 'company_document_version_add', '{"id":"%s","file_path":"company-documents/00000000-0000-4000-8000-000000000005.pdf","bytes":100,"sha256":"%s"}')$$, :'adm', :'did', repeat('d', 64)), '%archived%');
select app.door(:'adm', 'aal2', 'admin_do', 'company_document_set', jsonb_build_object('id', :'did', 'archived', false, 'title', 'Terms of work (current)'));
select test.ok('restoring brings it back and the title can change', (select archived_at is null and title = 'Terms of work (current)' from app.company_document where id = :'did'::uuid));
select test.ok('every change is in the audit log', (select count(*) from app.audit_log where subject = :'did' and action in ('company_document_add', 'company_document_version', 'company_document_archive', 'company_document_restore')) = 4);
select test.ok('no browser role or service role can read the tables', not has_table_privilege('service_role', 'app.company_document', 'select') and not has_table_privilege('anon', 'app.company_document_version', 'select'));

-- 0054: the client referral reward starts at 5 percent and is an Admin setting
select test.eq('the client reward rate is 5 percent', app.setting_int('referral.client_reward_bp', 0), 500);
