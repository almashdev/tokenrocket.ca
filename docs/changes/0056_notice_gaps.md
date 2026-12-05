# 0056 notification gaps

Two client emails the CarmaCars standard has and this brand lacked (REQ-068).

- `crypto_dropped` (payment failed): the minute tick marks a seen transfer `dropped` when it vanishes from the network. The client now gets an email with the invoice, what is still due and a button to pay again. One email per transfer.
- `account_security_notice`: sent on a new sign-in, a changed second contact, and a deletion request. Locked topic (cannot be switched off).
- Both are in `app.notice_topic`, the catalogue and `src/emails/r2-templates.ts`. Functions patched: `crypto_tick`, `client_session_start`, `client_post`.
- Tests: `db/tests/26_notice_gaps.sql`, email preview test (catalogue and templates match).
