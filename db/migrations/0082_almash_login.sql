-- 0082 REQ-036: a client signs in with the one Almash customer login (kit customer-login, almash REQ-114), and the site says
-- which company runs it (almash REQ-040).

-- The hub proved the address. The same rule as the emailed link (client_link_begin): an open account that was activated.
-- An account opens only through the proposal sent to that address and has no password, so there is nothing to clear.
create function app.client_for_almash(p_email text) returns uuid language sql security definer set search_path = app, pg_temp as $$
  update app.client set last_sign_in_at = now()
   where email = lower(btrim(p_email)) and closed_at is null and activated_at is not null
  returning id $$;
revoke all on function app.client_for_almash(text) from public, anon, authenticated;
grant execute on function app.client_for_almash(text) to service_role;

-- One place for the company name: Admin > Settings. Set only where it was still empty.
update app.setting set value = '"Almash Corp"' where key = 'brand.legal_name' and value = '""'::jsonb;

update app.schema_marker set version = 82, applied_at = now();
