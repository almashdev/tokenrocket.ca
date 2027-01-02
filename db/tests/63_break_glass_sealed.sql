-- The break-glass authenticator secret is stored encrypted (0159).
begin;
\set sealed 'v1.AAAAAAAAAAAAAAAA.BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB'
select test.throws('a secret in the clear is refused', $$select app.local_admin_set('h', 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', true)$$, '%must be encrypted%');
update app.local_admin set password_hash = 'h', totp_secret = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', enabled = true where id;
select test.ok('an old clear value is still read', app.local_admin_read() ->> 'totp_secret' = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP' and (app.local_admin_read() ->> 'enabled')::boolean);
select test.eq('it is not replaced by another clear value', app.local_admin_seal('JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', 'KBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP'), false);
select test.eq('nor by someone who read another value', app.local_admin_seal('KBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', :'sealed'), false);
select test.eq('it is replaced by its encrypted form', app.local_admin_seal('JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', :'sealed'), true);
select test.eq('once', app.local_admin_seal('JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', :'sealed'), false);
select test.eq('an encrypted value is never replaced here', app.local_admin_seal(:'sealed', replace(:'sealed', 'B', 'C')), false);
select test.ok('the audit log says so and holds no value', (select count(*) = 1 and bool_and(detail = '{}') from app.audit_log where action = 'local_admin_sealed'));
select app.local_admin_set(null, null, false);
select test.ok('switching it off keeps the encrypted value', (select totp_secret = :'sealed' and not enabled from app.local_admin));
select test.ok('only the server calls it', not has_function_privilege('anon', 'app.local_admin_seal(text,text)', 'execute') and has_function_privilege('service_role', 'app.local_admin_seal(text,text)', 'execute'));
rollback;
