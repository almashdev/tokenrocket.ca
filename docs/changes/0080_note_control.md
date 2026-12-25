# 0080: an Admin can take a note down, and the playbook library opens (REQ-085, REQ-033, REQ-023, REQ-024)

- Admin > Notes lists every note of the quiet blog, says who wrote it (by hand or by the model) and takes one down or puts it back. Before this, a note written by the model could only be removed in the database.
- When the model writes a note that fails the checks, the failure raises the site alert for the job "notes write". Before this it was lost.
- /notes has the site's own look, and while it has no notes it says so and is not indexed.
- New library at /playbooks: 13 guides with sources and dates.
- Search pages say what the open token list and the census know about a coin or a place, and what the official pages of the UK, the EU, Canada and the US say.

Test: db/tests/45_quiet_blog.sql; src/features/playbooks/playbooks.test.ts; src/lib/seo-grid/*.test.ts.
