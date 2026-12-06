// REQ-085: the quiet blog at /notes (kit @almash/kit/blog). TokenRocket's part: who writes, what about, which facts, which businesses a post may link.
// Nothing here gives investment advice or promises a result; PiggyBank is never named or linked.
import type { BlogConfig } from '@almash/kit/blog';

export const NOTES_PATH = '/notes';

export const NOTES: BlogConfig = {
  brandSlug: 'tokenrocket', brandName: 'TokenRocket', origin: 'https://tokenrocket.ca', basePath: NOTES_PATH, cadenceDays: 3, maxLinks: 1,
  bannedTerms: ['piggybank', 'piggy bank', 'guaranteed', 'to the moon', 'financial advice', 'stripe', 'helcim'],
  personas: [
    { id: 'desk', byline: 'TokenRocket, from the proposals desk', voice: 'Careful and plain, like the person who walks a first-time client through a statement of work. Short paragraphs, no hype, no talk of prices going up.' },
    { id: 'delivery', byline: 'The TokenRocket delivery team', voice: 'Practical and a little sceptical about the industry, like people who have shipped a lot of milestones. Concrete, never promotional.' }
  ],
  targets: [
    { key: 'zillions', name: 'Zillions', url: 'https://zillions.ink/', topics: ['merch'], anchors: ['custom merch with a live designer', 'a custom merch platform', 'zillions.ink'] }
  ],
  topics: [
    { id: 'enquiry-to-sow', title: 'What happens after you send a project enquiry', brief: 'The enquiry, the proposal and signing the statement of work.', tags: ['process'],
      facts: ['The enquiry form asks for the stage, a budget range and a timeline; a person from the team reads it and replies.', 'One proposal is sent for each enquiry: what will be done, in what order, the milestones and the price, line by line.', 'The proposal stays open for a set number of days.', 'The client opens the proposal from its email, reads the statement of work, types their name to sign and accepts.', 'The signed statement of work is kept as a certified copy in the client account, with the record of the signature.', 'International clients are priced in USD and Canadian clients in CAD.'] },
    { id: 'crypto-deposit', title: 'Paying a project deposit in crypto', brief: 'Coin, network, exact amount, confirmation and refunds.', tags: ['payment'],
      facts: ['TokenRocket takes client payments in crypto to its own wallets, never through a card processor.', 'The client picks the coin and network and sends the exact amount to the address shown.', 'The coins are stablecoins, ETH and BTC, on the networks set up by the Admin.', 'Work starts once the transfer is confirmed on the network.', 'The receipt with its transaction and the invoice PDF stay in the client account.', 'Before work starts, the part of the deposit the statement of work shows is refunded in crypto to an address the client gives.', 'After work starts, the client pays for the milestones already delivered.'] },
    { id: 'scope-change', title: 'Changing the scope of a project', brief: 'Change requests in the client account.', tags: ['process'],
      facts: ['The client asks for a change in their account.', 'The change is priced in the account.', 'A change starts only when the client accepts it.', 'The client account shows each milestone and its date, deliverables to approve, messages with the team and signed documents.'] },
    { id: 'no-promises', title: 'Why an agency should not promise a token price', brief: 'What the statement of work commits to and what nobody can promise.', tags: ['honesty'],
      facts: ['TokenRocket commits to the work in the statement of work and reports what it achieved.', 'Nobody honest can promise a token price, a listing or a return.', 'No part of the price depends on a token price, a listing or a return.', 'Each milestone is something the client can see and approve in their account.'] },
    { id: 'community-merch', title: 'Physical merch for an online community', brief: 'Planning merch around real members.', tags: ['merch'],
      facts: ['TokenRocket builds communities and does marketing and growth for crypto projects.', 'Zillions offers custom merch from a catalogue of more than 900 products.', 'Zillions has a live designer with a live price, and quotes for bulk orders.'] }
  ]
};
