import { test } from 'node:test';
import { placeRules, regionSources } from './rules.ts';
import { placeCensus } from './census.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { negativeHits } from '@almash/kit/src/seo/copy-lint.ts';
import { fixtureFacts } from '../../integrations/chain-feed/fake.ts';
import { pageText, promises, similarity, wordCount } from '../../features/seo-pages/text.ts';
import type { Family, SeoPage } from '../../features/seo-pages/types.ts';
import { STAGES, USE_CASES } from './dims.ts';
import { addressable, compareBases, familyFiles, familyTotal, familyUrl, modPath, parseCompare, parseMods, perBase, variantAt } from './grid.ts';
import { corePlaces, childrenOf, isCore, nearby, placeBySlug, placeCount, placeCtx } from './places.ts';
import { compareText, gridBlocks, gridFaq, gridH1, hubTitle, pageBlocks, unsafe, variantTitle, type Ctx } from './text.ts';

const site = readFileSync(new URL('../../../db/migrations/0007_site.sql', import.meta.url), 'utf8');
const seo = readFileSync(new URL('../../../db/migrations/0016_seo_pages.sql', import.meta.url), 'utf8');
const SERVICES = [...site.matchAll(/^\('([a-z-]+)', '([^']+)', '([^']+)', '([^']+)', '[a-z-]+', \d,\n[^\n]+\n[^\n]+\n '(\[[^\n]+\])',$/gm)].map((m) => ({ slug: m[1]!, title: m[2]!, summary: m[3]!, outcome: m[4]!, includes: JSON.parse(m[5]!) as string[], steps: [] }));
const CHAINS = [...seo.matchAll(/^\s+\('([a-z-]+)', '([^']+)', '([^']+)', '([^']+)', '\{([^}]+)\}', '\{([^}]+)\}', \d\)/gm)].map((m) => ({ slug: m[1]!, name: m[2]!, vm: m[3]!, token_standard: m[4]!, explorers: m[5]!.split(','), wallets: m[6]!.split(','), delivered_count: null }));
function page(family: Family, service: (typeof SERVICES)[number], chain: (typeof CHAINS)[number]): SeoPage {
  let h = 0; for (const c of service.slug) h += c.charCodeAt(0);
  return { family, path: family === 'tr1' ? `/services/${service.slug}/${chain.slug}` : `/cost/${service.slug}/${chain.slug}`, lastmod: null, score: { facts: 11, fresh: true, priced: true, indexable: true, reasons: [] }, service, chain,
    facts: fixtureFacts(chain.slug, '2026-11-13').facts as SeoPage['facts'], price: { from_cents: (8000 + (h % 40) * 500) * 100, currency: 'USD', weeks_min: 3, weeks_max: 8, updated_at: '2026-11-13T00:00:00Z' }, also_searched: [], related: [] };
}
const ctxOf = (stage: number | null, use: number | null, place: string | null): Ctx => ({ stage: stage === null ? null : STAGES[stage]!, use: use === null ? null : USE_CASES[use]!, place: place ? placeCtx(placeBySlug(place)!) : null });
const PLACES = ['canada', 'canada-ontario-toronto', 'canada-ontario', 'canada-alberta-abbottsfield', 'japan'];

test('the grammar reads each modifier once, in order, and refuses the rest', () => {
  assert.deepEqual(parseMods([]), { stage: null, use: null, place: null });
  assert.deepEqual(parseMods(['stage', 'live', 'for', 'defi', 'in', 'canada']), { stage: 'live', use: 'defi', place: 'canada' });
  for (const bad of [['for', 'defi', 'stage', 'live'], ['in', 'canada', 'for', 'defi'], ['stage', 'nope'], ['for'], ['in'], ['stage', 'live', 'stage', 'live'], ['x']]) assert.equal(parseMods(bad), null, bad.join('/'));
  assert.equal(parseMods(['stage', 'live'], { stages: false }), null);
  assert.equal(modPath({ stage: 'live', use: null, place: 'canada' }), '/stage/live/in/canada');
});
test('comparison addresses: four kinds, pairs in one order only', () => {
  assert.equal(parseCompare(['chains', 'ethereum-vs-solana', 'token-launch-strategy'])?.kind, 'chains');
  assert.equal(parseCompare(['chains', 'solana-vs-ethereum', 'token-launch-strategy']), null);
  assert.equal(parseCompare(['services', 'a-service-vs-b-service', 'solana'])?.chain, 'solana');
  assert.equal(parseCompare(['in-house-vs-agency', 'community-growth', 'base'])?.service, 'community-growth');
  assert.deepEqual(parseCompare(['launchpad-vs-own-launch', 'base', 'for', 'defi'])?.rest, ['for', 'defi']);
  assert.equal(parseCompare(['nope', 'x']), null);
  const bases = compareBases([{ service: 's1', chain: 'a' }, { service: 's1', chain: 'b' }, { service: 's2', chain: 'a' }]);
  assert.deepEqual(bases, ['/compare/chains/a-vs-b/s1', '/compare/services/s1-vs-s2/a', '/compare/in-house-vs-agency/s1/a', '/compare/in-house-vs-agency/s2/a', '/compare/in-house-vs-agency/s1/b']);
});
test('every indexed address of a family is unique, parses back, and the count is arithmetic', () => {
  const places = PLACES.slice(0, 3);
  for (const stages of [true, false]) {
    const f = { name: 't', bases: ['/services/a/b', '/services/c/d'], stages }; const total = familyTotal(f, places.length);
    assert.equal(total, 2 * perBase(places.length, stages)); const seen = new Set<string>();
    for (let i = 0; i < total; i++) { const u = familyUrl(f, i, places); assert.ok(!seen.has(u), u); seen.add(u); const rest = u.split('/').slice(4); assert.ok(parseMods(rest, { stages }), u); assert.ok(u !== '/services/a/b'); }
    assert.equal(seen.size, total); assert.equal(familyFiles(f, places.length), 1);
  }
  assert.equal(variantAt(0, [], true), '/for/defi');
  assert.equal(addressable({ tr: 2, compare: 1, places: 10 }), 2 * 24 * 11 + 1 * 6 * 11);
});
test('places: the core is countries, million-person cities and Canadian neighbourhoods with a census population, all else is served but not indexed', () => {
  assert.ok(placeCount() > 200_000);
  assert.ok(isCore('canada') && isCore('canada-ontario-toronto'));
  assert.ok(!isCore('canada-ontario') && isCore('canada-alberta-abbottsfield') && !isCore('canada-alberta-alberta-park-industrial') && placeBySlug('canada-alberta-alberta-park-industrial') && !isCore('australia-new-south-wales-enmore-11978235') && placeBySlug('australia-new-south-wales-enmore-11978235'));
  assert.equal(corePlaces().filter((p) => p.feature === 'neighbourhood').length, 1475);
  assert.equal(placeBySlug('atlantis'), null); assert.equal(placeBySlug('../etc/passwd'), null);
  assert.ok(corePlaces().length > 600 && corePlaces().every((p) => p.population !== null));
  const t = placeBySlug('canada-ontario-toronto')!; assert.ok(nearby(t, 6).length > 0); assert.ok(childrenOf(placeBySlug('canada')!, 30).length > 0);
  assert.equal(placeCtx(t).label, 'Toronto, Ontario'); assert.equal(placeCtx(placeBySlug('canada')!).label, 'Canada');
});
test('variant pages: enough words, no unfilled slot, no promise, no filler, no long dash, every title within 58 characters and unique', () => {
  const titles = new Map<string, string>(); let n = 0;
  for (const s of SERVICES) for (const ch of CHAINS.slice(0, 3)) for (const fam of ['tr1', 'tr4'] as Family[]) {
    const d = page(fam, s, ch); const base = pageText(d); const baseWords = wordCount(base);
    for (const stage of [null, 0, 1, 2]) for (const use of [null, 0, 1, 2, 3, 4]) for (const pl of [null, ...PLACES.slice(0, 2)]) {
      if (stage === null && use === null && pl === null) continue;
      const c = ctxOf(stage, use, pl); const extra = gridBlocks(d, c); const faq = gridFaq(d, c); const all = [...extra.flatMap((b) => [b.heading, ...b.paragraphs]), ...faq.flatMap((q) => [q.q, q.a])].join(' ');
      assert.ok(!/undefined|null|NaN|\{\w+\}|\[object|\$\s| {2}/.test(all), all.slice(0, 200)); assert.ok(!new RegExp('[\\u2014\\u2013]').test(all));
      assert.deepEqual(unsafe(extra, faq), []); assert.deepEqual(negativeHits(all).map((h) => h.phrase), [], d.path);
      assert.ok(wordCount(extra) >= 40 && baseWords + wordCount(extra) >= 300, `${d.path} ${stage} ${use} ${pl}`);
      const t = variantTitle({ service: s.title, chain: ch.name, cost: fam === 'tr4' }, c), key = `${d.path}${modPath({ stage: stage === null ? null : STAGES[stage]!.slug, use: use === null ? null : USE_CASES[use]!.slug, place: pl })}`;
      assert.ok(t.length >= 20 && t.length <= 58, t); assert.ok(!titles.has(t) || titles.get(t) === key, `${t} twice`); titles.set(t, key);
      assert.ok(gridH1('X', c).length > 0); n++;
    }
  }
  assert.ok(n > 1000);
});
test('two variants of one page share little text', () => {
  const d = page('tr1', SERVICES[0]!, CHAINS[0]!); const a = gridBlocks(d, ctxOf(0, 0, 'canada')), b = gridBlocks(d, ctxOf(1, 1, 'japan'));
  const f = (x: typeof a) => x.flatMap((bl) => bl.paragraphs).join(' ');
  assert.ok(similarity(f(a), f(b)) < 0.5, String(similarity(f(a), f(b))));
});
test('a place with no population gets no population sentence and keeps its rules paragraph', () => {
  const d = page('tr1', SERVICES[0]!, CHAINS[0]!); const c = ctxOf(null, null, 'canada-ontario'); const t = gridBlocks(d, c).flatMap((b) => b.paragraphs).join(' ');
  assert.ok(!/population/i.test(t) && /not legal advice/.test(t));
});
test('comparison pages: all four kinds have text, a table and no promise', () => {
  const a = page('tr1', SERVICES[0]!, CHAINS[0]!), b = page('tr1', SERVICES[0]!, CHAINS[1]!), b2 = page('tr1', SERVICES[1]!, CHAINS[0]!);
  for (const [kind, x, y] of [['chains', a, b], ['services', a, b2], ['in-house-vs-agency', a, null], ['launchpad-vs-own-launch', a, null]] as const) for (const c of [ctxOf(null, null, null), ctxOf(null, 1, 'canada')]) {
    const r = compareText(kind, x, y, c); const t = [...r.blocks.flatMap((bl) => bl.paragraphs), ...r.faq.map((q) => q.a), ...r.rows.flat()].join(' ');
    assert.ok(r.rows.length >= 3 && r.blocks.length >= 2 && r.title.length >= 20 && r.title.length <= 58, `${kind} ${r.title}`);
    assert.deepEqual(unsafe(r.blocks, r.faq), [], kind); assert.deepEqual(promises(t), []); assert.deepEqual(negativeHits(t).map((h) => h.phrase), [], kind); assert.ok(!/undefined|null|NaN/.test(t), kind);
    assert.ok(!new RegExp('[\\u2014\\u2013]').test(t + r.h1 + r.description));
  }
});
test('place hub titles fit 46 characters, and two places of one name get different titles', () => {
  const all = corePlaces().map((p) => placeCtx(p)); const seen = new Map<string, string>();
  for (const ctx of ['canada', 'canada-ontario-toronto', 'hong-kong', 'hong-kong-hong-kong', 'china-anhui-suzhou', 'china-jiangsu-suzhou', 'democratic-republic-of-the-congo', 'bonaire-saint-eustatius-and-saba'].map((s) => placeCtx(placeBySlug(s)!))) {
    const t = hubTitle(ctx); assert.ok(t.length >= 8 && t.length <= 46, t); assert.ok(!seen.has(t), `${t} twice`); seen.set(t, ctx.slug);
  }
  const dup = new Map<string, string>(); for (const c of all) { const t = hubTitle(c); assert.ok(t.length <= 46, t); assert.ok(!dup.has(t), `${t}: ${dup.get(t)} and ${c.slug}`); dup.set(t, c.slug); }
  assert.ok(all.length > 600);
});
test('local rules: stated only for the four regions we read, always with a publisher and a day; coming soon elsewhere', () => {
  for (const iso of ['GB', 'DE', 'FR', 'CA', 'US']) for (const k of ['a', 'b', 'c', 'd', 'e']) {
    const r = placeRules(iso, 'X', k); assert.ok(r.reviewed && /not legal advice/.test(r.paragraph) && /read .* on December \d+, 2026/i.test(r.paragraph), r.paragraph); assert.deepEqual(promises(r.paragraph), []);
    assert.ok(regionSources(iso).length >= 3);
  }
  for (const iso of ['JP', 'CH', 'SG', 'AE', 'PR']) { const r = placeRules(iso, 'X', 'a'); assert.ok(!r.reviewed && /coming soon/.test(r.paragraph)); assert.deepEqual(regionSources(iso), []); }
});
test('a Canadian place carries its census figures, and a place with no row carries none', () => {
  const t = placeCensus('canada-ontario-toronto', 'Toronto', 'k')!; assert.ok(t.stats.some(([k, v]) => k.startsWith('Median age') && v === '39.2') && /mostly another language/.test(t.paragraph));
  assert.ok(/needs French/.test(placeCensus('canada-quebec-montreal', 'Montreal', 'k')!.paragraph)); assert.equal(placeCensus('japan', 'Japan', 'k'), null);
});
test('a variant page repeats little of its sibling', () => {
  const d = page('tr1', SERVICES[0]!, CHAINS[0]!), text = (pl: string) => { const c = ctxOf(null, null, pl); return pageBlocks(d, c, `${d.path}/in/${pl}`).flatMap((b) => b.paragraphs).join(' '); };
  assert.ok(similarity(text('canada-ontario-toronto'), text('japan')) < 0.5, String(similarity(text('canada-ontario-toronto'), text('japan'))));
});
