# 0079: planning tool results on the enquiry, and "Packages from" on the site (REQ-029)

- `app.enquiry.plan`: the result of a free planning tool sent with the enquiry form (tool, title, readable lines, inputs). `app.enquiry_plan` keeps the known shape inside fixed limits; the column checks it again. A plan that does not fit is dropped, never the enquiry.
- The server works the lines out again from the tool's inputs (`src/features/tools/plan.ts`), so a visitor cannot write their own text as a result.
- `capture_enquiry`, `draft_save`, `lead_get` and `site_public` patched. `enquiry_received` and `staff_enquiry_new` name the plan.
- New setting `pricing.show_on_site` (off): the lowest active package price of each service in Admin > Prices, in US dollars, on the public site.
- Backward compatible: a new nullable column, one setting and extra keys in answers; the previous image runs on this schema.
- Test: db/tests/51_tool_plans.sql. Schema marker 0079.

## For staff
- A lead can carry a plan from our free tools: a readiness score, a launch timeline or an unlock schedule. It is on the lead page under **Plan from our tools**.
