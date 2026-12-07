> Superseded: the store app is the Expo app, `apps/tokenrocket-native`. Follow docs/apps/native-publish.md. This list is for the older Capacitor shell and is kept until the first Expo build is approved.

# Publishing the TokenRocket app: the owner's steps

The app shell is built (`apps/tokenrocket`, release R2a prep, copied from the CarmaCars store app). What is left needs
the company's accounts and keys, so only the owner can do it. Keys and files go into GitHub's secrets or the server
env, never into the repository. `apps/tokenrocket/scripts/check-app.mjs` refuses a committed key or Firebase file.

| What | Cost | Time |
| --- | --- | --- |
| D-U-N-S number for Almash Inc. (if Almash does not have one yet) | Free | Up to 5 business days |
| Apple Developer Program, organisation (Almash Inc., shared by every Almash app) | US$99 a year | 1 to 3 days |
| Google Play Console, organisation (Almash Inc., shared) | US$25 once | A few days |
| Firebase project for TokenRocket (push alerts) | Free | 15 minutes |
| Builds (GitHub Actions, run by hand) | Free | About 30 minutes a build |

Apple shows the legal name of the enrolled company as the seller (Almash Inc.). Google Play shows the developer name
typed at sign-up.

## 1. Apple (once Almash Inc. is enrolled)

1. developer.apple.com/account, **Membership details**: the **Team ID** goes to GitHub as the variable
   `APP_APPLE_TEAM_ID` and to the server env under the same name (step 5).
2. **Identifiers**, **+**, **App IDs**, **App**: description `TokenRocket`, Bundle ID **Explicit** `ca.tokenrocket.app`.
   Tick **Associated Domains** and **Push Notifications**.
3. **Keys**, **+**: `TokenRocket push`, tick **APNs**, Sandbox and Production. Download the `.p8` once; it goes to
   Firebase (step 3).
4. App Store Connect, **Apps**, **+**, **New App**: iOS, name `TokenRocket`, English (Canada), bundle
   `ca.tokenrocket.app`, SKU `tokenrocket-ios`.
5. **Users and Access**, **Integrations**, **App Store Connect API**, **+**: `GitHub builds`, access **Admin**. Download
   the `.p8` once and copy the Key ID and Issuer ID (step 5).

## 2. Google Play

1. Play Console (Almash Inc. organisation), **Create app**: `TokenRocket`, English (Canada), App, Free.
2. After the first upload (step 6): **App integrity**, **App signing**: the SHA-256 fingerprints of the app signing key
   and the upload key go to GitHub and the server env as `APP_ANDROID_CERT_SHA256`, comma separated.
3. Optional: a service account with **Release to testing tracks** for TokenRocket; its JSON is the secret
   `PLAY_SERVICE_ACCOUNT_JSON`, so later builds upload themselves.

## 3. Firebase (push alerts)

1. console.firebase.google.com, **Create a project** `TokenRocket`, Google Analytics **off**.
2. **Add app**, Android, package `ca.tokenrocket.app`: download `google-services.json`.
3. **Add app**, Apple, bundle `ca.tokenrocket.app`: download `GoogleService-Info.plist`.
4. **Cloud Messaging**, **APNs Authentication Key**: upload the `.p8` from step 1.3 with its Key ID and the Team ID.
5. **Service accounts**, **Generate new private key**: its JSON goes to the server env as `FCM_SERVICE_ACCOUNT` (push
   is wired with the client portal in R2a).

## 4. Android upload key

```
keytool -genkeypair -v -keystore tokenrocket-upload.jks -alias tokenrocket-upload -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=TokenRocket, O=Almash Inc., L=Toronto, ST=Ontario, C=CA"
```

Keep the file and its password in the password manager. Google signs the published app with its own key.

## 5. Where each secret goes

GitHub, the TokenRocket repository, **Settings**, **Secrets and variables**, **Actions** (files as base64 text):

| Name | Kind | Value |
| --- | --- | --- |
| `APP_APPLE_TEAM_ID` | Variable | Team ID (1.1) |
| `APP_ANDROID_CERT_SHA256` | Variable | Two SHA-256 fingerprints, comma separated (2.2) |
| `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` | Secrets | App Store Connect API key (1.5) |
| `FIREBASE_IOS_PLIST_B64`, `FIREBASE_ANDROID_JSON_B64` | Secrets | The two Firebase files (3.2, 3.3) |
| `ANDROID_UPLOAD_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` | Secrets | The upload key (4) |
| `PLAY_SERVICE_ACCOUNT_JSON` | Secret, optional | 2.3 |

Server env (`/srv/almash/env/tokenrocket.env`): `APP_APPLE_TEAM_ID`, `APP_ANDROID_CERT_SHA256` (they turn on
`/.well-known/apple-app-site-association` and `/.well-known/assetlinks.json`, which answer 404 until then) and
`FCM_SERVICE_ACCOUNT`.

## 6. Build and test

1. Actions, **apps**, **Run workflow**: platform `both`, version `1.0.0`. A platform with missing secrets is skipped
   with a notice.
2. iPhone: TestFlight after about 15 minutes. Android, first time only: upload the `.aab` from the run's artifacts to
   **Internal testing** by hand, then do 2.2.
3. On both phones: the app opens `tokenrocket.ca/app`; staff sign-in reaches the portal; airplane mode shows the offline
   screen with **Try again**; a `tokenrocket.ca` link opens the app.
4. Fill the listings from `apps/tokenrocket/store` and `docs/apps/store-listing.md`, then submit for review. Submit
   only once R2 has client accounts: Apple refuses an app whose only content is a website for visitors (guideline 4.2).

A site release reaches the app at once. A store build is needed only when the app's own parts change.
