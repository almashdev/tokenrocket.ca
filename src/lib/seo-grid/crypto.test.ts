import { test } from 'node:test';
import assert from 'node:assert/strict';
import { negativeHits } from '@almash/kit/src/seo/copy-lint.ts';
import { similarity, wordCount, promises } from '../../features/seo-pages/text.ts';
import { FEATURES, PER_COIN, REASONS, coinBySlug, coinCount, cryptoAddressable, cryptoDescription, cryptoH1, cryptoPath, cryptoText, cryptoTitle, indexableCoins, parseCrypto, safeBlocks, sitemapAt, sitemapFiles, sitemapTotal } from './crypto.ts';
import { corePlaces, placeBySlug, placeCount, coinGridPlaceCount, placeCtx } from './places.ts';

const SAMPLE = ['bitcoin', 'ethereum', 'uniswap', 'chainlink', ...indexableCoins().filter((_, i) => i % 400 === 0).map((c) => c.slug)];
const PLACES = [null, 'canada', 'canada-ontario-toronto', 'canada-ontario'];
test('reasons, features and the keyword "in" never share a slug, and every reason maps to a service', () => {
  const all = [...REASONS.map((r) => r.slug), ...FEATURES.map((f) => f.slug), 'in'];
  assert.equal(new Set(all).size, all.length);
  const services = ['token-launch-strategy', 'community-growth', 'kol-influencer-distribution', 'zealy-galxe-campaigns', 'crypto-marketing-campaigns', 'post-launch-retention'];
  for (const r of REASONS) { assert.ok(services.includes(r.service), r.slug); assert.equal(r.steps.length, 3); }
});
test('the grammar reads reason, feature and place in order and refuses the rest', () => {
  assert.deepEqual(parseCrypto([]), { reason: null, feature: null, place: null });
  assert.deepEqual(parseCrypto(['launch-a-token', 'no-promises', 'in', 'canada']), { reason: 'launch-a-token', feature: 'no-promises', place: 'canada' });
  assert.deepEqual(parseCrypto(['in', 'canada']), { reason: null, feature: null, place: 'canada' });
  for (const bad of [['no-promises'], ['launch-a-token', 'nope'], ['launch-a-token', 'in'], ['in'], ['launch-a-token', 'no-promises', 'launch-a-token'], ['x']]) assert.equal(parseCrypto(bad), null, bad.join('/'));
  assert.equal(cryptoPath('bitcoin', { reason: 'launch-a-token', feature: 'no-promises', place: 'canada' }), '/crypto/bitcoin/launch-a-token/no-promises/in/canada');
});
test('the coin list is large, clean, and counts are arithmetic', () => {
  assert.ok(coinCount() > 9000 && indexableCoins().length > 9000);
  assert.ok(coinBySlug('bitcoin') && coinBySlug('ethereum') && !coinBySlug('../x'));
  assert.equal(PER_COIN, 1 + REASONS.length * (1 + FEATURES.length));
  assert.equal(sitemapTotal(), indexableCoins().length * PER_COIN);
  assert.equal(cryptoAddressable(2, 10), 2 * PER_COIN * 11);
  const seen = new Set<string>(); for (let k = 0; k < PER_COIN * 3; k++) { const u = sitemapAt(k); assert.ok(!seen.has(u), u); seen.add(u); assert.ok(parseCrypto(u.split('/').slice(3)), u); }
  assert.ok(sitemapFiles() >= 28 && sitemapAt(sitemapTotal() - 1).startsWith('/crypto/'));
  const addressable = cryptoAddressable(coinCount(), coinGridPlaceCount());
  assert.ok(addressable > 10e9 && addressable < 50e9, String(addressable));
  for (const c of indexableCoins()) assert.deepEqual(promises(`${c.name} ${c.symbol}`), []);
});
test('every page of the sample: words enough, no unfilled slot, no promise, no filler, unique titles within 46 characters', () => {
  const titles = new Map<string, string>(); let n = 0;
  for (const slug of SAMPLE) {
    const c = coinBySlug(slug)!;
    for (const r of [null, ...REASONS.filter((_, i) => i % 3 === 0)]) for (const f of r ? [null, ...FEATURES] : [null]) for (const pl of PLACES) {
      const place = pl ? placeCtx(placeBySlug(pl)!) : null, t = cryptoText(c, r, f, place), blocks = safeBlocks(t.blocks), key = cryptoPath(c.slug, { reason: r?.slug ?? null, feature: f?.slug ?? null, place: pl });
      const all = [...blocks.flatMap((b) => [b.heading, ...b.paragraphs]), ...t.faq.flatMap((q) => [q.q, q.a])].join(' ');
      assert.ok(!/undefined|null|NaN|\{\w+\}|\[object| {2}/.test(all), key); assert.ok(!new RegExp('[\\u2014\\u2013]').test(all + cryptoH1(c, { reason: r, feature: f }, place)));
      assert.deepEqual(promises(all), [], key); assert.deepEqual(negativeHits(all).map((h) => h.phrase), [], key);
      assert.equal(safeBlocks(t.blocks).length, t.blocks.length, key);
      assert.ok(wordCount(blocks) >= 120, `${key} ${wordCount(blocks)}`);
      const title = cryptoTitle(c, { reason: r, feature: f }, place), d = cryptoDescription(c, { reason: r, feature: f }, place);
      assert.ok(title.length >= 20 && title.length <= 46, `${title} (${title.length})`); assert.ok(d.length >= 70 && d.length <= 160, `${d.length} ${key}`);
      assert.ok(!titles.has(title) || titles.get(title) === key, `${title} twice: ${key} and ${titles.get(title)}`); titles.set(title, key); n++;
    }
  }
  assert.ok(n > 1000);
});
test('two pages of one coin share little text, and a coin with no network says so and names none', () => {
  const c = coinBySlug('uniswap')!;
  const f = (r: (typeof REASONS)[number] | null) => safeBlocks(cryptoText(c, r, null, null).blocks).flatMap((b) => b.paragraphs).join(' ');
  assert.ok(similarity(f(REASONS[0]!), f(REASONS[5]!)) < 0.5);
  const none = indexableCoins().find((x) => x.networks.length === 0)!;
  assert.ok(/not name|names? no network|leave it out/.test(cryptoText(none, null, null, null).blocks[0]!.paragraphs.join(' ')));
});
test('a place page gives the place section and says the rules review is coming soon', () => {
  const t = cryptoText(coinBySlug('bitcoin')!, REASONS[0]!, FEATURES[0]!, placeCtx(placeBySlug('canada')!));
  const text = t.blocks.map((b) => b.paragraphs.join(' ')).join(' ');
  assert.ok(/coming soon/.test(text) && t.blocks.some((b) => b.id === 'feature') && corePlaces().length > 600);
});
