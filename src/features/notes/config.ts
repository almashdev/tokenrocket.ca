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
      facts: ['TokenRocket builds communities and does marketing and growth for crypto projects.', 'Zillions offers custom merch from a catalogue of more than 900 products.', 'Zillions has a live designer with a live price, and quotes for bulk orders.'] },
    { id: 'save-enquiry', title: 'Saving an enquiry and finishing it later', brief: 'You do not have to have every answer on the first visit.', tags: ['process'],
      facts: ['The enquiry form can be saved before it is sent.', 'The site emails a link that opens the form again with the saved answers.', 'Name, email, project name, stage and budget range are required to send; chain, launch date and Telegram handle are optional.', 'A person reads each enquiry and replies by email.'] },
    { id: 'approving-milestones', title: 'What it means to approve a milestone', brief: 'Reading a deliverable before you say yes.', tags: ['process'],
      facts: ['The client account shows each milestone with its date and the deliverables to approve.', 'The client approves a deliverable in the account.', 'Messages with the team stay beside the project they are about.', 'Email alerts say when something in the account changes.', 'A change to the scope is priced on its own and starts only when the client accepts it.'] },
    { id: 'shared-symbols', title: 'When two tokens share one symbol', brief: 'Why a post should carry the full name and the official address.', tags: ['community'],
      facts: ['More than two thousand of the coins in the open token lists TokenRocket reads share their symbol with another one.', 'A token on two networks is a separate contract on each.', 'A short symbol in a post can point a reader at the wrong token.', 'One page on the project\'s own domain can list every official account and contract address.', 'TokenRocket writes the full name of the project and links the official address in its plans.'] },
    { id: 'official-links', title: 'One page of official links', brief: 'The cheapest protection a community has.', tags: ['community'],
      facts: ['Impersonators copy names, pictures and pinned posts.', 'A page on the project\'s own domain is harder to copy than a chat message.', 'The page lists every account the project owns and says which channels it does not use.', 'Moderators can answer a doubtful question with one link.', 'The page should say that staff never write first to ask for money or a recovery phrase.'] },
    { id: 'first-questions', title: 'Getting ready for our first questions', brief: 'What to bring, and what can wait.', tags: ['process'],
      facts: ['A project starts with our questions by email, then a written plan the team approves before anything is published.', 'Useful to bring: the project stage, the launch date if there is one, a budget range and who approves public posts.', 'The proposal that follows sets the scope, the fee and the dates.', 'Nothing is published until the client\'s team has read it.'] },
    { id: 'quiet-weeks', title: 'What to post in a week with no news', brief: 'Keeping a rhythm without filler.', tags: ['community'],
      facts: ['A fixed day for updates is easier to keep than a burst of posts.', 'A short update can say what was done, what is next and what is late.', 'Saying that something is late, with a reason, is better than silence.', 'Questions members asked during the week make good material.', 'TokenRocket reports what ran and what people did, never a token price.'] },
    { id: 'reading-a-report', title: 'How to read a campaign report', brief: 'Actions count more than views.', tags: ['reporting'],
      facts: ['TokenRocket reports what ran on each channel and the actions people took.', 'Actions are things such as joins, sign-ups and completed quests.', 'Follower counts and views can be bought, so they are weak proof.', 'A separate link for each channel or creator shows where people came from.', 'A good report ends with what will change next.'] },
    { id: 'refund-steps', title: 'What happens to your deposit if you cancel', brief: 'Before work starts and after.', tags: ['payment'],
      facts: ['Before work starts, the part of the deposit the statement of work shows is refunded.', 'The refund is sent in crypto to an address the client gives.', 'After work starts, the client pays for the milestones already delivered.', 'The cancellation policy is on the website.', 'The receipt and the invoice stay in the client account.'] }
  ]
};
