# 0093: Unanswered shows Sales only the leads they can open (REQ-035)

- `app.d_unanswered` listed a colleague's lead to Sales with its name, and the link answered "not found". It now follows `app.lead_seen`, as the lead page does: Sales sees the open pool and their own leads, Admin sees all.
- Enquiries, projects, proposals and visitors linked to that lead as well. They now name a lead only to a person who may open it (`app._lead_open`), and the page shows no link otherwise.
- The number of unanswered leads on Live counts the same leads.
- Today in the phone app is now the website's Today: what waits for the person's role first, then the numbers of that role. A long transaction hash in a to-do is shortened.
- Found by the walk through every screen of the app as every role (tests/e2e/app-views.spec.ts). Test: db/tests/20_parity_desks.sql.

Rollback: the previous image runs on this schema.
