# 0051 live chat

Adds the live chat from the kit (`sql/chat.sql.tmpl`, kit 0.4.2): a visitor chats with an assistant that runs on the server's own model, a hand-over to a person, and the staff inbox at `/staff/chat` for Admin and Sales.

- Tables: `app.chat_conversation`, `app.chat_message`. RLS on, no grant for any browser role, none for the service role.
- Visitor functions (called by `/api/chat`): open, poll, typing, visitor message, assistant reply, staff note, hand-over, contact, link lead, auto close. They are pinned in `db/tests/02_security.sql`.
- Staff functions go through the door only: `chat_inbox`, `chat_counts`, `chat_thread` (read) and `chat_do` (take, release, reply, note, close, reopen).
- The minute tick closes chats the visitor left (`job_chat_auto_close`).
- With no `LLM_URL` set, every chat is handed to a person with a note. The assistant never states a price or promises a token price, a listing or returns, and sends payments and contracts to a person.
- Migration 0052 adds the live chat to the privacy policy (version 5).
- Tests: `db/tests/23_live_chat.sql`, `tests/e2e/chat.spec.ts`.
