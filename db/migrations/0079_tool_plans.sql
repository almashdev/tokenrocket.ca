-- 0079 REQ-029: a planning tool's result travels with the enquiry (app.enquiry.plan): staff read it on the lead and the enquiry
-- emails name it. It is visitor input, so app.enquiry_plan keeps only the known shape inside fixed limits and the column checks
-- it again; a plan that does not fit is dropped, never the enquiry. Also: the lowest package price per service can show on the
-- public site, once an Admin turns pricing.show_on_site on. Test: db/tests/51_tool_plans.sql.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

create function app.enquiry_plan(p jsonb) returns jsonb language sql immutable set search_path = app, pg_temp as $$
  select case when jsonb_typeof(p) = 'object' and p ->> 'tool' in ('launch-readiness', 'launch-timeline', 'unlock-schedule')
                   and jsonb_typeof(p -> 'title') = 'string' and jsonb_typeof(p -> 'lines') = 'array' and jsonb_typeof(p -> 'query') = 'string'
                   and length(p ->> 'query') <= 3000 and btrim(p ->> 'title') <> '' then
    jsonb_build_object('tool', p ->> 'tool', 'title', left(regexp_replace(btrim(p ->> 'title'), '[[:cntrl:]]+', ' ', 'g'), 160),
      'query', case when p ->> 'query' ~ '^[A-Za-z0-9%+=&._*-]*$' then p ->> 'query' else '' end,
      'lines', (select coalesce(jsonb_agg(left(regexp_replace(x #>> '{}', '[[:cntrl:]]+', ' ', 'g'), 240) order by n), '[]')
                  from jsonb_array_elements(p -> 'lines') with ordinality l(x, n) where n <= 40 and jsonb_typeof(x) = 'string')) end $$;
revoke all on function app.enquiry_plan(jsonb) from public, anon, authenticated;

alter table app.enquiry add column plan jsonb constraint enquiry_plan_shape check (plan is not distinct from app.enquiry_plan(plan) and (plan is null or octet_length(plan::text) <= 20000));

-- the enquiry keeps the plan; the same project sent again the same day (one lead) keeps its first plan
select pg_temp.patch_fn('app.capture_enquiry(jsonb, text, text)'::regprocedure, $o$  v_country text := upper($o$, $n$  v_plan jsonb := app.enquiry_plan(p -> 'plan');
  v_country text := upper($n$);
select pg_temp.patch_fn('app.capture_enquiry(jsonb, text, text)'::regprocedure, $o$where lead_id = v_lead order by created_at desc limit 1;
$o$, $n$where lead_id = v_lead order by created_at desc limit 1;
    if v_plan is not null then update app.enquiry set plan = v_plan, updated_at = now() where id = v_enq and plan is null; end if;
$n$);
select pg_temp.patch_fn('app.capture_enquiry(jsonb, text, text)'::regprocedure, $o$links, service_slug, token_hash)$o$, $n$links, service_slug, token_hash, plan)$n$);
select pg_temp.patch_fn('app.capture_enquiry(jsonb, text, text)'::regprocedure, $o$v_slug, app.sha(v_token))$o$, $n$v_slug, app.sha(v_token), v_plan)$n$);
select pg_temp.patch_fn('app.capture_enquiry(jsonb, text, text)'::regprocedure, $o$'project_name', v_project, 'token', v_token)$o$, $n$'project_name', v_project, 'token', v_token, 'plan', v_plan ->> 'title')$n$);
select pg_temp.patch_fn('app.capture_enquiry(jsonb, text, text)'::regprocedure, $o$'intent_level', app.intent_level(v_score), 'lead_id', v_lead)$o$, $n$'intent_level', app.intent_level(v_score), 'lead_id', v_lead, 'plan', v_plan ->> 'title')$n$);

-- "Save and finish later" keeps the plan too
select pg_temp.patch_fn('app.draft_save(jsonb, text, text)'::regprocedure, $o$  v_token := replace($o$, $n$  if app.enquiry_plan(p -> 'plan') is not null then v_data := v_data || jsonb_build_object('plan', app.enquiry_plan(p -> 'plan')); end if;
  v_token := replace($n$);

-- the lead page reads the plan with its enquiry
select pg_temp.patch_fn('app.lead_get(jsonb)'::regprocedure, $o$'status', e.status, 'created_at', e.created_at)$o$, $n$'status', e.status, 'created_at', e.created_at, 'plan', e.plan)$n$);

-- the lowest package price in US dollars per service, only when an Admin says so
insert into app.setting (key, value, grp, label, is_public) values
  ('pricing.show_on_site', 'false', 'billing', 'Show "Packages from" on the site: the lowest active package price of each service in Admin > Prices, in US dollars (true or false)', true);
select pg_temp.patch_fn('app.site_public()'::regprocedure, $o$    'content_at', greatest($o$, $n$    'price_from', (select coalesce(jsonb_agg(jsonb_build_object('slug', x.service_slug, 'cents', x.cents) order by x.service_slug), '[]')
                     from (select i.service_slug, min(i.usd_cents) as cents from app.price_item i join app.service s on s.slug = i.service_slug and s.active
                            where i.active and i.kind = 'package' and i.usd_cents > 0 and app.setting('pricing.show_on_site') = 'true'::jsonb group by i.service_slug) x),
    'content_at', greatest($n$);

update app.schema_marker set version = 79, applied_at = now();
