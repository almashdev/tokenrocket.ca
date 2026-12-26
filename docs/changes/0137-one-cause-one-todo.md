# 0137: one cause is one To do (REQ-112)

- **314 open To dos about one cause.** No email can leave before the domain is confirmed, and every alert to staff that failed opened a To do of its own. When the mail service refuses our own address, there is one To do for all of them now, and it closes when emails go out again. For staff, one To do per address. A client's email that failed keeps its own.
- **A closed To do came back** within 15 minutes, as long as the failed email was younger than 2 days. It stays closed.
- **Notes had no Organization and WebSite data for search engines.** The checks saw it only when the hourly job had published the notes before the audit ran, which stopped the release of b5eee86.

Guide: none. What's new: none. Tests: `db/tests/16_every_brand.sql`, the SEO audit of the smoke test, which publishes the notes first now. Undo: the function's text from 0033 in a new migration.
