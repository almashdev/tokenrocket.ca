-- 0030 TokenRocket does not use the shared phone line at all (owner decision 2026-11-15). Texts went in 0027; this removes
-- the rest: calls from the lead page (the browser call and the Call button), the Calls page and its scripts, phone notes,
-- missed calls, the shared number setting and the hub's push of it, and the phone tables of the kit's telephony template.
-- Contract change on this side only (the hub and the other businesses are untouched): a customers lookup by phone number
-- finds nothing here, a reported missed call is ignored, and the line's number is not stored. Email, in-account updates,
-- lead notes, the lead hold and the Admin's "show the phone to one person" stay: they are about who may read a number.

create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

-- the door no longer has the call and phone-note entries
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$    when 'staff_read:lead_call' then return app.lead_call(p);$o$, '');
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$    when 'staff_read:call_scripts' then return app.call_scripts(p);$o$, '');
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$    when 'staff_read:phone_notes' then return app.phone_notes(p);$o$, '');
select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure, $o$    when 'staff_do:phone_note' then return app.phone_note_add(p);$o$, '');
-- the hub's lookup by phone number finds nothing here: email and id lookups are unchanged
select pg_temp.patch_fn('app.int_customer_lookup(text, text)'::regprocedure,
  $o$((p_phone is not null and l.phone = p_phone) or (p_email is not null and lower(l.email) = lower(p_email)))$o$,
  $o$(p_email is not null and lower(l.email) = lower(p_email))$o$);

drop function app.lead_call(jsonb), app.call_scripts(jsonb), app.phone_notes(jsonb), app.phone_note_add(jsonb), app.missed_call(text, text), app.comms_line_set(text);
drop function app.phone_thread_for(text), app.phone_keyword(text, boolean);
drop table app.phone_note, app.phone_message, app.phone_call, app.phone_thread, app.call_script;

-- the shared number is no setting here, and there is no missed-call alert
delete from app.alert where code = 'missed_call';
delete from app.alert_rule where rule = 'missed_call';
delete from app.setting where key = 'phone.shared_number';
select pg_temp.patch_fn('app.admin_setting_set(jsonb)'::regprocedure,
  $o$  if p ->> 'key' = 'phone.shared_number' then raise exception 'The shared number is set in the Almash hub and arrives here by itself.'; end if;$o$, '');

update app.schema_marker set version = 30, applied_at = now();
