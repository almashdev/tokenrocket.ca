# TokenRocket native app (Expo, React Native)

The store app for iPhone, iPad and Android, bundle and package id `ca.tokenrocket.app`. Real native screens, no web view: every page of the site and every portal (client, investor, staff, Admin) is a view document from the site's mobile API (`GET /api/m/v1/v/<path>`, `src/server/mobile-views` in the repo root), drawn by `src/ViewScreen.tsx`. A few screens draw themselves: home, chat, the enquiry form, sign-in, notifications and the Admin charts. `parity.json` maps every site page to its screen; CI fails on a gap.

- Sign-in: clients and investors with an emailed link, staff through the hub in the phone's browser. The token lives in the Keychain or Keystore only.
- Links: `https://tokenrocket.ca/...` opens the matching screen (`src/path.ts`). `tokenrocket://` stays as the fallback button when a phone keeps the link in its browser.
- Alerts: the phone's Firebase token goes to the site, which sends through Firebase. Android channel `alerts`.
- An older app and a newer server: `src/safe-doc.ts` turns a block this build does not know into one "update the app" line.

`npm ci`, then `npm test` and `npm run typecheck`. `npx expo prebuild` makes the native projects. The walk through every screen as every role is `tests/e2e/app-views.spec.ts` in the repo root. Store build and owner steps: `docs/apps/native-publish.md`. Listing: `docs/apps/store-listing.md` and `store/`.

When you change a version, change `version`, `ios.buildNumber`, `android.versionCode` and `extra.build` in `app.json` together.
