# 0061: reply watch

From the kit (kit 0.37.0, almash REQ-108). Adds `app.reply_channel`, `app.reply_event`, `app.reply_in`/`reply_out`, `app.reply_watch()` (one To do for a message with no reply in 10 minutes, the window is a setting per channel), `app.reply_channel_matrix()` and the trigger function `app.reply_watch_row`.

Channels: Live chat (`app.chat_message`, a visitor writes, staff or the assistant reply) and Project messages (`app.project_message`, a client writes, staff reply). An enquiry is one form submission, not a conversation, so it is not a channel. There is no phone line here, so there is no text channel. Staff-only notes and system rows are never replies.

Code: job `reply-watch` every minute (`src/server/jobs/tick.ts`), Admin > Reply channels (`src/app/admin/reply-channels`) and the same page in the app (`/admin/reply-channels`, a view document). Table grants on service_role are taken back, as in 0013.
