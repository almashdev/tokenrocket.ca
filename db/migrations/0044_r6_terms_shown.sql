-- 0044 REQ-178 (round 6 of the port, REQ-003): Admin > Clients shows which terms each client accepted and when.
-- ported from carmacars 5322_r50h2_owner_exit_terms (the acceptance shown in Admin). The one-tap acceptance at the next
-- sign-in exists here since R2 (billing.terms_version, the account home's "I accept the updated terms").
-- docs/changes/0044_r6_terms_shown.md.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

select pg_temp.patch_fn('app.admin_clients(jsonb)'::regprocedure,
  $old$'closed_at', c.closed_at, 'projects',$old$,
  $new$'closed_at', c.closed_at, 'terms_version', c.terms_version, 'terms_accepted_at', c.terms_accepted_at,
    'terms_current', c.terms_version is not distinct from app.setting_text('billing.terms_version'), 'projects',$new$);

update app.schema_marker set version = 44, applied_at = now();
