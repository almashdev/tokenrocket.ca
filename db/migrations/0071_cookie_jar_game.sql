-- 0071: the cookie jar prize game (almash REQ-111 = CarmaCars REQ-1250, kit 0.45). OFF by default, and it cannot be
-- switched on until an Admin has written the prize in Settings (game group): TokenRocket gives no discount until the
-- owner chooses one. One play a day per visitor; the visitor guesses the cookies in the jar (for show), then leaves a
-- name and an email to get a code. The claim is a lead (source 'game') for Sales; the code is quoted in the enquiry.
-- Backward compatible: new settings, one new table, two new functions; the old image never calls them.
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

insert into app.setting (key, value, grp, label, is_public) values
  ('game.on', 'false', 'game', 'Prize game on the site (needs the prize below)', false),
  ('game.prize', '""', 'game', 'Prize every player wins, in words (for example: 5% off your first project). Empty keeps the game off.', false),
  ('game.valid_days', '30', 'game', 'Days the prize code stays valid', false);

create table app.game_play (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  token      text not null unique,
  visitor    text not null,
  prize      text not null,
  code       text unique,
  claimed_at timestamptz,
  lead_id    uuid references app.lead (id) on delete set null
);
create index game_play_visitor on app.game_play (visitor, created_at desc);
create index game_play_lead on app.game_play (lead_id);
alter table app.game_play enable row level security;
revoke all on app.game_play from public, anon, authenticated;

-- the game is on only with a prize written: refused when switched on without one, and when the prize is emptied while on
select pg_temp.patch_fn('app.admin_setting_set(jsonb)'::regprocedure,
  $o$  update app.setting set value = p -> 'value', updated_at = now(), updated_by = app.me() where key = p ->> 'key';$o$,
  $n$  if p ->> 'key' = 'game.on' and (p -> 'value') = 'true'::jsonb and btrim(coalesce(app.setting_text('game.prize'), '')) = '' then
    raise exception 'Write the prize first. The game cannot be switched on without one.'; end if;
  if p ->> 'key' = 'game.prize' and btrim(coalesce(p ->> 'value', '')) = '' and app.setting('game.on') = 'true'::jsonb then
    raise exception 'Switch the game off before you empty the prize.'; end if;
  update app.setting set value = p -> 'value', updated_at = now(), updated_by = app.me() where key = p ->> 'key';$n$);

create function app.game_start(p jsonb, p_rate_key text) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_vis text := case when p ->> 'visitor' ~ '^[0-9a-f-]{36}$' then p ->> 'visitor' end; v_prize text := btrim(coalesce(app.setting_text('game.prize'), '')); g app.game_play;
begin
  if app.setting('game.on') is distinct from 'true'::jsonb or v_prize = '' or v_vis is null then return jsonb_build_object('ok', false, 'reason', 'off'); end if;
  if p_rate_key is null or not app.rate_limit('game:' || p_rate_key, 20, interval '1 hour') then return jsonb_build_object('ok', false, 'reason', 'rate'); end if;
  select * into g from app.game_play where visitor = v_vis and created_at > now() - interval '1 day' order by created_at desc limit 1;
  if found then
    if g.claimed_at is not null then return jsonb_build_object('ok', false, 'reason', 'claimed'); end if;
  else
    insert into app.game_play (token, visitor, prize) values (replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), v_vis, v_prize) returning * into g;
  end if;
  return jsonb_build_object('ok', true, 'token', g.token, 'prize', g.prize, 'valid_days', app.setting_int('game.valid_days', 30));
end $$;

create function app.game_claim(p jsonb, p_rate_key text) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare
  g app.game_play; v_name text := nullif(left(regexp_replace(btrim(coalesce(p ->> 'name', '')), '\s+', ' ', 'g'), 120), '');
  v_email text := lower(btrim(coalesce(p ->> 'email', ''))); v_lead uuid; v_code text; v_days integer := app.setting_int('game.valid_days', 30);
begin
  if p_rate_key is null or not app.rate_limit('game_claim:' || p_rate_key, 5, interval '1 hour') then
    return jsonb_build_object('ok', false, 'message', 'Too many tries from this connection. Try again in an hour.');
  end if;
  select * into g from app.game_play where token = p ->> 'token' for update;
  if not found or g.created_at < now() - interval '1 day' then return jsonb_build_object('ok', false, 'message', 'This game has ended. Reload the page.'); end if;
  if g.claimed_at is not null then return jsonb_build_object('ok', false, 'message', 'This prize was already claimed.'); end if;
  if v_name is null then return jsonb_build_object('ok', false, 'message', 'Still needed: your name.'); end if;
  if v_email !~ '^[^@\s,;<>()]+@[^@\s,;<>()]+\.[^@\s,;<>()]{2,}$' or length(v_email) > 254 then
    return jsonb_build_object('ok', false, 'message', 'That email address does not look right. Check it and try again.');
  end if;
  v_code := 'TR-' || upper(substr(md5(gen_random_uuid()::text), 1, 8));
  insert into app.lead (name, email, message, source, path, visitor)
  values (v_name, v_email, 'Prize game: ' || g.prize || ' (code ' || v_code || ', valid ' || v_days || ' days)', 'game', left(p ->> 'path', 300), g.visitor) returning id into v_lead;
  update app.game_play set claimed_at = now(), code = v_code, lead_id = v_lead where id = g.id;
  if (p ->> 'consent_marketing')::boolean is true then
    insert into app.contact_consent (email, brand_id, channel, status, basis) values (v_email, 'tokenrocket', 'email', 'granted', 'express');
  end if;
  perform app.note_activity('game_claim', 'Prize game claimed: ' || g.prize, '/staff/leads/' || v_lead, 'visitor', 'lead', v_lead::text);
  return jsonb_build_object('ok', true, 'code', v_code, 'prize', g.prize, 'valid_days', v_days);
end $$;

revoke all on function app.game_start(jsonb, text), app.game_claim(jsonb, text) from public, anon, authenticated;
grant execute on function app.game_start(jsonb, text), app.game_claim(jsonb, text) to service_role;

update app.schema_marker set version = 71, applied_at = now();
