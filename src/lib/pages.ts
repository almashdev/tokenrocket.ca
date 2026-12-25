import { cases, publicReviews, team, type SiteData } from './site-types.ts';
import { personInfo } from './team.ts';
import { PLAYBOOKS, PLAYBOOKS_PATH, datesOf, newestUpdate, playbookPath } from '../features/playbooks/index.ts';

// Every indexable page with its own title and description: the sitemap, llms.txt and the meta unit test read this list.
export interface PageInfo { path: string; title: string; description: string; lastmod?: string | null; label: string }

export const FIXED_PAGES: PageInfo[] = [
  { path: '/', label: 'Home', title: 'Web3 Marketing Agency | TokenRocket', description: 'Marketing, community growth and launch strategy for crypto projects. Token launches, KOL distribution, quest campaigns and post-launch retention.' },
  { path: '/services', label: 'Services', title: 'Web3 Marketing Agency Services', description: 'Services for Web3 and crypto teams: token launch strategy, community growth, KOL distribution, quest campaigns, crypto marketing and retention.' },
  { path: '/contact', label: 'Start a project', title: 'Start a Web3 Project With Us', description: 'Tell us about your project, stage, budget range and timeline. We reply to every enquiry and send a proposal that fits your launch.' },
  { path: '/about', label: 'About', title: 'About TokenRocket, the Web3 Marketing Agency', description: 'Who we are and how we work: launch strategy, community, creators and campaigns run as one plan for crypto teams, with no hype we cannot back up.' },
  { path: '/faq', label: 'FAQ', title: 'Web3 Marketing Questions and Answers', description: 'Pricing, timelines, results, what stage a project needs to be at, and the questions teams ask about each TokenRocket service before the first call.' },
  { path: '/how-we-work', label: 'How we work', title: 'How a TokenRocket Project Works', description: 'From enquiry to delivery: the proposal, the statement of work you sign online, the deposit, milestones you approve, changes and invoices in your client account.' },
  { path: '/tools', label: 'Free planning tools', title: 'Free Planning Tools for a Token Launch', description: 'Three free tools with no sign-in: a launch readiness check, a launch timeline planner with a calendar file and a token unlock schedule planner.' },
  { path: '/tools/launch-readiness', label: 'Launch readiness check', title: 'Token Launch Readiness Check', description: 'Answer 15 plain questions on product, community, legal, token, security, marketing and operations. Get a score and the gaps in the order to fix.' },
  { path: '/tools/launch-timeline', label: 'Launch timeline planner', title: 'Token Launch Timeline Planner', description: 'Pick a launch date and the work in scope. Get dated steps counted back from the launch, a warning when it is too close and a calendar file.' },
  { path: '/tools/unlock-schedule', label: 'Token unlock schedule planner', title: 'Token Unlock Schedule Planner', description: 'Enter the total supply, each group, its cliff and its months of unlocking. Get the month by month unlocked amount as a chart, table and CSV.' },
  { path: '/guide', label: 'Client guide', title: 'Client Guide to Working With TokenRocket', description: 'Step by step for clients: send an enquiry, save it and finish later, what happens after you send it and how the proposal and the work are run.' },
  { path: '/crypto', label: 'Crypto', title: 'Crypto Marketing and Launch Help by Coin', description: 'Pick your coin to see how TokenRocket plans marketing, community growth and a launch for it, with a page for each reason a team comes to us.' },
  { path: '/in', label: 'Places', title: 'TokenRocket Services by Country', description: 'Where TokenRocket works with project teams: every country, online. Pick a country for its figures, its cities, our services and the official pages we read.' },
  { path: '/playbooks', label: 'Playbooks', title: 'Crypto Launch and Growth Playbooks', description: 'Practical guides for token teams: launch checklist, tokenomics, vesting, audits, safe communities, quests, airdrops, creators, rules by region and reporting.' },
  { path: '/compare', label: 'Compare', title: 'Compare Chains, Services and Launch Routes', description: 'Side by side help for crypto teams: one chain or another, in-house or agency, launchpad or your own launch, and Zealy or Galxe for a quest campaign.' },
  { path: '/careers', label: 'Careers', title: 'Careers at TokenRocket', description: 'Open roles at TokenRocket. Every application goes through the central Almash careers page, with the role already selected for you.' },
  { path: '/cancellation-policy', label: 'Cancellation policy', title: 'TokenRocket Cancellation and Refund Policy', description: 'What happens to your deposit and your payments if you cancel a TokenRocket project: before work starts, after it starts, and how a refund is sent.' },
  { path: '/privacy', label: 'Privacy Policy', title: 'TokenRocket Privacy Policy', description: 'What TokenRocket collects through this website, why we collect it, who sees it, how long we keep it and the choices you have.' },
  { path: '/terms', label: 'Terms of Use', title: 'TokenRocket Terms of Use', description: 'The terms for using the TokenRocket website, including our notice that nothing here is financial, investment or legal advice.' }
];

export const CASES_PAGE: PageInfo = { path: '/case-studies', label: 'Case studies', title: 'Web3 Marketing Case Studies', description: 'Real TokenRocket projects: the challenge, what we did and the results, each approved by the client and with the source of every figure.' };
export const REVIEWS_PAGE: PageInfo = { path: '/reviews', label: 'Client reviews', title: 'TokenRocket Client Reviews', description: 'What clients say about working with TokenRocket after their project was delivered. Published in their own words, with a name only if they allow it.' };
/** A case study's description: its challenge, cut at a word to fit a search result. */
export function caseSummary(challenge: string): string {
  const t = challenge.replace(/\s+/g, ' ').trim();
  return t.length <= 155 ? (t.length >= 70 ? t : `${t} Read what we did and the results.`.slice(0, 155)) : `${t.slice(0, 152).replace(/\s+\S*$/, '').replace(/[.,;:]$/, '')}...`;
}
/** The pages of real work, listed only while something is published. */
export const workPages = (s: Pick<SiteData, 'case_studies' | 'reviews'>): PageInfo[] => [
  ...(cases(s).length ? [{ ...CASES_PAGE, lastmod: cases(s).map((c) => c.updated_at).sort().at(-1) }] : []), ...(publicReviews(s) ? [{ ...REVIEWS_PAGE, lastmod: publicReviews(s)!.rows[0]?.at ?? null }] : []),
  ...cases(s).map((c) => ({ path: `/case-studies/${c.slug}`, label: c.title, title: c.title, description: caseSummary(c.challenge), lastmod: c.updated_at }))];

/** The personal pages, listed only while they are live (REQ-115). */
export const teamPages = (s: Pick<SiteData, 'team'>): PageInfo[] => team(s).map(personInfo);

export function allPages(s: SiteData): PageInfo[] {
  const at = s.content_at;
  return [
    ...FIXED_PAGES.map((p) => ({ ...p, lastmod: p.path === '/privacy' || p.path === '/terms' ? s.legal.find((l) => `/${l.code}` === p.path)?.published_at ?? at : p.path === PLAYBOOKS_PATH ? newestUpdate() : at })),
    ...s.services.map((v) => ({ path: `/services/${v.slug}`, label: v.title, title: v.seo_title, description: v.seo_description, lastmod: v.updated_at })),
    ...PLAYBOOKS.map((p) => ({ path: playbookPath(p.slug), label: p.label, title: p.title, description: p.description, lastmod: datesOf(p.slug).updated })),
    ...workPages(s), ...teamPages(s)
  ];
}
export const pageInfo = (path: string): PageInfo => FIXED_PAGES.find((p) => p.path === path)!;
