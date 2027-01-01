# 0143_emails_answered: every email is answered like a form (platform REQ-142)

- Before: an email to hello, projects or privacy was only forwarded to a mailbox, and the site did not know that somebody waited.
- Now each email a person wrote becomes a new lead that names what is theirs, and is answered in the usual order: code, the website's AI, an agent, a person. Newsletters, automatic answers and pitches are set aside. The answer goes only to the address that wrote.
- An email without an enquiry is answered too: the reply email says "your message" where it has no number to name.
- A new lead waits one minute for an agent, not ten.
- Server setting: MAIL_IN_SECRET, written by the server's own job. Without it `/api/webhooks/mail` refuses everything. The emails arrive when the mail worker of this domain is switched on.

Test: `db/tests/99_zzzzzzzzzzzzzzzzzzzzzz_emails_answered.sql`.
