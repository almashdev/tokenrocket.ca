# TokenRocket native app (Expo, React Native)

The store app for iOS and Android, bundle and package id `ca.tokenrocket.app`. Real native screens (not a web wrapper) that talk
to the site's mobile API, `/api/m/v1` (`src/server/mobile.ts`): Projects (status, next milestone, what is due), Updates,
Support, and Settings (notification choices per topic and channel with locked types, quiet hours, instant/daily/weekly, phone
alerts, Face ID or fingerprint unlock, account deletion link, sign out). Sign-in is the emailed link; the link opens the app
(universal links and app links for `tokenrocket.ca/account`). The token lives in the Keychain or Keystore only.

It replaces the Capacitor shell in `apps/tokenrocket` for the stores (that folder stays until the first Expo build is approved).
Published under TokenRocket's own Apple and Google accounts, never another brand's.

Phone alerts: the app registers an Expo push token; the site's `push` job sends through Expo (APNs and FCM keys go in the Expo/EAS project, see OWNER_STEPS). Payments and the full project page open on the site.

## Build

`npm install` here, then `npx expo prebuild` and `eas build --profile production` (EAS needs the Expo account and the store keys:
`docs/handoff/OWNER_STEPS.md`). `npm test` runs the API client tests without installing anything. CI type-checks the app
(`native` job in `.github/workflows/ci.yml`).
