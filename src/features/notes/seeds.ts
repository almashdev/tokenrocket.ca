// REQ-085: the starting posts of the quiet blog, written by hand. Added to the database by the notes job (kit syncSeedTexts); a post an
// Admin took down (Admin > Notes) stays down. Checked by notes.test.ts.
export const NOTE_SEEDS: Record<string, string> = {
  'changing-the-scope-of-a-project-halfway-through': `---
title: "Changing the scope of a project halfway through"
description: "How scope changes work at TokenRocket: asking in your client account, getting a price there and starting only when you accept."
topic: scope-change
persona: delivery
tags: process
date: 2026-12-06T16:20:00Z
---
Almost every project changes after it starts. You learn something from the first milestone, a partner asks for a feature, or the market moves and your plan with it. That's normal. What causes trouble is when the change happens in a chat thread and nobody writes down what it cost.

## Where the change goes

You ask for a change in your client account. It isn't a side conversation, and it isn't an email to someone's inbox. The request sits next to the project it affects, which means the milestones, the messages and the signed statement of work are all one click away.

We price the change in the same place. You see what it adds, and you see it before anything starts. If the number surprises you, you can say so, change the request or drop it, and nothing has been spent.

A change begins only when you accept it. That's the key rule. There's no work happening on an assumption that you'll agree later, and no bill for something you never saw priced.

For you, it's a guarantee that the project can't quietly grow in cost. For the delivery team, it's a clear record of what was asked and what was agreed. When both sides can open the same page and read the same words, most disagreements about scope never start.

## How to ask for a good change

A few habits make the request easier to price.

- Say what you want to be true at the end, not just what to build.
- Mention any date that can't move, such as an event or a listing.
- Say which earlier milestone it touches, if you know.

## The milestones still matter

A change can move a milestone or add one. Look at the dates after you accept it, because a new feature in the middle of a project can push the later items. If something has to give, it's better to decide that on purpose, in the account, than to discover it near the end. And if you're not sure whether a request counts as a change at all, ask the delivery team before you write it up. They'd rather talk it through for two minutes than price something that was already included.
`,
  'paying-a-project-deposit-in-crypto-step-by-step': `---
title: "Paying a project deposit in crypto, step by step"
description: "How the deposit works at TokenRocket: choosing a coin and network, sending the exact amount, waiting for confirmation and how refunds are sent."
topic: crypto-deposit
persona: desk
tags: payment
date: 2026-12-06T16:10:00Z
---
Paying in crypto is easy once you've done it, and unnerving the first time. The unnerving part is mostly that a mistake can't be undone, so let's go through it slowly.

## Where you pay

You pay from the same page where you accepted the proposal. There's no separate checkout and no card form, because TokenRocket takes client payments in crypto to its own wallets and never through a card processor.

## Coin, network and amount

You pick the coin and the network. The choices are stablecoins, ETH and BTC, on the networks our Admin has set up. The network matters as much as the coin: the same coin on the wrong network can end up somewhere you can't get it back from. If the page shows an address for one network, send on that network.

The page shows the exact amount and an address. Copy the address rather than typing it, and compare the first and last few characters after you paste it. If your wallet charges a network fee on top, make sure the amount arriving matches the amount shown, since a transfer that arrives short has to be sorted out by hand.

Work starts once the transfer is confirmed on the network. Until then the page waits, and so do we. A busy network can make that take longer than you expect, which is normal. When it's confirmed, the deposit shows in your account, and the receipt with its transaction stays there along with any invoice PDFs.

If you cancel before work starts, we refund the part of the deposit your statement of work shows. The refund is sent in crypto, to an address you give us. After work starts, you pay for the milestones already delivered.

## Small habits that prevent big problems

Send a tiny test transfer first if the amount is large and you've never used that wallet for this. Keep the transaction ID somewhere safe. And never pay to an address someone sends you in a chat message, because the only address that counts is the one on your proposal page.

If something looks wrong on the page, stop and ask before you send. We'd much rather answer a nervous message than untangle a transfer that went to the wrong place.
`,
  'physical-merch-for-an-online-community': `---
title: "Physical merch for an online community"
description: "Why a web3 community might want hoodies and caps, how to plan an order around real members and where to look for custom merch."
topic: community-merch
persona: delivery
tags: merch
date: 2026-12-06T16:40:00Z
---
Online communities live on screens, which is a strength and a limit. People can join from anywhere, but a screen can't be worn to a conference or left on a desk. Physical merch fixes that, and when it's done well it does more for belonging than another round of announcements.

## Why people like it

Wearing something from a project says you were there early, or that you care. At an event, a stranger in the same cap is an easy opening. That small recognition does something a Discord role can't.

Merch is easy to get wrong. People over-order, pick a design that only makes sense inside the community's jokes, or pay for stock that never sells. A shirt that nobody wants costs real money and takes up a corner of someone's flat.

## Plan it around real members

Start with the people who are actually active, not the headline number of members. Ask a small group what they'd wear. A hoodie they'd put on at the weekend beats a novelty item they'd only photograph.

Keep the design simple. One clear logo or phrase, one or two colours, and a size range that covers your members rather than a standard order of mediums.

Merch can strengthen a community, but it can't create one. If your members aren't talking to each other, a shirt won't change that. Treat it as a reward for what's already working, not a fix for what isn't. It's also not a promise of anything to anyone. A fun item should never read as a signal about a token.

## Where to get it made

If you only need a small run, a platform with a designer and a live price saves a lot of back and forth. [Zillions](https://zillions.ink/) offers custom merch from a catalogue of more than 900 products, with a live designer and quotes for bulk orders, which makes it a reasonable place to see what's possible before committing.

Order a sample first. Hold it, wash it and see how the print looks. It's the cheapest quality check you'll ever do.

Then decide the quantity from what the sample taught you. A small first run that sells out is a better story than a pallet in a garage, and you can always order again once you know which sizes people actually asked for.
`,
  'what-happens-after-you-send-a-project-enquiry': `---
title: "What happens after you send a project enquiry"
description: "The first three steps with TokenRocket: the enquiry form, the single proposal that follows and the online signing of the statement of work."
topic: enquiry-to-sow
persona: desk
tags: process
date: 2026-12-06T16:00:00Z
---
Sending an enquiry to a stranger is a small leap, so it helps to know where it lands. Here's the first stretch of a project with us, written for someone who hasn't done it before.

## The form, and who reads it

You fill in the enquiry form with your stage, a budget range and your timeline. A person from our team reads it and replies. That matters because a project at the idea stage needs different things from one that's about to launch, and the form's questions help show which one you are.

## One proposal, not a menu

For each enquiry, we send one proposal. It sets out what we'll do, in what order, the milestones and the price, line by line. We write it for your project rather than attaching a standard brochure.

The proposal stays open for a set number of days. So the plan and the price you read are the ones you're accepting, and not something that drifts while it sits in your inbox.

## Reading the statement of work

You open the proposal from its email. Inside is the statement of work, which is the document that decides what we owe you and what you owe us. Read it as if you were going to be held to it, because you will be, and so will we. Pay attention to the milestones: they're the checkpoints you'll follow in your own account later, and they're how you'll tell whether things are on track.

## Signing

You type your name to sign and accept. There's no paper, no printing and no scanning. Your signed statement of work is kept as a certified copy in your account, along with the record of your signature, so you can find it again without asking anyone.

## What we'd suggest before you sign

- Check that each milestone describes something you can see or approve.
- Look at the price and the currency. International clients are priced in USD, and Canadian clients in CAD.
- Ask if anything is unclear. A question before signing is cheaper than a disagreement after it.

After that comes the deposit, which is its own subject and worth a separate read.
`,
  'why-a-launch-agency-should-never-promise-a-token-price': `---
title: "Why a launch agency should never promise a token price"
description: "What TokenRocket commits to in a statement of work, why no part of the price depends on a listing or a return, and how to read an agency's promises."
topic: no-promises
persona: delivery
tags: honesty
date: 2026-12-06T16:30:00Z
---
If an agency tells you it will get your token to a certain price, a certain listing or a certain number of holders by a certain date, walk away. That's not a rule of etiquette. It's a plain statement about what can be controlled and what can't.

## What nobody controls

Prices move because thousands of other people decide to buy or sell. Listings depend on other companies' decisions. Even community numbers can be inflated in ways that look good in a report and mean nothing the day after. An agency that promises these outcomes is either guessing or planning to produce numbers that look the part.

## What we commit to instead

We commit to the work in the statement of work, and we report what it achieved. That's the whole bargain. The statement lists what we'll deliver and the milestones along the way, and each one is something you can look at and approve in your client account.

No part of our price depends on a token price, a listing or a return. You pay for the work, and we're accountable for the work. If the market turns, the invoices don't change, and neither does our obligation to do what we said.

## How to read an agency's promises

- Look for verbs about effort and deliverables: build, write, run, report.
- Be cautious about verbs about results outside the agency's reach: pump, trend, moon.
- Ask what happens if the result doesn't arrive. A good answer describes how you'd find out, not a refund slogan.

## Why this helps you

A project built on deliverables is easier to judge. At every milestone you can ask a simple question: did they do what they said? You don't have to wait for the market to tell you whether you got your money's worth.

## A short test

Ask your agency to write down, in one paragraph, what it will deliver and what it won't promise. If that paragraph is hard to write, you've learned something before you've paid anything. We'd rather you learn it from us in the proposal than from the market later.
`
};
