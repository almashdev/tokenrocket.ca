# 0101, 0102: a proposal nobody signed near its start is chased (almash REQ-112)

- What: the last day the work can start is the client's launch day less the weeks in the proposal (`app.proposal_start_by`; a client always has two days with a new proposal). Without a launch day, an accepted proposal with no signature counts from three days after the client accepted. A sent proposal without a launch day has only its closing date, as before.
- From 3 days before (setting `proposals.start_warn_days`): the client gets one reminder, and one on the day (email, app alert and account: `proposal_start_near`). Sales get one To do, on the name of the person who wrote the proposal, and an alert that comes back: `proposal_unsigned` once a day, `proposal_unsigned_late` every 4 hours from the day itself, 9 am to 8 pm Toronto time. Closing the To do stops it. A signature closes it by itself.
- The two reminders of a proposal (this one and the one before it closes) are at least 20 hours apart.
- Where: the client's proposal page, the staff proposal page and both pages in the app say the day (`src/lib/start-by.ts`). `app.r2_jobs` runs it every 5 minutes. `app.watch_open` and `app.watch_sync` are the watch part of the kit's `sql/start-watch.sql.tmpl` (0.75.0), without its table grant.
- 0102 publishes the guide text: staff "Write and send a proposal", client "Your proposal", Admin settings.
- Tests: `db/tests/57_proposal_start_watch.sql`, `src/lib/start-by.test.ts`, `tests/e2e/proposal-start.spec.ts`. Rollback: the previous image runs on this schema.
