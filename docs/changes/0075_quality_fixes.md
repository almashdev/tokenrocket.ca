# 0075: faults found by breaking every flow (REQ-029)

- Money: a payment on its way is no longer called lost while a network cannot be read. A payment sent twice, in the wrong coin, or for a cancelled invoice is found and given to Finance. A price that cannot be right is refused. No quote, link or reminder for a cancelled project. A payment on its way stops a cancel or a void.
- Races: two sends of the enquiry form, two watcher runs, two invoices, two game taps and two email senders at the same moment each give one result.
- Email: quiet hours follow Toronto, not UTC. Notices kept for a summary go out after a switch back to instant.
- Closed work: a client cannot sign, answer or accept on a closed project. A new proposal reopens a closed account (audited). An open refund stops account deletion.
- Staff: to-dos are changed by their own team, enquiries by Sales or an Admin.

Test: db/tests/52_quality_fixes.sql.
