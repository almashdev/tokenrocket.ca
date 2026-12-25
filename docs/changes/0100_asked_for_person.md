# 0100: live chat: a person asked for waits again, and agents answer sooner (almash REQ-050)

An automatic answer closed a live chat in the reply watch. When the visitor then tapped "Talk to a person", nothing opened it again: no To do after ten minutes, and the chat was not on the role agents' work list, which reads the same function. The hand-off line now opens it, from that moment.

An agent now takes a chat nobody has after about 2 minutes, not 10. A chat a colleague has keeps 10 minutes (it was an hour), and an agent stays out while a colleague types. Both waits are settings in `app.agent_setting`; the list of work is made once a minute. The agents are still switched off.

The site takes kit 0.73.6 (0.73.3: the bug window's circles stand level with their words, and dated releases show their date to investors; 0.73.4: the Save button in Lens can be read). The app keeps its version: nothing in it changed.

Guide: Agents in the staff guide. Tests: `db/tests/47_reply_watch.sql`, `db/tests/51_role_agents.sql`. Rollback: the previous image runs on this schema.
