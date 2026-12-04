# 0044: Admin > Clients shows the terms each client accepted

REQ-178 (CarmaCars, owner Nov 28): "whenever somebody signs in, there's a new agreement for any of the accounts ... the new agreement should just be a simple tap here to accept new terms". Round 6 of the port (REQ-003).

## What it does

- The one-tap acceptance exists here since R2: when `billing.terms_version` changes, a client's account home shows "Our terms have changed" with one button, "I accept the updated terms" (`app.client_post` kind `terms`).
- New: `app.admin_clients` returns `terms_version`, `terms_accepted_at` and `terms_current`, and Admin > Clients has a **Terms** column (current or older version, the version and when it was accepted).

## Not ported, and why

- Investors: the investor portal is the kit's `investor/` module; its terms screen is kit work (queued with the kit lead).
- Staff: staff sign in through the Almash hub, which holds staff agreements.

## Tests

`db/tests/43_self_heal.sql`, suite `r6 terms shown`.
