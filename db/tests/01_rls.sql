-- Row-level security on every table; nothing for anon, authenticated or PUBLIC.
select test.suite('rls');
select test.eq('every app and public table has row-level security', (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname in ('app', 'public') and c.relkind = 'r' and not c.relrowsecurity), 0::bigint);
select test.eq('no table grant to anon, authenticated or PUBLIC', (select count(*) from information_schema.role_table_grants where table_schema in ('app', 'public') and grantee in ('anon', 'authenticated', 'PUBLIC')), 0::bigint);
select test.eq('no policy that is a plain true', (select count(*) from pg_policies where schemaname in ('app', 'public') and (qual = 'true' or with_check = 'true')), 0::bigint);
select test.eq('no sequence grant to browser roles', (select count(*) from information_schema.role_usage_grants where object_schema = 'app' and grantee in ('anon', 'authenticated', 'PUBLIC')), 0::bigint);
select test.ok('at least 30 tables are covered', (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'app' and c.relkind = 'r') >= 30);
