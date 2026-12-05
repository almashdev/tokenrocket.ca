# 0048 referrals and reviews

Adds the staff Referrals and Reviews desks, the client Rewards page, the public review page `/review/[token]`, the short link `/r/[code]` and the first-party cookie `tr_ref` that remembers a referral code.

- Tables: referral codes, referral rewards, review requests and reviews. RLS on, no policy for `anon`.
- Door calls: referral and review reads and writes for staff, all through `app.door`.
- Setting: the client reward rate starts at 0 until the owner chooses it. Reviews show publicly only after `reviews.minimum_to_show` is reached (the SEO thread wires the public display).
- Open: the privacy and cookie text must mention `tr_ref`.
- Tests: `db/tests/22_referrals_reviews.sql`.
