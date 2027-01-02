import { join } from 'node:path';
import { loadCoins, type Coin } from '@almash/kit/crypto-coins';
import { placeTitle } from '@almash/kit/src/seo/place-titles.ts';
import { withAdded } from './coins-added.ts';
import { list } from '../../features/seo-pages/format.ts';
import { pick, promises, type Block, type Qa } from '../../features/seo-pages/text.ts';
import type { PlaceCtx } from './places.ts';
import { placeRules } from './rules.ts';
import { placeCensus } from './census.ts';

// The coin grid (REQ-080): /crypto/<coin>[/<reason>[/<feature>]][/in/<place>]. Coins come from the shared kit list (about 10,800) and coins-added.ts,
// reasons are why a team would want us, features are what the work includes. A page is built when asked for; nothing is stored per page.
// Text states how we plan the work. It never states a price, a listing or a return. A rule about a place comes only from rules.ts (official
// pages, cited); elsewhere the page says "coming soon". Facts about a coin are only what the open list holds: names, symbols, networks, counts.
export interface Reason { slug: string; title: string; short: string; service: string; situation: string; steps: string[]; need: string; measure: string }
export interface Feature { slug: string; title: string; short: string; with: string; what: string; help: string }

const R = (slug: string, title: string, short: string, service: string, situation: string, steps: string[], need: string, measure: string): Reason => ({ slug, title, short, service, situation, steps, need, measure });
export const REASONS: readonly Reason[] = [
  R('launch-a-token', 'Token launch plan', 'Launch plan', 'token-launch-strategy', 'The team is about to put a token into the market and wants one written plan from the first post to the weeks after the launch.', ['a launch calendar with owners and dates', 'a channel plan for each message', 'a launch-day runbook with fallback steps'], 'the supply table, the state of the contract audit and the name of the lawyer who reviews public copy', 'each launch task done by its date, and how many people finish the first product step'),
  R('plan-launch-day', 'Launch-day runbook', 'Launch-day runbook', 'token-launch-strategy', 'The date is set, and the team needs every hour of launch day written down so nobody improvises.', ['who posts what and when', 'a list of questions the community will ask, with answers', 'a fallback for each step that can fail'], 'the signers of the admin wallet, their time zones and one person who may pause the launch', 'every step done at its planned time, or the fallback used and written down'),
  R('explain-tokenomics', 'Tokenomics explainer', 'Tokenomics explainer', 'token-launch-strategy', 'Supply, vesting and distribution are decided, and the community needs them explained in plain words.', ['a one-page explainer of supply and vesting', 'answers to the questions holders ask first', 'a review so nothing reads as a promise'], 'the final supply table with every allocation, start date, cliff and end date', 'the same question about supply asked less often each week'),
  R('prepare-listing-materials', 'Listing application materials', 'Listing materials', 'token-launch-strategy', 'The team plans to apply to trading venues and wants its materials ready and consistent.', ['a project summary written for reviewers', 'links to documents and on-chain addresses people can check', 'a tracker for each application, with no promise of any outcome'], 'the company documents, the contract addresses and the audit report', 'complete applications sent, questions from reviewers answered and the time each took'),
  R('grow-a-discord', 'Discord community growth', 'Discord growth', 'community-growth', 'The Discord server exists but is quiet or confusing, and new members do not know where to start.', ['server structure, roles and an onboarding flow', 'a weekly rhythm of updates, calls and threads', 'a monthly report on members and activity'], 'owner access to the server, the list of current moderators and the last month of server figures', 'the share of new members who write at least once in their first week'),
  R('grow-a-telegram-group', 'Telegram group growth', 'Telegram growth', 'community-growth', 'The Telegram group needs rules, daily answers and a reason for members to stay.', ['group rules and pinned links', 'daily answers to common questions', 'member programs that give active people more to do'], 'admin rights in the group, the languages members write in and the official links', 'questions answered within the agreed time, and members still in the group after 30 days'),
  R('moderate-your-community', 'Community moderation', 'Moderation', 'community-growth', 'Questions go unanswered and spam gets through, so the team wants moderation cover with a written playbook.', ['a playbook for common questions', 'moderator cover across time zones', 'a weekly summary of what members ask'], 'the rules you enforce today, past incidents and who decides on a ban appeal', 'time to first answer, spam removed before a member reports it, and appeals upheld'),
  R('run-an-ambassador-program', 'Ambassador program', 'Ambassador program', 'community-growth', 'Some members already help others, and the team wants to give them a clear role.', ['roles and expectations in writing', 'tasks and recognition that fit the project', 'a review of who is active each month'], 'the members who already help others and what the project can offer them, in writing', 'tasks done per ambassador and how many ambassadors are still active after three months'),
  R('host-community-events', 'Community AMAs and events', 'Community events', 'community-growth', 'The team wants regular live sessions, such as AMAs and community calls, that people can plan around.', ['a monthly event calendar', 'a run sheet and a list of questions in advance', 'a short written recap after each event'], 'the people who can speak for the project and the dates they are free', 'people who stay past the first ten minutes, and questions answered on air'),
  R('stop-impersonators', 'Scam and impersonator control', 'Impersonator control', 'community-growth', 'Fake accounts and fake links target the community, and members need one place to see what is official.', ['a pinned list of official links', 'a reporting routine for fake accounts', 'plain-words warnings for members'], 'the full list of accounts and domains you own, and access to report from the official accounts', 'hours from a report to a warning, and fake accounts taken down'),
  R('find-crypto-creators', 'Creator shortlist', 'Creator shortlist', 'kol-influencer-distribution', 'The project wants creators who already speak to its audience, chosen by fit and not by follower count alone.', ['a shortlist matched to category, network and language', 'a check of past posts and engagement', 'an approval step for the team'], 'a description of the audience, the languages and any creators you have paid before', 'visits and sign-ups per creator, counted with a separate link for each'),
  R('brief-paid-posts', 'Creator briefs and disclosure', 'Creator briefs', 'kol-influencer-distribution', 'Paid posts must be labelled as paid and must not make claims the project cannot back.', ['a written brief for each creator', 'disclosure wording in every brief', 'a ban on price and return claims in every brief'], 'the approved description of the token and the claims your lawyer has ruled out', 'posts that go live with the paid label in place and no edit needed'),
  R('schedule-creator-campaign', 'Creator campaign schedule', 'Creator schedule', 'kol-influencer-distribution', 'Several creators will post around one date, and the team wants the posts to build on each other.', ['a posting schedule tied to the launch calendar', 'a check of each post when it goes live', 'a report per creator after the campaign'], 'the launch calendar and a contact for each creator', 'posts live on their day, and actions per creator set against the fee'),
  R('run-a-quest-campaign', 'Quest campaign', 'Quest campaign', 'zealy-galxe-campaigns', 'The team wants people to try the product, not only follow an account.', ['quests tied to real product actions', 'rules that keep duplicate accounts out', 'a closing report of who took part'], 'the product action a real user takes and a test account for it', 'people who come back to the product after the reward is paid'),
  R('run-an-airdrop-campaign', 'Airdrop campaign rules', 'Airdrop campaign', 'zealy-galxe-campaigns', 'The project plans to reward early users and needs clear eligibility rules and a way to report who qualified.', ['written eligibility rules', 'wallet and account checks before any reward', 'a report of what was filtered and why'], 'the usage data that shows who was an early user, and the budget in tokens', 'claims by eligible wallets, wallets filtered with the reason, and use of the product a month later'),
  R('reward-real-users', 'Reward plan for real users', 'Reward plan', 'zealy-galxe-campaigns', 'The team wants rewards to go to people who use the product, so the rules must separate them from bots.', ['a reward plan with clear rules', 'manual review of winners', 'a summary of what the rewards drew in'], 'a definition of real use, and the data that proves it', 'rewarded accounts that are still active after 30 days'),
  R('raise-awareness', 'Awareness campaign', 'Awareness campaign', 'crypto-marketing-campaigns', 'Few people know the project yet, and the team wants one message carried across every channel its audience uses.', ['positioning and messaging written for the audience', 'a channel plan across social, community and media', 'a report per channel'], 'one sentence on what the project does and the proof behind it', 'first visits per channel and the share that takes a next step'),
  R('write-crypto-content', 'Content production', 'Content production', 'crypto-marketing-campaigns', 'The team needs articles, threads, graphics and short video that say the same thing the same way.', ['a content calendar', 'drafts reviewed by the team before they go out', 'a style guide for the project'], 'the documents, the product and one person who can check facts within a day', 'pieces published on their day, and the questions they stop from being asked'),
  R('book-media-coverage', 'Media coverage', 'Media coverage', 'crypto-marketing-campaigns', 'The project has news worth telling and wants it placed with crypto media, clearly labelled where it is paid.', ['a news angle and a press note', 'a media list matched to the project', 'a tracker of placements and their labels'], 'news with a date, a spokesperson and documents a reporter can check', 'articles that ran, whether each is labelled as paid, and visits from each'),
  R('partner-with-projects', 'Project partnerships', 'Partnerships', 'crypto-marketing-campaigns', 'The team wants to work with other projects in its ecosystem and needs partners whose communities overlap.', ['a list of fitting partners', 'a co-marketing plan both sides can approve', 'a shared calendar for joint posts'], 'the projects you already talk to and what you can offer their users', 'joint posts that ran and people who used both products'),
  R('enter-a-new-language-market', 'New language market', 'New language market', 'crypto-marketing-campaigns', 'The project wants to reach people who speak another language and needs the message to travel without losing meaning.', ['a language and channel plan', 'translated core documents reviewed by native speakers', 'a local moderation routine'], 'native speakers in the team or community, and the documents to translate first', 'questions answered in that language and local members active each week'),
  R('get-first-users', 'First users for an app', 'First users', 'crypto-marketing-campaigns', 'The product works, and the team wants its first real users and a way to hear from them.', ['a short list of audiences and where they are', 'a sign-up path with clear steps', 'a feedback routine for the first weeks'], 'a working product, a test account and the list of who has tried it', 'sign-ups, people who finish the first action and people who come back'),
  R('keep-holders-active', 'Holder retention', 'Holder retention', 'post-launch-retention', 'The launch is over, and the team wants people to stay active instead of drifting away.', ['an update rhythm people can rely on', 'member programs and product campaigns', 'a monthly report on activity'], 'the product calendar and the last three months of activity figures', 'weekly active members and the share who return after a month'),
  R('restart-after-quiet-period', 'Restart after a quiet period', 'Restart plan', 'post-launch-retention', 'The project went quiet, and the team needs a clear restart with a message people can follow.', ['a plain account of what changed', 'a restart plan for channels that went quiet', 'a calendar for the first weeks'], 'an honest account of what happened and what the team can ship in the next eight weeks', 'old members who come back, and updates sent on the promised day'),
  R('report-what-works', 'Marketing reporting', 'Reporting', 'post-launch-retention', 'The team wants to know which channels bring people who stay, using actions and not token price.', ['a report per channel', 'a measure of sign-ups and return visits', 'a review point after each campaign'], 'access to site analytics, channel figures and past campaign costs', 'cost per action for each channel, and decisions made from the report'),
  R('announce-a-rebrand', 'Rebrand announcement', 'Rebrand announcement', 'crypto-marketing-campaigns', 'The project is changing its name or look and wants holders to hear it from the team first.', ['an announcement plan by channel', 'a page of answers for common questions', 'a list of every place the old name still appears'], 'the new name, the switch date, and every account, domain and listing that carries the old one', 'places still showing the old name each week, and scam reports about the change'),
  R('prepare-an-nft-mint', 'NFT mint plan', 'NFT mint plan', 'crypto-marketing-campaigns', 'A collection is about to mint, and the team wants the weeks before and after planned as one calendar.', ['a calendar from first announcement to the weeks after the mint', 'clear words on what a holder receives', 'moderation cover for mint day'], 'the mint rules, the supply, the contract address and what a holder receives', 'mint-day questions answered, failed transactions reported and holders active a month later'),
  R('explain-risks-plainly', 'Plain-words risk notes', 'Plain-words notes', 'crypto-marketing-campaigns', 'The team wants its public material to say plainly what is not promised, so nobody reads a promise into it.', ['a review of public copy for claims', 'standard risk wording for each channel', 'a checklist for every new post'], 'every public page, pinned post and creator brief in use today', 'claims removed or reworded, and new posts that pass the checklist the first time')
];
const F = (slug: string, title: string, short: string, w: string, what: string, help: string): Feature => ({ slug, title, short, with: w, what, help });
export const FEATURES: readonly Feature[] = [
  F('written-proposal', 'A written proposal you sign online', 'Proposal', 'a written proposal you sign online', 'After a few questions by email you receive a written proposal with the scope, the fee and the dates. You accept it, sign it online and pay from the same page.', 'You see every line of the plan before any work starts, and the signed proposal is the record of what was agreed.'),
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
let cache: { rows: Coin[]; by: Map<string, Coin>; twins: Map<string, string>; names: Map<string, number>; letters: Map<string, Coin[]>; bySymbol: Map<string, Coin[]>; byWord: Map<string, Coin[]>; perNetwork: Map<string, number> } | null = null;
/** The coins with a network of their own (every NATIVE_OK coin except POL, which is a token on several). */
export const ownNetwork = (c: Coin): boolean => NATIVE_OK.has(c.slug) && c.slug !== 'matic-network';
const OWN_NAME = new Set(['ethereum|Ethereum', 'binancecoin|BNB Chain', 'avalanche-2|Avalanche C-Chain']);
/** A coin is served only when its name and symbol read as plain words: no promise, no price claim. */
export const cleanName = (c: Coin): boolean => promises(`${c.name} ${c.symbol}`).length === 0 && !/guarantee|\d+x|mo{2}n|pump|rug|risk[- ]free/i.test(c.name) && /^[\p{L}\p{N} .,'&+()\-:/]+$/u.test(c.name) && /^[\p{L}\p{N}.\-$]+$/u.test(c.symbol);
const firstWord = (name: string): string => name.toLowerCase().split(/[\s-]+/)[0]!;
function index() {
  if (cache) return cache;
  const listed = withAdded(loadCoins(dir()).all()).filter(cleanName), kept = new Map<string, Coin>(), twins = new Map<string, string>();
  // the list names a few coins twice (one name and one symbol, a bridged copy): one page each, the entry with its own network or the most networks
  const strong = (c: Coin) => (NATIVE_OK.has(c.slug) ? 1000 : 0) + c.networks.length, twinKey = (c: Coin) => `${c.name.toLowerCase()}|${c.symbol.toLowerCase()}`;
  for (const c of listed) { const o = kept.get(twinKey(c)); if (!o || strong(c) > strong(o)) kept.set(twinKey(c), c); }
  const rows = listed.filter((c) => kept.get(twinKey(c)) === c); for (const c of listed) { const o = kept.get(twinKey(c))!; if (o !== c) twins.set(c.slug, o.slug); }
  const letters = new Map<string, Coin[]>(), names = new Map<string, number>(); for (const c of rows) { const l = letterOf(c.slug), n = c.name.toLowerCase(); (letters.get(l) ?? letters.set(l, []).get(l)!).push(c); names.set(n, (names.get(n) ?? 0) + 1); }
  const bySymbol = new Map<string, Coin[]>(), byWord = new Map<string, Coin[]>(), perNetwork = new Map<string, number>();
  const add = (m: Map<string, Coin[]>, k: string, c: Coin) => { (m.get(k) ?? m.set(k, []).get(k)!).push(c); };
  for (const c of rows) { add(bySymbol, c.symbol.toLowerCase(), c); add(byWord, firstWord(c.name), c); for (const n of c.networks) perNetwork.set(n, (perNetwork.get(n) ?? 0) + 1); }
  return (cache = { rows, by: new Map(rows.map((c) => [c.slug, c])), twins, names, letters, bySymbol, byWord, perNetwork });
}
export const letterOf = (slug: string): string => (/^[a-z]/.test(slug) ? slug[0]! : '0');
export const LETTERS = [...'abcdefghijklmnopqrstuvwxyz', '0'];
export const coinBySlug = (s: string): Coin | null => (/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) && s.length <= 60 ? index().by.get(s) ?? null : null);
/** The slug a coin the list names twice is served under, or null when this is the served one. */
export const coinTwin = (slug: string): string | null => index().twins.get(slug) ?? null;
/** Every coin that has pages, in the order of the list. */
export const allCoins = (): readonly Coin[] => index().rows;
/** The same coins, those with a network of their own first, then those on the most networks: the order of the sitemap files. */
export const coinsByReach = (): Coin[] => [...index().rows].sort((a, b) => Number(ownNetwork(b)) - Number(ownNetwork(a)) || b.networks.length - a.networks.length || (a.slug < b.slug ? -1 : 1));
export const coinsByLetter = (l: string): readonly Coin[] => index().letters.get(l) ?? [];
/** One letter's coins folded by their first two letters. */
export function groupCoins(l: string): Array<{ name: string; coins: Coin[] }> {
  const m = new Map<string, Coin[]>();
  for (const c of coinsByLetter(l)) { const k = l === '0' ? c.slug[0]! : c.slug.replace(/[^a-z0-9]/g, '').slice(0, 2); (m.get(k) ?? m.set(k, []).get(k)!).push(c); }
  // neighbours with a handful of coins share one fold, so a letter is about ten folds and not thirty
  const big = (k: string) => k.charAt(0).toUpperCase() + k.slice(1), out: Array<{ from: string; to: string; coins: Coin[] }> = [];
  for (const [k, coins] of [...m].sort((a, b) => (a[0] < b[0] ? -1 : 1))) { const last = out[out.length - 1]; if (last && last.coins.length + coins.length <= 40) { last.to = k; last.coins.push(...coins); } else out.push({ from: k, to: k, coins: [...coins] }); }
  return out.map((g) => ({ name: g.from === g.to ? big(g.from) : `${big(g.from)} to ${big(g.to)}`, coins: g.coins.sort((a, b) => a.name.localeCompare(b.name, 'en')) }));
}
/** Two sentences about one letter's coins, counted from the open list. */
export function letterFacts(l: string): string {
  const coins = coinsByLetter(l), nets = new Map<string, number>(); for (const c of coins) for (const n of c.networks) nets.set(n, (nets.get(n) ?? 0) + 1);
  const top = [...nets].sort((a, b) => b[1] - a[1]).slice(0, 3), shared = coins.filter((c) => coinFacts(c).sameSymbol.length > 0).length;
  return `The open token lists we read hold ${coins.length.toLocaleString('en-CA')} coins and tokens whose name starts with ${l === '0' ? 'a number' : l.toUpperCase()}. ${top.length ? `Most are on ${list(top.map(([n, k]) => `${n} (${k.toLocaleString('en-CA')})`))}. ` : ''}${shared ? `${shared.toLocaleString('en-CA')} of them share a symbol with another token, so check the full name before you open a page.` : ''}`.trim();
}
/** Coins whose symbol is the words typed, then those whose name starts with them, then those that hold them. */
export function findCoins(q: string, n = 60): Coin[] {
  const t = q.trim().toLowerCase(); if (!t) return [];
  const rank = (c: Coin) => { const name = c.name.toLowerCase(), s = c.symbol.toLowerCase(); return name === t ? 0 : s === t ? 1 : name.startsWith(t) ? 2 : name.includes(t) || s.includes(t) ? 3 : 9; };
  return index().rows.map((c) => [rank(c), c] as const).filter(([r]) => r < 9).sort((a, b) => a[0] - b[0] || a[1].name.length - b[1].name.length).slice(0, n).map(([, c]) => c);
}
export const coinCount = (): number => index().rows.length;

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

// ---- counts ------------------------------------------------------------------------------------------------------------
/** Every page of one coin with no place, as the choices it makes: its hub, every reason, every reason with every feature. */
const CHOICES: ReadonlyArray<Pick<CMods, 'reason' | 'feature'>> = [{ reason: null, feature: null }, ...REASONS.flatMap((r) => [null, ...FEATURES].map((f) => ({ reason: r.slug, feature: f?.slug ?? null })))];
export const PER_COIN = CHOICES.length;
/** The j-th page of a coin, in a place or in none. */
export const coinPageAt = (coin: string, j: number, place: string | null = null): string => cryptoPath(coin, { ...CHOICES[j]!, place });
/** Everything the grammar serves: every coin, every variant, with no place and in every place. */
export const cryptoAddressable = (coins: number, places: number): number => coins * PER_COIN * (1 + places);

// ---- titles ----------------------------------------------------------------------------------------------------------
const titled = (t: string) => t.split(' ').map((w) => (/^(a|an|and|for|in|of|the|to)$/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
/** What a title may call a coin, the fullest first. Two coins of one name carry their symbol; a symbol stands alone only when one coin has
 *  it; a very long name keeps its first words and its symbol, unless another coin would read the same. */
const short = (c: Coin): string => `${c.name.slice(0, 15).replace(/\s+\S*$/, '')} (${c.symbol})`;
let shorts: Map<string, number> | null = null;
function coinNames(c: Coin): string[] {
  const x = index(), full = x.names.get(c.name.toLowerCase())! > 1 ? `${c.name} (${c.symbol})` : c.name;
  const alone = x.bySymbol.get(c.symbol.toLowerCase())!.length === 1 && !x.names.has(c.symbol.toLowerCase());
  shorts ??= index().rows.reduce((m, o) => m.set(short(o), (m.get(short(o)) ?? 0) + 1), new Map<string, number>());
  return [full, ...(alone ? [c.symbol] : full.length > 20 && c.symbol.length <= 10 && shorts.get(short(c)) === 1 ? [short(c)] : [])];
}
/** A reason said in as few letters as still tell it from every other reason: "Impersonator", "Shortlist". */
const tightReason = (r: Reason): string => {
  const words = r.short.split(' '), only = (at: (w: string[]) => string) => at(words).length > 5 && REASONS.filter((o) => at(o.short.split(' ')) === at(words)).length === 1;
  return titled(words.length > 2 ? words.slice(0, 2).join(' ') : only((w) => w[0]!) ? words[0]! : only((w) => w.at(-1)!) ? words.at(-1)! : r.short);
};
/** The search title of a coin page, 20 to 60 characters, its own for each address: the coin, the reason, the feature and the place. */
export function cryptoTitle(c: Coin, m: { reason: Reason | null; feature: Feature | null }, place: PlaceCtx | null): string {
  const r = m.reason && titled(m.reason.short), f = m.feature && titled(m.feature.short), names = coinNames(c);
  const say = (n: string): string[] => !r ? [`${n} Crypto Marketing and Launch`, `${n} Crypto Marketing`] : f ? [`${n} ${r}: ${f}`] : [`${n} ${r} Services`, `${n} ${r}`];
  const tight = names.map((n) => (!m.reason ? `${n} Marketing` : `${n} ${tightReason(m.reason)}${f ? `: ${f}` : ''}`));
  return placeTitle([...names.flatMap(say), ...tight], place?.names ?? null, ' | TokenRocket');
}
export const cryptoH1 = (c: Coin, m: { reason: Reason | null; feature: Feature | null }, place: PlaceCtx | null): string => {
  const tail = place ? ` in ${place.label}` : '';
  if (!m.reason) return `Crypto marketing and launch help for ${c.name} (${c.symbol})${tail}`;
  return `${m.reason.title} for ${c.name} projects${m.feature ? `, with ${m.feature.with}` : ''}${tail}`;
};
/** The search description, 70 to 160 characters. The first form that fits, so the coin, the reason, the feature and the place are never cut off. */
export function cryptoDescription(c: Coin, m: { reason: Reason | null; feature: Feature | null }, place: PlaceCtx | null): string {
  const at = place && (place.kind === 'country' ? place.say : place.names[0]!), tail = at ? ` for teams in ${at}` : '', r = m.reason, f = m.feature, w = f ? `, with ${f.with}` : '';
  const forms = !r ? [`How TokenRocket plans marketing, community growth and a launch for ${c.name} (${c.symbol}) projects${tail}: the work, the steps and what we never promise.`, `Marketing, community growth and a launch for ${c.name} (${c.symbol}) projects${tail}.`]
    : [...[`${c.name} (${c.symbol})`, c.name].flatMap((n) => [2, 1, 0].map((k) => `${r.title} for ${n} projects${tail}${w}${k ? `: ${r.steps.slice(0, k).join(' and ')}` : ''}.`)), `${r.title} for ${c.name}${at ? ` in ${at}` : ''}${f ? `: ${f.short}` : ''}.`];
  const t = forms.find((x) => x.length <= 158) ?? `${forms.at(-1)!.slice(0, 157).replace(/\s+\S*$/, '')}.`;
  return t.length >= 70 ? t : `${t} TokenRocket works online with teams anywhere and promises no price or listing.`.slice(0, 158);
}

// ---- what the open list itself says about a coin (REQ-023): real, computed, different for each coin ----------------------
export interface CoinFacts { sameSymbol: Coin[]; similar: Coin[]; onNetwork: Array<[string, number]> }
export function coinFacts(c: Coin): CoinFacts {
  const x = index(), sym = c.symbol.toLowerCase(), first = firstWord(c.name);
  return { sameSymbol: (x.bySymbol.get(sym) ?? []).filter((o) => o.slug !== c.slug), similar: first.length < 4 ? [] : (x.byWord.get(first) ?? []).filter((o) => o.slug !== c.slug && o.symbol.toLowerCase() !== sym),
    onNetwork: ownNetwork(c) ? [] : c.networks.map((n): [string, number] => [n, x.perNetwork.get(n) ?? 0]).sort((a, b) => b[1] - a[1]) };
}
/** The rows of the coin's facts table, every one read from the open list. */
export function coinRows(c: Coin): Array<[string, string, string]> {
  const f = coinFacts(c), src = 'Open token lists', own = ownNetwork(c), nets = own ? c.networks.filter((n) => !OWN_NAME.has(`${c.slug}|${n}`)) : c.networks;
  return [['Name', c.name, src], ['Symbol', c.symbol, src], ...(own ? [['Network', 'Its own network', 'TokenRocket'] as [string, string, string]] : []), ...(nets.length ? [[own ? 'Tokens with its name on' : nets.length > 1 ? 'Networks' : 'Network', nets.join(', '), src] as [string, string, string]] : []),
    [`Other tokens using ${c.symbol}`, f.sameSymbol.length ? String(f.sameSymbol.length) : 'None', src], ...(f.similar.length ? [['Similar names listed', String(f.similar.length), src] as [string, string, string]] : [])];
}
const nameSym = (o: Coin) => `${o.name} (${o.symbol})`;
function identityBlock(c: Coin, key: string): Block {
  const f = coinFacts(c), N = c.name, S = c.symbol, k = f.sameSymbol.length, out: string[] = [];
  out.push(k > 0 ? pick(key, 'sym', [
    `${k === 1 ? 'One other entry' : `${k} other entries`} in the open token lists use${k === 1 ? 's' : ''} the symbol ${S}: ${list(f.sameSymbol.slice(0, 3).map((o) => o.name))}${k > 3 ? ` and ${k - 3} more` : ''}. A post that says only ${S} can therefore point a reader at the wrong token, so we write the full name and link the official address every time.`,
    `The symbol ${S} is not unique. The lists we read also give it to ${list(f.sameSymbol.slice(0, 3).map((o) => o.name))}${k > 3 ? ` and ${k - 3} more` : ''}. Every ${N} post should carry the full name and a link to the official contract address.`,
    `Search for ${S} and you can land on another token: ${list(f.sameSymbol.slice(0, 3).map((o) => o.name))}${k > 3 ? ` or ${k - 3} more` : ''} ${k === 1 ? 'uses' : 'use'} it in the open lists. That is why the plan starts with one page of official ${N} links.`])
    : pick(key, 'sym', [`No other entry in the open token lists uses the symbol ${S}. A copy can still appear at any time, so the plan keeps one public page with the official ${N} links.`, `In the lists we read, ${S} belongs to ${N} alone. We still ask for one page of official links, because a fake token needs only minutes to appear.`, `${S} is used by one entry only, ${N}, in the open lists. The plan still pins the official address in every channel.`]));
  if (f.similar.length) out.push(pick(key, 'sim', [`Names that start the same way: ${list(f.similar.slice(0, 3).map(nameSym))}${f.similar.length > 3 ? `, with ${f.similar.length - 3} more in the lists` : ''}. Moderators should know them, because members mix them up.`, `Members may confuse ${N} with ${list(f.similar.slice(0, 3).map(nameSym))}${f.similar.length > 3 ? ` or ${f.similar.length - 3} other similar names` : ''}.`, `The lists hold ${f.similar.length} other name${f.similar.length === 1 ? '' : 's'} beginning with the same word, such as ${list(f.similar.slice(0, 3).map(nameSym))}.`]));
  const [top] = f.onNetwork;
  if (top) out.push(f.onNetwork.length > 1 ? pick(key, 'per', [`${N} is on ${f.onNetwork.length} networks in the lists, and on each one the token is a separate contract. A post must say which network it means. ${top[0]} is the most crowded of them, with ${top[1].toLocaleString('en-CA')} listed tokens.`, `With ${f.onNetwork.length} networks listed, a holder can send ${S} on the wrong one. Every guide we write names the network first. ${top[0]} alone has ${top[1].toLocaleString('en-CA')} tokens in the lists.`])
    : pick(key, 'per', [`The lists hold ${top[1].toLocaleString('en-CA')} tokens on ${top[0]}, so being found there takes more than a listing in a directory.`, `${N} is one of ${top[1].toLocaleString('en-CA')} listed tokens on ${top[0]}. A reader needs a reason to remember it.`]));
  return { id: 'identity', heading: `Telling ${N} apart`, paragraphs: out };
}

// ---- text ------------------------------------------------------------------------------------------------------------
export interface CPage { blocks: Block[]; faq: Qa[]; chainLinks: Array<{ network: string; chain: string }> }
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Lower case inside a sentence, except names (Discord, Telegram) and abbreviations (NFT, AMA). */
const low = (s: string) => (/^(Discord|Telegram|[A-Z]{2})/.test(s) ? s : lowerFirst(s));
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
export function cryptoText(c: Coin, r: Reason | null, f: Feature | null, place: PlaceCtx | null): CPage {
  const key = `${c.slug}|${r?.slug ?? ''}|${f?.slug ?? ''}|${place?.slug ?? ''}`, hub = `${c.slug}|`, N = c.name;
  const blocks: Block[] = []; const nets = c.networks;
  const own = ownNetwork(c), copies = own ? nets.filter((n) => !OWN_NAME.has(`${c.slug}|${n}`)) : [];
  const netSentence = own ? pick(hub, 'own', [`${N} (${c.symbol}) is the coin of its own network.`, `${N}, symbol ${c.symbol}, runs on its own network.`]) + (copies.length ? ` The open token lists also name ${list(copies)}, where a token carries its name.` : '') : nets.length ? pick(hub, 'net', [`${N} (${c.symbol}) is listed in the open token lists on ${list(nets)}.`, `The open token lists name ${list(nets)} as ${nets.length > 1 ? 'networks' : 'the network'} for ${N}, with the symbol ${c.symbol}.`, `${N}, symbol ${c.symbol}, appears on ${list(nets)} in the open token lists we read.`]) : pick(hub, 'nonet', [`${N} has the symbol ${c.symbol}. The open token lists we read do not name a network for it, so this page does not either.`, `The symbol is ${c.symbol}. We name no network for ${N}, because the lists we read give none.`, `${N} trades under the symbol ${c.symbol}; its network is not named in the lists we read, so we leave it out.`]);
  if (!r) {
    blocks.push({ id: 'intro', heading: '', paragraphs: [
      pick(key, 'i1', [`TokenRocket plans marketing, community growth and launches for crypto projects, and a team behind ${N} can use the same plan we write for any project: one calendar, one message and a report on what ran.`, `A project built around ${N} gets the same service as any team that works with us: a written plan, people to run the channels with you, and reports you can check.`, `If your team works on ${N}, this is how we would approach it: understand the project first, write the plan with you, then run it and report.`]),
      netSentence] });
    blocks.push({ id: 'what', heading: `What we can do for ${N} projects`, paragraphs: [pick(key, 'w', [`We group the work by the reason a team comes to us. Pick the one closest to where ${N} is today, and the page shows what we do, step by step.`, `Teams come to us for a reason, such as a launch, a community or a restart. The links on this page take you to the plan for each reason, written for ${N}.`, `Each reason below has its own page for ${N}: what the situation looks like, the steps we take and what we will not do.`])] });
  } else {
    const S = low(r.title);
    blocks.push({ id: 'intro', heading: '', paragraphs: [
      pick(key, 'i1', [`This page covers one piece of work for ${N} (${c.symbol}): ${S}. ${r.situation}`, `For a team behind ${N}, the starting point is this. ${r.situation}`, `${r.situation} This page shows how we handle that for ${N}.`]),
      netSentence] });
    blocks.push({ id: 'steps', heading: `${r.title} for ${N}: how we run it`, paragraphs: [
      `${pick(key, 'st', ['In this plan we write', 'The plan for this work includes', 'What goes into the plan'])}: ${list(r.steps)}.`,
      pick(key, 'st2', [`We write it with your team, so ${N} is described the way your community already talks about it.`, `Your team reviews each step before it goes out, so what we say about ${N} is accurate and approved.`, `Nothing about ${N} is published until your team has read it.`])] });
    if (!f) blocks.push({ id: 'need', heading: 'What we need, and what we count', paragraphs: [
      `${pick(key, 'need', [`From the ${N} team we ask for`, 'Before we write the plan we ask for', 'To start, we need'])} ${r.need}.`,
      `${pick(key, 'meas', ['We count', 'The report shows', 'What we measure:'])} ${r.measure}. ${pick(key, 'meas2', ['Token price is never one of our measures.', 'We never report a token price as a result.', 'A price chart is not in the report.'])}`] });
  }
  if (!f) blocks.push(identityBlock(c, hub));
  if (f && r) blocks.push({ id: 'feature', heading: f.title, paragraphs: [f.what, pick(key, 'fh', [`For ${low(r.title)} on ${N}: ${low(f.help)}`, `${f.help} That holds for ${low(r.title)} on ${N} as for any other project.`, `Applied to ${N}: ${low(f.help)}`])] });
  if (place) {
    const pop = place.population !== null && place.population > 0 ? place.population.toLocaleString('en-CA') : null;
    blocks.push({ id: 'place', heading: `Teams in ${place.say}`, paragraphs: [
      pick(key, 'online', [`TokenRocket works online, so a team behind ${N} in ${place.label} works with us the same way as a team anywhere: our questions by email, a written plan, and reports in your client account.`, `A team behind ${N} in ${place.label} needs no office visit. The work runs online, in your channels, with plans and reports in your account.`, `We work with teams in ${place.label} remotely: questions by email, a proposal you sign online and milestones you approve in your account.`]),
      ...(pop ? [pick(key, 'pop', [`${cap(place.say)} has a population of ${pop} (GeoNames).`, `GeoNames lists ${place.say} with a population of ${pop}.`, `Population of ${place.say}: ${pop} (GeoNames).`])] : []),
      ...(placeCensus(place.slug, place.name, key) ? [placeCensus(place.slug, place.name, key)!.paragraph] : []),
      placeRules(place.iso, place.say, key).paragraph] });
  }
  blocks.push({ id: 'rules', heading: 'What we do not do', paragraphs: [pick(key, 'rules', [
    `TokenRocket provides marketing, community and launch planning to project teams. We do not sell tokens, we do not give investment advice, and we make no statement about the price or the listings of ${N} or any other token, or its returns.`,
    `We work for project teams on marketing, community and launch planning. We never sell tokens, never advise on investing, and never say what ${N} will be worth, where it will list or what it will return.`,
    `Our work is planning, marketing and community for project teams. Selling tokens, investment advice and statements about prices, listings or returns, for ${N} or any token, are not part of it.`])] });
  blocks.push({ id: 'next', heading: 'Next step', paragraphs: [pick(key, 'next', [
    `Tell us about the project in the form below: its stage, the launch date if there is one, and a budget range. We reply by email to every enquiry.`,
    `The form below takes a few minutes. Give us the project, its stage and a budget range, and we reply by email with our questions.`,
    `To start, send the short form below with your project, stage and budget range. We answer every enquiry by email.`])] });
  const faq: Qa[] = [];
  if (r) faq.push({ q: `What does ${low(r.title)} include for ${N}?`, a: `${cap(list(r.steps))}.`, own: true });
  else faq.push({ q: `Can TokenRocket work with a team behind ${N}?`, a: `Yes. We plan marketing, community and launch work for crypto projects of any network. The plan is written for your project, with your team.`, own: false });
  if (f) faq.push({ q: `What does ${low(f.title)} mean for ${N}?`, a: f.what, own: true });
  if (place) faq.push({ q: `Can a team behind ${N} in ${place.say} work with TokenRocket?`, a: `Yes, the work is online. ${placeRules(place.iso, place.say, `${key}|faq`).short}`, own: false });
  faq.push({ q: `Do you promise a price, a listing or a return for ${N}?`, a: 'No. We provide planning, marketing and community services to project teams. We do not sell tokens, and we make no statement about prices, listings or returns.', own: false });
  const chainLinks = nets.filter((n) => NETWORK_CHAIN[n]).map((n) => ({ network: n, chain: NETWORK_CHAIN[n]! }));
  return { blocks, faq, chainLinks };
}
/** The last check before a page is served: a sentence that promises anything is never shown. */
export const safeBlocks = (bl: readonly Block[]): Block[] => bl.map((b) => ({ ...b, paragraphs: b.paragraphs.filter((p) => promises(p).length === 0) })).filter((b) => b.paragraphs.length);
