# 0040 Guide me

- What: the kit's `sql/guide-me.sql.tmpl` as it is (staff table `app.staff`, Admin `s.owner or s.role = 'admin'`), with no table grant to the server role (0013); clients are person kind `client`. The three Guide me functions join the pinned callable list in `db/tests/02_security.sql`; `06_internal.sql` pins the marker at 40 (it was left at 38 when 0039 landed).
- Screens: Guide me in the staff header (every role) and on the client portal home; `/api/guide-me` (staff, or `?as=client`), as the Almash site has it.
- Step files: `src/features/guide-me/flows/*.json`, checked by `src/features/guide-me/flows.test.ts` (kit `checkFlows`); coverage in `docs/guide-me-coverage.md`.
- Tests: `db/tests/98_guide_me.sql` (the kit's test, browser roles checked by their grants). `scripts/db-test.sh` grants the test helpers to the browser and server roles, so tests that switch roles run.
