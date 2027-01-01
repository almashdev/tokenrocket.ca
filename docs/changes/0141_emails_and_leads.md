# 0141 Emails and leads (REQ-150)

- New emails: `chat_received`, `game_code`, `enquiry_unfinished`, `enquiry_finish`, `enquiry_needs_info`, `enquiry_declined`, `lead_follow_up`, `scope_change_reminder`, `scope_change_expired`, and two marketing ones, `game_code_ending` and `client_next_project`.
- New table `app.enquiry_link`: more than one link opens a request page, and a link may carry a question. The key is stored as a hash.
- New columns: `lead` (followed_up_at, hot_alerted_at, unassigned_last_at, unassigned_times), `scope_change` (answer_by, reminded_at, status expired), `enquiry_draft` (reminded_at, reminder_hash), `game_play` (valid_until).
- New jobs in `src/server/jobs/tick.ts`: lead_alerts (every minute), enquiry_remind and change_answers (every 15 minutes), offers (every hour). Emails of a job go out between 9:00 and 19:00 Toronto time.
- New alerts: `lead_hot` (urgent) and `lead_answered`. `lead_unassigned` comes back at most 3 times while nobody takes an enquiry, after 30, 60 and 120 minutes, one alert for all that wait. Enquiries that wait at the release are not told again.
- The site still writes nothing to a person who typed in a form and did not send it: the privacy policy says that a person does. A person presses the button.
- First run: a saved enquiry older than 4 days, a code without a last day and a project delivered more than 67 days ago get nothing. Prices of changes that wait today get 14 days from today.
- The notes about an address in the chat and a game code go out 30 times a day at most, together, so they never use up the day's email limit.
- Gone quiet leaves out everybody who wrote to us since our last email: chat, forms, a saved enquiry, a project message. Answers by email are in the desk mailbox, and the page says so. The Sales agent does not write again to a lead who got that email.
- Marketing emails need consent, our mailing address and the switch for greetings. No switch was turned on.
- Roles: the lead buttons are for the person who holds the lead and for Admins, on the website and in the phone app.
- Test: `db/tests/99_zzzz_emails_and_leads.sql`, `emails/emails.test.ts`, `src/server/mobile-views/staff-views.test.ts`.
- Rollback: write 0 in the settings for the hours and days, and switch the alerts off. The image before this one runs on the new database.
