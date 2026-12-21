# 0071: cookie jar prize game (almash REQ-111, TokenRocket REQ-027, CarmaCars REQ-1250)

- Off by default. Settings group `game`: `game.on` (false), `game.prize` (empty), `game.valid_days` (30). No discount exists until an Admin writes the prize.
- `app.admin_setting_set` refuses `game.on = true` while the prize is empty, and refuses emptying the prize while the game is on.
- `app.game_play` (RLS, no browser grants), `app.game_start` (off, rate limit, one play a day per visitor), `app.game_claim` (name and email check, code `TR-XXXXXXXX`, a lead with source `game`, marketing consent only when ticked).
- Site: `src/features/game/JarGame.tsx` uses the kit jar (kit 0.45.1) in a popup 12 seconds after a page opens; `/api/game` runs honeypot, Turnstile on claim and the database rules.
- The prize is the written one for every player; the jar guess is for show. Nothing is invented: TokenRocket gives away only what the Admin types.
- Test: db/tests/99_cookie_jar_game.sql.
