# 0128: whole jobs done by hand, one rule for who is on the site (REQ-112), and small phones (REQ-120)

Found by looking at every public and staff page at 320, 360, 375, 393, 430, 600 and 767 px, and by reading every scheduled job.

- **Who is here now.** The live map counted a visit for 2 minutes and stopped when the page closed. Visitors, Today and Live now used 5 minutes of their own, so "live" stood beside a map with nobody on it, and a person who read one page for longer than 5 minutes was missing. All of them now ask `app.visits_now()`.
- **Pages 0.** A visit without analytics consent kept no page count. `app.visit_pages()` takes the count of the live map, which keeps no trail of pages.
- **IndexNow.** A "no" from the search engines (key file not readable yet, too many requests) used up the five tries of every waiting page in 25 minutes and the job said "ok". Now only a page they call wrong uses a try, and the job fails so that the Admins hear of it.
- **Empty gap above lists.** The table classes `pt-6` and `pt-8` were also Tailwind's padding: lists with many columns started 32 px too low. They are `pt-some` and `pt-many` now.
- **Cut words.** "Unanswered" in the bottom bar and "Not connected" on Site health fit at 320 px.
- **"Discovery call".** The search pages and one note topic promised a call. TokenRocket has no phone line and writes by email, so they say that now.

Found by doing each role's whole job by hand in the app, and by putting 90 app screens beside the same website page:

- **Milestones could not change.** No page could move a date or take one out, although the refusal said "Finish or remove the open milestones first" and Today counted them as late. `app.milestone_change` (Delivery, Admin): a new date or a removal needs a reason and sends the client a message with it, as the statement of work promises; Take it back reopens one that waits for the client.
- **A lead could not be emailed from the app.** The Email box is there now. `door-parity.test.ts` fails when the website has a staff write the app has not.
- **The link to finished work was plain words** on the project page, in messages and in the app. It opens now (kit `links`). Staff see the note they sent.
- **"Emailed to them" when it was not.** A client whose address bounced: the project page says so before staff write.
- **A reminder by an agent** looked at the client's newest project, also when it was closed and an older one was live. It takes the live one first. This also made `51_role_agents.sql` fail now and then.
- **Books that showed zeros.** Without the USD to CAD rate no payment entered the books, and nothing said so: Accounting now says how many wait and why, and the Admins get one To do in place of one per payment.
- **0.00001 BTC as 4,000 dollars.** Linking a transfer to an invoice took any worth, and so did a payment written down by hand. Both are held to what the coin is worth (`app.crypto_worth_check`); with no price of the last 30 days an Admin links it.
- **A comma in the exchange rate** ("1,38") would have stopped every posting. Only a number is saved, and an old bad value reads as no rate.
- **Stored dates and codes** ("2027-01-02", "staff_enquiry_new") on six staff pages are words now.
- **Asked twice.** A client who had just signed was asked for a company or project name the lead had given. It is carried over.
- **Dates in the app** were typed as YYYY-MM-DD. A calendar opens now (kit 0.104.3).
- **The app looked like another product** in places: teal switches, two reds, raw dates, codes in the accounting text, a country as free text, an Admin home without the decisions and the money. All follow the website now.
- **Settings in the app** was one long page of raw values with "Emails to you" on top, and its search found nothing. It opens by section, with the names, help and checks of the website. The To do about the exchange rate opens Accounting.

Found in the live error log:

- **Emails about email.** While the sender address was not confirmed, the watch called each try of a waiting email a new problem and then "over again": about 500 staff emails in a day, all to go out at the moment email starts to work. One alert stays open now, it is not emailed, and an alert older than 4 hours is not sent late.

Tests: `db/tests/05_email.sql`, `db/tests/13_r2_projects.sql`, `db/tests/08_r1_finish.sql`, `db/tests/06_internal.sql`, `src/server/mobile-views/door-parity.test.ts`, `src/lib/countries.test.ts`. Rollback: the previous image runs on this schema.
