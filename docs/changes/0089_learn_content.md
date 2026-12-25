# 0089: guides say what the "just updated" line is (REQ-041, REQ-078)

- What: the staff guide and the client guide have a line, under "If something goes wrong", for the message "The site was just updated".
- Why: a page open during an update no longer reloads by itself, it shows that line with a Refresh button.
- Test: npm run learn:check; schema marker 0089.
