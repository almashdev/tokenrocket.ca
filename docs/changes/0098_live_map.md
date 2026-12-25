# 0098: the live map (REQ-112, REQ-001)

- Visitors (Admin and Sales) opens on a street map or a globe: who is on the site now, today and in the last 7 days, with the week's leads and projects, and a list beside it that says the same. The dots a country are gone from the site; an older phone app still draws them.
- The page says it is still open every 45 seconds, so a reader stays on the map and leaves it 2 minutes after closing. Staff, bots and private links are never on it.
- `app.visit_live` keeps the page, the source, the device and the place, rounded to about 1 km, for 8 days. No name, email or address. The privacy policy says so (a new version; the earlier ones stay on record).
- The signed internal route `GET /internal/v1/live-map` gives the hub the same data for Admin and Sales.
- The map's files come with the build from our own server. Street detail needs the server's tiles at `/live-map/tiles/`; without them the bundled outlines are drawn.
- Phone app: the Visitors page sends the map's data; the app draws streets once it has the native map part (Expo 58).
- A colleague's lead stands on the map without a link for Sales, because its page is open to that person and Admin only.

Kit 0.73.0. Test: db/tests/53_live_map.sql; tests/e2e/staff.spec.ts; scripts/smoke.ts.
