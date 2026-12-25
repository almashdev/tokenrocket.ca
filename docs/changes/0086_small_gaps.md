# 0086: small gaps from the December tests (REQ-042)

- Referral rewards: the base is what was paid without tax and net of refunds. A refund lowers a reward still owed and opens a Finance to-do for one already sent; a client who pays again brings it back, never above what was recorded.
- Over-paid invoices: Payments lists the extra at its held rate. Finance credits it to an open invoice or records the transfer that sent it back; above the Finance limit an Admin records it. One transfer settles one extra, and a deposit takes a credit only once the statement of work is signed. The site never sends money.
- An unpaid deposit gets the overdue reminders once the statement of work is signed.
- Crypto recorded by hand posts to account 1100 (it was 1010, bank). No entry existed on a live site.
- Money, Payments and late milestones count days and months in Toronto time.
- Leads: Sales cannot merge a lead a colleague holds or claim one that is won, lost or spam.
- Clients: sign out on every device, which also ends alerts on their phones and unused sign-in links.
- Test: db/tests 14, 15, 17, 22 and 54.
