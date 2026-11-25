# Guide me coverage

Guide me (kit `guide-me`, migration `0040_guide_me.sql`) is in the staff header for every role and on the client portal home. Step files are `src/features/guide-me/flows/*.json`; `src/features/guide-me/flows.test.ts` checks each one with the kit's `checkFlows` (every `data-guide` name it points at is on a live screen). Runs are kept per person (`app.guide_me_run`); an Admin reads completions and drop-off with `app.guide_me_report`.

| Who | Workflow | Step file |
|---|---|---|
| Admin, Sales | Send a proposal | `tr-send-proposal.json` |
| Admin, Delivery | Run a project (start, deliver) | `tr-run-project.json` |
| Client | Accept your proposal | `tr-client-proposal.json` |
| Client | Follow your project | `tr-client-project.json` |

Not covered yet: Finance's invoices and crypto payments, and Report a problem (this build's own bug form); they need their `data-guide` anchors next.
