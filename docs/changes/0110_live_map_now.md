# 0110: the live map asks who is here, one bar in the app, bug pictures in the background (platform REQ-112, REQ-120)

- Live map: every few seconds the page and the app ask only who is on the site now (`app.live_map_now`); the whole map is read again when a lead or an order came in, or once a minute. A person with two leads is live once, under the newest (the kit rule). The app has its own way in, `GET /live-map`, with the same roles as the page (Admin and Sales).
- App: one bar at the top of every tab and page, from one table (`apps/tokenrocket-native/src/bar-map.ts`): back, chat or alerts, share on public pages, search on lists, and three dots for the rest. The title moves into the bar when the page scrolls. There is no Call button, because TokenRocket has no phone line. A page behind an emailed link or a sign-in is never offered to share.
- Report a bug: the pictures go in the background and the report follows when they have arrived. A refused report takes its pictures away. Pictures that no report names go after 8 days (hourly job `bug_pictures`).
- App pages: one lead, one message and a proposal that was never sent now read right.
- Kit 0.85.1 for the site and the app.
- The staff and client guides say where the buttons are.

Backward compatible: three new functions, no column changes; the previous image runs on this schema. An installed app of an older version keeps working.
Test: db/tests/53_live_map.sql, db/tests/56_uploads.sql, tests/e2e/staff.spec.ts, tests/e2e/app-views.spec.ts, apps/tokenrocket-native/src/bar-map.test.ts.
