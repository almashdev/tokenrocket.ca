# 0107: guide tables on a phone, and an agent that answers the rest (almash REQ-112, REQ-050)

- Kit 0.82.0 for the site and the app. On a narrow page each row of a guide table is a block with the heading beside every value. The site's own rules for this are gone. The guides are published again with it.
- `app._agent_figure_error`: an answer that gives something away is refused with "leave that sentence out and answer the rest". Before, the agent handed the chat back and the visitor got no answer. The check is as strict as before. The agents are still switched off.
- Also with the kit: a mistyped email says what is wrong under its field, the search box lists the last five pages picked on that device, and a chat reply shows at once while it is sent.
- When Firebase or Apple refuses our keys for phone alerts, the push job fails and self-healing tells the Admins (almash REQ-120).
- Guide: none, the guide's words did not change. Tests: `db/tests/51_role_agents.sql`, `npm run learn:check`. Rollback: the previous image runs on this schema.
