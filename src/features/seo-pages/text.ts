import { cite, list, money, seconds, usd, weeks } from './format.ts';
import type { SeoPage } from './types.ts';

// The writing kit for programmatic pages. Each sentence states one fact of THIS page and exists in several wordings;
// the page's address picks the wording, so two pages never read as the same text with a word swapped. A sentence whose
// fact is missing is left out: there is no filler line. Nothing here may promise a price move, a listing or a return;
// `promises` is checked on every page before it is served and in the unit test over every page.
export const PROMISES: RegExp[] = [/guarantee/i, /\b\d+x\b/i, /risk[- ]free/i, /to the mo{2}n|will mo{2}n/i, /price (will|is going to|should) (rise|go up|pump|increase)/i,
  /get (you|your token) listed/i, /(returns?|profits?|gains?) (of|up to) \d/i, /will (list|be listed) on/i, /investment advice you/i];
export const promises = (text: string): string[] => PROMISES.filter((re) => re.test(text)).map((re) => re.source);

export function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export const pick = <T>(path: string, slot: string, xs: readonly T[]): T => xs[hash(`${path}|${slot}`) % xs.length]!;
export const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
/** Service titles keep their own capitals inside a sentence only for names (KOL, Zealy, Galxe); the rest reads as words. */
export const inSentence = (title: string): string => title.split(' ').map((w) => (/^(KOL|Zealy|Galxe|&)$/.test(w) ? w : w.toLowerCase())).join(' ');

/** A chain name with its article: "an Ethereum", "a Solana". */
export const an = (name: string): string => `${/^[AEIO]/.test(name) ? 'an' : 'a'} ${name}`;

export interface Block { id: string; heading: string; paragraphs: string[] }
export interface Qa { q: string; a: string; own: boolean }

/** `at` is the address of a variant page: its wordings differ from its base page and from its siblings. */
export function pageText(d: SeoPage, at: string = d.path): Block[] {
  const p = at, C = d.chain.name, S = d.service.title, s = inSentence(S), f = d.facts, cost = d.family === 'tr4';
  const out: Block[] = [];
  const intro = cost
    ? pick(p, 'intro', [
        `What ${s} costs on ${C} has two parts: our fee for the work, and what the network itself charges for each transaction your project and its community make. This page gives both with their sources.`,
        `Teams budgeting for ${s} on ${C} ask two things: what TokenRocket charges, and what ${C} charges on top. Both figures are below, each with where it comes from.`,
        `Here is the cost of ${s} on ${C}, split the way it is paid: our fee to plan and run the work, and the on-chain fees that go to the ${C} network, not to us.`])
    : pick(p, 'intro', [
        `TokenRocket plans and runs ${s} for projects on ${C}, with your team, using the tools ${C} holders already know and the current network figures on this page.`,
        `Teams building on ${C} come to us for ${s}. This page sets out how we run it on ${C} and what the network looks like today, figure by figure.`,
        `This is how TokenRocket delivers ${s} on ${C}: the standards and tools involved, and the network figures we plan with, each with its source.`]);
  out.push({ id: 'intro', heading: '', paragraphs: [intro, pick(p, 'what', [`In short: ${lower(d.service.summary)}`, `${d.service.summary} The aim is ${lower(d.service.outcome)}.`, `What you get: ${lower(d.service.summary)}`])] });

  const chain: string[] = [];
  if (d.chain.token_standard && d.chain.vm) chain.push(pick(p, 'std', [
    `A token on ${C} follows the ${d.chain.token_standard} standard and runs on the ${d.chain.vm}.`,
    `${C} runs on the ${d.chain.vm}, and a token there is issued as ${d.chain.token_standard}.`,
    `On ${C} your token is issued under the ${d.chain.token_standard} standard, on the ${d.chain.vm}.`]));
  if (d.chain.wallets.length && d.chain.explorers.length) chain.push(pick(p, 'tools', [
    `Holders keep it in wallets such as ${list(d.chain.wallets)} and check contracts and transfers on ${list(d.chain.explorers)}, so every guide and announcement we write points at those.`,
    `We write for the tools ${C} holders already use: ${list(d.chain.wallets)} for wallets, ${list(d.chain.explorers)} to verify what a project says.`,
    `People on ${C} mostly hold tokens in ${list(d.chain.wallets)}; ${list(d.chain.explorers)} is where they verify a claim. Our content links to both.`]));
  if (f.median_fee_usd) chain.push(pick(p, 'fee', [
    `A transaction on ${C} cost about ${usd(f.median_fee_usd.value)} at the median over the last seven days ${cite(f.median_fee_usd)}.`,
    `The seven-day median fee on ${C} is ${usd(f.median_fee_usd.value)} a transaction ${cite(f.median_fee_usd)}, which we use when we design quests, claims and airdrops.`,
    `Each transaction your community makes on ${C} costs them about ${usd(f.median_fee_usd.value)} ${cite(f.median_fee_usd)}, so we size campaign steps with that in mind.`]));
  if (f.block_time_s) chain.push(pick(p, 'block', [
    `A new block arrives about every ${seconds(f.block_time_s.value)} ${cite(f.block_time_s)}.`,
    `Blocks on ${C} are about ${seconds(f.block_time_s.value)} apart ${cite(f.block_time_s)}, which sets how fast a launch-day step confirms.`,
    `${C} produces a block roughly every ${seconds(f.block_time_s.value)} ${cite(f.block_time_s)}.`]));
  if (chain.length) out.push({ id: 'chain', heading: `${C} at a glance`, paragraphs: [chain.join(' ')] });

  const market: string[] = [];
  if (f.tvl_usd) market.push(pick(p, 'tvl', [
    `About ${usd(f.tvl_usd.value)} is locked in applications on ${C} ${cite(f.tvl_usd)}.`,
    `Applications on ${C} hold about ${usd(f.tvl_usd.value)} in total value locked ${cite(f.tvl_usd)}.`,
    `Total value locked on ${C} stands near ${usd(f.tvl_usd.value)} ${cite(f.tvl_usd)}.`]));
  if (f.dex_volume_30d_usd) market.push(pick(p, 'vol', [
    `Decentralised exchanges on ${C} handled ${usd(f.dex_volume_30d_usd.value)} in the last 30 days ${cite(f.dex_volume_30d_usd)}.`,
    `In the last 30 days ${usd(f.dex_volume_30d_usd.value)} traded on ${C}'s decentralised exchanges ${cite(f.dex_volume_30d_usd)}.`,
    `${C}'s decentralised exchanges saw ${usd(f.dex_volume_30d_usd.value)} of volume over 30 days ${cite(f.dex_volume_30d_usd)}.`]));
  if (f.top_dexes?.value.length) market.push(pick(p, 'dex', [
    `The busiest of them are ${list(f.top_dexes.value.map((x) => x.name))} ${cite(f.top_dexes)}.`,
    `${list(f.top_dexes.value.map((x) => x.name))} carry most of that activity ${cite(f.top_dexes)}.`,
    `By volume the main venues are ${list(f.top_dexes.value.map((x) => x.name))} ${cite(f.top_dexes)}.`]));
  if (market.length) market.push(pick(p, 'mkt', [
    `These figures describe the network, not any token: we use them to plan where ${an(C)} community already spends its time.`,
    `We read these numbers as a map of where ${C} users are active. They say nothing about how any one token will trade.`,
    `They tell us which venues and communities matter for ${an(C)} project's plan. They are not a forecast for any token.`]));
  if (market.length) out.push({ id: 'market', heading: `Activity on ${C}`, paragraphs: [market.join(' ')] });

  const work: string[] = [];
  const inc = d.service.includes;
  if (inc.length >= 2) { const a = hash(`${p}|inc`) % inc.length, b = (a + 1 + (hash(`${p}|inc2`) % (inc.length - 1))) % inc.length;
    work.push(pick(p, 'inc', [`On ${C} the work includes, among other things: ${lower(inc[a]!)}; and ${lower(inc[b]!)}.`, `Two parts of the ${C} engagement, as examples: ${lower(inc[a]!)}; ${lower(inc[b]!)}.`, `For ${an(C)} project that means, for instance, ${lower(inc[a]!)}, and ${lower(inc[b]!)}.`])); }
  if (d.chain.delivered_count) work.push(pick(p, 'done', [
    `We have delivered ${d.chain.delivered_count} project${d.chain.delivered_count === 1 ? '' : 's'} on ${C} so far.`,
    `So far ${d.chain.delivered_count} of our projects ran on ${C}.`,
    `${C} projects delivered by our team to date: ${d.chain.delivered_count}.`]));
  work.push(pick(p, 'how', [
    `Every engagement starts with a discovery call, then a written plan your team approves before anything is published. We work inside your channels and report what ran and what it returned in reach and sign-ups.`,
    `We start by learning the project and the launch date, write the plan, and run it with your team week by week. Reports show what ran on each channel and the actions people took.`,
    `The order is always the same: discovery, a written plan with owners and dates, execution with your team, then a review of what worked. You approve the plan before it runs.`]));
  out.push({ id: 'work', heading: cost ? 'What our fee covers' : `How we run it on ${C}`, paragraphs: [work.join(' ')] });

  if (d.price) {
    const pr = money(d.price.from_cents, d.price.currency), wk = weeks(d.price.weeks_min, d.price.weeks_max);
    const price = [pick(p, 'price', [
      `Our ${s} work on ${C} starts from ${pr} and usually takes ${wk}.`,
      `With TokenRocket, ${s} on ${C} starts from ${pr}; a typical engagement runs ${wk}.`,
      `The starting price for ${s} on ${C} is ${pr}, over ${wk} for most projects.`]),
      pick(p, 'scope', [`The proposal sets the exact scope and fee after the discovery call; the starting price is for the smallest scope we take on.`, `That is a starting figure: the proposal you receive fixes the scope, the fee and the dates.`, `Your proposal states the final fee and timeline for your scope before any work begins.`])];
    if (cost && f.median_fee_usd) price.push(pick(p, 'onchain', [
      `On-chain fees are separate and go to the ${C} network: about ${usd(f.median_fee_usd.value)} for each transaction ${cite(f.median_fee_usd)}. A campaign with many small actions multiplies that figure by the number of actions your community takes.`,
      `Network fees are not part of our price. Each ${C} transaction costs about ${usd(f.median_fee_usd.value)} ${cite(f.median_fee_usd)}, paid to the network by whoever sends it.`,
      `Add the network's own charge: roughly ${usd(f.median_fee_usd.value)} a transaction on ${C} ${cite(f.median_fee_usd)}, paid by the sender, never to us.`]));
    if (cost) price.push(pick(p, 'third', [
      `Not in our fee either: work by other providers, such as contract audits, liquidity, market making, creator fees and exchange fees. Each is quoted by its provider, and we name the ones your plan needs in the proposal.`,
      `Costs from other providers (audits, liquidity, creators, exchanges) are quoted by them, not by us. The proposal lists which of them your plan involves.`,
      `Third-party costs such as audits, liquidity, paid creators or exchange fees are outside our fee and are quoted by those providers. We list the ones your plan needs.`]));
    out.push({ id: 'price', heading: cost ? `Our fee and the network's` : 'Price and timeline', paragraphs: [price.join(' ')] });
  }
  out.push({ id: 'rules', heading: 'What we do not do', paragraphs: [pick(p, 'rules', [
    `TokenRocket provides marketing, community and launch planning services to project teams. We do not sell tokens, we do not give investment advice, and we make no statement about token prices, exchange listings or returns.`,
    `We work for project teams on marketing, community and launch planning. We never sell tokens, never advise on investing, and never make a statement about a token's price, its listings or its returns.`,
    `Our work is planning, marketing and community for project teams. Selling tokens, investment advice and statements about prices, listings or returns are not part of it.`])] });
  out.push({ id: 'next', heading: 'Next step', paragraphs: [pick(p, 'next', [
    `Tell us about the project in the form below: its stage, the launch date if there is one, and a budget range. A member of our team reads every enquiry and replies by email with questions or a time for a discovery call.`,
    `The form below takes a few minutes. Give us the project, its stage and a budget range, and we reply by email to set up a discovery call and, after it, a written proposal for ${C}.`,
    `To start, send the short form below with your project, stage and budget range. We answer every enquiry by email, and the proposal that follows is written for your ${C} project, not from a template.`])] });
  return out;
}

/** Questions answered with this page's own numbers. `own` marks an answer that carries page data. */
export function pageFaq(d: SeoPage): Qa[] {
  const C = d.chain.name, s = inSentence(d.service.title), f = d.facts, out: Qa[] = [];
  if (d.price) {
    out.push({ q: `How much does ${s} cost on ${C}?`, a: `It starts from ${money(d.price.from_cents, d.price.currency)} with TokenRocket. The proposal sets the exact fee for your scope.`, own: true });
    out.push({ q: `How long does ${s} take on ${C}?`, a: `Most engagements run ${weeks(d.price.weeks_min, d.price.weeks_max)}. Your proposal gives the dates.`, own: true });
  }
  if (f.median_fee_usd) out.push({ q: `What does a transaction cost on ${C}?`, a: `About ${usd(f.median_fee_usd.value)} at the seven-day median ${cite(f.median_fee_usd)}. The network charges it, not TokenRocket.`, own: true });
  if (d.chain.token_standard) out.push({ q: `Which token standard does ${C} use?`, a: `${d.chain.token_standard}${d.chain.vm ? `, on the ${d.chain.vm}` : ''}.`, own: true });
  if (d.chain.wallets.length && d.chain.explorers.length) out.push({ q: `Which wallets and explorers does ${an(C)} community use?`, a: `Wallets such as ${list(d.chain.wallets)}, and ${list(d.chain.explorers)} to check transactions.`, own: true });
  out.push({ q: 'Do you sell tokens, or promise a listing or a price?', a: 'No. We provide planning, marketing and community services to project teams. We do not sell tokens and we make no statement about listings, prices or returns.', own: false });
  return out;
}
export const wordCount = (blocks: readonly Block[]): number => blocks.flatMap((b) => b.paragraphs).join(' ').split(/\s+/).filter(Boolean).length;

/** Share of five-word runs two texts have in common (0 = nothing shared, 1 = the same text). */
export function similarity(a: string, b: string): number {
  const shingles = (t: string) => { const w = t.toLowerCase().replace(/[^a-z0-9$. ]/g, ' ').split(/\s+/).filter(Boolean); const out = new Set<string>(); for (let i = 0; i + 5 <= w.length; i++) out.add(w.slice(i, i + 5).join(' ')); return out; };
  const x = shingles(a), y = shingles(b); let both = 0; for (const s of x) if (y.has(s)) both++;
  return x.size + y.size - both === 0 ? 0 : both / (x.size + y.size - both);
}
