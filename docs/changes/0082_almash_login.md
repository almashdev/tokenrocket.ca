# 0082: sign in with one Almash account, and the company name (REQ-036, REQ-037)

- **Clients can use one Almash login** on the sign-in page and in the phone app. The hub proves the email address; the account must be open here already (it starts with an accepted proposal). A new address is told so and nothing is made. The emailed link works as before.
- **The app** opens the login in the phone's own browser. It keeps a secret that never goes through the browser, so the one-time code in the link is of no use to anyone else.
- **The company name is one setting** (Legal name in Admin > Settings). The terms, the privacy policy and About name the company; the footer and emails follow the same setting. It was empty and is now Almash Corp.
- The hub switches the login on per business. Deploy first, then switch it on.
- Backward compatible: one new function and a setting.
- Test: db/tests/13_r2_projects.sql, tests/e2e/client-path.spec.ts, apps/tokenrocket-native/src/account.test.ts. Schema marker 0082.
