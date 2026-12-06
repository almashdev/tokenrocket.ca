import { join } from 'node:path';
import { loadCoins, type Coin } from '@almash/kit/crypto-coins';
import { list } from '../../features/seo-pages/format.ts';
import { pick, promises, type Block, type Qa } from '../../features/seo-pages/text.ts';
import type { PlaceCtx } from './places.ts';

// The coin grid (REQ-080): /crypto/<coin>[/<reason>[/<feature>]][/in/<place>]. Coins come from the shared kit list (about 10,800),
// reasons are why a team would want us, features are what the work includes. A page is built when asked for; nothing is stored per page.
// Text states how we plan the work. It never states a price, a listing, a return, or a rule about a place: where we have not reviewed
// a place the page says "coming soon". Facts about a coin are only its name, symbol and the networks the open list names.
export interface Reason { slug: string; title: string; short: string; service: string; situation: string; steps: string[] }
export interface Feature { slug: string; title: string; short: string; with: string; what: string; help: string }

const R = (slug: string, title: string, short: string, service: string, situation: string, steps: string[]): Reason => ({ slug, title, short, service, situation, steps });
export const REASONS: readonly Reason[] = [
  R('launch-a-token', 'Token launch plan', 'Launch plan', 'token-launch-strategy', 'The team is about to put a token into the market and wants one written plan from the first post to the weeks after the launch.', ['a launch calendar with owners and dates', 'a channel plan for each message', 'a launch-day runbook with fallback steps']),
  R('plan-launch-day', 'Launch-day runbook', 'Launch-day runbook', 'token-launch-strategy', 'The date is set, and the team needs every hour of launch day written down so nobody improvises.', ['who posts what and when', 'a list of questions the community will ask, with answers', 'a fallback for each step that can fail']),
  R('explain-tokenomics', 'Tokenomics explainer', 'Tokenomics explainer', 'token-launch-strategy', 'Supply, vesting and distribution are decided, and the community needs them explained in plain words.', ['a one-page explainer of supply and vesting', 'answers to the questions holders ask first', 'a review so nothing reads as a promise']),
  R('prepare-listing-materials', 'Listing application materials', 'Listing materials', 'token-launch-strategy', 'The team plans to apply to trading venues and wants its materials ready and consistent.', ['a project summary written for reviewers', 'links to documents and on-chain addresses people can check', 'a tracker for each application, with no promise of any outcome']),
  R('grow-a-discord', 'Discord community growth', 'Discord growth', 'community-growth', 'The Discord server exists but is quiet or confusing, and new members do not know where to start.', ['server structure, roles and an onboarding flow', 'a weekly rhythm of updates, calls and threads', 'a monthly report on members and activity']),
  R('grow-a-telegram-group', 'Telegram group growth', 'Telegram growth', 'community-growth', 'The Telegram group needs rules, daily answers and a reason for members to stay.', ['group rules and pinned links', 'daily answers to common questions', 'member programs that give active people more to do']),
  R('moderate-your-community', 'Community moderation', 'Moderation', 'community-growth', 'Questions go unanswered and spam gets through, so the team wants moderation cover with a written playbook.', ['a playbook for common questions', 'moderator cover across time zones', 'a weekly summary of what members ask']),
  R('run-an-ambassador-program', 'Ambassador program', 'Ambassador program', 'community-growth', 'Some members already help others, and the team wants to give them a clear role.', ['roles and expectations in writing', 'tasks and recognition that fit the project', 'a review of who is active each month']),
  R('host-community-events', 'Community AMAs and events', 'Community events', 'community-growth', 'The team wants regular live sessions, such as AMAs and community calls, that people can plan around.', ['a monthly event calendar', 'a run sheet and a list of questions in advance', 'a short written recap after each event']),
  R('stop-impersonators', 'Scam and impersonator control', 'Impersonator control', 'community-growth', 'Fake accounts and fake links target the community, and members need one place to see what is official.', ['a pinned list of official links', 'a reporting routine for fake accounts', 'plain-words warnings for members']),
  R('find-crypto-creators', 'Creator shortlist', 'Creator shortlist', 'kol-influencer-distribution', 'The project wants creators who already speak to its audience, chosen by fit and not by follower count alone.', ['a shortlist matched to category, network and language', 'a check of past posts and engagement', 'an approval step for the team']),
  R('brief-paid-posts', 'Creator briefs and disclosure', 'Creator briefs', 'kol-influencer-distribution', 'Paid posts must be labelled as paid and must not make claims the project cannot back.', ['a written brief for each creator', 'disclosure wording in every brief', 'a ban on price and return claims in every brief']),
  R('schedule-creator-campaign', 'Creator campaign schedule', 'Creator schedule', 'kol-influencer-distribution', 'Several creators will post around one date, and the team wants the posts to build on each other.', ['a posting schedule tied to the launch calendar', 'a check of each post when it goes live', 'a report per creator after the campaign']),
  R('run-a-quest-campaign', 'Quest campaign', 'Quest campaign', 'zealy-galxe-campaigns', 'The team wants people to try the product, not only follow an account.', ['quests tied to real product actions', 'rules that keep duplicate accounts out', 'a closing report of who took part']),
  R('run-an-airdrop-campaign', 'Airdrop campaign rules', 'Airdrop campaign', 'zealy-galxe-campaigns', 'The project plans to reward early users and needs clear eligibility rules and a way to report who qualified.', ['written eligibility rules', 'wallet and account checks before any reward', 'a report of what was filtered and why']),
  R('reward-real-users', 'Reward plan for real users', 'Reward plan', 'zealy-galxe-campaigns', 'The team wants rewards to go to people who use the product, so the rules must separate them from bots.', ['a reward plan with clear rules', 'manual review of winners', 'a summary of what the rewards drew in']),
  R('raise-awareness', 'Awareness campaign', 'Awareness campaign', 'crypto-marketing-campaigns', 'Few people know the project yet, and the team wants one message carried across every channel its audience uses.', ['positioning and messaging written for the audience', 'a channel plan across social, community and media', 'a report per channel']),
  R('write-crypto-content', 'Content production', 'Content production', 'crypto-marketing-campaigns', 'The team needs articles, threads, graphics and short video that say the same thing the same way.', ['a content calendar', 'drafts reviewed by the team before they go out', 'a style guide for the project']),
  R('book-media-coverage', 'Media coverage', 'Media coverage', 'crypto-marketing-campaigns', 'The project has news worth telling and wants it placed with crypto media, clearly labelled where it is paid.', ['a news angle and a press note', 'a media list matched to the project', 'a tracker of placements and their labels']),
  R('partner-with-projects', 'Project partnerships', 'Partnerships', 'crypto-marketing-campaigns', 'The team wants to work with other projects in its ecosystem and needs partners whose communities overlap.', ['a list of fitting partners', 'a co-marketing plan both sides can approve', 'a shared calendar for joint posts']),
  R('enter-a-new-language-market', 'New language market', 'New language market', 'crypto-marketing-campaigns', 'The project wants to reach people who speak another language and needs the message to travel without losing meaning.', ['a language and channel plan', 'translated core documents reviewed by native speakers', 'a local moderation routine']),
  R('get-first-users', 'First users for an app', 'First users', 'crypto-marketing-campaigns', 'The product works, and the team wants its first real users and a way to hear from them.', ['a short list of audiences and where they are', 'a sign-up path with clear steps', 'a feedback routine for the first weeks']),
  R('keep-holders-active', 'Holder retention', 'Holder retention', 'post-launch-retention', 'The launch is over, and the team wants people to stay active instead of drifting away.', ['an update rhythm people can rely on', 'member programs and product campaigns', 'a monthly report on activity']),
  R('restart-after-quiet-period', 'Restart after a quiet period', 'Restart plan', 'post-launch-retention', 'The project went quiet, and the team needs a clear restart with a message people can follow.', ['a plain account of what changed', 'a restart plan for channels that went quiet', 'a calendar for the first weeks']),
  R('report-what-works', 'Marketing reporting', 'Reporting', 'post-launch-retention', 'The team wants to know which channels bring people who stay, using actions and not token price.', ['a report per channel', 'a measure of sign-ups and return visits', 'a review point after each campaign']),
  R('announce-a-rebrand', 'Rebrand announcement', 'Rebrand announcement', 'crypto-marketing-campaigns', 'The project is changing its name or look and wants holders to hear it from the team first.', ['an announcement plan by channel', 'a page of answers for common questions', 'a list of every place the old name still appears']),
  R('prepare-an-nft-mint', 'NFT mint plan', 'NFT mint plan', 'crypto-marketing-campaigns', 'A collection is about to mint, and the team wants the weeks before and after planned as one calendar.', ['a calendar from first announcement to the weeks after the mint', 'clear words on what a holder receives', 'moderation cover for mint day']),
  R('explain-risks-plainly', 'Plain-words risk notes', 'Plain-words notes', 'crypto-marketing-campaigns', 'The team wants its public material to say plainly what is not promised, so nobody reads a promise into it.', ['a review of public copy for claims', 'standard risk wording for each channel', 'a checklist for every new post'])
];
const F = (slug: string, title: string, short: string, w: string, what: string, help: string): Feature => ({ slug, title, short, with: w, what, help });
export const FEATURES: readonly Feature[] = [
  F('written-proposal', 'A written proposal you sign online', 'Proposal', 'a written proposal you sign online', 'After a discovery call you receive a written proposal with the scope, the fee and the dates. You accept it, sign it online and pay from the same page.', 'You see every line of the plan before any work starts, and the signed proposal is the record of what was agreed.'),
  F('client-account', 'A client account to follow the work', 'Account', 'a client account to follow the work', 'Each client has an account where the project, its milestones and its updates are kept, with email alerts when something changes.', 'The team can open one page to see what has run, what is next and what needs an answer, instead of searching old emails.'),
  F('pay-in-crypto', 'Payment in crypto, never by card', 'Crypto pay', 'payment in crypto', 'TokenRocket is paid in crypto to its own wallet addresses, which are published and shown on the payment page. There is no card processor.', 'A project that holds crypto pays in crypto, and the payment page shows the address and the amount before anything is sent.'),
  F('no-promises', 'No promises about price or listings', 'No promises', 'a no-promises rule', 'We never promise a token price, a listing or a return, and we do not give investment advice. Every brief and every post follows that rule.', 'The plan stays about work the team can check, such as posts, channels and sign-ups, and never about what a market will do.')
];
export const reasonBySlug = (s: string | null | undefined): Reason | null => REASONS.find((x) => x.slug === s) ?? null;
export const featureBySlug = (s: string | null | undefined): Feature | null => FEATURES.find((x) => x.slug === s) ?? null;

// ---- coins ---------------------------------------------------------------------------------------------------------
export type { Coin };
const NATIVE_OK = new Set(['bitcoin', 'ripple', 'cardano', 'dogecoin', 'tron', 'polkadot', 'litecoin', 'bitcoin-cash', 'stellar', 'monero', 'cosmos', 'near', 'algorand', 'hedera-hashgraph', 'internet-computer', 'aptos', 'sui', 'the-open-network', 'kaspa', 'zcash', 'solana', 'ethereum', 'binancecoin', 'avalanche-2', 'matic-network']);
const dir = () => join(process.cwd(), 'node_modules', '@almash', 'kit', 'data', 'crypto-coins');
let cache: { rows: Coin[]; by: Map<string, Coin>; indexable: Coin[]; ok: Set<string>; letters: Map<string, Coin[]> } | null = null;
/** A coin is served only when its name and symbol read as plain words: no promise, no price claim. */
export const cleanName = (c: Coin): boolean => promises(`${c.name} ${c.symbol}`).length === 0 && !/guarantee|\d+x|mo{2}n|pump|rug|risk[- ]free/i.test(c.name) && /^[\p{L}\p{N} .,'&+()\-:/]+$/u.test(c.name) && /^[\p{L}\p{N}.\-$]+$/u.test(c.symbol);
function index() {
  if (cache) return cache;
  const rows = loadCoins(dir()).all().filter(cleanName), seen = new Set<string>(), indexable: Coin[] = [];
  for (const c of rows) { const key = `${c.name.toLowerCase()}|${c.symbol.toLowerCase()}`; if ((c.networks.length > 0 || NATIVE_OK.has(c.slug)) && !seen.has(key)) { seen.add(key); indexable.push(c); } }
  const letters = new Map<string, Coin[]>(); for (const c of indexable) { const l = letterOf(c.slug); (letters.get(l) ?? letters.set(l, []).get(l)!).push(c); }
  return (cache = { rows, by: new Map(rows.map((c) => [c.slug, c])), indexable, ok: new Set(indexable.map((c) => c.slug)), letters });
}
export const letterOf = (slug: string): string => (/^[a-z]/.test(slug) ? slug[0]! : '0');
export const LETTERS = [...'abcdefghijklmnopqrstuvwxyz', '0'];
export const coinBySlug = (s: string): Coin | null => (/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) && s.length <= 60 ? index().by.get(s) ?? null : null);
export const indexableCoins = (): readonly Coin[] => index().indexable;
export const coinsByLetter = (l: string): readonly Coin[] => index().letters.get(l) ?? [];
export const coinCount = (): number => index().rows.length;
export const coinIndexable = (slug: string): boolean => index().ok.has(slug);

/** Our own service pages that exist for a network (only these networks have a page; others are named but not linked). */
export const NETWORK_CHAIN: Readonly<Record<string, string>> = { Ethereum: 'ethereum', 'BNB Chain': 'bnb-chain', Arbitrum: 'arbitrum', Polygon: 'polygon', 'Avalanche C-Chain': 'avalanche', Base: 'base' };

// ---- grammar -------------------------------------------------------------------------------------------------------
export interface CMods { reason: string | null; feature: string | null; place: string | null }
/** The segments after the coin: [reason [feature]] [in place]. Null for a wrong order, an unknown slug or a feature with no reason. */
export function parseCrypto(rest: readonly string[]): CMods | null {
  const m: CMods = { reason: null, feature: null, place: null }; let i = 0;
  if (rest[i] && rest[i] !== 'in') { if (!reasonBySlug(rest[i])) return null; m.reason = rest[i]!; i++; if (rest[i] && rest[i] !== 'in') { if (!featureBySlug(rest[i])) return null; m.feature = rest[i]!; i++; } }
  if (rest[i] === 'in') { if (!rest[i + 1]) return null; m.place = rest[i + 1]!; i += 2; }
  return i === rest.length ? m : null;
}
export const cryptoPath = (coin: string, m: CMods): string => `/crypto/${coin}${m.reason ? `/${m.reason}` : ''}${m.feature ? `/${m.feature}` : ''}${m.place ? `/in/${m.place}` : ''}`;

// ---- counts and sitemap addresses ------------------------------------------------------------------------------------
/** Pages of one coin with no place: its hub, every reason, every reason with every feature. */
export const PER_COIN = 1 + REASONS.length * (1 + FEATURES.length);
export const FILE_SIZE = 50_000;
/** Everything the grammar serves: every coin, every variant, with no place and in every place. */
export const cryptoAddressable = (coins: number, places: number): number => coins * PER_COIN * (1 + places);
export const sitemapTotal = (): number => index().indexable.length * PER_COIN;
export const sitemapFiles = (): number => Math.ceil(sitemapTotal() / FILE_SIZE);
/** The k-th address of the sitemap: coins in list order, each with its PER_COIN variants (no place). */
export function sitemapAt(k: number): string {
  const c = index().indexable[Math.floor(k / PER_COIN)]!, j = k % PER_COIN;
  if (j === 0) return `/crypto/${c.slug}`;
  const r = Math.floor((j - 1) / (1 + FEATURES.length)), f = (j - 1) % (1 + FEATURES.length);
  return cryptoPath(c.slug, { reason: REASONS[r]!.slug, feature: f === 0 ? null : FEATURES[f - 1]!.slug, place: null });
}

// ---- titles ----------------------------------------------------------------------------------------------------------
const within = (t: string) => t.length >= 20 && t.length <= 46;
const cut = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, '')}`);
/** The first candidate that fits 20 to 46 characters; the last one is cut to fit. The place stays before the feature and the reason are dropped. */
function fit(cands: string[], head?: string, tail?: string): string {
  for (const t of cands) if (within(t)) return t;
  if (head !== undefined && tail !== undefined && tail.length < 30) return `${cut(head, 46 - tail.length).trimEnd()}${tail}`.padEnd(20, '.');
  return cut(cands[cands.length - 1]!, 46).padEnd(20, '.');
}
export function cryptoTitle(c: Coin, m: { reason: Reason | null; feature: Feature | null }, place: PlaceCtx | null): string {
  const N = c.name, S = c.symbol, P = place ? ` in ${place.name}` : '';
  if (!m.reason) return fit([`${N} Crypto Marketing and Launch${P}`, `${N} Marketing and Launch Help${P}`, `${N} Crypto Marketing${P}`, `${S} Crypto Marketing${P}`], `${N} Marketing`, P);
  const r = m.reason.short;
  if (!m.feature) return fit([`${N} ${r} Services${P}`, `${N} ${r}${P}`, `${S} ${r}${P}`], `${S} ${r}`, P);
  const f = m.feature.short;
  return fit([`${N} ${r}: ${f}${P}`, `${S} ${r}: ${f}${P}`], `${S} ${r}`, `: ${f}${P}`);
}
export const cryptoH1 = (c: Coin, m: { reason: Reason | null; feature: Feature | null }, place: PlaceCtx | null): string => {
  const tail = place ? ` in ${place.label}` : '';
  if (!m.reason) return `Crypto marketing and launch help for ${c.name} (${c.symbol})${tail}`;
  return `${m.reason.title} for ${c.name} projects${m.feature ? `, with ${m.feature.with}` : ''}${tail}`;
};
export function cryptoDescription(c: Coin, m: { reason: Reason | null; feature: Feature | null }, place: PlaceCtx | null): string {
  const tail = place ? ` for teams in ${place.name}` : '';
  const t = !m.reason ? `How TokenRocket plans marketing, community growth and a launch for ${c.name} (${c.symbol}) projects${tail}: the work, the steps and what we never promise.`
    : `${m.reason.title} for ${c.name} (${c.symbol}) projects${tail}: ${m.reason.steps.slice(0, 2).join(' and ')}${m.feature ? `, ${m.feature.with}` : ''}.`;
  const s = t.length > 158 ? `${t.slice(0, 157).replace(/\s+\S*$/, '')}.` : t;
  return s.length >= 70 ? s : `${s} TokenRocket works online with teams anywhere and promises no price or listing.`.slice(0, 158);
}

// ---- text ------------------------------------------------------------------------------------------------------------
export interface CPage { blocks: Block[]; faq: Qa[]; chainLinks: Array<{ network: string; chain: string }> }
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
export function cryptoText(c: Coin, r: Reason | null, f: Feature | null, place: PlaceCtx | null): CPage {
  const key = `${c.slug}|${r?.slug ?? ''}|${f?.slug ?? ''}|${place?.slug ?? ''}`, hub = `${c.slug}|`, N = c.name;
  const blocks: Block[] = []; const nets = c.networks;
  const netSentence = nets.length ? pick(hub, 'net', [`${N} (${c.symbol}) is listed in the open token lists on ${list(nets)}.`, `The open token lists name ${list(nets)} as ${nets.length > 1 ? 'networks' : 'the network'} for ${N}, with the symbol ${c.symbol}.`, `${N}, symbol ${c.symbol}, appears on ${list(nets)} in the open token lists we read.`]) : pick(hub, 'nonet', [`${N} has the symbol ${c.symbol}. The open token lists we read do not name a network for it, so this page does not either.`, `The symbol is ${c.symbol}. We name no network for ${N}, because the lists we read give none.`, `${N} trades under the symbol ${c.symbol}; its network is not named in the lists we read, so we leave it out.`]);
  if (!r) {
    blocks.push({ id: 'intro', heading: '', paragraphs: [
      pick(key, 'i1', [`TokenRocket plans marketing, community growth and launches for crypto projects, and a team behind ${N} can use the same plan we write for any project: one calendar, one message and a report on what ran.`, `A project built around ${N} gets the same service as any team that works with us: a written plan, people to run the channels with you, and reports you can check.`, `If your team works on ${N}, this is how we would approach it: understand the project first, write the plan with you, then run it and report.`]),
      netSentence] });
    blocks.push({ id: 'what', heading: `What we can do for ${N} projects`, paragraphs: [pick(key, 'w', [`We group the work by the reason a team comes to us. Pick the one closest to where ${N} is today, and the page shows what we do, step by step.`, `Teams come to us for a reason, such as a launch, a community or a restart. The links on this page take you to the plan for each reason, written for ${N}.`, `Each reason below has its own page for ${N}: what the situation looks like, the steps we take and what we will not do.`])] });
  } else {
    const S = low(r.title);
    blocks.push({ id: 'intro', heading: '', paragraphs: [
      pick(key, 'i1', [`${cap(S)} is the work this page covers for ${N} (${c.symbol}). ${r.situation}`, `For a team behind ${N}, ${S} starts from a simple question. ${r.situation}`, `${r.situation} That is where ${S} begins for a ${N} project.`]),
      netSentence] });
    blocks.push({ id: 'steps', heading: `How we run ${S} for ${N}`, paragraphs: [
      `${pick(key, 'st', ['In this plan we write', 'The plan for this work includes', 'What goes into the plan'])}: ${list(r.steps)}.`,
      pick(key, 'st2', [`We write it with your team, so ${N} is described the way your community already talks about it.`, `Your team reviews each step before it goes out, so what we say about ${N} is accurate and approved.`, `Nothing about ${N} is published until your team has read it.`])] });
  }
  if (f && r) blocks.push({ id: 'feature', heading: f.title, paragraphs: [f.what, pick(key, 'fh', [`For ${low(r.title)} on ${N}: ${low(f.help)}`, `${f.help} That holds for ${low(r.title)} on ${N} as for any other project.`, `Applied to ${N}: ${low(f.help)}`])] });
  if (place) {
    const pop = place.population !== null && place.population > 0 ? place.population.toLocaleString('en-CA') : null;
    blocks.push({ id: 'place', heading: `Teams in ${place.name}`, paragraphs: [
      pick(key, 'online', [`TokenRocket works online, so a ${N} team in ${place.label} works with us the same way as a team anywhere: a discovery call, a written plan, and reports in your client account.`, `A ${N} team in ${place.label} needs no office visit. The work runs online, in your channels, with plans and reports in your account.`, `We work with teams in ${place.label} remotely: calls, a proposal you sign online and milestones you approve in your account.`]),
      ...(pop ? [pick(key, 'pop', [`${place.name} has a population of ${pop} (GeoNames).`, `GeoNames lists ${place.name} with a population of ${pop}.`, `Population of ${place.name}: ${pop} (GeoNames).`])] : []),
      pick(key, 'soon', [`Rules for crypto marketing and token offers differ from place to place. Our review of the rules in ${place.name} is coming soon, so this page makes no statement about them. Ask your own legal adviser what applies to your project.`, `We have not yet reviewed the local rules for ${place.name}: that page is coming soon, and until then we say nothing about them. Your legal adviser decides what applies to your project.`, `A review of the rules that apply to a project in ${place.name} is coming soon. Nothing on this page is legal advice or a statement about them, and your own adviser should confirm what applies.`])] });
  }
  blocks.push({ id: 'rules', heading: 'What we do not do', paragraphs: [pick(key, 'rules', [
    `TokenRocket provides marketing, community and launch planning to project teams. We do not sell tokens, we do not give investment advice, and we make no statement about the price or the listings of ${N} or any other token, or its returns.`,
    `We work for project teams on marketing, community and launch planning. We never sell tokens, never advise on investing, and never say what ${N} will be worth, where it will list or what it will return.`,
    `Our work is planning, marketing and community for project teams. Selling tokens, investment advice and statements about prices, listings or returns, for ${N} or any token, are not part of it.`])] });
  blocks.push({ id: 'next', heading: 'Next step', paragraphs: [pick(key, 'next', [
    `Tell us about the project in the form below: its stage, the launch date if there is one, and a budget range. We reply by email to every enquiry.`,
    `The form below takes a few minutes. Give us the project, its stage and a budget range, and we reply by email to set up a discovery call.`,
    `To start, send the short form below with your project, stage and budget range. We answer every enquiry by email.`])] });
  const faq: Qa[] = [];
  if (r) faq.push({ q: `What does ${low(r.title)} include for ${N}?`, a: `${cap(list(r.steps))}.`, own: true });
  else faq.push({ q: `Can TokenRocket work with a ${N} project?`, a: `Yes. We plan marketing, community and launch work for crypto projects of any network. The plan is written for your project, with your team.`, own: false });
  if (f) faq.push({ q: `What does ${low(f.title)} mean for ${N}?`, a: f.what, own: true });
  if (place) faq.push({ q: `Can a ${N} team in ${place.name} work with TokenRocket?`, a: `Yes, the work is online. Our review of the local rules for ${place.name} is coming soon, so we make no statement about them here; your own adviser confirms what applies.`, own: false });
  faq.push({ q: `Do you promise a price, a listing or a return for ${N}?`, a: 'No. We provide planning, marketing and community services to project teams. We do not sell tokens, and we make no statement about prices, listings or returns.', own: false });
  const chainLinks = nets.filter((n) => NETWORK_CHAIN[n]).map((n) => ({ network: n, chain: NETWORK_CHAIN[n]! }));
  return { blocks, faq, chainLinks };
}
/** The last check before a page is served: a sentence that promises anything is never shown. */
export const safeBlocks = (bl: readonly Block[]): Block[] => bl.map((b) => ({ ...b, paragraphs: b.paragraphs.filter((p) => promises(p).length === 0) })).filter((b) => b.paragraphs.length);
