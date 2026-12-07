# 0059 account deletion (REQ-094)

New code: the CarmaCars row Account deletion (5) (`sa/account-deletion.ts`, mig `0390`) only records a request that an Admin
finishes by hand. Apple rule 5.1.1(v) asks that the app itself deletes the account, so the client finishes it here.

- Table `app.client_delete_ask` (the SHA-256 of each emailed link; no grant, no policy) and the functions `client_delete_state`,
  `client_delete_begin`, `client_delete_finish` (service role only) plus `client_delete_blocker` (internal).
- Step 1, on Profile in the app or on the site: the signed-in client types DELETE; the link is emailed (`client_delete_confirm`,
  20 minutes, setting `portal.link_minutes`). A new link replaces the old one. Rate limit: 5 an hour.
- Refused, with the reason shown before typing: an unpaid invoice, a project not closed or cancelled, a referral reward still owed.
- Step 2, the link's button (`/account/delete?t=`, app or site): every session, sign-in link, phone and notification choice ends;
  a draft or sent proposal is withdrawn; the email, phone and second contact are removed; the lead, chats, enquiry drafts,
  consents and past emails to the address are anonymised; the referral link is switched off; a review no longer shows the name.
  Invoices, payments, signed statements of work, projects and messages stay as business records, with the billing name only
  when such a record exists (else the name becomes "Deleted client"). Audit log `client_deleted`; one last email `client_deleted`.
- The old "Ask to close my account" button is gone from the site; `client_post` kind `delete` stays in the database (an Admin
  still closes an account by hand in Admin > Clients).
- The investor portal's `sign_in_use` takes `days: '30'` for the app's investor token; the web cookie keeps 14 days.
- Tests: `db/tests/46_account_deletion.sql`; the pinned callable list in `02_security.sql`.
