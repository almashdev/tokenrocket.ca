-- 0158_break_glass_sealed: the break-glass authenticator secret is stored encrypted (security audit 2026-11, finding 9). See docs/changes.
-- New code: no inventory row covers it. The site encrypts and decrypts (the key never reaches the database); here only the form is checked.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

-- v1, a 12 byte nonce and the ciphertext with its tag, in base64url
create function app.local_admin_sealed(p text) returns boolean language sql immutable set search_path = pg_catalog, pg_temp as $$
  select coalesce(p ~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{40,}$', false) $$;
revoke all on function app.local_admin_sealed(text) from public, anon, authenticated, service_role;

-- a new secret is taken only encrypted
select pg_temp.patch_fn('app.local_admin_set(text,text,boolean)'::regprocedure, $o$  update app.local_admin set password_hash$o$, $n$  if p_totp_secret is not null and not app.local_admin_sealed(p_totp_secret) then raise exception 'The authenticator secret must be encrypted. Use scripts/local-admin.ts.'; end if;
  update app.local_admin set password_hash$n$);

-- A value from before this migration, written back encrypted after a right sign-in. Only the value that was read is replaced.
create function app.local_admin_seal(p_old text, p_new text) returns boolean language plpgsql security definer set search_path = app, pg_temp as $$
begin
  if not app.local_admin_sealed(p_new) or app.local_admin_sealed(p_old) then return false; end if;
  update app.local_admin set totp_secret = p_new, updated_at = now() where id and totp_secret = p_old;
  if not found then return false; end if;
  insert into app.audit_log (actor, action, detail) values ('system', 'local_admin_sealed', '{}');
  return true;
end $$;
revoke all on function app.local_admin_seal(text, text) from public, anon, authenticated;
grant execute on function app.local_admin_seal(text, text) to service_role;

update app.schema_marker set version = 158, applied_at = now();
