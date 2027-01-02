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
| Pictures | The icon comes from the build; `store/screenshots/iphone-6.9`, `ipad-13`, `iphone-duo-outer`, `iphone-duo-inner` | `store/android/play-icon-512.png`, `feature-graphic.png`, `store/screenshots/android-phone`, `android-tablet` |

Category: **Business** in both stores; App Store second category **Productivity**. Price: free. No in-app purchase: invoices are for professional services done outside the app. Seller: the company that holds the store account (not decided in the accounts yet).

Search words: people in the Canadian stores look for this service as "crypto marketing", "web3", "token launch" and "community", so the name carries Web3 Marketing and the subtitle Crypto launch and community. The keywords add only other words (blockchain, token, agency, influencer, KOL, growth), and no other company's trademark.

## How the app relates to crypto

It is a services agency's client app. It is not a wallet, an exchange, a token sale or a trading tool, and it holds no keys. One screen touches crypto: a client who pays an invoice in crypto sees the amount, the coin and our company's receiving address, and pays from a wallet outside the app. The review notes say this openly. A reviewer may still ask about that screen: answer with the review notes.

- Google Play, App content, **Financial features**: "My app doesn't provide any financial features".
- App Store, **Regulated or crypto features**: none to declare. If Apple asks: guideline 3.1.5 covers wallets, mining, exchanges, coin offerings and token rewards; the app has none of them.

## App Store: App Privacy

Tracking: **No**. Used for **App Functionality**; name and email also for **Developer's Advertising or Marketing** (only people who agreed to marketing email). `app.json` (`ios.privacyManifests`) says the same.

| Category | Type | Linked to the person | Why |
| --- | --- | --- | --- |
| Contact Info | Name, Email Address | Yes | The account, enquiries, proposals and invoices |
| Contact Info | Phone Number, Other User Contact Info | Yes | Only if the person adds one (phone number, Telegram handle) |
| Purchases | Purchase History | Yes | Invoices for our services and their payments |
| Financial Info | Other Financial Info | Yes | A payment's coin, amount and public transaction, and a refund address |
| User Content | Customer Support | Yes | Messages and the live chat |
| User Content | Photos or Videos | Yes | Pictures our staff add to a problem report or their own page |
| User Content | Other User Content | Yes | Enquiries, change requests, reviews, signatures, staff file uploads |
| User Content | Audio Data | No | "Speak" turns a recording into words; the recording is not kept |
| Identifiers | User ID, Device ID | Yes | The account; this install; the phone's alert address when alerts are on |
| Diagnostics | Crash Data, Other Diagnostic Data | No | An error report with ids, email addresses and long numbers removed |

No location: the app asks for none. Face ID and fingerprints never leave the phone. No analytics or advertising kit is in the app.

## Google Play: Data safety

Collects data: **Yes**. Shares data: **No** (companies that work for us, such as the email and alert senders, do not count as sharing). Encrypted in transit: **Yes**. People can ask for deletion: **Yes**, in the app (Profile, Delete my account); web address https://tokenrocket.ca/account/profile.

| Type | Optional | Purpose |
| --- | --- | --- |
| Name, email address | No | App functionality, account management, developer communications, marketing (only if agreed) |
| Phone number, other info (Telegram handle) | Yes | App functionality |
| Purchase history | No | App functionality |
| Other financial info | Yes | App functionality (payment records, refund address) |
| Other in-app messages | Yes | App functionality |
| Other user-generated content | Yes | App functionality (enquiries, reviews, signatures) |
| Photos | Yes | App functionality (staff pictures) |
| Files and docs | Yes | App functionality (staff uploads) |
| Voice or sound recordings | Yes | App functionality; processed only, not kept |
| Crash logs, diagnostics | No | App functionality |
| Device or other IDs | Yes | App functionality (alerts, chat) |

## Permissions

The words the phone shows are in `apps/tokenrocket-native/app.json`.

| Permission | When | Words |
| --- | --- | --- |
| Microphone (iPhone, Android) | Press Speak | TokenRocket uses the microphone when you press Speak, to turn your words into text. |
| Camera, photo library (iPhone) | Choose a picture | For a problem report or your own page. Android blocks the camera and storage permissions and uses the system picker. |
| Face ID, fingerprint | The person turns unlock on | TokenRocket uses Face ID to unlock your account on this phone. |
| Notifications | The person turns alerts on | The system's own words. |

## Export, ads, account deletion

- Encryption: `usesNonExemptEncryption` is false: HTTPS and the phone's own encryption only.
- Ads: none.
- Account deletion in the app: Profile, Delete my account (type DELETE, then the emailed link). Web address for Google: https://tokenrocket.ca/account/profile. It is refused while an invoice is unpaid, a project is in progress or a referral reward is owed.

## Age rating and audience

App Store: answer **None** to every content question. Messaging and chat: **Yes** (people write only to our team and its automated assistant; nobody meets other users). Unrestricted web access: **No**. Advertising: **No**. Expected result **4+**: take the rating the form gives. Google Play: category Utility, Productivity, Communication or Other; people can interact: **No** (they write only to our team); digital purchases: **No**. Target audience **18 and over**. Ads: **No**. News app: **No**. Government app: **No**.

## Review access

App access (Google) and Sign-in information (Apple): the demo account's email address. The sign-in is an emailed link, so give the reviewers the demo mailbox's web address and its sign-in in the same place. The words are in `store/review_notes.txt`. Never put the mailbox password in the repository.

What to make before sending for review: a demo mailbox on a domain we own, and a client account for it with a live project that has a milestone waiting for approval, a weekly results report, a paid invoice and a message from the team.

## Screenshots

`store/screenshots.json` lists the shots, their captions, sizes and how each set was made: Apple sets from the Simulator pictures, Android sets drawn by the app's own code in a browser, all with made-up sample data. The kit tool frames each capture with its caption (`node node_modules/@almash/kit/bin/native-store-frame.mjs <captures>`, from kit 0.127.1); raw captures are not kept in the repo. Compare with the first test build on a real phone and take a screen again there if it looks different.
