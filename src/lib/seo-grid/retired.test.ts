import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkRedirects, retiredPath } from '@almash/kit/src/seo/removed-pages.ts';
import { inCoinGrid, worldRows } from './places.ts';
import { retiredSlug } from './retired.ts';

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
