import { browseWords, matching, type BrandChat, type Faq } from '@almash/kit/chat';
import type { SiteData } from '../../lib/site-types.ts';
import { HOLD } from './topics.ts';

const say = (t: string) => () => t;

/** What the live-chat assistant is and may say for TokenRocket. Facts come from the site's own data; it never gives a price,
 *  never promises token prices, listings or returns, and sends payments, contracts and anything unsure to a person. */
export function tokenRocketChat(s: Pick<SiteData, 'services' | 'settings'>, known: BrandChat['known'] = []): BrandChat {
  const services = s.services.map((v) => `- ${v.title}: ${v.summary}`).join('\n');
  const faqs: Faq[] = [
    { topic: 'services', test: /\b(what do you (do|offer)|services)\b/, reply: say(`We run launch strategy, community growth, creator distribution, quest campaigns, crypto marketing and retention for Web3 teams. The Services page has the detail for each one.`) },
    { topic: 'stage', test: /\b(what stage|which stage|before (a|the) token|early stage)\b/, reply: say('Any stage. We work with teams before a token exists, in the weeks before a launch and long after it.') },
    { topic: 'guarantee', test: /\b(guarantee|promise)\b.*\b(price|results?|listing|returns?)\b/, reply: say('No. Nobody honest can promise a token price, a listing or returns. We commit to the work in the proposal and report what it achieved.') },
    { topic: 'start', test: /\b(how (do|can) i (start|begin|hire)|get started|start a project)\b/, reply: say('Send the enquiry form on the Start a project page: your project, its stage, a budget range and a timeline. A person replies with a first plan or the questions we need answered.') }
  ];
  return {
    brand: 'TokenRocket',
    known,   // what our team told customers and an Admin allowed on the website (app.site_knowledge)
    emailOnly: true,   // no phone line
    about: 'the assistant in the live chat of tokenrocket.ca, a Web3 marketing agency that runs token launch strategy, community growth, creator distribution and campaigns for crypto projects.',
    facts: () => `Services:\n${services}\nPricing: set per project from the scope, the timeline and the budget range in the enquiry. Do not state a price or a fee.\nEnquiry: the form on the Start a project page, or a message to a person in this chat.\nWe do not promise token prices, exchange listings, trading volume or returns, and nothing here is financial, investment or legal advice.\nPayments are in crypto to TokenRocket's own wallets, from a link in the proposal. A person handles any payment question.`,
    allowed: () => ({ cents: [], percents: [] }),
    neverSay: ['financial advice', 'buy the token'],
    // Instant reply (REQ-103): a payment, contract or legal question reads a fixed answer at once, then a person replies.
    hold: HOLD,
    faqs,
    // the services as cards (REQ-136). No price: each project is priced from its scope.
    async items({ text, passed }) {
      const words = browseWords(text);
      if (!words) return null;
      const cards = (words.length ? matching(s.services, words, (v) => v.title) : s.services).map((v) => ({ id: v.slug, name: v.title, meta: v.summary, href: `/services/${v.slug}` }));
      const left = cards.filter((c) => !passed.includes(c.id));
      return cards.length ? { cards: left.length ? left : cards, reply: 'We do these. View tells you more, or ask us about one.' } : null;
    },
    tools: {
      services: { description: 'Lists the services with a one line summary. No args.', run: async () => ({ ok: true, note: services }) }
    },
    escalate: [['payment', /\b(invoice|refund|deposit|paid|payment|wallet|contract|statement of work|sow)\b/i]],
    // an enquiry needs the project stage and budget range, which only the form asks for: the assistant points to it, or a person takes over
    lead: async () => ({ ok: false, missing: 'the project stage and budget range. Ask the visitor to send the form on the Start a project page, or to ask for a person here' })
  };
}
