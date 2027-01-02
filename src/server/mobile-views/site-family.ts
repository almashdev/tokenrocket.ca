// The programmatic page families as view documents (REQ-094): service on a chain (tr1), cost on a chain (tr4), the coin grid and
// the comparisons. Pure: the data comes in, the ViewDoc comes out. The text and the figures are built by the same functions the
// website pages call (features/seo-pages/text.ts, lib/seo-grid/*), so the app says what the page says. The few glue functions
// (titles, the page's address) mirror src/features/seo-pages/view.tsx, which is a React file the server cannot load here.
import type { Block, ViewDoc } from '@almash/kit/native-app/view';
import { PULL, faqBlock, vizBlocks, type VizLike } from './site-pages.ts';
import { cite, list, money, seconds, usd, weeks } from '../../features/seo-pages/format.ts';
import { inSentence, promises } from '../../features/seo-pages/text.ts';
import type { Family, SeoPage } from '../../features/seo-pages/types.ts';
import { servicesSection, type ServiceRef } from '../../features/site/services.ts';
import { COMPARE_FAQ, COMPARE_H1, COMPARE_LEAD, compareKinds } from '../../features/seo-pages/compare-index.ts';
import { contractSection, factsSection, linkSection, textSection } from '../../features/seo-pages/viz.ts';
import { STAGES, USE_CASES, stageBySlug, useBySlug } from '../../lib/seo-grid/dims.ts';
import { compareBases, modPath, parseCompare, parseMods, type Mods } from '../../lib/seo-grid/grid.ts';
import { comparePlace, compareText, gridH1, pageBlocks, pageQa, unsafe, type Ctx } from '../../lib/seo-grid/text.ts';
import { FEATURES, REASONS, coinBySlug, coinRows, cryptoH1, cryptoPath, cryptoText, featureBySlug, parseCrypto, reasonBySlug, safeBlocks } from '../../lib/seo-grid/crypto.ts';
import { regionSources } from '../../lib/seo-grid/rules.ts';
import { PLAYBOOKS, playbookForReason, playbookPath, playbooksForService } from '../../features/playbooks/index.ts';
import { nearby, placeBySlug, placeCtx, inCoinGrid, inServiceGrid, type WorldPlace } from '../../lib/seo-grid/places.ts';

const NO_MODS: Mods = { stage: null, use: null, place: null };
const asViz = (x: unknown) => x as VizLike;
const board = (sections: unknown[]): Block[] => vizBlocks(sections.map(asViz));
const doc = (title: string, path: string, blocks: Block[]): ViewDoc => ({ title, path, blocks, pull: PULL });
const attribution = (neighbourhood: boolean): Block => ({ t: 'quiet', text: `Place data: GeoNames (CC BY 4.0)${neighbourhood ? ', OpenStreetMap contributors (ODbL)' : ''}.` });
const ask = (label: string, service: string | undefined, chain?: string): Block => ({ t: 'button', label, kind: 'primary', to: `/contact?${[service ? `service=${service}` : '', chain ? `chain=${encodeURIComponent(chain)}` : ''].filter(Boolean).join('&')}` });
const clip = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, '')}.`);

// ---- service on a chain, cost on a chain ---------------------------------------------------------------------------------
export function seoTitles(d: SeoPage): { h1: string; title: string; description: string } {
  const s = inSentence(d.service.title), C = d.chain.name;
  if (d.family === 'tr4') return { h1: `Cost of ${s} on ${C}`, title: clip(`${d.service.title} Cost on ${C}`, 46),
    description: clip(`What ${s} costs on ${C}: ${d.price ? `our fee from ${money(d.price.from_cents, d.price.currency)}, ` : ''}${d.facts.median_fee_usd ? `network fees of about ${usd(d.facts.median_fee_usd.value)} a transaction, ` : ''}and what other providers quote separately.`, 158) };
  return { h1: `${d.service.title} on ${C}`, title: clip(`${d.service.title} on ${C}`, 46),
    description: clip(`${d.service.title} for ${C} projects: ${d.chain.token_standard ?? 'token'} standards and tools, current network figures with sources${d.price ? `, from ${money(d.price.from_cents, d.price.currency)} over ${weeks(d.price.weeks_min, d.price.weeks_max)}` : ''}.`, 158) };
}
/** The grid context of a variant: stage, use case and place. Null when the place does not exist (a 404). */
export function gridCtx(m: Mods, placeRow: WorldPlace | null = m.place ? placeBySlug(m.place) : null): Ctx | null {
  if (m.place && (!placeRow || !inServiceGrid(placeRow))) return null;
  return { stage: stageBySlug(m.stage), use: useBySlug(m.use), place: placeRow ? placeCtx(placeRow) : null };
}
/** `passing`: the paths of the base pages (the website reads them from seo_sitemap). */
export function seoDoc(d: SeoPage, mods: Mods, passing: string[], services: ServiceRef[] = []): ViewDoc | null {
  const c = gridCtx(mods);
  if (!c) return null;
  const family: Family = d.family, base = seoTitles(d), grid = !!(c.stage || c.use || c.place), C = d.chain.name;
  const path = `${d.path}${modPath(mods)}`;
  const h1 = gridH1(base.h1, c), blocks = pageBlocks(d, c, path);
  const qa = pageQa(d, c), f = d.facts;
  const safe = blocks.map((b) => ({ ...b, paragraphs: b.paragraphs.filter((p) => promises(p).length === 0) })).filter((b) => b.paragraphs.length);
  const pass = grid || family !== 'tr1' ? [] : passing.map((p) => /^\/services\/([a-z0-9-]+)\/([a-z0-9-]+)$/.exec(p)).filter((m): m is RegExpExecArray => !!m).map((m) => ({ service: m[1]!, chain: m[2]! }));
  const compareLinks = compareBases(pass).filter((b) => (b.startsWith('/compare/chains/') && b.endsWith(`/${d.service.slug}`) && b.includes(d.chain.slug)) || (b.startsWith('/compare/services/') && b.endsWith(`/${d.chain.slug}`) && b.includes(d.service.slug)) || b === `/compare/in-house-vs-agency/${d.service.slug}/${d.chain.slug}` || b === `/compare/launchpad-vs-own-launch/${d.chain.slug}`);
  const near = c.place ? nearby(placeBySlug(c.place.slug)!, 16).filter(inServiceGrid).slice(0, 6) : [];
  const links: Array<{ title: string; items: Array<{ href: string; label: string }> }> = [
    ...(compareLinks.length ? [{ title: 'Compare', items: compareLinks.map((b) => ({ href: b, label: b.split('/').slice(2).join(' ').replace(/-vs-/g, ' or ').replace(/-/g, ' ') })) }] : []),
    ...(grid ? [] : [{ title: 'By project stage', items: STAGES.map((x) => ({ href: `${d.path}${modPath({ ...mods, stage: x.slug })}`, label: `${x.name} projects` })) }]),
    ...(grid ? [] : [{ title: 'By kind of project', items: USE_CASES.map((x) => ({ href: `${d.path}${modPath({ ...mods, use: x.slug })}`, label: `For ${x.audience}` })) }]),
    ...(near.length ? [{ title: `Near ${c.place!.say}`, items: near.map((q) => ({ href: `${d.path}${modPath({ ...mods, place: q.slug })}`, label: q.name })) }] : []),
    ...(c.place ? [{ title: `In ${c.place.say}`, items: [{ href: `/in/${c.place.slug}`, label: `TokenRocket services in ${c.place.say}` }] }] : []),
    ...(c.place && regionSources(c.place.iso).length ? [{ title: 'Official pages we read', items: regionSources(c.place.iso) }] : []),
    { title: 'Playbooks', items: playbooksForService(d.service.slug).slice(0, 4).map((p) => ({ href: playbookPath(p.slug), label: p.title })) }
  ];
  const rows: Array<[string, string, string]> = [
    ...(d.chain.token_standard ? [['Token standard', d.chain.token_standard, `${C} documentation`] as [string, string, string]] : []),
    ...(d.chain.vm ? [['Runs on', d.chain.vm, `${C} documentation`] as [string, string, string]] : []),
    ...(f.median_fee_usd ? [['Median transaction fee (7 days)', usd(f.median_fee_usd.value), cite(f.median_fee_usd)] as [string, string, string]] : []),
    ...(f.block_time_s ? [['Block time', seconds(f.block_time_s.value), cite(f.block_time_s)] as [string, string, string]] : []),
    ...(f.tvl_usd ? [['Total value locked', usd(f.tvl_usd.value), cite(f.tvl_usd)] as [string, string, string]] : []),
    ...(f.dex_volume_30d_usd ? [['DEX volume (30 days)', usd(f.dex_volume_30d_usd.value), cite(f.dex_volume_30d_usd)] as [string, string, string]] : []),
    ...(f.top_dexes?.value.length ? [['Main exchanges', list(f.top_dexes.value.map((x) => x.name)), cite(f.top_dexes)] as [string, string, string]] : []),
    ...(d.chain.wallets.length ? [['Wallets', list(d.chain.wallets), `${C} documentation`] as [string, string, string]] : []),
    ...(d.chain.explorers.length ? [['Explorers', list(d.chain.explorers), `${C} documentation`] as [string, string, string]] : []),
    ...(d.chain.delivered_count ? [['Projects we delivered here', String(d.chain.delivered_count), 'TokenRocket records'] as [string, string, string]] : []),
    ...(d.price ? [['Our price', `from ${money(d.price.from_cents, d.price.currency)}`, 'TokenRocket price list'] as [string, string, string], ['Our timeline', weeks(d.price.weeks_min, d.price.weeks_max), 'TokenRocket price list'] as [string, string, string]] : [])
  ];
  const intro = safe.filter((b) => b.id === 'intro').flatMap((b) => b.paragraphs.map((p): Block => ({ t: 'p', text: p })));
  return doc(h1, path, [
    { t: 'badges', items: [{ text: family === 'tr4' ? 'Cost' : 'Service on chain' }] },
    ...intro,
    ...(d.also_searched.length ? [{ t: 'quiet', text: `Also searched as: ${d.also_searched.join(', ')}.` } as Block] : []),
    ...board([factsSection(family === 'tr4' ? `What it costs on ${C}` : `${C} facts for this service`, rows, d.price ? [] : [`Our price for this service on ${C} is set in the proposal. The form asks for a budget range so the proposal fits it.`]), ...safe.filter((b) => b.id !== 'intro' && b.id !== 'next').map(textSection), ...(services.length ? [servicesSection(services)] : [])]),
    { t: 'h2', text: `Request a proposal for ${C}` },
    ...safe.filter((b) => b.id === 'next').map((b): Block => ({ t: 'p', text: b.paragraphs[0]! })),
    ask('Request a proposal', d.service.slug, C),
    ...(c.place ? [attribution(c.place.kind === 'neighbourhood')] : []),
    ...faqBlock(qa.map((q) => ({ q: q.q, a: q.a })), `Questions about ${inSentence(d.service.title)} on ${C}`),
    ...board([...links.map((l, i) => linkSection(`l${i}`, l.title, l.items)), linkSection('related', 'Related pages', [...(grid ? [{ href: d.path, label: `${base.h1}: network figures and all stages` }] : []), { href: `/services/${d.service.slug}`, label: `${d.service.title}: the full service` }, ...d.related.map((r) => ({ href: r.path, label: r.label })), { href: '/services', label: 'All TokenRocket services' }])])
  ]);
}

// ---- the coin grid ------------------------------------------------------------------------------------------------------
export interface CoinCtx { services: Array<{ slug: string; title: string }>; passing: string[]; chainOptions: string[]; prices?: Array<{ slug: string; from: string }> }
export function coinDoc(slug: string, rest: string[], x: CoinCtx): ViewDoc | null {
  const coin = coinBySlug(slug), m = parseCrypto(rest);
  if (!coin || !m) return null;
  const row = m.place ? placeBySlug(m.place) : null;
  if (m.place && (!row || !inCoinGrid(row))) return null;
  const reason = reasonBySlug(m.reason), feature = featureBySlug(m.feature), place = row ? placeCtx(row) : null;
  const t = cryptoText(coin, reason, feature, place), blocks = safeBlocks(t.blocks), mm = { reason, feature };
  const svc = reason ? x.services.find((v) => v.slug === reason.service) : null;
  const passing = new Set(x.passing);
  const links = t.chainLinks.filter((l) => svc && passing.has(`/services/${svc.slug}/${l.chain}`));
  const h1 = cryptoH1(coin, mm, place), path = cryptoPath(coin.slug, m);
  const chainOption = links[0] ? x.chainOptions.find((c) => c.toLowerCase().replace(/\s+/g, '-') === links[0]!.chain || c === links[0]!.network) : undefined;
  const around = place ? nearby(row!, 16) : [];
  const near = around.filter((q) => inCoinGrid(q)).slice(0, 6), alsoNear = around.filter((q) => !inCoinGrid(q)).slice(0, 8);
  const intro = blocks.filter((b) => b.id === 'intro').flatMap((b) => b.paragraphs.map((p): Block => ({ t: 'p', text: p })));
  const deep = reason ? [playbookForReason(reason.slug)!, ...playbooksForService(reason.service)] : PLAYBOOKS.filter((p) => p.coins.includes(coin.slug)).concat(PLAYBOOKS.slice(0, 4));
  const guides = [...new Map(deep.map((p) => [p.slug, { href: playbookPath(p.slug), label: p.title }])).values()].slice(0, 4);
  return doc(h1, path, [
    { t: 'badges', items: [{ text: reason ? 'Crypto marketing' : 'Coin' }] },
    ...intro,
    ...board([factsSection(`${coin.name} in the open token lists`, coinRows(coin), ['Source: the open token lists (CoinGecko ids). We show no price, rank or market figure.']), ...contractSection(coin.name, coin.slug), ...blocks.filter((b) => b.id !== 'intro' && b.id !== 'next').map(textSection), ...(x.services.length ? [servicesSection(x.services)] : [])]),
    { t: 'h2', text: 'Request a proposal' },
    ...(x.prices ?? []).filter((p) => p.slug === svc?.slug).map((p): Block => ({ t: 'kv', rows: [['Packages start from', p.from]] })),
    ...blocks.filter((b) => b.id === 'next').map((b): Block => ({ t: 'p', text: b.paragraphs[0]! })),
    ask('Request a proposal', svc?.slug, chainOption),
    ...faqBlock(t.faq.map((q) => ({ q: q.q, a: q.a })), `Questions about ${coin.name}`),
    ...board([
      ...(!reason ? [linkSection('reasons', 'Why teams come to us', REASONS.map((r) => ({ href: cryptoPath(coin.slug, { reason: r.slug, feature: null, place: m.place }), label: r.title })))] : []),
      ...(reason && !feature ? [linkSection('features', 'What the work includes', FEATURES.map((f) => ({ href: cryptoPath(coin.slug, { reason: reason.slug, feature: f.slug, place: m.place }), label: f.title })))] : []),
      ...(reason ? [linkSection('related', 'Related pages', [{ href: cryptoPath(coin.slug, { reason: null, feature: null, place: null }), label: `All TokenRocket work for ${coin.name}` }, ...(svc ? [{ href: `/services/${svc.slug}`, label: `${svc.title}: the full service` }] : []), ...links.map((l) => ({ href: `/services/${svc!.slug}/${l.chain}`, label: `${svc!.title} on ${l.network}` })), ...REASONS.filter((r) => r.service === reason.service && r.slug !== reason.slug).slice(0, 4).map((r) => ({ href: cryptoPath(coin.slug, { reason: r.slug, feature: null, place: m.place }), label: r.title }))])] : []),
      linkSection('playbooks', 'Playbooks for this work', guides),
      ...(place && regionSources(place.iso).length ? [linkSection('official', 'Official pages we read', regionSources(place.iso))] : []),
      ...(alsoNear.length ? [factsSection(`Also close to ${place!.say}`, [['Other places nearby', alsoNear.map((q) => q.name).join(', '), 'GeoNames']], ['These places have no page of their own; their names are here so the page holds what we know of the area.'])] : []),
      ...(near.length ? [linkSection('near', `Near ${place!.say}`, near.map((q) => ({ href: cryptoPath(coin.slug, { ...m, place: q.slug }), label: q.name })), 'globe')] : [])
    ]),
    ...(place ? [attribution(place.kind === 'neighbourhood')] : []),
    { t: 'quiet', text: `${coin.name} is named here only to describe the project we plan for. Nothing on this page is investment advice.` }
  ]);
}

// ---- comparisons ---------------------------------------------------------------------------------------------------------
/** What a comparison page needs read from the database: both sides, as the website's `build` reads them. */
export function compareNeeds(slug: string[]): { service: string; chain: string }[] | null {
  const c = parseCompare(slug);
  if (!c) return null;
  if (c.kind === 'chains') return [{ service: c.service!, chain: c.a }, { service: c.service!, chain: c.b! }];
  if (c.kind === 'services') return [{ service: c.a, chain: c.chain! }, { service: c.b!, chain: c.chain! }];
  return [{ service: c.service!, chain: c.chain! }];
}
export function compareDoc(slug: string[], sides: Array<SeoPage | null>, services: ServiceRef[] = []): ViewDoc | null {
  const c = parseCompare(slug);
  if (!c) return null;
  const m = parseMods(c.rest, { stages: false });
  if (!m) return null;
  const row = m.place ? placeBySlug(m.place) : null;
  if (m.place && (!row || !inServiceGrid(row))) return null;
  const place = row ? placeCtx(row) : null, use = useBySlug(m.use);
  const [a, b] = [sides[0] ?? null, sides[1] ?? null];
  if (!a || (c.b && !b)) return null;
  const text = compareText(c.kind, a, b, { stage: null, use, place });
  const path = `${c.base}${modPath(m)}`, stem = c.base;
  const safe = text.blocks.map((x) => ({ ...x, paragraphs: x.paragraphs.filter((p) => unsafe([{ ...x, paragraphs: [p] }], []).length === 0) }));
  const near = place ? nearby(placeBySlug(place.slug)!, 16).filter(inServiceGrid).slice(0, 6) : [];
  return doc(text.h1, path, [
    { t: 'badges', items: [{ text: 'Compare' }] },
    ...safe.filter((x) => x.id === 'intro').flatMap((x) => x.paragraphs.map((p): Block => ({ t: 'p', text: p }))),
    ...board([
      ...[0, 1].map((n) => ({ id: `side-${n}`, heading: text.head[n]!, paras: [], table: { head: ['Item', text.head[n]!], rows: text.rows.map((r) => [r[0]!, r[n + 1]!]) } })),
      ...safe.filter((x) => x.id !== 'intro').map(textSection),
      ...(use ? [{ id: 'use', heading: `For ${use.audience}`, paras: [use.fit] }] : []),
      ...(place ? [textSection(comparePlace(place, path))] : []),
      ...(services.length ? [servicesSection(services)] : [])
    ]),
    ...faqBlock(text.faq.map((q) => ({ q: q.q, a: q.a })), 'Questions'),
    ...board([linkSection('related', 'Related', [
      ...[a, ...(b ? [b] : [])].map((p) => ({ href: p.path, label: `${p.service.title} on ${p.chain.name}` })),
      ...(!use ? USE_CASES.map((u) => ({ href: `${stem}${modPath({ stage: null, use: u.slug, place: m.place })}`, label: `For ${u.audience}` })) : []),
      ...near.map((q) => ({ href: `${stem}${modPath({ stage: null, use: m.use, place: q.slug })}`, label: q.name }))])]),
    ...(place ? [attribution(false)] : [])
  ]);
}
export { NO_MODS };
/** The front page of the comparisons, from the same words as the website. */
export const compareIndexDoc = (services: ServiceRef[], passing: string[]): ViewDoc => doc(COMPARE_H1, '/compare', [
  { t: 'badges', items: [{ text: 'Compare' }] }, { t: 'p', text: COMPARE_LEAD },
  ...board([...compareKinds(passing).map((k) => ({ id: k.id, heading: k.heading, paras: k.paragraphs, links: k.links })), servicesSection(services)]),
  ...faqBlock(COMPARE_FAQ, 'Questions'), ask('Start a project', undefined)
]);
