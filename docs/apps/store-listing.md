# The TokenRocket app: store listing and console answers

The texts and pictures are files in `apps/tokenrocket-native/store`; CI checks them against each store's limits (`node node_modules/@almash/kit/bin/native-store-check.mjs`).

| Field | App Store (`store/ios/en-CA`) | Google Play (`store/android/en-CA`) |
| --- | --- | --- |
| Name | `name.txt` | `title.txt` |
| Subtitle, short description | `subtitle.txt` | `short_description.txt` |
| Description | `description.txt` | `full_description.txt` |
| Keywords | `keywords.txt` | Google has no field: it reads the description |
| Promotional text | `promotional_text.txt` | none |
| What's new | `release_notes.txt` | `changelogs/1.txt` |
| Links | `privacy_url.txt`, `support_url.txt`, `marketing_url.txt` | Privacy policy: https://tokenrocket.ca/privacy |
| Pictures | The icon comes from the build; `store/screenshots/iphone-6.9` | `store/android/play-icon-512.png`, `feature-graphic.png`, `store/screenshots/android-phone` |

Category: **Business** in both stores. Price: free. No in-app purchase: invoices are for professional services done outside the app.

## How the app relates to crypto

It is a services agency's client app. It is not a wallet, an exchange, a token sale or a trading tool, and it holds no keys. One screen touches crypto: a client who pays an invoice in crypto sees the amount, the coin and our company's receiving address, and pays from a wallet outside the app. The review notes say this openly. A reviewer may still ask about that screen: answer with the review notes.

- Google Play, App content, **Financial features**: "My app doesn't provide any financial features".
- App Store, **Regulated or crypto features**: none to declare. If Apple asks: guideline 3.1.5 covers wallets, mining, exchanges, coin offerings and token rewards; the app has none of them.

## App Store: App Privacy

Tracking: **No**. All of it is linked to the person and used for **App Functionality**.

| Category | Type | Why |
| --- | --- | --- |
| Contact Info | Name, Email Address, Phone Number | The account, proposals and invoices (a phone number only if the client adds one) |
| Purchases | Purchase History | Invoices for our services and their payments |
| User Content | Customer Support | Messages and the live chat |
| User Content | Photos or Videos | Pictures our staff add to a problem report |
| User Content | Other User Content | Enquiries, change requests, reviews, signatures |
| Identifiers | User ID, Device ID | The account; the address of the phone for alerts, only when alerts are on |

No location. Face ID and fingerprints never leave the phone. No analytics or advertising kit is in the app.

## Google Play: Data safety

Collects data: **Yes**. Shares data: **No** (companies that work for us, such as the email and alert senders, do not count as sharing). Encrypted in transit: **Yes**. People can ask for deletion: **Yes**, in the app (Profile, Delete my account); web address https://tokenrocket.ca/account/profile.

| Type | Optional | Purpose |
| --- | --- | --- |
| Name, email address | No | App functionality, account management |
| Phone number | Yes | App functionality |
| Purchase history | No | App functionality |
| Other in-app messages | Yes | App functionality |
| Photos | Yes | App functionality (staff problem reports) |
| Files and docs | Yes | App functionality (staff uploads) |
| Voice or sound recordings | Yes | App functionality (a clip becomes words and is not kept) |
| Device or other IDs | Yes | App functionality (alerts) |

## Age rating and audience

App Store: answer **None** to every content question; messaging: people write only to our team; web access: no browser in the app. Result **4+**. Google Play: category Utility, Productivity, Communication or Other; people can interact: **No** (they write only to our team); digital purchases: **No**. Target audience **18 and over**. Ads: **No**. News app: **No**. Government app: **No**.

## Review access

App access (Google) and Sign-in information (Apple): the demo account's email address. The sign-in is an emailed link, so give the reviewers the demo mailbox's web address and its sign-in in the same place. The words are in `store/review_notes.txt`. Never put the mailbox password in the repository.

## Screenshots

`store/screenshots.json` lists the shots, their captions and sizes. The pictures in `store/screenshots` were drawn by the app's own code in a browser at the exact store size, with made-up sample data. Swap in captures from a real phone after the first test build if anything looks different there.
