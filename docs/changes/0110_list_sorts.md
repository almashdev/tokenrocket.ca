# 0110: find, filter and sort every staff list (almash REQ-112)

- Every table of the portal with 8 rows or more has a box to find a row, filters for columns such as Status, and the order. The order is kept per person (`app.list_sort`), the filters on the device. Shared part: kit 0.92.0 `list`, wired in `Table` of `src/features/portal/ui.tsx`, so an Admin and every staff role have it.
- Activity, Audit log, Emails, Clients and Projects keep the search they had: one search for each list. Projects and Enquiries keep their status tabs and get no second status filter. Reports and Accounting keep their rows as they are.
- Today counts late projects, as many as **Projects, Late** lists. Before, it counted late milestones, which could be more than the projects in the list it opened.
- Calm pages: 9 long texts are shorter, and the density check in the lint keeps it so. The pages of one lead and one project are let through: most parts show only at their own stage.
- The jobs of every N minutes no longer all start in the same minute, and a browser crash says which part of the site failed.
- Tests: `db/tests/58_list_sorts.sql`, `tests/e2e/lists.spec.ts`. Rollback: the previous image runs on this schema.
- The launch steps on the home page use their own style names (`ltrack`), because the list tools use `lt`.
