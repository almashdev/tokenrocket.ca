import type { Playbook } from '../types.ts';

export const CAMPAIGNS: Playbook[] = [
{
  slug: 'kol-campaigns-and-disclosure', label: 'KOL campaigns and disclosure', topic: 'Campaigns',
  title: 'KOL Campaigns and Disclosure Rules',
  h1: 'How KOL campaigns work, and the disclosure rules',
  description: 'How to choose, brief and check crypto creators, with the disclosure rules of the US FTC, Canada, the UK and the EU, and wording that regulators accept.',
  lead: 'KOL is short for key opinion leader, the crypto word for a creator people listen to. A paid post is advertising. Regulators on both sides of the Atlantic say so, and they hold the brand responsible as well as the creator.',
  facts: [
    ['Label that travels best', '"Ad" or "#ad" at the very start of the post'],
    ['Labels to avoid', '#collab, #partner, #ambassador or #spon on their own'],
    ['In a video', 'Say it and show it in the video itself, near the start'],
    ['Who is responsible', 'The creator and the project that pays']
  ],
  sections: [
    { id: 'how', heading: 'How a KOL campaign works', md: `A campaign has six steps: choose, agree, brief, approve, publish, check. Most teams put their effort into the first and the fifth. The value and the risk are both in the others.

Creators are paid in one of four ways: a flat fee, a fee per result, tokens, or access and gifts. All four are payment. Tokens deserve special care, because a creator who holds what they promote gains if others buy it, and that is precisely what the audience needs to know.` },
    { id: 'choose', heading: 'Choose by fit and check the audience', md: `- Read the last thirty posts. Would your product look normal among them?
- Read the replies, not the count. Do people ask questions, or are they all one word and an emoji?
- Look for sudden jumps in followers with no event behind them.
- Ask for screenshots of the platform's own audience data: country, age range, reach of the last ten posts.
- Search the name with the words "scam", "undisclosed" and "deleted".
- Ask what else they are promoting this month. Five launches in four weeks is a billboard.

Bought reach is a legal problem as well as a waste. A US rule announced in August 2024 bans buying or selling fake indicators of social media influence, such as followers or views, where the buyer knew or should have known they were fake and uses them to misstate influence for a commercial purpose [[ftc-fake]].` },
    { id: 'us', heading: 'United States: what the FTC expects', md: `The FTC asks for disclosure of any connection that a significant minority of an audience would not expect and that would change how they weigh the endorsement. Payment, employment, family ties and free products are typical examples [[ftc-faq]].

- Put the disclosure with the endorsement, where it is hard to miss [[ftc-101]].
- In a video, put it in the video and not only in the description. In a live stream, repeat it [[ftc-101]].
- Simple words such as "ad", "advertisement" and "sponsored" work [[ftc-101]].
- A platform's own paid-post tool may not be enough by itself [[ftc-faq]].
- US law can apply to a creator abroad when it is reasonably foreseeable that the post will affect US consumers [[ftc-101]].
- Brands should tell creators what is required and check that they do it. Handing the job to an agency does not hand over the responsibility [[ftc-faq]].

If the token is a security, a stricter rule applies. In 2022 the SEC charged a celebrity who had been paid 250,000 US dollars for one post and had not said so. She agreed to pay 1.26 million. The rule is to disclose the nature, the source and the amount of the payment [[sec-touting]].` },
    { id: 'canada', heading: 'Canada: clear words, up front', md: `The Competition Bureau asks for every material connection to be disclosed in plain words, visible on every device without a click, and repeated on each platform. A tag of the brand or a discount code is unlikely to be enough [[cb-influencer]].

Ad Standards, the industry body, calls #ad on its own the gold standard. It advises against #collab, #spon, #partner and #ambassador when they stand alone, and it wants a video disclosure within the first 30 seconds [[adstandards]].

For tokens that may be securities, Canadian regulators issued a notice in December 2025. It says that issuers who hire online creators to raise investor interest may be held responsible for what those creators say. It also says a general line such as "I may have an interest in some of these" does not do the job: name the security, the payment, who paid and who received it [[csa-31-369]].` },
    { id: 'uk-eu', heading: 'United Kingdom and European Union', md: `In the UK the first question is not the label. It is whether the post may be published at all. A promotion of qualifying cryptoassets must reach UK consumers through one of four lawful routes, and a breach is a criminal offence [[fca-marketing]]. The FCA's social media guidance says that each post must comply on its own, that a risk warning must not be cut off by the platform's design and that a meme can be a financial promotion [[fca-social]]. A creator outside the UK is not out of reach if the post can have an effect there [[fca-social]].

In the EU, consumer law already requires advertising to be disclosed, and people who advertise regularly can count as traders with duties of their own [[eu-hub]]. The crypto rulebook adds that marketing must be identifiable as such, must match the white paper and may not come before it [[mica-7]].` },
    { id: 'brief', heading: 'A brief that protects both sides', md: `One page is enough. It should hold:

- What the product does today, in three sentences the creator may use.
- The exact disclosure words, where they go and how long they stay on screen.
- Claims that are banned: price, listing, return, "safe", "last chance".
- The countries the post must not target.
- The official links and nothing else.
- Who approves the draft, and by when.
- The right to ask for a correction or removal, and a duty to keep the post up unchanged otherwise.
- What is paid, in what form and on which day, and any lock on tokens.

Leave room for the creator's own opinion, including a critical one. An honest reservation makes a post more useful, and scripted praise is easy to spot.` },
    { id: 'check', heading: 'Check every post on the day', md: `Open each post on a phone, logged out. Can you see the disclosure without tapping "more"? Is the link right? Save a dated copy of the post and of the first hour of replies. If something is wrong, ask for a correction within the hour and note it.

Then report by creator: cost, reach, visits from their own link, and people who did the key action and were still there after two weeks. Rank the creators by the last column. The order is rarely the order of their follower counts.` }
  ],
  faq: [
    { q: 'Is #ad enough?', a: 'It is the clearest single label, and Canada\'s Ad Standards calls it the gold standard. It must be visible at the start of the post. If the token may be a security, or the post can reach UK consumers, further rules apply.' },
    { q: 'Do creators have to disclose tokens they were given?', a: 'A token given for a post is payment, so yes. Holding the token is also a connection the audience would want to know about. Ask creators to disclose both.' },
    { q: 'Who is liable if a creator forgets the label?', a: 'Both sides can be. The FTC says brands remain responsible when they delegate to an agency, and the UK regulator says firms remain responsible for promotions they cause to be made.' }
  ],
  sources: ['ftc-faq', 'ftc-101', 'ftc-fake', 'sec-touting', 'cb-influencer', 'adstandards', 'csa-31-369', 'fca-marketing', 'fca-social', 'eu-hub', 'mica-7'],
  services: ['kol-influencer-distribution'], tools: ['/tools/launch-timeline'], coins: ['bitcoin', 'dogecoin'],
  next: ['crypto-marketing-rules-by-region', 'measure-a-crypto-campaign', 'vet-a-crypto-marketing-agency']
},
{
  slug: 'crypto-marketing-rules-by-region', label: 'Marketing rules by region', topic: 'Rules',
  title: 'Crypto Marketing Rules by Region',
  h1: 'Crypto marketing rules by region: UK, EU, Canada and US',
  description: 'What the official pages of the UK FCA, the EU rulebook, Canadian regulators and the US SEC and FTC say about promoting a crypto-asset, with dates and links.',
  lead: 'This page repeats what official pages say, with the link and the date we read each one. It is a reading list for a conversation with your lawyer. It is not legal advice, and it does not tell you which rules apply to your project.',
  facts: [
    ['United Kingdom', 'Four lawful routes, a risk warning and a 24-hour cooling-off period'],
    ['European Union', 'No marketing before a required white paper is published'],
    ['Canada', 'A useful token can still be offered as a security'],
    ['United States', 'What the issuer promises before a sale matters']
  ],
  sections: [
    { id: 'where', heading: 'Rules follow the audience, not your office', md: `A post on a public network can be read everywhere. The UK regulator says its regime covers firms based overseas that market to UK consumers [[fca-marketing]], and that a communication from abroad is caught if it can have an effect in the UK, even when it does not aim at UK consumers [[fca-social]]. The US FTC says US law applies to a post from abroad when an effect on US consumers is reasonably foreseeable [[ftc-101]].

So start with a list of where your audience is. Then decide for each place: comply, or keep it out in a way you can show.` },
    { id: 'uk', heading: 'United Kingdom', md: `Since 8 October 2023, a promotion of qualifying cryptoassets to UK consumers must use one of four routes [[fca-marketing]]:

1. An FCA-authorised firm communicates it.
2. An FCA-authorised firm approves it for someone else.
3. A cryptoasset business registered under the money laundering regulations communicates it.
4. It fits an exemption in the Financial Promotion Order.

Anything else can be a criminal offence, with up to two years in prison, an unlimited fine or both [[fca-marketing]]. The rules ask for clear risk warnings and added friction such as a 24-hour cooling-off period, and promotions must be fair, clear and not misleading [[fca-marketing]]. Refer-a-friend bonuses are banned [[fca-2023]].

More is coming. A full regime for crypto firms starts on 25 October 2027, and firms can apply from 30 September 2026 to 28 February 2027 [[fca-2027]].` },
    { id: 'eu', heading: 'European Union', md: `The Markets in Crypto-Assets Regulation, MiCA, sets rules for public offers of crypto-assets other than stablecoins. In general the offeror must be a legal person and must draw up, notify and publish a white paper [[mica-4]].

Marketing under Article 7 must [[mica-7]]:

- be identifiable as marketing,
- be fair, clear and not misleading,
- match the white paper,
- say that a white paper has been published and where, with contact details,
- carry a prominent statement that no EU authority has reviewed or approved it and that the offeror alone is responsible.

Where a white paper is required, no marketing may go out before it is published [[mica-7]].

There are exemptions from the white paper: fewer than 150 persons per member state, a total under one million euros over twelve months, or an offer to qualified investors only. The whole title does not apply to some free offers and to utility tokens for a service that already works. All of them are lost if any communication says you will seek admission to trading [[mica-4]]. One careless line about a listing can therefore change your legal position.

For service providers, the transitional period ended on 1 July 2026. After that date a firm without a licence must stop serving EU clients [[esma-end]].` },
    { id: 'canada', heading: 'Canada', md: `Canadian securities regulators issued a notice on token offerings in 2018. It says that a token having a use does not decide the question by itself. It then lists examples that can point to a security: statements by management that tokens will gain value, tokens that are reasonably expected or marketed to trade on platforms, and bounty programs that give people a reason to promote the offering [[csa-46-308]].

For trading platforms, a 2021 notice names advertising that may mislead, and it raises concern about contests, bonuses and short deadlines that encourage people to rush [[csa-21-330]]. The notice is written for platforms. The examples are still a good test for any campaign.

A notice of December 2025 covers online creators. Paid promotion must be disclosed clearly and prominently, and issuers who hire creators may be responsible for what they say [[csa-31-369]].` },
    { id: 'us', heading: 'United States', md: `On 17 March 2026 the SEC published an interpretation of how securities laws apply to crypto-assets, and the CFTC joined it [[sec-2026-pr]]. It sorts assets into five groups: digital commodities, digital collectibles, digital tools, stablecoins and digital securities [[sec-2026-pr]].

For a marketing team the important part is about words. An asset that is not itself a security can be sold as part of an investment contract when the issuer makes representations or promises of essential managerial work that buyers would reasonably expect to bring them profit [[sec-2026]]. The text looks at what reached buyers before or at the time of the sale, through the issuer's website, its official social accounts or its white paper. Detailed promises with milestones, a timeline and an explanation of how holders profit weigh more than vague ones [[sec-2026]].

Consumer law applies as well. The FTC requires clear disclosure of paid endorsements [[ftc-faq]].` },
    { id: 'habits', heading: 'Habits that help in every region', md: `- Keep one approved text for what the token is and does, and build every post from it.
- Keep a dated copy of every public post, including deleted ones.
- Ban price, listing and return claims in every brief, for staff, creators and moderators.
- Label paid content at the start, in the language of the post.
- Do not use countdowns, bonuses for bringing friends or rewards for acting within minutes.
- Record who approved each piece and when.
- Read the official pages again before each campaign. The links are below.` }
  ],
  faq: [
    { q: 'Can we just block UK visitors?', a: 'Some teams restrict access. Whether that is enough depends on the facts, since the FCA looks at whether a communication can have an effect in the UK. Ask a UK lawyer.' },
    { q: 'Do the EU rules apply to a team outside the EU?', a: 'The rules are about offers and marketing in the Union, so the location of the team does not settle it. Ask a lawyer who works under MiCA.' },
    { q: 'What about other countries?', a: 'This page covers four regions whose official pages we have read. For any other place, start from the regulator\'s own website and a local lawyer. We add a region only after reading its official text.' }
  ],
  sources: ['fca-marketing', 'fca-2023', 'fca-social', 'fca-2027', 'mica-4', 'mica-7', 'esma-end', 'csa-46-308', 'csa-21-330', 'csa-31-369', 'sec-2026', 'sec-2026-pr', 'ftc-faq', 'ftc-101'],
  services: ['crypto-marketing-campaigns', 'token-launch-strategy'], tools: ['/tools/launch-readiness'], coins: ['bitcoin', 'ethereum'],
  next: ['kol-campaigns-and-disclosure', 'tokenomics-document', 'token-launch-checklist']
},
{
  slug: 'measure-a-crypto-campaign', label: 'Measure a campaign', topic: 'Campaigns',
  title: 'How to Measure a Crypto Campaign Honestly',
  h1: 'How to measure a crypto campaign honestly',
  description: 'Which numbers show that a crypto campaign worked, how to tag links, count wallets and read value locked, and the figures that look good and mean little.',
  lead: 'Every channel gives you a number that goes up. The question is which one you would still believe if it went down. Choose those before the campaign starts, write them on one page and report them whatever they say.',
  facts: [
    ['Choose', 'One result, two leading signs and one cost'],
    ['Record first', 'The starting value of each number, with the date'],
    ['Always tag', 'utm_source, utm_medium and utm_campaign on every link'],
    ['Do not add together', 'Wallets, accounts and people']
  ],
  sections: [
    { id: 'chain', heading: 'Draw the chain from post to use', md: `A person sees something, visits, joins or connects, does the key action and comes back. Give each step one number and one source. Then you can see where people drop out, which is the only thing a campaign report is for.`,
      table: { head: ['Step', 'Count this', 'Not this'], rows: [
        ['Saw it', 'Reach reported by the platform, per post', 'Impressions added up across platforms'],
        ['Came', 'Visits from tagged links', 'All visits in the week of the campaign'],
        ['Joined', 'Accounts still there after 14 days', 'Members on the best day'],
        ['Used it', 'Wallets that did the key action', 'Wallets that connected'],
        ['Stayed', 'The same wallets active in weeks 4 and 8', 'Total transactions'],
        ['Cost', 'Money, hours and tokens per person who stayed', 'Cost per thousand views']] } },
    { id: 'links', heading: 'Tag every link the same way', md: `Untagged links are the main reason nobody knows what worked. Google's help page says to always set the source, the medium and the campaign, and it warns that the values are case sensitive, so "X" and "x" become two sources [[ga-utm]]. Use lower case everywhere.

- Keep one sheet with every link, who uses it and where.
- Give each creator their own content value. Do not rely on a discount code.
- Test each link on a phone inside the app where it will be opened. Some apps strip or wrap links.
- Expect a share of visits with no source. Report that share and do not spread it across the channels.

Tags show which link was clicked last. They do not show what convinced the person. Add one question to your sign-up form, "Where did you first hear about us?", and compare the answers.` },
    { id: 'wallets', heading: 'Wallets are not people', md: `One person may use five wallets, and one farmer may use thousands. The study of nine airdrops describes a single farmer with about 20,000 accounts [[airdrop-paper]]. So never write "20,000 users" when you mean 20,000 addresses.

To get closer to people, remove wallets that share a first funding source, wallets that did everything within two days and wallets that did only the paid action. State the rule and give the number before and after. The published sybil work of the Arbitrum Foundation shows how to look at funding and transfers between wallets [[arb-sybil]].` },
    { id: 'tvl', heading: 'Read value locked with care', md: `Total value locked is the value of tokens held in a protocol's contracts. DefiLlama, a common source, leaves out a project's own unissued tokens and native staking, and it does not count bridges toward a chain's total [[llama]]. Two dashboards with different rules will show different figures for the same day.

The figure also moves with prices. If a token in the contract doubles in price, value locked rises although nobody did anything. Report the change in the number of tokens and the number of depositors beside the dollar figure. Never credit a campaign with a price move.` },
    { id: 'fake', heading: 'Numbers that can be bought', md: `Followers, views, members, reviews and trading volume can all be bought. Some of that is unlawful. A US rule bans buying fake indicators of social media influence for commercial gain [[ftc-fake]]. In October 2024, US prosecutors announced charges against market makers accused of selling fake trading volume to token projects. The charges are allegations unless proven [[doj-wash]].

If a supplier offers a number and not a person, decline. If a number in your own report jumps and you cannot explain it, say so in the report before somebody else does.` },
    { id: 'baseline', heading: 'Compare with what would have happened anyway', md: `The hardest question is what the campaign added. Three cheap ways to get closer:

- **Before and after, with a baseline.** Record four weeks before the start. Compare the same weekdays.
- **A holdout.** Leave out one region, one channel or one group of existing users, and compare.
- **Staggered start.** Begin channels a week apart, so that a rise can be linked to one of them.

None is perfect. Say which one you used and what it cannot show.` },
    { id: 'report', heading: 'The one-page report', md: `Send the same page every week, in the same order. First the result against the target, then the two leading signs, then the cost, then what changed and what you will do next. Name the source of every figure and the day it was read. Mark any figure that comes from the supplier who is being paid for it.

End with one line: what we would stop. A report that never recommends stopping anything is a brochure.` }
  ],
  faq: [
    { q: 'What is the best single metric for a crypto campaign?', a: 'The number of people who did the key product action and were still doing it four weeks later. It is slower than counting followers, and it is much harder to fake.' },
    { q: 'Can we measure Telegram and Discord?', a: 'Yes, in part. Use separate invite links for each source, and count members who are still present after 14 days and members who wrote something useful. Total members says little.' },
    { q: 'Should price be in the report?', a: 'No. Many things move a price, a campaign cannot show that it did, and a report that links the two may be read as a claim about the value of the token.' }
  ],
  sources: ['ga-utm', 'airdrop-paper', 'arb-sybil', 'llama', 'ftc-fake', 'doj-wash'],
  services: ['crypto-marketing-campaigns', 'post-launch-retention'], tools: ['/tools/launch-timeline'], coins: ['ethereum', 'aave'],
  next: ['retention-after-launch', 'kol-campaigns-and-disclosure', 'vet-a-crypto-marketing-agency']
},
{
  slug: 'vet-a-crypto-marketing-agency', label: 'Vet an agency', topic: 'Rules',
  title: 'How to Vet a Crypto Marketing Agency',
  h1: 'How to vet a crypto marketing agency before you pay',
  description: 'Questions, documents and warning signs for hiring a Web3 marketing agency, including what no agency can promise and how to structure the first payment.',
  lead: 'We are an agency, so read this with that in mind. Use the same questions on us. A good supplier is not bothered by them, and a poor one usually shows it within the first ten minutes.',
  facts: [
    ['Walk away from', 'Any promise of a price, a listing, a volume or a follower count'],
    ['Ask to see', 'A real report, with the bad weeks left in'],
    ['Pay by', 'Milestones you can check, not a full fee in advance'],
    ['Keep', 'Ownership of every account, list and login']
  ],
  sections: [
    { id: 'cannot', heading: 'What nobody can sell you', md: `No agency controls a token's price, an exchange's listing decision or the opinion of a real person. A supplier who offers one of these is either guessing or planning to manufacture the evidence.

Manufacturing it can be a crime. In October 2024 US prosecutors announced charges against eighteen people and firms. According to the charges, several market makers sold services that used many wallets and self-trades to make tokens look active. One is said to have offered clients a dashboard to order the volume. These are allegations unless proven in court [[doj-wash]]. Leaders of projects that are said to have bought such services were charged too.

Bought followers belong on the same list. A US rule bans both selling and buying fake indicators of social media influence for commercial use [[ftc-fake]].` },
    { id: 'questions', heading: 'Twelve questions for the first call', md: `1. Which part of this work would you do yourselves, and who does the rest?
2. Who will be on our account each week? Can we meet them now?
3. Show us a report from a project that went badly. What did you change?
4. What would you tell us not to spend money on?
5. How do you check a creator's audience?
6. What disclosure wording do you put in a brief?
7. Which countries would you keep out of our campaign, and why?
8. What do you need from us in the first two weeks?
9. How do you remove duplicate accounts from a quest campaign?
10. Do you hold, or accept as payment, tokens of the projects you promote? How is that disclosed?
11. Who owns the accounts, the member list and the content when we part?
12. What happens if we stop after the first milestone?

Listen for specific answers with limits in them. "It depends on whether your audience is on Telegram, let us check first" is a better answer than a confident number.` },
    { id: 'verify', heading: 'Check what they tell you', md: `- Find the legal company, its address and its directors in the public register of its country.
- Ask for two clients you may contact, and one of them should be a former client. Ask them what went wrong and how it was handled.
- Look at the accounts they say they grew. Are they still alive a year later?
- Treat a wall of logos as a claim to check. A logo may mean one post.
- Search for the people as well as the firm.
- Be careful with reviews that arrive in groups. The US rule on reviews also bars paying for reviews that must express a certain opinion [[ftc-fake]].` },
    { id: 'contract', heading: 'What the contract should say', md: `A clear contract prevents most disputes. It should cover the following points.`,
      table: { head: ['Clause', 'What to look for'], rows: [
        ['Scope', 'Named deliverables with quantities and dates, not "full marketing support"'],
        ['Results', 'What is reported and how it is measured, with no promise about price or listing'],
        ['Approval', 'Nothing is published without your written yes'],
        ['Compliance', 'Paid posts are labelled, and price and return claims are banned'],
        ['Ownership', 'Accounts, lists, designs and logins belong to you from day one'],
        ['Subcontractors', 'Named in advance and bound by the same rules'],
        ['Payment', 'Tied to milestones you can check'],
        ['Exit', 'Notice period, handover list and what is refunded']] } },
    { id: 'payment', heading: 'Pay in a way that keeps you safe', md: `Crypto payments cannot be reversed. The US FTC tells consumers that a business which demands crypto in advance is always a scam [[ftc-scams]]. A crypto company paying a crypto agency is a different situation, but the caution still fits.

- Sign first and pay second, against an invoice from the legal company in the contract.
- Read the payment address from the supplier's own site or portal, never from a chat message. Confirm it by a second channel.
- Send a small test amount when the sum is large.
- Pay a deposit and then by milestone.
- Avoid paying in your own token. If you do, agree a lock and the disclosure in writing.

We take payment in crypto ourselves. Our address is shown only on the proposal page that you open from your own email, and [how we work](/how-we-work) lists each step before any payment.` },
    { id: 'flags', heading: 'Warning signs', md: `- They approach you by private message and claim a link to an exchange.
- The price falls by half when you hesitate.
- They ask for a recovery phrase, admin rights to your server or access to your treasury "to set things up".
- Every past result is a peak and never what remained afterwards.
- They dislike the word "disclosure".
- They want a success fee tied to the token price.
- They will not name the people doing the work.

One of these is a question. Two are an answer.` },
    { id: 'trial', heading: 'Start with a small, complete piece of work', md: `The best test is a small paid job with a clear end: a channel audit, a launch plan or one campaign in one region. It should cost little enough that you can throw the result away. Judge it on three things. Did it arrive on the agreed day? Did it say something you did not want to hear? Could your own team use it without the agency? If all three are yes, talk about the next step.` }
  ],
  faq: [
    { q: 'How much does a crypto marketing agency cost?', a: 'It depends on the scope and the number of channels. Ask for a line for each deliverable. Our own starting prices, where we have set one, are on the page of each service and chain.' },
    { q: 'Should an agency take tokens as payment?', a: 'It creates an interest in the price that must be disclosed in every promotion. Cash or stablecoins are simpler for both sides.' },
    { q: 'Is it a bad sign if an agency makes no promise of results?', a: 'No. An agency should commit to the work, the dates and honest reporting. Results depend on your product and your market as well.' }
  ],
  sources: ['doj-wash', 'ftc-fake', 'ftc-scams'],
  services: ['crypto-marketing-campaigns', 'token-launch-strategy'], tools: ['/tools/launch-readiness'], coins: ['bitcoin', 'ethereum'],
  next: ['measure-a-crypto-campaign', 'kol-campaigns-and-disclosure', 'token-launch-checklist']
}
];
