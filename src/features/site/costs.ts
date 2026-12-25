import type { Service, SiteData } from '../../lib/site-types.ts';
import { options } from '../../lib/site-types.ts';

// What each service costs, in plain words (REQ-040). Our own figures come only from Admin (starting prices, the budget ranges on the
// form); the one outside figure names its source and its date. No result, listing or return is promised.
export const CREATOR_RATES = { publisher: 'Shopify', title: 'Influencer pricing, December 1, 2026', url: 'https://www.shopify.com/blog/influencer-pricing' };
/** What moves the price of each service: the reason two quotes differ. */
const DRIVERS: Record<string, string> = {
  'token-launch-strategy': 'how many weeks are left before the launch, how much of the plan and the documents already exists, and whether we also run the launch day',
  'community-growth': 'how many channels and languages are covered, the hours a moderator is present each day, and whether the group starts empty or already has members',
  'kol-influencer-distribution': 'the number of creators, the size of their audience, the format of each post, and whether creator fees are inside the quote or added later',
  'zealy-galxe-campaigns': 'the number of quests, how many need a manual check, the rewards you give, and whether the platform plan is inside the quote or added later',
  'crypto-marketing-campaigns': 'the number of channels, how much content is written, the languages, and whether paid ad spend is inside the quote or added later',
  'post-launch-retention': 'how often there is an event or an update, how many channels are covered, and how much reporting you need each month'
};
export interface CostAnswer { q: string; a: string; source?: boolean }
/** A service title inside a sentence: names and short forms keep their capitals. */
export const inText = (t: string) => t.replace(/\b([A-Z])([a-z]+)/g, (m, a: string, b: string) => (/^(Zealy|Galxe)$/.test(m) ? m : a.toLowerCase() + b));
export function priceFrom(s: SiteData, slug: string): string | null {
  const p = (s.price_from ?? []).find((x) => x.slug === slug);
  return p ? `US$${Math.round(p.cents / 100).toLocaleString('en-CA')}` : null;
}
export function costFaq(s: SiteData, v: Pick<Service, 'slug' | 'title'>): CostAnswer[] {
  const name = inText(v.title), from = priceFrom(s, v.slug), bands = options(s, 'form.budget_bands'), low = bands[0]?.label;
  return [
    { q: `How much does ${name} cost?`, a: `${from ? `Packages start from ${from}. ` : ''}The price follows the scope, and your proposal shows it line by line before you pay anything.${bands.length ? ` To start, pick a budget range on the form, in US dollars: ${bands.map((b) => b.label).join(', ')}.` : ''}` },
    ...(low ? [{ q: `What is the smallest budget for ${name}?`, a: `The lowest range on our form is ${low} US dollars. With less than that, write it in the message: we tell you what fits, or say plainly that it is too early to hire us.` }] : []),
    ...(v.slug === 'kol-influencer-distribution' ? [{ q: 'What does a crypto creator charge for a post?', a: 'Each creator sets the price, and there is no official list. As a guide for all industries, published estimates for one paid post on X run from about 20 to 1,000 US dollars for accounts under 10,000 followers, 1,000 to 6,000 for accounts up to 100,000, and 30,000 or more above one million. Crypto creators can ask for more or less.', source: true }] : []),
    { q: `Why do quotes for ${name} differ so much?`, a: `Because they do not cover the same work. The price moves with ${DRIVERS[v.slug] ?? 'the scope, the number of channels and the time left'}. Ask every agency for the same list of deliverables, then compare line by line.` }
  ];
}
