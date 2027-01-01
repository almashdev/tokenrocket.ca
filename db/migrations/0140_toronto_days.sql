-- 0140 Every day and week in the database is a Toronto day and a Toronto week (REQ-047).
-- 0086 did this for the money desk, projects and the live page. The rest still took the day from current_date, which is tomorrow from
-- 7 or 8 in the evening: the days to launch, the day of a To do from a bug report, the "send it once a day" keys, the dates of search facts.
-- One loop over every function, so none is forgotten; db/tests/61_toronto_days.sql refuses a new one.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare v_def text := pg_get_functiondef(p_sig);
begin
  if position(p_old in v_def) = 0 then raise exception 'patch_fn: the text to replace is not in %', p_sig; end if;
  execute replace(v_def, p_old, p_new);
end $$;

do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_language l on l.oid = p.prolang
            where p.pronamespace = 'app'::regnamespace and p.prokind = 'f' and l.lanname in ('sql', 'plpgsql') and p.prosrc ~ 'current_date' loop
    perform pg_temp.patch_fn(r.sig, 'current_date', '(now() at time zone ''America/Toronto'')::date');
  end loop;
end $$;

-- a visitor who came twice in one evening came on one day
select pg_temp.patch_fn('app.lead_intent(text,date,text[],text)'::regprocedure, 'first_at::date', '(first_at at time zone ''America/Toronto'')::date');

-- KPIs and Reports compare moments with the days of a week or a month all through: the whole function works in Toronto time
alter function app.d_kpis(jsonb) set timezone to 'America/Toronto';
alter function app.d_reports(jsonb) set timezone to 'America/Toronto';

alter table app.client_error alter column day set default (now() at time zone 'America/Toronto')::date;

update app.schema_marker set version = 140, applied_at = now();
