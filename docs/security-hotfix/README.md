## tokenrocket.ca

Patches: `tokenrocket.ca/0001-Security-validate-the-contact-form-strip-CR-LF-from-.patch`, `tokenrocket.ca/0002-Hosting-build-as-a-standalone-Node-server-for-the-co.patch`

- **0001** contact route: JSON object under 20 KB, typed and capped fields, valid email, known stage; CR, LF and other control characters stripped from every single-line field (subject, reply-to); 5 sends per 10 minutes per address and 60 overall, in memory.
- **0002** standalone build, Dockerfile, health routes, `@vercel/*` removed.
- Type errors: 0 / 2. Build: pass. Probes: missing fields 400; a project name with CR LF passes validation as one line; the fourth to sixth rapid posts get 429.
- Env (existing): `RESEND_API_KEY`. Server needs: no cron, no storage. The recipient mailbox is still a constant in the route.

