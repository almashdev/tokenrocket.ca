import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkRedirects, retiredPath } from '@almash/kit/src/seo/removed-pages.ts';
import { cryptoAddressable, coinCount } from './crypto.ts';
import { addressable } from './grid.ts';
import { coinGridPlaceCount, inCoinGrid, inServiceGrid, isCore, serviceGridPlaceCount, worldRows } from './places.ts';
import { retiredServiceSlug, retiredSlug } from './retired.ts';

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

test('the service pages serve the core and the coin places, send the rest one step on, and the whole site stays under 5 billion', () => {
  const ok = new Set(rows.filter(inServiceGrid).map((x) => x.slug)), map: Record<string, string> = {};
  assert.ok(rows.filter((r) => isCore(r.slug)).every((r) => ok.has(r.slug)));
  for (const r of rows.filter((x) => !ok.has(x.slug)).slice(0, 3000)) for (const base of ['/services/community-growth/solana/stage/live', '/compare/chains/base-vs-solana/community-growth']) { const p = `${base}/in/${r.slug}`; const to = retiredPath(p, retiredServiceSlug); if (to) map[p] = to; }
  assert.ok(Object.keys(map).length > 1000);
  assert.deepEqual(checkRedirects(map, (t) => ok.has(t.split('/').pop()!)), []);
  const total = cryptoAddressable(coinCount(), coinGridPlaceCount()) + addressable({ tr: 108, compare: 414, places: serviceGridPlaceCount() }) + rows.length;
  assert.ok(total > 4e9 && total < 5e9, String(total)); // nine chains, every page of every family
});
