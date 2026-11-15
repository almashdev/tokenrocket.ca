-- 0028 Legal texts for crypto payments: the terms (version 3) say how a payment in crypto is priced, matched,
-- confirmed and refunded; the privacy policy (version 3) lists wallet addresses and transaction hashes and drops cards
-- and texts; the statement of work (version 2) swaps its card line. Earlier versions stay on record. Plain drafts for counsel; the tax lines are for the accountant to confirm.
insert into app.legal_text (code, version, title, published_at, body) values
('terms', 3, 'Terms of Use', now(),
'## About these terms
These terms apply to your use of this website and of your TokenRocket client account. The work we do for a client is set out in that client''s signed statement of work; where the statement says nothing, these terms apply.

## No financial advice
TokenRocket provides marketing, community and launch planning services to project teams. Nothing on this website, in a proposal or in a statement of work is financial, investment, legal or tax advice. We do not sell tokens, and we make no statement or promise about token prices, exchange listings, trading volume or returns. No payment to us depends on one.

## Enquiries and proposals
Sending an enquiry does not create a client relationship. We may decline any enquiry, including enquiries from regions we do not serve. A proposal is open until the date it shows. A project begins when you accept the proposal and sign its statement of work electronically on the proposal page.

## Electronic signatures
You agree that your typed name on a proposal page is your signature, with the same effect as a signature on paper. We keep a certified copy of what you signed, with the record of when and how it was signed, in your client account.

## Prices and tax
Prices and invoices are in the currency shown on the proposal, US or Canadian dollars. Canadian clients pay HST at the rate shown; clients outside Canada pay no Canadian sales tax. The deposit shown on the proposal is paid after you sign, and work starts once it is paid. Other invoices are due by the date they show.

## Paying in crypto
You pay an invoice in a coin and on a network offered on its payment page, to the receiving address shown there, which belongs to TokenRocket. A stablecoin is counted one to one with the US dollar. For any other coin, and for a stablecoin against a Canadian dollar invoice, the page shows an amount at the market rate, held for the time it shows. Send exactly the amount shown, on the network shown: the amount identifies your payment.

A payment counts once your transfer has the number of network confirmations the payment page shows. Network fees are yours: if a fee is taken from the amount and less arrives, we credit what arrived and the rest stays due. If more arrives than asked, we refund the extra to an address you give us, or keep it toward your next invoice if you ask us to. A transfer that arrives after the held time is credited at the held rate; where the market moved, we may invoice or refund the difference.

A coin sent on a network the payment page did not show, or to an address other than the one shown, may not reach us and may not be recoverable; we will help where we can, but we cannot promise to recover it. Send only from a wallet or exchange account in your own name or your company''s. We may refuse or return a payment we cannot accept by law.

## Changes to the work
A change to the scope is asked for and priced in your client account, and starts only once you accept it there. An accepted change with a price is invoiced on its own.

## Refunds and cancellation
If you cancel before work starts, we refund the part of the deposit your statement of work shows. After work starts, the deposit is kept and you pay for the milestones already delivered. A refund is the invoice currency amount, sent in the coin you paid with (or another coin we agree with you) to an address you give us, at the market rate on the day it is sent. We send you the transaction so you can follow it.

## Your client account
You sign in with a one-time link sent to your email address. Keep access to that mailbox safe. You can ask us to close the account from its Profile page; invoices and signed statements are kept as business records.

## Content
The content of this site is ours or our licensors''. You may share links to it. You may not copy it for commercial use without written permission. The deliverables of a project become yours as your statement of work says.

## Liability
This site is provided as is. To the extent the law allows, we are not liable for loss arising from the use of this site or reliance on its content, or from a transfer sent on the wrong network or to the wrong address. Our liability for a project is limited as its statement of work says.

## Changes to these terms
We post a new version here with its date. When the terms change, your client account asks you to accept the new version at your next sign-in. A signed statement of work keeps the terms it was signed with.

## Governing law
These terms are governed by the laws of Ontario, Canada.

## Contact
Questions about these terms can be sent to the desk address shown on the contact page.'),
('privacy', 3, 'Privacy Policy', now(),
'## What this covers
This policy explains what TokenRocket collects through this website and your client account, why, and what you can ask us to do with it.

## What we collect
- **Enquiry details you give us:** your name, email address, phone number, project name, project stage, budget range, timeline, chain, the services you are interested in, links you share and your message.
- **Client account details:** your name, email address, company and a second contact if you add one, the proposals, statements of work, invoices, messages and approvals on your projects.
- **Signatures:** your typed name, the time, your internet address and browser, and a fingerprint of the exact text you signed, kept as the record of your signature.
- **Payments:** the coin, the network, the amount, the date, the transaction and the address it came from, and for a refund the address you give us. Transactions are public on their network; we never ask for or hold a private key or recovery phrase of yours.
- **Consent records:** whether you agreed to receive marketing email, and when.
- **Visit data:** pages viewed, the referring site, campaign tags and device type, tied to a random identifier stored in your browser. We do not use third-party analytics or advertising pixels.

## Why we collect it
- To answer your enquiry, prepare a proposal and run the project you sign.
- To match your payments to your invoices, issue receipts and refunds, and keep the records the law asks of us.
- To tell you about each step of your project by email and in your account. We do not send text messages.
- To understand which pages are useful and improve the site.
- To send marketing email only where the law allows it and you have not unsubscribed.

## Who sees it
Our staff and the service providers that run our systems for us (hosting, email delivery, bot protection, and the public network data and price services we read to see payments arrive). We look up transactions by our own receiving addresses; we send those services no name or email address. They may only use information to provide their service to us. We do not sell personal information.

## Where it is kept and for how long
Information is stored on servers operated for us and may be processed outside your country. Enquiries that do not become projects are deleted or anonymised after 24 months. Invoices, payments and signed statements of work are kept for as long as tax and business record law requires, at least seven years. Visit data is kept for 13 months. A transaction on a public network cannot be deleted by anyone.

## Your choices
You can ask us for a copy of your information, ask us to correct or delete it, or withdraw consent to marketing at any time. You can ask to close your client account from its Profile page. Every marketing email has a one-click unsubscribe link. Write to the privacy address shown on the contact page.

## Cookies
We use a small number of first-party cookies and browser storage entries: one to remember your cookie choice, and, if you accept analytics, a random visitor identifier. Client and staff sign-in each use a session cookie. The payment pages load nothing from another site.

## Changes
We will post any change to this policy on this page with a new date.');
update app.setting set value = '"2026-11-15.2"' where key = 'billing.terms_version';

-- The statement of work, version 2: payment in crypto in place of the card line (version 1 stays on record; statements
-- already signed keep their text).
insert into app.agreement_version (kind, version, title, body, body_sha256)
select 'sow', 2, title, b, app.sha256_hex(b) from (
  select title, replace(body, 'You pay by card through our payment provider, or by bank transfer when an invoice says so. Card numbers never reach TokenRocket.',
    'You pay in crypto, in a coin and on a network offered on the invoice''s payment page, to the TokenRocket address shown there. A stablecoin counts one to one with the US dollar; any other coin is priced at the market rate held on that page. A payment counts once it has the network confirmations the page shows. Network fees are yours.') b
  from app.agreement_version where kind = 'sow' and version = 1) v
where position('You pay by card' in b) = 0;
do $$ begin if not exists (select 1 from app.agreement_version where kind = 'sow' and version = 2) then raise exception '0028: the card line was not found in the statement of work'; end if; end $$;

update app.schema_marker set version = 28, applied_at = now();
