# 0144_follow_ups: every lead is followed up, up to four messages in all (platform REQ-145)

Before: one check of a lead after two days, once. The agent's own limit was two agent emails ever. Nobody was told when follow-ups ran late.

Now: when somebody does not answer, the Sales agent writes again about 1, 2 and 4 days after our last message, between 9 am and 8 pm in Toronto. With the first answer that makes four messages. The count starts again when they write to us.

It stops when they answer by email, form or chat, have a project with us, say no or unsubscribe, when a colleague takes the lead or sends the Gone quiet email, while an open To do about one of their leads or chats waits for a person, and for two days after an email that a person of ours wrote. Two leads of one address count as one person, and a reminder that the site sent counts as a message. Each message is a new one, about what they asked: the rules are in `docs/agents/sales.md`.

An email from somebody a colleague already talks to is that colleague's lead for an hour. Without an answer by then an agent answers it, so nobody waits for a person who is away. An emailed question about a running project or an open enquiry, and one to the privacy desk, gets its answer and no follow-up.

When more than three are late by a day, or one by two days, one To do tells it. It closes itself when none is late.

Email only: this business has no phone line.

Test: `db/tests/99_zzzzzzzzzzzzzzzzzzzzzzz_follow_ups.sql`.
