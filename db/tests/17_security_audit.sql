-- 0036 security audit (docs/security/audit-2026-11.md): client sessions the database ends, one email reader, a
-- break-glass code used once, pg_temp last on every definer path.
select test.suite('security audit');

-- client sessions
insert into app.client (id, email, name, activated_at) values (test.id('sec-client'), 'sec-client@example.test', 'Sec Client', now());
select app.client_session_start(test.id('sec-client')) as sid \gset
select test.eq('a live session names its client', app.client_session_client(:'sid'), test.id('sec-client'));
select test.eq('sign-out ends it', app.client_session_end(:'sid'), true);
select test.eq('an ended session names nobody, wherever the token was copied', app.client_session_client(:'sid'), null::uuid);
select test.eq('it ends once', app.client_session_end(:'sid'), null::boolean);
select app.client_session_start(test.id('sec-client')) as sida \gset
select app.client_session_start(test.id('sec-client')) as sidb \gset
select test.ok('sign out everywhere ends every device at once', app.client_session_end_all(test.id('sec-client')) = 2 and app.client_session_client(:'sida') is null and app.client_session_client(:'sidb') is null);
select app.client_session_start(test.id('sec-client')) as sid2 \gset
update app.client set closed_at = now() where id = test.id('sec-client');
select test.eq('closing the account ends its sessions at once', app.client_session_client(:'sid2'), null::uuid);
select test.eq('four sign-ins on one day, one email about it (0151)', (select count(*) from app.notice where client_id = test.id('sec-client') and code = 'account_security_notice' and vars ->> 'event' = 'sign_in'), 1::bigint);
select test.eq('no phone title is the name of a code (0151)', (select string_agg(code, ',') from app.notice_topic where label = initcap(replace(code, '_', ' '))), null);
select test.eq('a closed account gets no new session', app.client_session_start(test.id('sec-client')), null::uuid);
select test.eq('a made-up session names nobody', app.client_session_client(gen_random_uuid()), null::uuid);

-- checklist 20: one email reader
select test.eq('fullwidth letters read as ASCII', app.email_norm(' ＮＯＶＡ@Example.test '), 'nova@example.test');
select test.eq('the Kelvin sign reads as k', app.email_norm(E'Kai@example.test'), 'kai@example.test');
select test.eq('a Cyrillic look-alike is refused', app.email_norm(E'nоva@example.test'), null);
select test.eq('more than 254 characters is refused', app.email_norm(repeat('a', 250) || '@example.test'), null);
insert into app.client (email, name, activated_at) values ('ＳＥＣ-TWO@example.test', 'Sec Two', now());
select test.ok('a client address is stored plain', exists (select 1 from app.client where email = 'sec-two@example.test'));
select test.throws('a look-alike client address is refused', $$insert into app.client (email, name) values (E'аdmin@example.test', 'Look Alike')$$, '%valid email%');
select test.eq('a sign-in link by a fullwidth address reaches the same client', (app.client_link_begin('ＳＥＣ-TWO@example.test', 'tokentokentokentokentoken91', repeat('9', 63) || 'a', 'sec-rk') ->> 'ok'), 'true');
select test.ok('and the link went to that account', exists (select 1 from app.client_link l join app.client c on c.id = l.client_id where l.token_sha256 = repeat('9', 63) || 'a' and c.email = 'sec-two@example.test'));

-- break-glass: each code once
update app.local_admin set last_step = null;
select test.eq('a right code is taken once', app.local_admin_step(1000), true);
select test.eq('the same code again is refused', app.local_admin_step(1000), false);
select test.eq('an older code is refused', app.local_admin_step(999), false);
select test.eq('the next code is taken', app.local_admin_step(1001), true);

-- checklist 12
select test.eq('every definer function in app names pg_temp last on its path', (select count(*) from pg_proc p, unnest(p.proconfig) c
  where p.pronamespace = 'app'::regnamespace and p.prosecdef and c like 'search_path=%' and c not like '%pg_temp'), 0::bigint);
select test.ok('no browser role and not the server role may create in app or public', not exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) r, unnest(array['app', 'public']) s
  where has_schema_privilege(r, s, 'create')));
