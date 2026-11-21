# 0036: security audit

Migration `db/migrations/0036_security_audit.sql`, DB tests `db/tests/17_security_audit.sql` and the refund block of `13_r2_projects.sql`, code test `src/server/security-audit.test.ts`. New code: no inventory row covers it. Details: `docs/security/audit-2026-11.md`.

- `app.client_session` with `client_session_start`, `client_session_client`, `client_session_end`: the cookie and the app's token hold a signed session id; sign-out on the web or in the app ends it in the database; a closed account ends every session. Cookies of the old form (a signed client id) no longer sign in: clients sign in again once.
- `app.email_norm` and `email_guard` on `app.client` (email, second email); `client_link_begin` and `capture_enquiry` read addresses the same way.
- `app.local_admin.last_step` and `local_admin_step`: a break-glass code is used once; the route also limits tries to 20 an hour across every address.
- `refund_ask_add`: an ask is approved without an Admin only while the Finance total on that payment, and by that person in 24 hours, stays within the limit.
- Every definer function in `app` names `pg_temp` last on its search path.
