# A link to a record that is gone says so

The project, results reports, case study and proposal pages of staff answered a missing record with "Something went wrong" and opened a crash To do. They now say that the page is not there, in the portal, like the lead page. The app says "That does not exist." for a project and a proposal. One helper does it: `doorRecord` in `src/server/staff-session.ts`.

The secret scan read a made-up value in `db/tests/51_role_agents.sql` as a key and stopped the release. It is listed in `.gitleaksignore`: the test proves that such a value is removed.
