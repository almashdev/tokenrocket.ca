# 0055 what's new

Staff see a "What's new" pop-up once after a release, and a link in the portal header opens it again (REQ-068 parity, kit 0.4.3 `whatsnew`).

- Table `app.staff_release_seen` (person, release): RLS on, no grant for any browser role or the service role.
- Door functions `release_seen` (read) and `release_seen_mark` (do), any staff role, door only. The pinned service list is unchanged.
- The words are in code: `src/features/whats-new/notes.ts` (checked by a unit test). Add a note when a release changes what staff do.
- Tests: `db/tests/25_whats_new.sql`, `src/features/whats-new/notes.test.ts`.
