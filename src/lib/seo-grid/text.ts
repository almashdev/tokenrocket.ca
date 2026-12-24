import { cite, list, money, usd, weeks } from '../../features/seo-pages/format.ts';
import { inSentence, lower, pageFaq, pageText, pick, promises, type Block, type Qa } from '../../features/seo-pages/text.ts';
import type { SeoPage } from '../../features/seo-pages/types.ts';
import type { Stage, UseCase } from './dims.ts';
import type { PlaceCtx } from './places.ts';
import { placeRules } from './rules.ts';
import { placeCensus } from './census.ts';

// The writing of the grid pages (REQ-071). A variant page keeps everything its base page says and adds sections for its
// stage, its use case and its place. The added text states how TokenRocket plans the work, never a fact about a market or
// a rule about a place beyond the official pages rules.ts cites: where we have not reviewed a place the page says "coming soon" and stops.
export interface Ctx { stage: Stage | null; use: UseCase | null; place: PlaceCtx | null }
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A title of at most 58 characters: the place is kept, then the use case, then the stage; the base title is cut last. */
export function fitTitle(base: string, c: Ctx): string {
  const parts = [base, c.stage ? ` (${c.stage.short})` : '', c.use ? ` for ${c.use.short}` : '', c.place ? ` in ${c.place.name}` : ''];
  for (const drop of [-1, 1, 2]) { if (parts.join('').length <= 58) break; if (drop > 0) parts[drop] = ''; }
  const t = parts.join('');
  return t.length <= 58 ? t : `${t.slice(0, 57).replace(/\s+\S*$/, '')}.`;
}
/** The title of a variant page, 20 to 58 characters and unique for its address: the natural form, then a compact form, then the
 *  first word of the service (no two services share one) with the chain, and the place cut last. */
export function variantTitle(o: { service: string; chain: string; cost: boolean }, c: Ctx): string {
  const base = o.cost ? `${o.service} Cost on ${o.chain}` : `${o.service} on ${o.chain}`;
  const tailParts = [c.stage?.short, c.use?.short, c.place?.name].filter((x): x is string => !!x);
  if (tailParts.length === 0) return base;
  const natural = `${base}${c.stage ? ` (${c.stage.short})` : ''}${c.use ? ` for ${c.use.short}` : ''}${c.place ? ` in ${c.place.name}` : ''}`;
  if (natural.length <= 58) return natural;
  const compact = `${base}: ${tailParts.join(', ')}`;
  if (compact.length <= 58) return compact;
  const head = `${o.service.split(' ')[0]} ${o.chain}${o.cost ? ' cost' : ''}: `;
  const room = 58 - head.length - (tailParts.length > 1 ? tailParts.slice(0, -1).join(', ').length + 2 : 0);
  const last = tailParts[tailParts.length - 1]!;
  return `${head}${[...tailParts.slice(0, -1), last.length > room ? last.slice(0, Math.max(room, 1)).trimEnd() : last].join(', ')}`.slice(0, 58);
}
/** A comparison title with its chain, at most 46 characters (the suffix makes 60) without a use case or place: the last word of each service goes first. */
const shortName = (service: string): string => { const w = service.split(' '); return w.length > 2 || service.includes('-') ? w.slice(0, -1).join(' ') : service; };
const compareTitle = (chain: string, full: string, short: string, tail: string, c: Ctx): string => fitTitle([`${full} on ${chain}${tail}`, `${short} on ${chain}${tail}`].find((t) => t.length <= 46) ?? `${short}${tail}, ${chain}`, c);
export const gridH1 = (base: string, c: Ctx): string => `${base}${c.stage ? ` for ${c.stage.noun} projects` : ''}${c.use ? `, for ${c.use.audience}` : ''}${c.place ? ` in ${c.place.label}` : ''}`;

export function gridBlocks(d: SeoPage, c: Ctx): Block[] {
  const p = d.path, C = d.chain.name, s = inSentence(d.service.title), out: Block[] = [];
  const key = `${p}|${c.stage?.slug ?? ''}|${c.use?.slug ?? ''}|${c.place?.slug ?? ''}`;
  if (c.stage) out.push({ id: 'stage', heading: `${c.stage.name} projects on ${C}`, paragraphs: [
    `${c.stage.intro} ${pick(key, 'stage', [`For ${s} on ${C}, that changes what we put first.`, `That sets the order of the ${s} work on ${C}.`, `For a project at this stage, ${s} on ${C} starts from that point.`])}`,
    `${pick(key, 'covers', ['In a plan at this stage we cover', 'The plan for this stage covers', 'What we write into the plan at this stage'])}: ${list(c.stage.covers)}.`] });
  if (c.use) out.push({ id: 'use', heading: `${cap(s)} for ${c.use.audience} on ${C}`, paragraphs: [
    `${c.use.fit} ${pick(key, 'use', [`On ${C} we adapt the plan to the wallets, explorers and tools its holders already use.`, `We write the ${C} parts of the plan with the tools ${C} users already know.`, `For ${C}, the plan names the tools and venues that community uses.`])}`,
    `${pick(key, 'tips', ['What we hold to:', 'Rules we apply in this plan:', 'Our working rules for these projects:'])} ${list(c.use.tips.map((t) => lower(t).replace(/\.$/, '')))}.`] });
  if (c.place) {
    const q = c.place, pop = q.population !== null && q.population > 0 ? q.population.toLocaleString('en-CA') : null;
    out.push({ id: 'place', heading: `Teams in ${q.say}`, paragraphs: [
      pick(key, 'online', [`TokenRocket works online, so a project team in ${q.label} works with us the same way as a team anywhere else: a discovery call, a written plan, and reports in your client account.`,
        `A team in ${q.label} needs no office visit. The work runs online, in your channels, with plans and reports in your client account.`, `We work with teams in ${q.label} remotely: calls, a written proposal you sign online, and milestones you approve in your account.`]),
      ...(pop ? [pick(key, 'pop', [`${cap(q.say)} has a population of ${pop} (GeoNames).`, `GeoNames lists ${q.say} with a population of ${pop}.`, `Population of ${q.say}: ${pop} (GeoNames).`])] : []),
      ...(placeCensus(q.slug, q.name, key) ? [placeCensus(q.slug, q.name, key)!.paragraph] : []),
      placeRules(q.iso, q.say, key).paragraph] });
  }
  return out;
}

/** The text of one page. A base page says everything; a variant keeps its own sections, how the work runs and the price, and leaves
 *  the chain's prose to its base page (its figures stay in the facts table), so two variants do not repeat each other. */
export function pageBlocks(d: SeoPage, c: Ctx, path: string): Block[] {
  if (!c.stage && !c.use && !c.place) return pageText(d);
  const base = pageText(d, path);
  return [base[0]!, ...gridBlocks(d, c), ...base.slice(1).filter((b) => b.id !== 'chain' && b.id !== 'market')];
}
export function pageQa(d: SeoPage, c: Ctx): Qa[] {
  const base = pageFaq(d);
  return c.stage || c.use || c.place ? [...gridFaq(d, c), ...base.slice(0, d.price ? 2 : 1), base[base.length - 1]!] : base;
}
export function gridFaq(d: SeoPage, c: Ctx): Qa[] {
  const C = d.chain.name, s = inSentence(d.service.title), out: Qa[] = [];
  if (c.stage) out.push({ q: `What does ${s} look like for a ${c.stage.noun} project on ${C}?`, a: `${c.stage.intro} We plan ${list(c.stage.covers.slice(0, 2))}.`, own: false });
  if (c.use) out.push({ q: `Do you work with ${c.use.audience} on ${C}?`, a: `Yes. ${c.use.fit}`, own: false });
  if (c.place) out.push({ q: `Can a team in ${c.place.say} work with TokenRocket?`, a: `Yes, the work is online. ${placeRules(c.place.iso, c.place.say, `${d.path}|${c.place.slug}|faq`).short}`, own: false });
  return out;
}

// ---- comparisons ---------------------------------------------------------------------------------------------
export interface Side { name: string; page: SeoPage }
export interface Compared { h1: string; title: string; description: string; blocks: Block[]; rows: Array<[string, string, string]>; head: [string, string]; faq: Qa[] }
const fact = (d: SeoPage | null, f: 'median_fee_usd' | 'block_time_s' | 'tvl_usd' | 'dex_volume_30d_usd'): string => { const x = d?.facts[f]; return x ? `${f === 'block_time_s' ? `${x.value} s` : usd(x.value)} ${cite(x)}` : 'not on file'; };
const price = (d: SeoPage) => (d.price ? `from ${money(d.price.from_cents, d.price.currency)}, ${weeks(d.price.weeks_min, d.price.weeks_max)}` : 'set in the proposal');

/** What the two chains' own figures say next to each other: only facts on file, only arithmetic on them. */
function chainContrast(a: SeoPage, b: SeoPage, key: string): Block[] {
  const A = a.chain, B = b.chain, out: Block[] = [], figures: string[] = [], n = (x: number) => (x >= 10 ? Math.round(x).toLocaleString('en-CA') : String(Math.round(x * 10) / 10));
  const two = (f: 'median_fee_usd' | 'block_time_s' | 'tvl_usd' | 'dex_volume_30d_usd', show: (v: number) => string, say: (low: string, high: string, lowV: string, highV: string, times: string) => string, same: string) => {
    const x = a.facts[f], y = b.facts[f]; if (!x || !y || !x.value || !y.value) return;
    if (x.value === y.value) { figures.push(`${same}: ${show(x.value)} on both.`); return; }
    const [lo, hi, l, h] = x.value < y.value ? [x, y, A, B] : [y, x, B, A];
    figures.push(say(l!.name, h!.name, show(lo.value), show(hi.value), n(hi.value / lo.value)));
  };
  two('median_fee_usd', usd, (l, h, lv, hv, t) => pick(key, 'cf', [`A median transaction costs ${lv} on ${l} and ${hv} on ${h}: about ${t} times as much. A quest or claim with five transactions multiplies that gap by five for every member.`, `Members pay about ${hv} a transaction on ${h} and ${lv} on ${l}, a factor of ${t}. That decides how many on-chain steps a campaign can ask for.`]), 'The median fee is the same');
  two('block_time_s', (v) => `${v} s`, (l, h, lv, hv) => pick(key, 'cb', [`${l} adds a block every ${lv}, ${h} every ${hv}, so a launch-day step shows as confirmed sooner on ${l}.`, `Blocks come every ${lv} on ${l} and every ${hv} on ${h}. Support messages and live updates should be timed to that.`]), 'The block time is the same');
  two('tvl_usd', usd, (l, h, lv, hv, t) => pick(key, 'ct', [`Applications on ${h} hold about ${hv}, those on ${l} about ${lv}: ${t} times the value. It shows where funds already sit, not where a project does better.`, `Value locked is ${hv} on ${h} against ${lv} on ${l}, a factor of ${t}. More locked value also means more projects asking for the same attention.`]), 'The value locked is the same');
  if (figures.length) out.push({ id: 'figures', heading: 'The figures compared', paragraphs: figures });
  const both = A.wallets.filter((w) => B.wallets.includes(w)), only = (x: string[], y: string[]) => x.filter((w) => !y.includes(w));
  const tools: string[] = [];
  if (A.wallets.length && B.wallets.length) tools.push(both.length ? `${list(both)} ${both.length > 1 ? 'work' : 'works'} on both, so those members need no new wallet.` : `The wallets we list for ${A.name} and ${B.name} do not overlap, so a member who changes chain needs a new wallet and a new guide.`);
  for (const [x, y] of [[A, B], [B, A]] as const) { const w = only(x.wallets, y.wallets), e = only(x.explorers, y.explorers); if (w.length || e.length) tools.push(`For ${x.name}, guides also cover ${list([...w, ...e])}.`); }
  if (A.token_standard && B.token_standard) tools.push(A.token_standard === B.token_standard ? `Both issue tokens under ${A.token_standard}, so contract work and audit notes carry over.` : `A token is ${A.token_standard} on ${A.name} and ${B.token_standard} on ${B.name}: the contract, its audit and the holder guides are separate work for each.`);
  if (tools.length) out.push({ id: 'tools', heading: 'Wallets, explorers and the token itself', paragraphs: tools });
  return out;
}
/** What one service includes that the other does not, and the first step of each. */
function serviceContrast(a: SeoPage, b: SeoPage): Block[] {
  return [a, b].filter((x) => x.service.includes.length > 0).map((x, i) => ({ id: `has-${i}`, heading: `Included in ${inSentence(x.service.title)}`,
    paragraphs: [...x.service.includes.map((i) => `${i}.`), ...(x.service.steps[0] ? [`It starts with ${lower(x.service.steps[0].title)}: ${lower(x.service.steps[0].text)}`] : [])] }));
}

export function compareText(kind: 'chains' | 'services' | 'in-house-vs-agency' | 'launchpad-vs-own-launch', a: SeoPage, b: SeoPage | null, c: Ctx): Compared {
  const key = `${kind}|${a.path}|${b?.path ?? ''}|${c.use?.slug ?? ''}|${c.place?.slug ?? ''}`;
  const tail = `${c.use ? ` for ${c.use.audience}` : ''}${c.place ? ` in ${c.place.label}` : ''}`;
  const sA = inSentence(a.service.title), A = a.chain.name;
  if (kind === 'chains') {
    const B = b!.chain.name; const h1 = `${a.service.title}: ${A} or ${B}${tail}`;
    return { h1, title: fitTitle(`${A} vs ${B}: ${a.service.title}`.length <= 46 ? `${A} vs ${B}: ${a.service.title}` : `${A} vs ${B}: ${shortName(a.service.title)}`, c), head: [A, B],
      description: `${A} and ${B} side by side for ${sA}${tail}: token standard, tools, current network figures with their sources, and our price and timeline.`.slice(0, 158),
      rows: ([['Token standard', a.chain.token_standard ?? 'not on file', b!.chain.token_standard ?? 'not on file'], ['Runs on', a.chain.vm ?? 'not on file', b!.chain.vm ?? 'not on file'], ['Median transaction fee (7 days)', fact(a, 'median_fee_usd'), fact(b, 'median_fee_usd')],
        ['Block time', fact(a, 'block_time_s'), fact(b, 'block_time_s')], ['Total value locked', fact(a, 'tvl_usd'), fact(b, 'tvl_usd')], ['Our price and timeline', price(a), price(b!)]] as Array<[string, string, string]>),
      blocks: [{ id: 'intro', heading: '', paragraphs: [pick(key, 'i', [`Choosing between ${A} and ${B} for ${sA}${tail} is a planning question, not a verdict. The table sets the figures we hold for each, with their sources.`, `This page puts ${A} and ${B} next to each other for ${sA}${tail}, using only the figures we have on file and the source of each.`, `${A} or ${B}${tail}? Here is what we know about each for ${sA}, and what to weigh before you decide.`])] },
        ...chainContrast(a, b!, key),
        { id: 'weigh', heading: 'What to weigh', paragraphs: [`Look at where your community already holds funds and which wallets it uses, what a transaction costs your users, and which tools you need to be present in. ${A} and ${B} differ on these, and the right answer depends on your project, not on a ranking.`, `We make no claim that one chain gives better prices, listings or returns. We plan the work for whichever chain you choose, and we deliver on both.`] }],
      faq: [{ q: `Should my project launch on ${A} or ${B}?`, a: `That depends on where your community is and what your product needs. We compare both with you in the discovery call and plan for the one you choose.`, own: false }] };
  }
  if (kind === 'services') {
    const B = b!.service.title; const h1 = `${a.service.title} or ${B} on ${A}${tail}`;
    return { h1, title: compareTitle(A, `${a.service.title} vs ${B}`, `${shortName(a.service.title)} vs ${shortName(B)}`, '', c), head: [a.service.title, B],
      description: `${a.service.title} and ${B} on ${A}${tail}: what each covers, what each includes, and our price and timeline for each.`.slice(0, 158),
      rows: ([['What it is', a.service.summary, b!.service.summary], ['Aim', a.service.outcome, b!.service.outcome], ['Our price and timeline', price(a), price(b!)]] as Array<[string, string, string]>),
      blocks: [{ id: 'intro', heading: '', paragraphs: [pick(key, 'i', [`Teams on ${A} often ask which of these two services to start with${tail}. The table shows what each one covers and what we charge for it.`, `${a.service.title} and ${B} solve different problems on ${A}${tail}. This page sets them side by side.`, `Not sure whether ${inSentence(a.service.title)} or ${inSentence(B)} comes first on ${A}${tail}? Compare them here.`])] },
        ...serviceContrast(a, b!),
        { id: 'weigh', heading: 'How to choose', paragraphs: [`Start from the problem: if people do not yet know the project, reach comes first; if they know it but do not stay, retention does. Many projects run both, one after the other.`, `We do not promise results from either. Your proposal names the scope, the fee and the dates for the services you choose.`] }],
      faq: [{ q: `Can I buy both ${inSentence(a.service.title)} and ${inSentence(B)}?`, a: `Yes. The proposal sets the scope, fee and dates for each.`, own: false }] };
  }
  if (kind === 'in-house-vs-agency') return { h1: `${a.service.title} on ${A}: in-house or agency${tail}`, title: compareTitle(A, a.service.title, shortName(a.service.title), ': In-house or Agency', c), head: ['Your own team', 'TokenRocket'],
    description: `Doing ${sA} on ${A} with your own team or with TokenRocket${tail}: what each takes, what we cost and how long our work usually runs.`.slice(0, 158),
    rows: ([['What the work includes', 'Everything in the plan, done by your people', a.service.includes.slice(0, 3).join('; ') || a.service.summary], ['Our price and timeline', 'Your salaries and tools', price(a)], ['Who writes the plan', 'Your team', 'TokenRocket, with your approval before anything is published']] as Array<[string, string, string]>),
    blocks: [{ id: 'intro', heading: '', paragraphs: [pick(key, 'i', [`Some teams run ${sA} themselves and some hire an agency${tail}. Neither is wrong; this page sets out what each takes on ${A}.`, `Should your own team do ${sA} on ${A}, or an agency${tail}? Here is what each choice involves.`, `In-house or agency for ${sA} on ${A}${tail}: the work is the same, the question is who has the time and the experience.`])] },
      ...(a.service.steps.length ? [{ id: 'steps', heading: 'The work, step by step', paragraphs: a.service.steps.map((x, i) => `${i + 1}. ${x.title}: ${lower(x.text)}`) }] : []),
      { id: 'weigh', heading: 'What decides it', paragraphs: [`Time is usually the deciding factor: the plan, the content and the reporting need people every week. If your team has them, in-house works. If it does not, an agency adds that capacity for a fixed scope.`, `We make no claim that an agency gives better results than a good in-house team. Our proposal states exactly what we do and what it costs.`] }],
    faq: [{ q: `When does it make sense to hire an agency for ${sA}?`, a: `When your team lacks the weekly time or the experience for the plan, the content and the reports.`, own: false }] };
  return { h1: `Launchpad or your own launch on ${A}${tail}`, title: fitTitle(`Launchpad or Own Launch on ${A}`, c), head: ['Launchpad', 'Your own launch'],
    description: `A launchpad or your own launch on ${A}${tail}: what each involves for a project team, with the ${A} figures we hold and their sources.`.slice(0, 158),
    rows: ([['Who runs the sale', 'The launchpad and its rules', 'Your team'], ['Token standard', a.chain.token_standard ?? 'not on file', a.chain.token_standard ?? 'not on file'], ['Median transaction fee (7 days)', fact(a, 'median_fee_usd'), fact(a, 'median_fee_usd')], ['Our planning work', price(a), price(a)]] as Array<[string, string, string]>),
    blocks: [{ id: 'intro', heading: '', paragraphs: [pick(key, 'i', [`A project on ${A} can launch through a launchpad or on its own${tail}. This page sets out what each involves, and where our planning work fits in either.`, `Launchpad or your own launch on ${A}${tail}? The marketing and community plan is needed in both; the rules of the sale are not the same.`, `Two ways to launch on ${A}${tail}: through a launchpad or by yourself. We plan the community and marketing side of both.`])] },
      { id: 'weigh', heading: 'What to weigh', paragraphs: [`A launchpad brings its own rules, its own audience and its own terms, which you should read in full. Launching yourself gives you control and puts every task on your team. TokenRocket plans and runs marketing, community and launch work; we do not run sales or sell tokens.`, `We make no statement about prices, listings or returns on either route.`] }],
    faq: [{ q: 'Do you run token sales?', a: 'No. We provide planning, marketing and community services to project teams, and we do not sell tokens.', own: false }] };
}
export const unsafe = (blocks: readonly Block[], faq: readonly Qa[]): string[] => promises([...blocks.flatMap((b) => b.paragraphs), ...faq.map((q) => `${q.q} ${q.a}`)].join(' '));

/** A place hub title that fits 46 characters (the suffix makes 60) and differs between two places of one name: the region joins when the name alone is shared. */
export function hubTitle(p: PlaceCtx): string {
  const where = p.kind === 'country' ? p.name : p.label;
  for (const t of [`Web3 Growth Services in ${where}`, `TokenRocket in ${where}`, `Web3 Services in ${where}`, where]) if (t.length <= 46) return t;
  return where.slice(0, 46).replace(/[\s,]+\S*$/, '').slice(0, 46);
}
/** The place section of a comparison page. */
export const comparePlace = (q: PlaceCtx, path: string): Block => ({ id: 'place', heading: `Teams in ${q.say}`, paragraphs: [`TokenRocket works online, so a team in ${q.label} works with us the same way as any other.`, placeRules(q.iso, q.say, path).paragraph] });
