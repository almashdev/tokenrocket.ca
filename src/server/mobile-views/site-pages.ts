// The public site as view documents (REQ-094): each builder takes the same data the website page reads and returns the ViewDoc the
// app draws. Pure (no database, no server-only import), so node --test covers every one. Text is the website's own text.
import type { Block, PullAct, ViewDoc } from '@almash/kit/native-app/view';
import { htmlBlocks, longDate, mdBlocks } from './site-text.ts';
import type { PublicCase } from '../case-studies.ts';
import { figureText, numText, sourceText } from '../../features/account/reports.ts';
import { CREATOR_RATES, costFaq, inText, priceFrom } from '../../features/site/costs.ts';
import { SERVICES_H1, serviceLinks, servicesHeading, servicesLine, type ServiceRef } from '../../features/site/services.ts';
import { GENERAL_FAQ } from '../../features/site/faq.ts';
import { planOf, type Plan } from '../../features/tools/plan.ts';
import { cases, list as settingList, operatedBy, options, publicReviews, setting, team, telegramUrl, type CaseCard, type Legal, type PublicReviews, type Service, type SiteData } from '../../lib/site-types.ts';
import { PLAYBOOKS, PLAYBOOKS_PATH, TOPICS, datesOf, minutesOf, named, playbookBySlug, playbookPath, playbooksForService, sourcesOf } from '../../features/playbooks/index.ts';
import { DISCLAIMER, LIBRARY_LEAD, longDay } from '../../features/playbooks/words.ts';
import type { Playbook } from '../../features/playbooks/types.ts';
import { allPages } from '../../lib/pages.ts';
import { firstName } from '../../lib/team.ts';
import { pagePath, type PersonalPageData } from '@almash/kit/personal-page/model';
import { coinBySlug, letterFacts } from '../../lib/seo-grid/crypto.ts';
import { PLACES_LEAD, type PlaceHub } from '../../lib/seo-grid/hub.ts';
import { RULES_GUIDE } from '../../lib/seo-grid/rules.ts';

/** The pull-down tray on every public screen: start a project, live chat, search. */
export const PULL: PullAct[] = [
  { id: 'contact', label: 'Start a project', to: '/contact' },
  { id: 'chat', label: 'Live chat', to: '/chat' },
  { id: 'search', label: 'Search the site', to: '/search' }
];
const doc = (title: string, path: string, blocks: Block[], more: Partial<ViewDoc> = {}): ViewDoc => ({ title, path, blocks, pull: PULL, ...more });
const kicker = (text: string): Block => ({ t: 'badges', items: [{ text }] });
const link = (label: string, to: string, kind: 'primary' | 'quiet' = 'quiet'): Block => ({ t: 'button', label, to, kind });

// ---- the enquiry form -------------------------------------------------------------------------------------------------------
export type Form = Extract<Block, { t: 'form' }>;
export const FORM_SERVICE_PREFIX = 'svc:';
/** The same fields as src/features/site/enquiry-form.tsx. Services are one switch each (`svc:<slug>`), consent is `consent`. */
export function enquiryForm(s: SiteData, initial: Record<string, unknown> = {}, serviceSlug?: string, plan?: Pick<Plan, 'tool' | 'query'> | null): Form {
  const v = (k: string): string => (typeof initial[k] === 'string' ? (initial[k] as string) : '');
  const picked = new Set<string>(Array.isArray(initial.services) ? (initial.services as unknown[]).filter((x): x is string => typeof x === 'string') : serviceSlug ? [serviceSlug] : []);
  return { t: 'form', id: 'enquiry', submit: { act: 'send', label: 'Start a Project', ...(plan ? { params: { plan_tool: plan.tool, plan_query: plan.query } } : {}) }, fields: [
    { id: 'name', kind: 'text', label: 'Name', value: v('name'), required: true, hint: 'Your name' },
    { id: 'email', kind: 'email', label: 'Email', value: v('email'), required: true, hint: 'you@project.xyz' },
    { id: 'project_name', kind: 'text', label: 'Project Name', value: v('project_name'), required: true, hint: 'Your project name' },
    { id: 'stage', kind: 'select', label: 'Project Stage', value: v('stage'), required: true, options: options(s, 'form.stages').map(({ id, label }) => ({ value: id, label })) },
    { id: 'budget_band', kind: 'select', label: 'Budget Range', value: v('budget_band'), required: true, options: options(s, 'form.budget_bands').map(({ id, label }) => ({ value: id, label })) },
    { id: 'chain', kind: 'select', label: 'Chain (optional)', value: v('chain'), options: settingList(s, 'form.chains').map((c) => ({ value: c, label: c })) },
    { id: 'launch_date', kind: 'date', label: 'Launch date (optional)', value: v('launch_date') },
    { id: 'timeline', kind: 'text', label: 'Timeline', value: v('timeline'), hint: 'When do you need to launch?' },
    ...s.services.map((x) => ({ id: `${FORM_SERVICE_PREFIX}${x.slug}`, kind: 'switch' as const, label: x.title, value: picked.has(x.slug) })),
    { id: 'telegram', kind: 'text', label: 'Telegram handle (optional)', value: v('telegram'), hint: '@yourhandle' },
    { id: 'heard_from', kind: 'select', label: 'How did you hear about us? (optional)', value: v('heard_from'), options: settingList(s, 'form.heard_from').map((c) => ({ value: c, label: c })) },
    { id: 'message', kind: 'long', label: 'Message', value: v('message'), hint: 'Tell us about your project...' },
    { id: 'consent', kind: 'switch', label: 'Email me TokenRocket news and guides. You can unsubscribe in one click at any time.', value: false }
  ] };
}
const formEnd = (s: SiteData): Block[] => [{ t: 'quiet', text: setting(s, 'compliance.form_note') }, link('Privacy Policy', '/privacy')];

// ---- home -----------------------------------------------------------------------------------------------------------------
// The sections run in the website's order. Each section starts with a `badges` block (its tag), which is how the home screen
// splits them to move the rocket: 0 hero, 1 services, 2 process, 3 results, 4 about, 5 contact (ends with the form block).
export const PROCESS = [
  { title: 'Discovery', text: 'Deep dive into your project, goals, and target audience.' },
  { title: 'Strategy', text: 'Custom roadmap tailored to your launch timeline.' },
  { title: 'Execution', text: 'Full-stack implementation across all channels.' },
  { title: 'Scale', text: 'Optimize, iterate, and accelerate growth.' }
];
export const REPORTED = ['Real members and real activity, never inflated counts', 'Actions people took: joins, sign-ups and quest completions', 'What ran on each channel and what we change next'];
export const LAUNCH_TRACK = ['Strategy', 'Community', 'Launch', 'Orbit'];
const formatNumber = (n: number): string => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(0)}m` : n >= 1000 ? `${(n / 1000).toFixed(0)}k` : String(n));
/** The website's footer: its links, the compliance note and the copyright line. */
const footer = (s: SiteData): Block[] => [
  { t: 'chips', items: [['Services', '/services'], ['Start a project', '/contact'], ['About', '/about'], ['How we work', '/how-we-work'], ['Free planning tools', '/tools'], ['FAQ', '/faq'], ['Client guide', '/guide'], ['Playbooks', '/playbooks'], ['Compare', '/compare'], ['Crypto by coin', '/crypto'], ['Places', '/in'], ['Client sign-in', '/account/sign-in'], ['Careers', '/careers'], ['Cancellation policy', '/cancellation-policy'], ['Privacy Policy', '/privacy'], ['Terms of Use', '/terms'], ['Notes', '/notes'], ...(telegramUrl(s) ? [['Telegram', telegramUrl(s)!]] : [])].map(([label, to]) => ({ label: label!, to: to! })) },
  ...(setting(s, 'compliance.footer_note') ? [{ t: 'quiet', text: setting(s, 'compliance.footer_note') } as Block] : []),
  { t: 'quiet', text: `\u00a9 ${new Date().getFullYear()} ${setting(s, 'brand.legal_name') || 'TokenRocket'}. All rights reserved.` }
];
export function homeDoc(s: SiteData): ViewDoc {
  const tg = telegramUrl(s);
  const contact: Block[] = [
    kicker('Contact'), { t: 'h2', text: 'Ready to Launch Properly?' },
    { t: 'p', text: `Let's talk about your project. Fill out the form and we'll get back to you ${setting(s, 'contact.reply_promise')}.` },
    ...(tg ? [link('Message us on Telegram', tg)] : []),
    enquiryForm(s), ...formEnd(s)
  ];
  return doc('', '/', [
    kicker('Web3 Marketing Agency'), { t: 'h1', text: 'Launch Your Crypto Project Into Orbit' },
    { t: 'p', text: 'Marketing, community growth, and launch strategy for Web3 projects. No fluff. No guesswork.' },
    link('Start a Project', '/contact', 'primary'), link('Explore Services', '/services'),
    { t: 'quiet', text: LAUNCH_TRACK.join(' · ') },
    kicker('Services'), { t: 'h2', text: 'Everything You Need To Launch & Scale' },
    ...s.services.map((v): Block => ({ t: 'card', to: `/services/${v.slug}`, blocks: [{ t: 'h3', text: v.title }, { t: 'quiet', text: v.summary }, { t: 'p', text: v.outcome }] })),
    kicker('How It Works'), { t: 'h2', text: 'Four Steps. One Trajectory.' }, { t: 'steps', items: PROCESS },
    kicker('Results'), { t: 'h2', text: s.stats.length ? 'Proven Execution. Real Outcomes.' : 'Reports You Can Check.' },
    ...(s.stats.length ? [{ t: 'stats', items: s.stats.map((x) => ({ label: x.label, value: `${formatNumber(x.value)}${x.suffix}` })) } as Block] : [{ t: 'list', items: REPORTED.map((x, i) => ({ id: String(i), title: x })) } as Block]),
    ...proof(s),
    kicker('About'), { t: 'h2', text: 'Built for the Crypto-Native World' },
    { t: 'p', text: "TokenRocket was founded by a team of crypto-native marketers, community builders, and growth strategists who have been in the trenches since 2017. We've seen bull runs and bear markets, rug pulls and moonshots." },
    { t: 'p', text: "We know what works because we've done it ourselves. Our approach combines deep Web3 expertise with battle-tested growth frameworks that actually move the needle. No vanity metrics. No empty promises." },
    { t: 'p', text: "Whether you're launching a new token, building a DeFi protocol, or scaling an NFT project, we bring the same intensity and attention to detail that we'd want for our own launches." },
    link('Work With Us', '/contact', 'primary'),
    ...contact,
    ...footer(s)
  ]);
}

// ---- services -------------------------------------------------------------------------------------------------------------
const serviceCard = (v: Pick<Service, 'slug' | 'title' | 'summary' | 'outcome'>): Block => ({ t: 'card', to: `/services/${v.slug}`, blocks: [{ t: 'h3', text: v.title }, { t: 'quiet', text: v.summary }, { t: 'p', text: v.outcome }] });
export function servicesDoc(s: SiteData): ViewDoc {
  return doc(SERVICES_H1, '/services', [
    kicker('Services'),
    { t: 'p', text: servicesLine(s.services) },
    ...s.services.map(serviceCard),
    { t: 'p', text: 'Not sure which fits? Tell us about your project and we will recommend a starting point.' }, link('Tell us about your project', '/contact', 'primary')
  ]);
}
const caseCard = (c: CaseCard): Block => ({ t: 'card', to: `/case-studies/${c.slug}`, blocks: [{ t: 'quiet', text: c.name ?? 'A TokenRocket client' }, { t: 'h3', text: c.title }, ...(c.result ? [{ t: 'p', text: `${c.result.label}: ${figureText(c.result)}` } as Block] : []), { t: 'quiet', text: c.challenge }] });
const reviewCard = (r: PublicReviews['rows'][number]): Block => ({ t: 'card', blocks: [{ t: 'h3', text: `${r.rating} out of 5` }, ...(r.body ? [{ t: 'p', text: r.body } as Block] : []), { t: 'quiet', text: `${r.name ?? 'A TokenRocket client'}, ${longDate(r.at)}` }] });
/** Real work, as on the website: nothing published, nothing shown. */
const proof = (s: SiteData): Block[] => {
  const c = cases(s), r = publicReviews(s);
  return !c.length && !r ? [] : [{ t: 'h2', text: "From our clients' projects" }, ...c.slice(0, 2).map(caseCard), ...(c.length ? [link('All case studies', '/case-studies')] : []), ...(r ? [...r.rows.slice(0, 2).map(reviewCard), link('All reviews', '/reviews')] : [])];
};
export const casesDoc = (s: SiteData): ViewDoc | null => (cases(s).length ? doc('Case studies', '/case-studies', [kicker('Our work'), { t: 'p', text: 'Real projects. Each client read and approved the text, and every figure comes from a weekly report we published to them. Results differ from project to project.' }, ...cases(s).map(caseCard), link('Start a project', '/contact', 'primary')]) : null);
export function reviewsDoc(s: SiteData): ViewDoc | null {
  const r = publicReviews(s);
  return r ? doc('Client reviews', '/reviews', [{ t: 'p', text: `${r.average} out of 5 across ${r.count} published ${r.count === 1 ? 'review' : 'reviews'}. Only clients with a delivered project can write one, from a private link. We show a name only when they allow it, and we do not change their words.` }, ...r.rows.map(reviewCard)]) : null;
}
export function caseStudyDoc(c: PublicCase): ViewDoc {
  return doc(c.title, `/case-studies/${c.slug}`, [kicker('Case study'), { t: 'quiet', text: `${c.name ?? 'A TokenRocket client who asked to stay anonymous'}. Published ${longDate(c.published_at)}.` },
    { t: 'h2', text: 'Results' }, ...c.results.map((f): Block => ({ t: 'card', blocks: [{ t: 'stats', items: [{ label: f.label, value: numText(f.value), unit: f.unit }] },
      f.source_url ? { t: 'rich', quiet: true, parts: [{ text: `Week of ${longDate(f.week_start)}. Source: ` }, { text: sourceText({ ...f, id: '' }), to: f.source_url }] } : { t: 'quiet', text: `Week of ${longDate(f.week_start)}. Source: ${f.source_note ?? 'our report to the client, kept private at their request'}` }] })),
    { t: 'h2', text: 'The challenge' }, { t: 'p', text: c.challenge }, { t: 'h2', text: 'What we did' }, { t: 'p', text: c.work }, ...(c.quote ? [{ t: 'panel', blocks: [{ t: 'p', text: c.quote }, { t: 'quiet', text: c.quote_by ?? c.name ?? 'The client' }] } as Block] : []),
    { t: 'quiet', text: "The client approved this text. Results differ from project to project, and nothing here is about a token's price or value." }, link('Start a project', '/contact', 'primary')]);
}
export function serviceDoc(s: SiteData, v: Service, spokes: Array<{ path: string; label: string }>): ViewDoc {
  const from = priceFrom(s, v.slug), costs = costFaq(s, v);
  return doc(v.title, `/services/${v.slug}`, [
    kicker('Service'),
    { t: 'p', text: v.summary }, { t: 'quiet', text: v.intro },
    { t: 'h2', text: 'What is included' }, { t: 'list', items: v.includes.map((x, i) => ({ id: String(i), title: x })) },
    { t: 'h2', text: 'How it runs' }, { t: 'steps', items: v.steps },
    { t: 'h2', text: `What ${inText(v.title)} costs` },
    ...(from ? [{ t: 'kv', rows: [['Packages start from', from]] } as Block] : []), { t: 'faq', items: costs.map(({ q, a }) => ({ q, a })) }, ...(costs.some((c) => c.source) ? [link(`Source: ${CREATOR_RATES.publisher}, ${CREATOR_RATES.title}`, CREATOR_RATES.url)] : []),
    { t: 'h2', text: `Questions about ${inText(v.title)}` }, { t: 'faq', items: v.faq },
    ...proof(s),
    { t: 'h2', text: `Request a proposal for ${inText(v.title)}` }, link('Request a proposal', `/contact?service=${v.slug}`, 'primary'),
    ...(spokes.length ? [{ t: 'h2', text: `${v.title} by chain` } as Block, { t: 'chips', items: spokes.map((o) => ({ label: o.label, to: o.path })) } as Block] : []),
    { t: 'list', title: 'Read before you decide', items: playbooksForService(v.slug).slice(0, 4).map((p) => ({ id: p.slug, title: p.title, detail: p.description, to: playbookPath(p.slug) })) },
    { t: 'h2', text: 'Related services' }, { t: 'chips', items: s.services.filter((x) => x.slug !== v.slug).map((o) => ({ label: o.title, to: `/services/${o.slug}` })) }
  ]);
}

// ---- plain pages ----------------------------------------------------------------------------------------------------------
/** A personal page (REQ-115). The form is the contact screen's own one, sent to this person. */
export function personDoc(s: SiteData, d: PersonalPageData, photo: string | null): ViewDoc {
  const first = firstName(d.name);
  return doc(d.name, pagePath(d.handle), [
    kicker('Our team'),
    ...(photo ? [{ t: 'image', src: photo, alt: d.name, ratio: 1 } as Block] : []),
    ...(d.headline ? [{ t: 'h2', text: d.headline } as Block] : []), ...(d.bio ? [{ t: 'p', text: d.bio } as Block] : []),
    link(`Write to ${first}`, `/contact?page=${d.handle}`, 'primary'),
    ...(d.items.length ? [{ t: 'h2', text: `What ${first} works on` }, { t: 'list', items: s.services.filter((v) => d.items.includes(v.slug)).map((v) => ({ id: v.slug, title: v.title, detail: v.summary, to: `/services/${v.slug}` })) }] as Block[] : []),
    ...(d.badge ? [{ t: 'quiet', text: 'Powered by TokenRocket' } as Block] : [])
  ]);
}
export function aboutDoc(s: SiteData): ViewDoc {
  return doc('About TokenRocket', '/about', [
    kicker('About'),
    { t: 'p', text: 'TokenRocket is a Web3 marketing agency. We help crypto teams launch properly and keep growing after the launch: the strategy, the community, the creators and the campaigns, run as one plan.' },
    { t: 'h2', text: 'What we do' }, { t: 'list', items: s.services.map((v) => ({ id: v.slug, title: v.title, detail: v.summary, to: `/services/${v.slug}` })) },
    { t: 'h2', text: 'How we work' },
    { t: 'p', text: 'Every project starts with your stage, your budget range and your timeline. We send a proposal that fits them, with what we will do, in what order and how we measure it. No hype we cannot back up, no bought followers and no promises about token prices.' },
    { t: 'h2', text: 'What we will not do' },
    { t: 'p', text: 'We do not give financial, investment or legal advice, and we do not market projects we believe mislead their community. You stay responsible for your token, its legal status and your claims; we tell you plainly when something we see puts that at risk.' },
    { t: 'h2', text: 'Who we are' },
    { t: 'p', text: `${operatedBy(s)} We work with teams worldwide.` },
    ...(team(s).length ? [{ t: 'h2', text: 'Meet the team' }, { t: 'list', items: team(s).map((m) => ({ id: m.handle, title: m.name, detail: m.headline ?? undefined, to: pagePath(m.handle) })) }] as Block[] : []),
    { t: 'chips', items: [{ label: 'FAQ', to: '/faq' }, { label: 'Client guide', to: '/guide' }, { label: 'Start a project', to: '/contact' }] }
  ]);
}
export function faqDoc(s: SiteData): ViewDoc {
  const groups = [{ title: 'Working with TokenRocket', slug: '', items: GENERAL_FAQ }, ...s.services.filter((v) => v.faq.length).map((v) => ({ title: v.title, slug: v.slug, items: v.faq }))];
  return doc('Questions and Answers', '/faq', [
    kicker('FAQ'),
    ...groups.flatMap((g): Block[] => [{ t: 'h2', text: g.title }, { t: 'faq', items: g.items }, ...(g.slug ? [link(`About ${g.title}`, `/services/${g.slug}`)] : [])]),
    { t: 'p', text: 'Still have a question? Start a project and ask it there.' }, link('Start a project', '/contact', 'primary')
  ]);
}
export const HOW_STEPS: Array<[string, string]> = [
  ['Tell us about your project', 'Send the enquiry form with your stage, budget range and timeline. A person from our team reads it and replies.'],
  ['Get your proposal', 'We send one proposal for your enquiry: what we will do, in what order, the milestones and the price, line by line. It stays open for a set number of days.'],
  ['Accept and sign online', 'Open the proposal from its email. Read the statement of work, type your name to sign it and accept. No paper, no printing.'],
  ['Pay the deposit', 'From the same page, pay the deposit in crypto: pick the coin and network, and send the exact amount to the address shown. Work starts once the transfer is confirmed on the network.'],
  ['Follow the work', 'Your client account shows each milestone and its date, deliverables to approve, messages with the team and your signed documents.'],
  ['Change what you need', 'Ask for a change in your account. We price it there, and it starts only when you accept it.'],
  ['Delivery and the balance', 'When every milestone is done, the balance is invoiced. Pay it in crypto from your account; the receipt with its transaction and the invoice PDF stay there.']
];
export const HOW_FAQ: Array<[string, string]> = [
  ['Do you promise results?', 'We commit to the work in the statement of work and report what it achieved. Nobody honest can promise a token price, a listing or a return, and no part of our price depends on one.'],
  ['What if I cancel?', 'Before work starts, we refund the part of the deposit your statement of work shows, in crypto to an address you give us. After work starts, you pay for the milestones already delivered.'],
  ['Who sees my documents?', 'You and our team. Your signed statement of work is kept as a certified copy in your account, with the record of your signature.']
];
/** The list bar of a search page, as the website's ServiceBar shows it (REQ-012). */
export const serviceBar = (services: readonly ServiceRef[]): Block[] => (services.length ? [{ t: 'h2', text: servicesHeading(services) }, { t: 'chips', items: serviceLinks(services).map((x) => ({ label: x.label, to: x.href })) }] : []);
export function howDoc(services: readonly ServiceRef[]): ViewDoc {
  return doc('How a project works', '/how-we-work', [
    kicker('How we work'),
    { t: 'p', text: 'Every TokenRocket project follows the same plain path: one proposal, a statement of work you sign online, a deposit, then milestones you can follow and approve in your own client account.' },
    { t: 'steps', items: HOW_STEPS.map(([title, text]) => ({ title, text })) },
    { t: 'h2', text: 'Questions about the process' }, { t: 'faq', items: HOW_FAQ.map(([q, a]) => ({ q, a })) },
    { t: 'p', text: 'Ready? Start a project, read the client guide or the FAQ. Already a client? Sign in to your account.' },
    link('Start a project', '/contact', 'primary'), link('Client guide', '/guide'), link('FAQ', '/faq'), link('Sign in to your account', '/account/sign-in'),
    ...serviceBar(services)
  ]);
}
export function legalDoc(l: Legal | undefined, s: Pick<SiteData, 'settings'>): ViewDoc | null {
  if (!l) return null;
  return doc(l.title, `/${l.code}`, [{ t: 'quiet', text: `Last updated ${longDate(l.published_at)}` }, { t: 'quiet', text: operatedBy(s) }, ...mdBlocks(l.body, { dropH1: true })]);
}
export function cancelDoc(pct: string): ViewDoc {
  return doc('Cancellation and refunds', '/cancellation-policy', [
    { t: 'h2', text: 'Before work starts' }, { t: 'p', text: `You may cancel by writing to us. If work has not started, we refund ${pct || '80'} percent of the deposit.` },
    { t: 'h2', text: 'After work starts' }, { t: 'p', text: 'The deposit is kept, and you pay for the milestones we already delivered.' },
    { t: 'h2', text: 'How a refund is sent' }, { t: 'p', text: 'Refunds are sent in crypto, to an address you give us. A refund above our review limit is approved by a second person before it is sent. You get an email with the transaction when it is sent. Open invoices of a cancelled project are voided.' },
    { t: 'h2', text: 'If we end the agreement' }, { t: 'p', text: 'We may end a statement of work if an invoice is unpaid 30 days after its due date, or if continuing would break the law.' },
    { t: 'p', text: 'The exact words are in the statement of work you sign. Questions? Write on your project page, or send us a message.' }, link('Send us a message', '/contact')
  ]);
}
export interface RoleRow { id: string; title: string; location: string; type: string; summary: string; applyUrl: string }
export function careersDoc(roles: RoleRow[], reachable: boolean, central: string): ViewDoc {
  return doc('Work With TokenRocket', '/careers', [
    kicker('Careers'),
    { t: 'p', text: 'We are a crypto-native team that plans launches, grows communities and runs campaigns for Web3 projects. Open roles are listed below. Applications are handled on the central Almash careers page, with the role already selected.' },
    ...(roles.length ? roles.map((r): Block => ({ t: 'card', blocks: [{ t: 'h3', text: r.title }, { t: 'quiet', text: [r.location, r.type].filter(Boolean).join(' · ') }, ...(r.summary ? [{ t: 'p', text: r.summary } as Block] : []), link(`Apply for ${r.title}`, r.applyUrl, 'primary')] }))
      : [{ t: 'card', blocks: [{ t: 'h3', text: reachable ? 'No open roles right now' : 'Roles are listed on the central careers page' }, { t: 'quiet', text: `${reachable ? 'New roles appear here as soon as they open.' : 'We could not load the list just now.'} You can see every open role on the Almash careers page.` }, link('Almash careers page', central)] } as Block])
  ]);
}

// ---- contact --------------------------------------------------------------------------------------------------------------
export function contactDoc(s: SiteData, o: { draft: Record<string, unknown> | null; token: boolean; service?: string; chain?: string; plan?: Plan | null; page?: PersonalPageData | null }): ViewDoc {
  const tg = telegramUrl(s), desk = setting(s, 'contact.desk_email');
  const initial: Record<string, unknown> = o.draft ?? (o.chain ? { chain: o.chain } : {});
  const plan = o.plan ?? planOf(o.draft?.plan);
  const slug = typeof o.draft?.service_slug === 'string' ? (o.draft.service_slug as string) : s.services.some((v) => v.slug === o.service) ? o.service : undefined;
  const form = enquiryForm(s, initial, slug, plan), person = o.page?.handle;
  return doc('Ready to Launch Properly?', '/contact', [
    kicker('Contact'),
    { t: 'p', text: `Let's talk about your project. Fill out the form and we'll get back to you ${setting(s, 'contact.reply_promise')}.` },
    ...(tg ? [link('Message us on Telegram', tg)] : []), ...(desk ? [link(`Or email ${desk}`, `mailto:${desk}`)] : []), link('Live chat', '/chat'),
    ...(o.token ? [{ t: 'note', tone: o.draft ? 'ok' : 'warn', text: o.draft ? 'Welcome back. Your saved answers are in the form below.' : 'That link has expired or was already used up. Please fill in the form again.' } as Block] : []),
    ...(plan ? [{ t: 'panel', title: `Your plan goes with it. ${plan.title}`, blocks: [{ t: 'bullets', items: plan.lines.slice(0, 6) }] } as Block] : []),
    ...(o.page ? [{ t: 'note', tone: 'accent', text: `Your message goes straight to ${o.page.name}.` } as Block] : []),
    person ? { ...form, submit: { ...form.submit, params: { ...form.submit.params, page: person } } } : form, ...formEnd(s)
  ]);
}

// ---- notes, guide, more, search -------------------------------------------------------------------------------------------
export interface NotePost { slug: string; title: string; description: string; bodyMd: string; personaId: string; publishedAt: string | null }
export interface Persona { id: string; byline: string }
const byline = (personas: readonly Persona[], p: NotePost) => personas.find((x) => x.id === p.personaId)?.byline ?? 'The TokenRocket team';
const NOTES_LEAD = 'Short posts on how a project with us runs: the steps, the rules and the small details. For longer guides, read the playbooks.';
export function notesDoc(posts: NotePost[], personas: readonly Persona[], q: string, services: readonly ServiceRef[]): ViewDoc {
  const t = q.trim().toLowerCase(), shown = t ? posts.filter((p) => `${p.title} ${p.description}`.toLowerCase().includes(t)) : posts;
  if (!posts.length) return doc('Notes from TokenRocket', '/notes', [{ t: 'p', text: NOTES_LEAD }, { t: 'card', blocks: [{ t: 'h3', text: 'No notes yet' }, { t: 'quiet', text: 'The first ones will appear here when they are published. The playbooks and the client guide are ready now.' }, { t: 'button', label: 'Playbooks', to: '/playbooks' }, { t: 'button', label: 'Client guide', to: '/guide', kind: 'quiet' }] }, ...serviceBar(services)]);
  return doc('Notes from TokenRocket', '/notes', [...(t ? [] : [{ t: 'p', text: NOTES_LEAD } as Block]), { t: 'list', empty: 'No note matches that search.', items: shown.map((p) => ({ id: p.slug, title: p.title, detail: `${byline(personas, p)}${p.publishedAt ? ` · ${longDate(p.publishedAt)}` : ''}\n${p.description}`, to: `/notes/${p.slug}` })) }, ...serviceBar(services)], { search: true });
}
export function noteDoc(p: NotePost, personas: readonly Persona[], services: readonly ServiceRef[]): ViewDoc {
  return doc(p.title, `/notes/${p.slug}`, [{ t: 'quiet', text: `${byline(personas, p)}${p.publishedAt ? ` · ${longDate(p.publishedAt)}` : ''}` }, ...mdBlocks(p.bodyMd, { dropH1: true }), ...serviceBar(services)]);
}
export interface GuideLike { title: string; blurb: string; sections: Array<{ slug: string; kind: string; title: string; blurb: string; html: string }> }
export function guideDoc(g: GuideLike, slug: string): ViewDoc {
  const sec = g.sections.find((x) => x.slug === slug);
  if (sec) return doc(sec.title, `/guide`, [link('All of the guide', '/guide'), ...htmlBlocks(sec.html)]);
  return doc(g.title, '/guide', [{ t: 'p', text: g.blurb }, { t: 'list', empty: 'The guide has no chapters yet.', items: g.sections.map((x) => ({ id: x.slug, title: x.title, detail: x.blurb, to: `/guide?s=${x.slug}` })) }]);
}
/** The "More" tab: everything that is not a tab, one tap away. */
export function moreDoc(work: Array<[string, string]> = []): ViewDoc {
  const r = (id: string, title: string, to: string, detail?: string) => ({ id, title, to, detail });
  return doc('More', '/more', [
    { t: 'list', title: 'Talk to us', items: [r('contact', 'Start a project', '/contact', 'Tell us about your project'), r('chat', 'Live chat', '/chat', 'Ask a question now'), r('search', 'Search the site', '/search')] },
    { t: 'list', title: 'About TokenRocket', items: [r('about', 'About', '/about'), r('how', 'How we work', '/how-we-work'), r('tools', 'Free planning tools', '/tools', 'Readiness check, launch timeline, unlock schedule'), r('guide', 'Client guide', '/guide'), r('playbooks', 'Playbooks', '/playbooks', 'Launch, community and campaign guides'), r('compare', 'Compare', '/compare', 'Chains, services, routes and platforms'), r('crypto', 'Crypto by coin', '/crypto'), ...work.map(([t, to]) => r(to, t, to)), r('faq', 'FAQ', '/faq'), r('careers', 'Careers', '/careers'), r('in', 'Places', '/in', 'Services by country')] },
    { t: 'list', title: 'Legal', items: [r('cancel', 'Cancellation policy', '/cancellation-policy'), r('privacy', 'Privacy Policy', '/privacy'), r('terms', 'Terms of Use', '/terms')] },
    { t: 'list', title: 'Your account', items: [r('sign-in', 'Sign in', '/account/sign-in', 'Follow your project, proposals and invoices')] }
  ]);
}
export interface Hit { t: string; s?: string; h: string; g: string }
export function searchDoc(q: string, hits: Hit[], groups: Record<string, string>): ViewDoc {
  const term = q.trim();
  const keys = Object.keys(groups);
  const blocks: Block[] = term
    ? keys.map((g) => ({ g, rows: hits.filter((h) => h.g === g) })).filter((x) => x.rows.length).map((x): Block => ({ t: 'list', title: groups[x.g], items: x.rows.map((h) => ({ id: h.h, title: h.t, detail: h.s, to: h.h })) }))
    : [{ t: 'p', text: 'Type in the search bar to look for a service, a page or sign in.' }];
  if (term && !hits.length) blocks.push({ t: 'list', items: [], empty: 'Nothing matches that. Try a service name, "faq" or "sign in".' });
  return doc('Search', '/search', blocks, { search: true });
}

// ---- crypto and places ----------------------------------------------------------------------------------------------------
export interface CoinRow { slug: string; name: string; symbol: string }
export const letterLabel = (l: string): string => (l === '0' ? '0 to 9' : l.toUpperCase());
export function cryptoIndexDoc(o: { reasons: number; total: number; major: CoinRow[]; letters: string[]; q: string; found: CoinRow[]; services: readonly ServiceRef[] }): ViewDoc {
  const q = o.q.trim();
  return doc('Crypto marketing and launch help, by coin', '/crypto', [
    kicker('Crypto'),
    ...(q ? [{ t: 'list', title: `Coins matching "${q}"`, empty: 'No coin matches that. Try a name or a symbol.', items: o.found.map((c) => ({ id: c.slug, title: c.name, to: `/crypto/${c.slug}` })) } as Block] : []),
    { t: 'p', text: `TokenRocket plans marketing, community growth and launches for crypto projects of any network. Pick your coin to see the work we do for it, by reason: ${o.reasons} reasons, from a first launch plan to a restart after a quiet period. We cover ${o.total.toLocaleString('en-CA')} coins and tokens from the open token lists.` },
    { t: 'h2', text: 'Popular coins' }, { t: 'chips', items: o.major.map((c) => ({ label: c.name, to: `/crypto/${c.slug}` })) },
    { t: 'h2', text: 'Every coin, by first letter' }, { t: 'chips', items: o.letters.map((l) => ({ label: letterLabel(l), to: `/crypto-list/${l}` })) },
    { t: 'p', text: 'We promise no price, listing or return for any coin.' }, link('Tell us about your project', '/contact', 'primary'), ...serviceBar(o.services)
  ], { search: true });
}
/** A letter can hold a thousand coins: a phone draws 100 at a time. */
const COINS_AT_ONCE = 100;
export function letterDoc(l: string, coins: CoinRow[], services: readonly ServiceRef[], q: string, from = 0): ViewDoc {
  const t = q.trim().toLowerCase(), found = t ? coins.filter((c) => `${c.name} ${c.symbol}`.toLowerCase().includes(t)) : coins, start = from > 0 && from < found.length ? from : 0;
  const shown = found.slice(start, start + COINS_AT_ONCE), step = (n: number, label: string) => ({ label, to: `/crypto-list/${l}?${new URLSearchParams({ ...(t ? { q: t } : {}), from: String(n) })}` });
  const steps = [...(start > 0 ? [step(Math.max(0, start - COINS_AT_ONCE), 'Earlier coins')] : []), ...(start + COINS_AT_ONCE < found.length ? [step(start + COINS_AT_ONCE, 'More coins')] : [])];
  return doc(`Coins starting with ${letterLabel(l)}`, `/crypto-list/${l}`, [kicker('Crypto'), { t: 'quiet', text: letterFacts(l) }, { t: 'list', empty: 'No coin matches that.', items: shown.map((c) => ({ id: c.slug, title: c.name, detail: c.symbol, to: `/crypto/${c.slug}` })) },
    ...(steps.length ? [{ t: 'quiet', text: `${start + 1} to ${start + shown.length} of ${found.length}` } as Block, { t: 'chips', items: steps } as Block] : []), ...serviceBar(services)], { search: true });
}
export function placesDoc(places: Array<{ slug: string; name: string }>, q: string, services: readonly ServiceRef[]): ViewDoc {
  const t = q.trim().toLowerCase(), shown = t ? places.filter((p) => p.name.toLowerCase().includes(t)) : places;
  return doc('Web3 growth services by country', '/in', [
    kicker('Places'),
    { t: 'p', text: PLACES_LEAD }, link('Crypto marketing rules by region', RULES_GUIDE),
    { t: 'stats', items: [{ label: 'Countries with a page', value: String(places.length) }] },
    { t: 'list', title: 'Countries', empty: 'No country matches that.', items: shown.map((p) => ({ id: p.slug, title: p.name, to: `/in/${p.slug}` })) },
    ...serviceBar(services),
    { t: 'quiet', text: 'Place data: GeoNames (CC BY 4.0).' }
  ], { search: true });
}
export function placeDoc(h: PlaceHub, prices: ReadonlyArray<[string, string]> = []): ViewDoc {
  const { p } = h, list = (title: string, items: Array<{ href: string; label: string }>): Block[] => (items.length ? [{ t: 'list', title, items: items.map((x) => ({ id: x.href, title: x.label, to: x.href })) }] : []);
  return doc(`Web3 growth services for teams in ${p.label}`, `/in/${p.slug}`, [
    kicker('Places'),
    { t: 'p', text: h.intro },
    ...(h.stats.length ? [{ t: 'h2', text: `${p.name} in numbers` } as Block, { t: 'stats', items: h.stats.map(([label, value]) => ({ label, value })) } as Block] : []),
    ...(h.where ? [{ t: 'p', text: h.where } as Block] : []),
    ...(h.census ? [{ t: 'p', text: h.census } as Block] : []),
    { t: 'h2', text: h.rules.reviewed ? 'What official pages say' : 'Local rules' }, { t: 'p', text: h.rules.paragraph },
    ...list('Official pages and our playbook', [{ href: RULES_GUIDE, label: 'Crypto marketing rules by region' }, ...h.sources]),
    ...list(`Services for teams in ${p.say}`, h.services), ...(prices.length ? [{ t: 'h2', text: 'Packages start from' } as Block, { t: 'kv', rows: [...prices] } as Block] : []), ...list('By coin', h.coins), ...list(`Largest cities in ${p.say}`, h.cities), ...list(h.cities.length ? `Regions of ${p.say}` : `Places in ${p.say}`, h.kids), ...list(`Near ${p.say}`, h.near),
    ...(p.parent ? [{ t: 'quiet', text: `Part of ${p.parent.name}.` } as Block, link(p.parent.name, `/in/${p.parent.slug}`)] : []),
    { t: 'quiet', text: `Place data: GeoNames (CC BY 4.0)${h.neighbourhood ? ', OpenStreetMap contributors (ODbL)' : ''}${h.census ? ', Statistics Canada, Census of Population 2021 (Open Licence)' : ''}.` }
  ]);
}

// ---- the playbooks (REQ-033) ------------------------------------------------------------------------------------------------
export function playbooksDoc(q: string, services: readonly ServiceRef[]): ViewDoc {
  const t = q.trim().toLowerCase(), shown = t ? PLAYBOOKS.filter((p) => `${p.title} ${p.description} ${p.label}`.toLowerCase().includes(t)) : PLAYBOOKS;
  const item = (p: Playbook) => ({ id: p.slug, title: p.title, detail: `${p.description}\n${minutesOf(p)} min read`, to: playbookPath(p.slug) });
  return doc('Crypto launch and growth playbooks', PLAYBOOKS_PATH, [
    kicker('Playbooks'), { t: 'p', text: LIBRARY_LEAD },
    ...(t ? [{ t: 'list', empty: 'No playbook matches that. Try "airdrop" or "audit".', items: shown.map(item) } as Block] : TOPICS.map((x): Block => ({ t: 'list', title: x, items: PLAYBOOKS.filter((p) => p.topic === x).map(item) }))),
    ...serviceBar(services),
    { t: 'quiet', text: DISCLAIMER }
  ], { search: true });
}
export function playbookDoc(p: Playbook, s: SiteData): ViewDoc {
  const d = datesOf(p.slug), known = new Map(allPages(s).map((x) => [x.path, x.label]));
  const links = (title: string, items: Array<[string, string]>): Block[] => (items.length ? [{ t: 'h2', text: title }, { t: 'chips', items: items.map(([label, to]) => ({ label, to })) }] : []);
  return doc(p.h1, playbookPath(p.slug), [
    kicker(p.topic), { t: 'p', text: p.lead },
    { t: 'quiet', text: `Published ${longDay(d.published)}.${d.updated !== d.published ? ` Updated ${longDay(d.updated)}.` : ''} ${minutesOf(p)} min read.` },
    { t: 'h2', text: 'Key facts' }, { t: 'kv', rows: p.facts },
    ...p.sections.flatMap((x): Block[] => [{ t: 'h2', text: x.heading }, ...mdBlocks(named(x.md)), ...(x.table ? [{ t: 'kv', rows: x.table.rows.map((r): [string, string] => [r[0] ?? '', r.slice(1).map((c, i) => `${x.table!.head[i + 1]}: ${c}`).join('\n')]) } as Block] : [])]),
    ...faqBlock(p.faq, 'Questions'),
    link('Start a project', '/contact', 'primary'),
    ...links('Services that cover this work', p.services.filter((x) => known.has(`/services/${x}`)).map((x) => [known.get(`/services/${x}`)!, `/services/${x}`])),
    ...serviceBar(s.services),
    ...links('Free tools', p.tools.filter((x) => known.has(x)).map((x) => [known.get(x)!, x])),
    ...links('Coins', p.coins.map((x) => coinBySlug(x)).filter((c) => !!c).map((c) => [`${c!.name} (${c!.symbol})`, `/crypto/${c!.slug}`])),
    ...links('Read next', p.next.map((n) => playbookBySlug(n)).filter((n) => !!n).map((n) => [n!.title, playbookPath(n!.slug)])),
    { t: 'list', title: 'Sources', items: sourcesOf(p).map((x) => ({ id: x.url, title: `${x.publisher}: ${x.title}`, detail: `${x.dated ? `Dated ${longDay(x.dated)}. ` : ''}Read ${longDay(x.read)}.`, to: x.url })) },
    { t: 'quiet', text: DISCLAIMER }
  ]);
}

// ---- the programmatic families: one board of sections, the way the website's VizBoard shows it ---------------------------
export interface VizLike { id: string; heading: string; paras: string[]; stats?: Array<{ value: string; label: string }>; table?: { head: string[]; rows: string[][] }; links?: Array<{ href: string; label: string }> }
/** A VizBoard section as blocks: heading, paragraphs, the table as rows (or the tiles when there is no table), links as a list. */
export function vizBlocks(sections: VizLike[]): Block[] {
  return sections.flatMap((x): Block[] => [
    ...(x.heading ? [{ t: 'h2', text: x.heading } as Block] : []),
    ...x.paras.map((p): Block => ({ t: 'p', text: p })),
    ...(x.table ? [{ t: 'kv', rows: x.table.rows.map((r): [string, string] => [r[0] ?? '', r.slice(1).filter(Boolean).join(' · ')]) } as Block] : x.stats?.length ? [{ t: 'stats', items: x.stats.map((v) => ({ label: v.label, value: v.value })) } as Block] : []),
    ...(x.links?.length ? [{ t: 'list', items: x.links.map((l) => ({ id: l.href, title: l.label, to: l.href })) } as Block] : [])
  ]);
}
export const faqBlock = (items: Array<{ q: string; a: string }>, title: string): Block[] => (items.length ? [{ t: 'h2', text: title }, { t: 'faq', items: items.map(({ q, a }) => ({ q, a })) }] : []);
export const NOT_FOUND = (path: string): ViewDoc => doc('Page not found', path, [{ t: 'note', tone: 'warn', text: 'That page does not exist.' }, link('Home', '/'), link('Services', '/services')]);
