# 0030 No phone line

Release: R2 (queued into the same release as the crypto payments). Migration `db/migrations/0030_no_phone_line.sql`; tests updated in `db/tests/02, 04, 06, 08, 11, 12, 13`, `scripts/smoke.ts`.

Owner decision 2026-11-15: TokenRocket does not use the shared Quo line at all. Texts went in 0027; this removes the rest.

**Removed.**
- The Calls page (`/staff/calls`), its menu item and the call scripts (`app.call_script`, `app.call_scripts`).
- The Call buttons and the browser call on a lead (`PhoneButtons`, `quo-links`, `callLead`, `app.lead_call`), and phone notes (`app.phone_note`, `phone_notes`, `phone_note_add`).
- Missed-call handling (`app.missed_call`, the `missed_call` alert rule) and the shared number (`phone.shared_number`, `app.comms_line_set`, the guard in Settings).
- The phone tables of the kit telephony template: `phone_thread`, `phone_call`, `phone_message`, `phone_note`, and `phone_thread_for`, `phone_keyword`. `brand` and `contact_consent` stay (email consent).
- Guides and academy: the shared line section and lesson, the Call and phone note steps. No Quo env value or key was ever held here; the setup and plan docs say so.

**Kept.** Email and in-account updates; lead notes and the lead hold; the masked phone on a lead, "Ask an Admin to show the number" and "Show the phone to" (who may read a number).

**Hub contract, TokenRocket side only.** The hub repo and every other business are unchanged. In `src/server/internal.ts`: `GET customers/lookup?phone=` answers `found: false` with no read (email and id lookups unchanged, `int_customer_lookup` ignores a phone); `POST calls/missed` and `POST comms/line` answer 200 `{ignored: true}` and keep nothing, so the hub's pushes to every business never fail here; `GET meta` carries `phone_line: false`.

**Schema marker** 0030 (0031 is the generated guides content).
