import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkRedirects, retiredPath } from '@almash/kit/src/seo/removed-pages.ts';
import { coinBySlug, parseCrypto } from './crypto.ts';
import { fileResponse, indexTotal } from '@almash/kit/src/seo/page-files.ts';
import { compareBases, parseCompare, parseMods } from './grid.ts';
import { CORE_CITY_POPULATION, inCoinGrid, inServiceGrid, placeBySlug, placeTwin, servedPlaces, worldRows } from './places.ts';
import { gridParts } from './parts.ts';
import { coinMoved, retiredServiceSlug, retiredSlug } from './retired.ts';

// REQ-024 / platform REQ-101: a place the coin grid cut answers one permanent redirect to its nearest served place, never a chain.
const rows = worldRows();
const served = (s: string) => rows.some((r) => r.slug === s && inCoinGrid(r));

test('a foreign city goes to its country and a small Canadian place goes to its province', () => {
  assert.equal(retiredSlug('france-new-aquitaine-blaye'), 'france');
  const cut = rows.find((r) => r.country === 'CA' && r.feature === 'neighbourhood' && !inCoinGrid(r))!;
  assert.ok(served(retiredSlug(cut.slug)!));
});

test('served and unknown slugs are untouched and no redirect is a chain', () => {
  for (const s of ['canada', 'canada-ontario', 'canada-ontario-toronto', 'france', 'not-a-place-at-all']) assert.equal(retiredSlug(s), null, s);
  const map: Record<string, string> = {};
  for (const r of rows.filter((x) => !inCoinGrid(x)).slice(0, 3000)) { const p = `/crypto/bitcoin/in/${r.slug}`; const to = retiredPath(p, retiredSlug); if (to) map[p] = to; }
  assert.ok(Object.keys(map).length > 1000);
  const ok = new Set(rows.filter((x) => inCoinGrid(x)).map((x) => x.slug));
  assert.deepEqual(checkRedirects(map, (t) => ok.has(t.split('/').pop()!)), []);
});

test('the service pages serve the big cities and the coin places, and send the rest one step on', () => {
  const ok = new Set(rows.filter(inServiceGrid).map((x) => x.slug)), map: Record<string, string> = {};
  assert.ok(rows.filter((r) => r.feature === 'city' && (r.population ?? 0) >= CORE_CITY_POPULATION && !placeTwin(r.slug)).every((r) => ok.has(r.slug)));
  for (const r of rows.filter((x) => !ok.has(x.slug)).slice(0, 3000)) for (const base of ['/services/community-growth/solana/stage/live', '/compare/chains/base-vs-solana/community-growth']) { const p = `${base}/in/${r.slug}`; const to = retiredPath(p, retiredServiceSlug); if (to) map[p] = to; }
  assert.ok(Object.keys(map).length > 1000);
  assert.deepEqual(checkRedirects(map, (t) => ok.has(t.split('/').pop()!)), []);
});

test('a coin address that moved goes straight to the page that is served', () => {
  assert.equal(coinMoved('bitcoin', ['in', 'canada']), null); assert.equal(coinMoved('no-such-coin', []), null); assert.equal(coinMoved('bitcoin', ['nope']), null);
  assert.equal(coinMoved('bitcoin', ['launch-a-token', 'in', 'france-new-aquitaine-blaye']), '/crypto/bitcoin/launch-a-token/in/france');
});

// platform REQ-134: every page that answers is in one sitemap file, and every address in a file is a page
test('the sitemap files name every page once, each address answers, and the whole site stays under 5 billion', async () => {
  const services = ['token-launch-strategy', 'community-growth', 'kol-influencer-distribution', 'zealy-galxe-campaigns', 'crypto-marketing-campaigns', 'post-launch-retention'], chains = ['arbitrum', 'avalanche', 'base', 'bnb-chain', 'ethereum', 'polygon', 'solana', 'sui', 'ton'];
  const pages = services.flatMap((service) => chains.map((chain) => ({ service, chain }))), compares = compareBases(pages);
  const parts = gridParts({ services: pages.map((p) => `/services/${p.service}/${p.chain}`), costs: pages.map((p) => `/cost/${p.service}/${p.chain}`), compares });
  const answers = (u: string): boolean => {
    const [k, a, b, ...rest] = u.slice(1).split('/'); let place: string | null, ok: boolean, grid = inServiceGrid;
    if (k === 'in') { place = a!; ok = !b; grid = () => true; } else if (k === 'crypto') { const m = parseCrypto([b, ...rest].filter((x): x is string => !!x)); ok = !!m && !!coinBySlug(a!); place = m?.place ?? null; grid = inCoinGrid; }
    else { const c = k === 'compare' ? parseCompare([a!, b!, ...rest]) : null, m = parseMods(c ? c.rest : rest, { stages: !c }); ok = !!m && (k !== 'compare' || !!c); place = m?.place ?? null; }
    const row = place ? placeBySlug(place) : null; return ok && (!place || (!!row && !placeTwin(place) && grid(row)));
  };
  let total = 0;
  for (const p of parts) {
    total += p.count; const seen = new Set<string>(), step = Math.max(1, Math.floor(p.count / 997));
    for (let i = 0; i < p.count; i += step) { const u = p.url(i)!; assert.ok(answers(u), `${p.name}: ${u}`); assert.ok(!seen.has(u), u); seen.add(u); }
    const last = await fileResponse('https://example.test', parts, `${p.name}-${Math.ceil(p.count / 50_000)}.xml`); assert.equal(last.status, 200, p.name); assert.ok((await last.text()).includes(`<loc>https://example.test${p.url(p.count - 1)}</loc>`), p.name);
  }
  assert.equal(parts.find((p) => p.name === 'places')!.count, servedPlaces().length);
  assert.ok(total > 4e9 && total < 5e9, String(total)); // nine chains, every page of every family
  assert.equal(indexTotal(parts), 2);
  assert.equal(gridParts({ services: [], costs: [], compares: [] }).map((p) => p.name).join(), 'coins,places,coins-near'); // no chain is switched on
});
