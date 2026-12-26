# 0130: closed is closed, and no button that is always refused (REQ-112)

Found on a local copy with made-up people, by pressing every action of every staff role once on each app page (242), and again in every state of a project, a lead and a proposal (272). The website uses the same rules, so each fix is on both.

- **A project that ended kept asking.** A change that waited for a price or an answer stayed open after the project was closed or cancelled. The client's account said it waited for them and refused the answer; Sales kept the To do. `app.project_ended` withdraws it, takes back a deliverable that waited, and closes the To dos. The To do about money that goes back stays.
- **A lost lead kept its proposal.** The client could get a reminder and sign it. The proposal closes with the enquiry, without an email. Its link offers "Ask for a fresh proposal".
- **Buttons that never worked.** Finance, Delivery and a salesperson whose colleague holds the enquiry: every action on its proposal, and its status (the server let a colleague change the status; it refuses now). Finance: Add partner. Sales: the status of a lead they do not hold. Everyone: a price for a change on a closed project, Mark delivered with open milestones, Close with an open invoice. Each is gone, or a line says what has to happen first.
- **To dos of a colleague's lead.** Sales saw them with a link that answered "not found". `app.todo_shown` is one rule for Today, Tasks, Live now and the widgets.
- **A released lead stayed held.** "Hold 10 minutes" then "Release" left the lead closed to everybody until the time was over. Releasing frees it at once.
- **Two numbers for one thing.** New leads counted leads the list leaves out. Booked and Live on Projects counted two stages and opened one.
- **The hub** reads when a customer last ordered (`last_order_at`, hub 0044). The other new fields are about texts, which TokenRocket does not send.
- **Next.js 16.5.3**: a tab could lose its title after a very quick tap.

Tests: `db/tests/60_closed_is_closed.sql`, `src/server/mobile-views/staff-views.test.ts`. Rollback: the previous image works on this schema.
