# The same word twice in an address (REQ-112)

Five staff pages with a search stopped on an address like `?q=a&q=b`: Activity, Audit log, Emails, Clients and Settings. The two places that read the word take it as text now. Every public, client, investor, staff and admin page was opened with each of its words doubled: no other page stopped.

Guide: none, nothing looks different. What's new: none. Test: `tests/e2e/break.spec.ts`.
