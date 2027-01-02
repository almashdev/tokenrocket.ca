# TokenRocket: notification registry (Dec 5 2026, checked Jan 2 2027)

Source: this repo's email catalogue plus the kit investor emails. Reference: the CarmaCars alert matrix. Email goes through the notification outbox (Amazon SES).

- Portals: public site, customer account and pay pages, staff, admin, investor, native app
- Push: FCM (src/server/jobs/push.ts)
- SMS: none
- In-app: staff alerts (`app.alert_rule`, `/staff/alerts`), client updates (`/account/updates`)

## Emails

| Code | Goes to | Category | Moment | Wired in code |
| --- | --- | --- | --- | --- |
| `enquiry_received` | visitor | transactional | A visitor sends the enquiry form | yes |
| `chat_reply` | visitor | transactional | Staff answer a live chat after the visitor left the page and left an email (once per ten minutes) | yes |
| `enquiry_reply` | visitor | transactional | The Sales agent answers an enquiry by email, twice at most and three days apart (0076) | yes |
| `enquiry_continue` | visitor | transactional | A visitor presses Save and finish later on the enquiry form | yes |
| `holiday_greeting` | client | marketing | On the day of each holiday, once, to clients who agreed to marketing email, when an Admin has switched it on | yes (migration 0110) |
| `campaign` | visitor | marketing | On the day and hour an Admin picked, once a person, to everybody who agreed to marketing email with a tick | yes (migration 0166) |
| `campaign_test` | staff | staff | An Admin presses Send a test to me on a marketing email | yes (migration 0166) |
| `client_next_project` | client | marketing | 60 days after a delivered project (setting), once, to clients who agreed to marketing email and have nothing open | yes |
| `game_code_ending` | visitor | marketing | Three days before a prize code ends (setting), once, to people who agreed to marketing email | yes |
| `lead_follow_up` | visitor | transactional | Staff tick leads under Gone quiet and press Send, once for each lead | yes |
| `enquiry_declined` | visitor | transactional | Staff decline an enquiry | yes |
| `enquiry_needs_info` | visitor | transactional | Staff ask a question about an enquiry | yes |
| `enquiry_finish` | visitor | transactional | Staff press Send the link to finish on an unfinished form, once | yes |
| `enquiry_unfinished` | visitor | transactional | A day after an enquiry was saved and not sent (setting), once | yes |
| `game_code` | visitor | transactional | A player gives an email address for the prize of the game | yes |
| `chat_received` | visitor | transactional | A visitor leaves an email address in the live chat, once a day for one address | yes |
| `staff_enquiry_new` | staff | staff | A new enquiry arrives | yes |
| `staff_enquiry_waiting` | staff | staff | A lead has no owner after the setting's minutes | yes |
| `staff_site_alert` | staff | staff | A site alert is raised | yes |
| `staff_ledger_statement` | staff | staff | The 1st of each month, to Finance and the Admins, once | yes |
| `push_stopped` | client | transactional | The phone service says every registered phone is gone, once a day at most | yes |
| `notify_digest` | client | transactional | A client chose a daily or weekly digest: one email of what was held, at 08:00 Toronto time | yes |
| `staff_notify_digest` | staff | staff | A staff member chose a daily or weekly digest: one email of what was held | yes |
| `admin_digest` | staff | staff | From 07:00 Toronto, to each Admin with staff emails held back the day before (0043) | yes |
| `staff_site_recovered` | staff | staff | A site alert clears | yes |
| `proposal_ready` | client | transactional | Staff send a proposal for an enquiry | yes |
| `proposal_reminder` | client | transactional | Two days before a sent proposal expires (setting) | yes |
| `proposal_start_near` | client | transactional | A proposal is not signed near the day the work must start: once 3 days before (setting) and once on the day | yes |
| `proposal_expired` | client | transactional | A proposal passes its date without being accepted | yes |
| `proposal_updated` | client | transactional | Staff change a proposal that is with the client, and leave the email on | yes |
| `proposal_withdrawn` | client | transactional | Staff withdraw a sent proposal | yes |
| `proposal_accepted` | client | transactional | The client accepts a proposal (the project is booked) | yes |
| `sow_signed` | client | transactional | The client signs the statement of work | yes |
| `invoice_ready` | client | transactional | A balance, change or other invoice is issued | yes |
| `payment_receipt` | client | transactional | An invoice is paid in full (its transfers confirmed on the network) | yes |
| `payment_corrected` | client | transactional | Finance voids, moves or splits a payment and presses Email the client | yes |
| `invoice_credited` | client | transactional | Finance takes part of an invoice without a project off, and leaves the email on | yes |
| `crypto_awaiting` | client | transactional | The client picks a coin on the payment page (once per invoice and coin in 6 hours) | yes |
| `crypto_seen` | client | transactional | The watcher sees the client's transfer on the network | yes |
| `crypto_underpaid` | client | transactional | A confirmed transfer is below the amount asked (beyond the tolerance) | yes |
| `crypto_overpaid` | client | transactional | A confirmed transfer is above the amount asked (beyond the tolerance) or the invoice was already paid | yes |
| `crypto_quote_expired` | client | transactional | The held amount expires with no transfer seen | yes |
| `crypto_dropped` | client | transactional | A transfer that was seen leaves the network before it confirms (the payment did not complete) | yes |
| `refund_issued` | client | transactional | A refund is sent from the wallet and its transaction recorded | yes |
| `payment_reminder` | client | transactional | Sales, Finance or an Admin sends a reminder for an open invoice by hand (one a day for a client) | yes |
| `balance_overdue` | client | transactional | An invoice is past its due date (every 7 days, 3 at most) | yes |
| `scope_change_quoted` | client | transactional | Staff price a change to the scope | yes |
| `scope_change_expired` | client | transactional | The price of a change passes its last day without an answer | yes |
| `scope_change_reminder` | client | transactional | Three days before the price of a change closes (setting), once | yes |
| `project_price_changed` | client | transactional | The client accepts a change that lowers the price, or that uses up money on its way back | yes |
| `milestone_done` | client | transactional | Delivery marks a milestone done | yes |
| `deliverable_ready` | client | transactional | A milestone that needs the client's approval is delivered | yes |
| `project_started` | client | transactional | Work starts on a project | yes |
| `project_delivered` | client | transactional | Every milestone is done and the project is delivered | yes |
| `project_step_corrected` | client | transactional | Staff put a milestone or a project step right and tick Tell the client | yes (migration 0165) |
| `project_cancelled` | client | transactional | An Admin cancels a project | yes |
| `client_staff_message` | client | transactional | Staff write to the client from the project page | yes |
| `client_data_check` | client | transactional | Staff remind a client of details to check (at most once a day) | yes (migration 0067) |
| `account_security_notice` | client | transactional | A new sign-in, a changed second contact, or a deletion request on a client account | yes |
| `client_sign_in_link` | client | transactional | A client asks for a sign-in link | yes |
| `staff_proposal_accepted` | staff | staff | A client accepts a proposal | yes |
| `staff_payment_received` | staff | staff | An invoice is paid in full | yes |
| `staff_approval_needed` | staff | staff | A refund above the Finance limit waits for an Admin | yes |
| `staff_client_message` | staff | staff | A client writes on a project | yes |
| `staff_change_request` | staff | staff | A client asks for a scope change | yes |
| `staff_change_answered` | staff | staff | A client accepts or declines a priced change | yes |
| `staff_milestone_answered` | staff | staff | A client approves a deliverable or asks for changes | yes |
| `staff_evening` | staff | staff | At the evening hour (setting), to each person who switched it on, when something of today is still open | yes (migration 0166) |
| `staff_weekly` | staff | staff | On Monday at the digest hour, to each person who switched it on, with the numbers of last week | yes (migration 0166) |
| `staff_calendar_invite` | staff | staff | A milestone or the start of a project a person leads is planned, moves or goes, when the person switched calendar invitations on | yes (migration 0166) |
| `staff_digest` | staff | staff | Daily at the digest hour, to each active staff member | yes |
| `client_joined` | client | transactional | An Admin joined two accounts of one person: to the address that is kept | yes (migration 0165) |
| `client_join_confirm` | client | transactional | The same, to the second address, with the link that confirms it. Sent again when that address asks for a sign-in link before it confirmed | yes (migration 0165) |
| `client_delete_confirm` | client | transactional | A signed-in client types DELETE on the profile (app or site): the one-time link that deletes the account | yes (migration 0059) |
| `client_deleted` | client | transactional | The client's account is deleted (the last email to that address) | yes (migration 0059) |
| `report_ready` | client | transactional | A weekly results report is published, or corrected | yes (migration 0078) |
| `case_study_ready` | client | transactional | Staff send a case study for the client's approval | yes (migration 0078) |
| `staff_case_study_answered` | staff | staff | A client approves, declines or withdraws a case study | yes (migration 0078) |
| `review_request` | client | transactional | Staff ask a client for a review of a delivered project | yes (migration 0048) |
| `staff_review_received` | staff | staff | A client sends a review | yes (migration 0048) |
| `document_to_sign` | signer | transactional | Staff send a document to be signed: each signer gets a private link | yes (documents to sign) |
| `document_reminder` | signer | transactional | Staff remind a person who has not signed yet, once a day at most | yes (documents to sign) |
| `document_signed` | signer | transactional | Everyone has signed and the signed PDF is ready | yes (documents to sign) |
| `document_withdrawn` | signer | transactional | Staff withdraw a document that somebody had signed: sent to the people who signed | yes (documents to sign) |
| `staff_document_signed` | staff | staff | Everyone has signed and the signed PDF is ready: sent to the staff member who made it | yes (documents to sign) |
| `referral_reward_owed` | client | transactional | A referred project has paid and a reward is recorded | yes (migration 0048) |
| `referral_reward_paid` | client | transactional | Finance marks a referral reward as sent | yes (migration 0048) |
| `investor_sign_in` | investor | account | An investor asks to sign in | yes (kit investor/email.ts) |
| `investor_invite` | investor | account | Staff invite an investor | yes (kit investor/email.ts) |
| `investor_document_updated` | investor | transactional | An investor document is updated | yes (kit investor/email.ts) |

## Gaps against the CarmaCars standard

Checked against the code on Jan 2 2027: no gap is open.

- Payment failed (`crypto_dropped`) and `account_security_notice`: 0056. Review request after delivery: `review_request`, 0048.
- Kit: one pinned version for the site and the app (`package.json`), email through Amazon SES only (`emails/emails.test.ts` reads the provider of every template).
- Texts and calls: none, by the owner's decision (REQ-011). Updates go by email, in the account and as alerts of the phone app.
- Who is alerted, how loud and on or off: `app.alert_rule`, changed by an Admin at `/admin/alerts` (`src/app/admin/alerts/page.tsx`). Each person sets quiet hours at `/staff/alerts`.
- The investor portal emails are in the table above and leave in the TokenRocket frame.
- A new email or event with no row here fails the build: `almash-check-notification-registry` and `almash-notification-map` in `.github/workflows/ci.yml`, both tried with a missing row in `src/lib/notification-registry.test.ts`.
