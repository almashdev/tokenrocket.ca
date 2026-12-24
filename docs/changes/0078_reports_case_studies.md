# 0078: results reports, case studies, published reviews and the client's path (REQ-030, REQ-031)

- Results reports: `app.project_report`, `report_figure`, `report_correction`. One a project a week. A figure without a source is refused by the table. The delivery lead or an Admin writes. A trigger refuses any change to a published report outside `app.report_save` with a correction note, and the old figures are kept.
- Reminder: `app.r2_jobs` opens one to-do for the lead of a live project with no report for `reports.remind_days` (8).
- Case studies: `app.case_study`, `case_study_result`. Figures come from published reports only. The client approves the exact text by a private link; a trigger refuses to publish anything else; the client can withdraw at any time, and a deleted account withdraws it.
- Reviews: `review.show_company`; the site shows them from `reviews.minimum_to_show` published ones (3), never under it.
- Payments, reads only: `units_text` prints every decimal; `crypto_pay_view` shows a transfer on its way first and leaves out an amount quoted before a part payment; `crypto_help` sends the client's message to Finance and credits nothing. `client_statement` and the payments in `invoice_doc` feed two PDFs.
- Backward compatible: new tables, one new column and patched functions that keep their answers and add fields. The previous image runs on this schema.
- Test: db/tests/51_reports_case_studies.sql. Schema marker 0078.

## For staff
- A project has **Reports**: write the week's figures with their sources, save a draft, publish. A mistake is fixed with a note the client sees.
- **Case studies**: start one from a delivered project, send it to the client, and an Admin publishes it once they approve.
