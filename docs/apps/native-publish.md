# TokenRocket app: publish steps

The app is `apps/tokenrocket-native` (Expo, React Native), bundle and package id `ca.tokenrocket.app`. The older shell in `apps/tokenrocket` and its workflow `apps` are not used for the stores. Keep `apps/tokenrocket/assets`: the app's icons are read from there.

Claude never types a password, a key or a code: paste each secret yourself. Secrets go in GitHub, this repository, Settings, Secrets and variables, Actions. "Base64" means the whole file as one line: `base64 -w0 file` (on a Mac `base64 -i file`).

## A. Once for all Almash brands (skip what exists)

1. **Apple Developer Program**, organisation, 99 USD a year. It asks for the company's D-U-N-S number (free, about 5 business days).
2. **Google Play Console**, organisation, 25 USD once.
3. **Expo account** (free): expo.dev, Account settings, Access tokens, Create token. Add it here as the secret `EXPO_TOKEN`.

## B. For TokenRocket (about 40 minutes)

4. **Firebase**, console.firebase.google.com: Add project `tokenrocket`. Add an Android app and an iPhone app, both `ca.tokenrocket.app`. Download the two files and add them as secrets, base64: `GOOGLE_SERVICES_JSON` and `GOOGLE_SERVICE_INFO_PLIST`.
5. **Apple push key**: developer.apple.com, Keys, plus, tick Apple Push Notifications, download. Upload it in Firebase, Project settings, Cloud Messaging, Apple app.
6. **Server file** for tokenrocket (paste it yourself): `FCM_SERVICE_ACCOUNT` (Firebase, Project settings, Service accounts, Generate new private key, on one line) and `APP_APPLE_TEAM_ID` (the 10 characters on developer.apple.com, Membership).
7. **App Store Connect**, appstoreconnect.apple.com:
   - Apps, plus, New App: iOS, name `TokenRocket: Web3 Marketing`, English (Canada), bundle id `ca.tokenrocket.app`, SKU `tokenrocket`. App Information shows the Apple ID (a number): add it as the variable (not a secret) `ASC_APP_ID`.
   - Users and Access, Integrations, App Store Connect API, plus, role App Manager. Add the secrets `APP_STORE_CONNECT_API_KEY` (the .p8 file, base64), `ASC_KEY_ID` and `ASC_ISSUER_ID`.
8. **Apple signing, one time, on your own computer** (Expo makes the certificate only while you are signed in to Apple). In a copy of this repository: `cd apps/tokenrocket-native`, `npm ci`, `npx eas-cli init`, `npx eas-cli credentials --platform ios`, choose production, sign in to Apple, choose to set up everything. Expo keeps the certificate for every later build.
9. **Google Play Console**: Create app, `TokenRocket: Web3 Marketing`, App, Free.
10. **Demo account for the reviewers**: make an empty mailbox that only the reviewers use, then tell Claude its address. Claude prepares the sample project for it. The mailbox password goes only in the two consoles' review fields.

## C. Build and submit

11. GitHub, Actions, `apps-native`, Run workflow, platform `all`. The build runs at Expo; the log has its link.
12. **First Android upload by hand** (Google asks for it once): download the `.aab` from the Expo link, Play Console, Testing, Internal testing, Create new release, upload. For later uploads make a service account with release rights (Google Cloud, Service accounts, a JSON key; then Play Console, Users and permissions, Invite, its address) and add the key as the secret `PLAY_SERVICE_ACCOUNT_JSON`, base64.
13. **Links that open the app on Android**: Play Console, Test and release, App integrity, App signing: copy the SHA-256 fingerprint into the server file as `APP_ANDROID_CERT_SHA256`. Until the values of 6 and 13 are set, the two link files answer 404 and email links open the website, where "Open the app" still finishes a sign-in.
14. Run the workflow again with Submit ticked: the build goes to TestFlight and to Play's internal test.
15. **Listing**: paste the texts and pictures from `apps/tokenrocket-native/store` and the answers from `docs/apps/store-listing.md` into both consoles. Then press Add for Review (Apple) and Send for review (Google).

Every new store version needs a higher number in `apps/tokenrocket-native/app.json`: `version`, `ios.buildNumber`, `android.versionCode` and `extra.build`.

## D. Check on a real phone before review (Claude cannot do this here)

Sign in from an emailed link, sign in as staff, turn alerts on and have a teammate send the project a message (the alert arrives and opens the page), lock and unlock with Face ID or a fingerprint, open an invoice PDF, add the widget to the Home Screen and the Lock Screen, choose a coin on an unpaid invoice and lock the phone (the card counts the rate down), long press the icon, open a link from an email.
