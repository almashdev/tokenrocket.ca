# 0027 to 0029: crypto payments in place of cards, no texts

Owner decision 2026-11-15: TokenRocket is paid in crypto to its own wallets, not by card, and does not text on the
shared line. New code: no inventory row covers crypto to own wallets.

| Migration | What it does |
| --- | --- |
| `0027_crypto_payments` | Drops the card processor's tables and functions (0022's pay links, customers, disputes, unlinked payments, payouts, webhook events) and every text (urgent notice texts, the lead text). Adds coins (`crypto_asset`), receiving wallets (`crypto_wallet`, public addresses only, one active per network, keys and phrases refused by function and by check), per-invoice Bitcoin addresses, pay links, quotes (held rate, unique tagged amount), transfers, a crypto ledger (`payment`), refunds sent by hand with their hash. The watcher's functions (`crypto_watch_list`, `crypto_transfers_save`, `crypto_tick`) and the page's (`crypto_pay_begin`, `crypto_pay_view`, `crypto_quote_prepare`, `crypto_quote_make`) are the only new server calls. |
| `0028_crypto_legal` | Terms and privacy version 3 (paying in crypto, wallet addresses and transactions, no texts); the statement of work version 2 (the crypto payment line); clients accept the new terms at their next sign-in. |
| `0029_learn_content` | Guides and academy regenerated: Wallets, Paying in crypto, Money for Finance, no texts. |

Rules and their tests (`db/tests/14_crypto.sql`, `13_r2_projects.sql`): a key or phrase is never stored; one wallet per
network; a stablecoin in its own currency is one to one; the quoted amount must match the rate; two watched amounts on
one address never match; a transfer is applied once and only after its confirmations; exact, own-address and single
quote matching, else Finance; dust and transfers older than the watch are not taken; under within 0.5 percent is paid,
below it the share is credited; over 1 percent or a second payment is flagged; late transfers keep the held rate and
open a check for volatile coins; dropped transfers reopen their quote; voiding cancels the open quote; refunds go to a
valid client address on the right network, never our own, within the Finance limit or with a second Admin, and are
recorded once with their hash.
