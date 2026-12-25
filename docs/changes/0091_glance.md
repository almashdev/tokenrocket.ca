# 0091: widgets, the Lock Screen card and quick actions (REQ-044, almash REQ-120)

- Kit `glance` tables and functions (0.66.0). The server role gets no table right.
- `app.client_glance`: the payment in progress, open invoices, work to approve, proposals and the next milestone of a client, as references, dates and ids. No amounts, names or coins. Null when the client is signed in nowhere.
- A trigger on `app.crypto_quote` makes the client's phones due on the next minute tick; one on `app.client_session` forgets the phones of a client who is signed out everywhere.
- The site: `POST /api/m/v1/glance/phone` and `/glance/card`, and the minute job `glance`. Without the Firebase key the job waits; the app still draws the widget and the card while it is open.
- The app is version 1.1.0. Cards go to that version and later.

Rollback: the previous image runs on this schema.
