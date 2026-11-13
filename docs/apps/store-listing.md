# The TokenRocket app: store listing drafts

Drafts for App Store Connect and Play Console (`docs/apps/publish.md`, step 6.4). The texts are files, one per field,
in the layout the stores' upload tools use, checked against each store's limits, other brands' names and promise
wording on every CI run (`apps/tokenrocket/scripts/check-app.mjs`).

| Field | App Store (`apps/tokenrocket/store/ios/en-CA`) | Google Play (`apps/tokenrocket/store/android/en-CA`) |
| --- | --- | --- |
| Name | `name.txt` (30 max) | `title.txt` (30 max) |
| Subtitle / short description | `subtitle.txt` (30 max) | `short_description.txt` (80 max) |
| Description | `description.txt` (4000 max) | `full_description.txt` (4000 max) |
| Keywords | `keywords.txt` (100 max, commas, no spaces after them) | none |
| Promotional text | `promotional_text.txt` (170 max) | none |
| What's new | `release_notes.txt` | `changelogs/1.txt` |
| Links | `privacy_url.txt`, `support_url.txt`, `marketing_url.txt` | Privacy policy: https://tokenrocket.ca/privacy |
| Graphics | The icon comes from the build | `store/android/play-icon-512.png`, `store/android/feature-graphic.png` |

Category: **Business** (App Store and Google Play). Price: free. No in-app purchases: projects are services paid by
card through Stripe, which both stores allow outside their billing. **No crypto feature in the app**: no wallet, no
token, no crypto payment (crypto invoices open the site in the browser), so neither store treats it as a financial or
crypto app. The listing never mentions prices, listings or returns of any token.

## One app for clients and staff

One app, **TokenRocket**: the signed-in person's role opens their portal (client from R2, staff now). Apple's guideline
4.3 refuses near-identical wrapper apps, and one listing keeps one set of keys, one Firebase project and one review.

## Privacy: App Store "App Privacy" answers

Data used to track you: **No**. Everything below is linked to the person and used for **App Functionality** (and
**Customer Support** where marked) only.

| Apple category | Data type | Why |
| --- | --- | --- |
| Contact Info | Name, Email Address, Phone Number | Account, proposals, invoices; support |
| Financial Info | Payment Info | Card payments (Stripe processes them; we keep the brand and last four digits) |
| User Content | Photos or Videos, Other User Content | Files added to a project; signatures |
| User Content | Customer Support | Messages to our team |
| Identifiers | User ID; Device ID | The account; the push address of the device (only with alerts on) |
| Purchases | Purchase History | Invoices and receipts |
| Usage Data | Product Interaction | Pages visited, for support and fraud prevention |

No location is collected. Face ID and fingerprints never leave the phone.

## Privacy: Google Play "Data safety" answers

Collects data: **Yes**. Shares data: **No** (service providers that act for us: Stripe, Amazon SES, Resend, Quo,
Firebase). Encrypted in transit: **Yes**. Deletion on request: **Yes** (in the app from R2a and at
https://tokenrocket.ca/privacy). Types: personal info (name, email, phone), financial info (payment info), photos and
files, messages, app activity (page views), device IDs (push address, optional).

## Age rating

App Store: **None** to every content question; unrestricted web access **No** (the app opens only tokenrocket.ca,
Stripe and the form check; other links open the browser). Result **4+**. Google Play: category **Utility, Productivity,
Communication or Other**, users interact **Yes** (messages with our team only), digital purchases **No**. Target
audience **18 and over**.

## Review notes (draft)

A demo client account on `example.test` with a sample project (created on the live site for the review, removed after),
and the sentence: "TokenRocket is a services agency. The app shows a client's project, proposal, invoices and messages.
It has no crypto trading, wallet or token feature."
