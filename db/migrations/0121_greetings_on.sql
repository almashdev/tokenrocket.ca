-- 0121 Holiday greetings are on (REQ-045). Nothing goes out while our mailing address in Settings is empty. An Admin stops all greetings with one switch.

update app.greeting_settings set enabled = true where id;

update app.schema_marker set version = 121, applied_at = now();
