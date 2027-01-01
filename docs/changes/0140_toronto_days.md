# 0140: a day and a week are Toronto's everywhere (REQ-047)

- **A day early from 7 or 8 in the evening.** 0086 put the money desk, projects and the live page on the Toronto day. The rest of the database still asked the server for the day, and there it is already tomorrow: the days to launch in a lead's score, the day of a To do from a bug report, the "once a day" keys of an enquiry and of a data check reminder, and the dates of search facts.
- **KPIs and Reports began their week on Sunday evening.** A lead of Sunday 8:45 pm was counted in the next week, and a payment of the last evening of a month in the next month. Both functions work in Toronto time now.
- One loop goes over every function, so none is forgotten. A test refuses a function that takes a day, week or month from the server's clock.
- **In the code:** the payments file for the books writes the Toronto day and time, and `llms.txt` the Toronto day of the last change.
- **Left as they are:** the daily email limits (the mail services count their own day) and the month of an agent's allowance (one fixed month for every business).

Guide: none, no page works differently. What's new: release 2.20. Tests: `db/tests/61_toronto_days.sql` sets the clock to a Sunday at nine in the evening in Toronto. The other database tests use the Toronto day too, so they pass in the evening. Undo: a new migration with the earlier text.
