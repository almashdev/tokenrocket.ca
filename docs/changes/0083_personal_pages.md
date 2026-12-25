# 0083: personal pages for the people in Sales (REQ-115, REQ-041)

- What: a person in Sales, or an Admin, publishes one page about themselves at `/p/<handle>`: name, headline, photo, a few lines, the services they work on and the enquiry form. An enquiry from it is theirs at once, with source `page:<handle>`.
- From kit 0.52.0 `sql/personal-page.sql.tmpl`, with `app.staff` as the subject. The photo, the services, the text rules, the takedown and the own domain follow the template.
- Nothing is sold: TokenRocket takes crypto for projects only. Of `sql/plans.sql.tmpl` only what the pages need is here: `plan_subscription` (grants only), `plan_config`, `plan_of`, `plan_allows`, `plan_limit`, `plan_need_admin`, `plan_grant`, `plan_grant_end`. Left out: charges, cards, renewals, invoices, emails, `plan_list`, `plan_setting` and `plan_settings_set`. `plan_config` holds no price; `app.page_list` shows the grants.
- Enquiries: `app.page_lead` replaces the kit's `page_lead_new`. It checks the page and its limits, then calls `app.capture_enquiry`, so the email, countries, consent, emails and to-dos stay one rule. `capture_enquiry` gives the lead to the page's person, alerts and emails them, and starts no claim clock: such a lead never goes back to the pool by itself. A lead a colleague holds stays with the colleague.
- The cookie `ak_page` (30 days, first party) holds the address of the page a visitor opened, so a later enquiry from any form reaches the same person. The privacy policy has a new version that names it.
- No phone field anywhere, and no enquiry without an email.
- An unanswered lead of someone who left goes back to the pool within a minute. An address that was live once stays with its person.
- A suspended person's page is off at once; a page that is taken down answers 404.
- Own domains (part of the full page) are off until `pages.domain_target` is filled in. Before that the server needs a DNS name that is not proxied and Caddy `on_demand_tls` with `ask` set to `/internal/tls-allowed`. This repository does not set those up.
- Backward compatible: new tables, new functions and extra keys; the previous image runs on this schema.
- Test: db/tests/53_personal_pages.sql, tests/e2e/personal-page.spec.ts. Schema marker 0083.

## For staff
- Sales: **My page** in the menu. Admin: **Personal pages**.
