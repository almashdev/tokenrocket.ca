import type { SiteData } from './site-types';

// Every indexable page with its own title and description: the sitemap, llms.txt and the meta unit test read this list.
export interface PageInfo { path: string; title: string; description: string; lastmod?: string | null; label: string }

export const FIXED_PAGES: PageInfo[] = [
  { path: '/', label: 'Home', title: 'TokenRocket | Web3 Growth Agency', description: 'Marketing, community growth and launch strategy for crypto projects. Token launches, KOL distribution, quest campaigns and post-launch retention.' },
  { path: '/services', label: 'Services', title: 'Web3 Marketing and Launch Services', description: 'Six services for Web3 teams: token launch strategy, community growth, KOL distribution, quest campaigns, crypto marketing and retention.' },
  { path: '/contact', label: 'Start a project', title: 'Start a Web3 Project With Us', description: 'Tell us about your project, stage, budget range and timeline. We reply to every enquiry and send a proposal that fits your launch.' },
  { path: '/about', label: 'About', title: 'About TokenRocket, the Web3 Growth Agency', description: 'Who we are and how we work: launch strategy, community, creators and campaigns run as one plan for crypto teams, with no hype we cannot back up.' },
  { path: '/faq', label: 'FAQ', title: 'Web3 Marketing Questions and Answers', description: 'Pricing, timelines, results, what stage a project needs to be at, and the questions teams ask about each TokenRocket service before the first call.' },
  { path: '/how-we-work', label: 'How we work', title: 'How a TokenRocket Project Works', description: 'From enquiry to delivery: the proposal, the statement of work you sign online, the deposit, milestones you approve, changes and invoices in your client account.' },
  { path: '/tools', label: 'Free planning tools', title: 'Free Planning Tools for a Token Launch', description: 'Three free tools with no sign-in: a launch readiness check, a launch timeline planner with a calendar file and a token unlock schedule planner.' },
  { path: '/tools/launch-readiness', label: 'Launch readiness check', title: 'Token Launch Readiness Check', description: 'Answer 15 plain questions on product, community, legal, token, security, marketing and operations. Get a score and the gaps in the order to fix.' },
  { path: '/tools/launch-timeline', label: 'Launch timeline planner', title: 'Token Launch Timeline Planner', description: 'Pick a launch date and the work in scope. Get dated steps counted back from the launch, a warning when it is too close and a calendar file.' },
  { path: '/tools/unlock-schedule', label: 'Token unlock schedule planner', title: 'Token Unlock Schedule Planner', description: 'Enter the total supply, each group, its cliff and its months of unlocking. Get the month by month unlocked amount as a chart, table and CSV.' },
  { path: '/guide', label: 'Client guide', title: 'Client Guide to Working With TokenRocket', description: 'Step by step for clients: send an enquiry, save it and finish later, what happens after you send it and how the proposal and the work are run.' },
  { path: '/crypto', label: 'Crypto', title: 'Crypto Marketing and Launch Help by Coin', description: 'Pick your coin to see how TokenRocket plans marketing, community growth and a launch for it, with a page for each reason a team comes to us.' },
  { path: '/careers', label: 'Careers', title: 'Careers at TokenRocket', description: 'Open roles at TokenRocket. Every application goes through the central Almash careers page, with the role already selected for you.' },
  { path: '/cancellation-policy', label: 'Cancellation policy', title: 'TokenRocket Cancellation and Refund Policy', description: 'What happens to your deposit and your payments if you cancel a TokenRocket project: before work starts, after it starts, and how a refund is sent.' },
  { path: '/privacy', label: 'Privacy Policy', title: 'TokenRocket Privacy Policy', description: 'What TokenRocket collects through this website, why we collect it, who sees it, how long we keep it and the choices you have.' },
  { path: '/terms', label: 'Terms of Use', title: 'TokenRocket Terms of Use', description: 'The terms for using the TokenRocket website, including our notice that nothing here is financial, investment or legal advice.' }
];

export function allPages(s: SiteData): PageInfo[] {
  const at = s.content_at;
  return [
    ...FIXED_PAGES.map((p) => ({ ...p, lastmod: p.path === '/privacy' || p.path === '/terms' ? s.legal.find((l) => `/${l.code}` === p.path)?.published_at ?? at : at })),
    ...s.services.map((v) => ({ path: `/services/${v.slug}`, label: v.title, title: v.seo_title, description: v.seo_description, lastmod: v.updated_at }))
  ];
}
export const pageInfo = (path: string): PageInfo => FIXED_PAGES.find((p) => p.path === path)!;
