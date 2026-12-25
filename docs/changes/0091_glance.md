# 0091: widgets, the Lock Screen card and quick actions (REQ-044, almash REQ-120)

- Kit `glance` tables and functions (0.66.0). The server role gets no table right.
- `app.client_glance`: the payment in progress, open invoices, work to approve, proposals and the next milestone of a client, as references, dates and ids. No amounts, names or coins. Null for a closed account.
- A trigger on `app.crypto_quote` makes the client's phones due on the next minute tick.
- Each phone keeps the sign-in it reported itself with. When that sign-in is over (signed out, unused for 14 days, account deleted) the next minute tick takes its card away and forgets the phone.
- The site: `POST /api/m/v1/glance/phone` and `/glance/card`, and the minute job `glance`. Without the Firebase key the job waits; the app still draws the widget and the card while it is open.
- The app is version 1.1.0. Cards go to that version and later.

Rollback: the previous image runs on this schema.
