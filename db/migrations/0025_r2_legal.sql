-- 0025 R2 legal texts: the terms now cover client accounts, proposals, statements of work, payments, refunds and
-- cancellations; the privacy policy covers client accounts, payments through the processor, signed documents and
-- texts on the shared line. Version 2 of each; version 1 stays on record. Plain drafts for counsel to review.
insert into app.legal_text (code, version, title, published_at, body) values
('terms', 2, 'Terms of Use', now(),
'## About these terms
These terms apply to your use of this website and of your TokenRocket client account. The work we do for a client is set out in that client''s signed statement of work; where the statement says nothing, these terms apply.

## No financial advice
TokenRocket provides marketing, community and launch planning services to project teams. Nothing on this website, in a proposal or in a statement of work is financial, investment, legal or tax advice. We do not sell tokens, and we make no statement or promise about token prices, exchange listings, trading volume or returns. No payment to us depends on one.

## Enquiries and proposals
Sending an enquiry does not create a client relationship. We may decline any enquiry, including enquiries from regions we do not serve. A proposal is open until the date it shows. A project begins when you accept the proposal and sign its statement of work electronically on the proposal page.

## Electronic signatures
You agree that your typed name on a proposal page is your signature, with the same effect as a signature on paper. We keep a certified copy of what you signed, with the record of when and how it was signed, in your client account.

## Prices, tax and payment
Prices are in the currency shown on the proposal. Canadian clients pay HST at the rate shown; clients outside Canada pay no Canadian sales tax. The deposit shown on the proposal is paid after you sign, and work starts once it is paid. Other invoices are due by the date they show. Card payments go through our payment provider; we never see or store your card number.

## Changes to the work
A change to the scope is asked for and priced in your client account, and starts only once you accept it there. An accepted change with a price is invoiced on its own.

## Refunds and cancellation
If you cancel before work starts, we refund the part of the deposit your statement of work shows. After work starts, the deposit is kept and you pay for the milestones already delivered. A refund goes back to the card or account the money came from.

## Your client account
You sign in with a one-time link sent to your email address. Keep access to that mailbox safe. You can ask us to close the account from its Profile page; invoices and signed statements are kept as business records.

## Content
The content of this site is ours or our licensors''. You may share links to it. You may not copy it for commercial use without written permission. The deliverables of a project become yours as your statement of work says.

## Liability
This site is provided as is. To the extent the law allows, we are not liable for loss arising from the use of this site or reliance on its content. Our liability for a project is limited as its statement of work says.

## Changes to these terms
We post a new version here with its date. When the terms change, your client account asks you to accept the new version at your next sign-in. A signed statement of work keeps the terms it was signed with.

## Governing law
These terms are governed by the laws of Ontario, Canada.

## Contact
Questions about these terms can be sent to the desk address shown on the contact page.'),
('privacy', 2, 'Privacy Policy', now(),
'## What this covers
This policy explains what TokenRocket collects through this website and your client account, why, and what you can ask us to do with it.

## What we collect
- **Enquiry details you give us:** your name, email address, phone number, project name, project stage, budget range, timeline, chain, the services you are interested in, links you share and your message.
- **Client account details:** your name, email address, company and a second contact if you add one, the proposals, statements of work, invoices, messages and approvals on your projects.
- **Signatures:** your typed name, the time, your internet address and browser, and a fingerprint of the exact text you signed, kept as the record of your signature.
- **Payments:** the amount, the date, the last four digits and brand of the card. Card numbers go straight to our payment provider and never reach us.
- **Consent records:** whether you agreed to receive marketing email, and when.
- **Visit data:** pages viewed, the referring site, campaign tags and device type, tied to a random identifier stored in your browser. We do not use third-party analytics or advertising pixels.

## Why we collect it
- To answer your enquiry, prepare a proposal and run the project you sign.
- To take payments, issue invoices and keep the records the law asks of us.
- To tell you about each step of your project by email, in your account and, when something is urgent such as a payment that did not go through, by text message.
- To understand which pages are useful and improve the site.
- To send marketing email only where the law allows it and you have not unsubscribed.

## Who sees it
Our staff and the service providers that run our systems for us (hosting, email delivery, the shared phone line, card payments, bot protection). They may only use your information to provide their service to us. We do not sell personal information.

## Texts
Texts come from a phone line shared by the businesses of our parent company and are signed by the person who sent them. Reply STOP and we stop marketing texts to your number; with STOP on, we also send no automatic project texts, and every update still reaches you by email and in your account.

## Where it is kept and for how long
Information is stored on servers operated for us and may be processed outside your country. Enquiries that do not become projects are deleted or anonymised after 24 months. Invoices, payments and signed statements of work are kept for as long as tax and business record law requires, at least seven years. Visit data is kept for 13 months.

## Your choices
You can ask us for a copy of your information, ask us to correct or delete it, or withdraw consent to marketing at any time. You can ask to close your client account from its Profile page. Every marketing email has a one-click unsubscribe link. Write to the privacy address shown on the contact page.

## Cookies
We use a small number of first-party cookies and browser storage entries: one to remember your cookie choice, and, if you accept analytics, a random visitor identifier. Client and staff sign-in each use a session cookie. The payment pages load our payment provider''s card form, which sets its own cookies to prevent fraud.

## Changes
We will post any change to this policy on this page with a new date.');

update app.schema_marker set version = 25, applied_at = now();
