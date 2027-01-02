import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { negativeHits } from '@almash/kit/src/seo/copy-lint.ts';
import { similarity, wordCount, promises } from '../../features/seo-pages/text.ts';
import { FEATURES, PER_COIN, coinsByReach, REASONS, coinBySlug, coinCount, cryptoAddressable, cryptoDescription, cryptoH1, cryptoPath, cryptoText, cryptoTitle, allCoins, parseCrypto, safeBlocks, coinPageAt, coinTwin, LETTERS, coinFacts, coinsByLetter, findCoins, groupCoins, letterFacts } from './crypto.ts';
import { ADDED, contractRows, withAdded } from './coins-added.ts';
import { coinGridPlaces, placeBySlug, placeCtx } from './places.ts';

const SAMPLE = ['bitcoin', 'ethereum', 'uniswap', 'chainlink', 'arbitrum', 'pepe', 'layerzero', ...allCoins().filter((_, i) => i % 400 === 0).map((c) => c.slug)];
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
  assert.ok(coinCount() > 9000 && allCoins().length > 9000);
  assert.ok(coinBySlug('bitcoin') && coinBySlug('ethereum') && !coinBySlug('../x'));
  assert.equal(PER_COIN, 1 + REASONS.length * (1 + FEATURES.length));
  assert.equal(cryptoAddressable(2, 10), 2 * PER_COIN * 11);
  const seen = new Set<string>(); for (let k = 0; k < PER_COIN; k++) for (const place of [null, 'canada']) { const u = coinPageAt('bitcoin', k, place); assert.ok(!seen.has(u), u); seen.add(u); assert.equal(parseCrypto(u.split('/').slice(3))?.place, place, u); }
  // a coin the list names twice (one name, one symbol) has one page; the other entry is known by the one that is served
  const pairs = allCoins().map((c) => `${c.name.toLowerCase()}|${c.symbol.toLowerCase()}`); assert.equal(new Set(pairs).size, pairs.length); assert.equal(coinTwin('bitcoin'), null);
  const addressable = cryptoAddressable(coinCount(), coinGridPlaces().length);
  assert.ok(addressable > 3e9 && addressable < 5e9, String(addressable));
  for (const c of allCoins()) assert.deepEqual(promises(`${c.name} ${c.symbol}`), []);
});
test('every page of the sample: words enough, no unfilled slot, no promise, no filler, unique titles of 20 to 60 characters', () => {
  const titles = new Map<string, string>(), descriptions = new Map<string, string>(); let n = 0;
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
      assert.ok(title.length >= 20 && title.length <= 60, `${title} (${title.length})`); assert.ok(d.length >= 70 && d.length <= 160, `${d.length} ${key}`);
      assert.ok(!titles.has(title) || titles.get(title) === key, `${title} twice: ${key} and ${titles.get(title)}`); titles.set(title, key); n++;
      assert.ok(!descriptions.has(d) || descriptions.get(d) === key, `${d} twice: ${key} and ${descriptions.get(d)}`); descriptions.set(d, key);
    }
  }
  assert.ok(n > 1000);
});
test('two pages of one coin share little text, and a coin with its own network says so', () => {
  const c = coinBySlug('uniswap')!;
  const f = (r: (typeof REASONS)[number] | null) => safeBlocks(cryptoText(c, r, null, null).blocks).flatMap((b) => b.paragraphs).join(' ');
  assert.ok(similarity(f(REASONS[0]!), f(REASONS[5]!)) < 0.5);
  // a coin with a network of its own says so; a token with that name elsewhere is called what it is
  const intro = (s: string) => cryptoText(coinBySlug(s)!, null, null, null).blocks[0]!.paragraphs.join(' ');
  assert.ok(/own network/.test(intro('bitcoin'))); assert.ok(/own network.*BNB Chain, where a token carries its name/.test(intro('dogecoin')));
});
test('a coin page says what the open list knows about that coin: shared symbols, similar names, networks', () => {
  const f = coinFacts(coinBySlug('uniswap')!); assert.ok(f.sameSymbol.length > 0 && f.onNetwork.length > 5);
  const say = (s: string) => cryptoText(coinBySlug(s)!, null, null, null).blocks.find((b) => b.id === 'identity')!.paragraphs.join(' ');
  assert.ok(say('uniswap').includes(f.sameSymbol[0]!.name) && similarity(say('uniswap'), say('chainlink')) < 0.5);
  assert.ok(findCoins('uni')[0]!.symbol === 'UNI' && findCoins('zzzzqq').length === 0);
  for (const l of LETTERS) { assert.equal(groupCoins(l).reduce((n, g) => n + g.coins.length, 0), coinsByLetter(l).length); assert.ok(letterFacts(l).length > 40, l); }
});
test('a place page gives the place section: cited rules where we read them, coming soon elsewhere', () => {
  const t = cryptoText(coinBySlug('bitcoin')!, REASONS[0]!, FEATURES[0]!, placeCtx(placeBySlug('canada')!));
  const text = t.blocks.map((b) => b.paragraphs.join(' ')).join(' ');
  const jp = cryptoText(coinBySlug('bitcoin')!, null, null, placeCtx(placeBySlug('japan')!)).blocks.map((b) => b.paragraphs.join(' ')).join(' ');
  assert.ok(/coming soon/.test(jp) && !/coming soon/.test(text) && /not legal advice/.test(text) && t.blocks.some((b) => b.id === 'feature'));
});
test('every coin has a title of its own, and one coin has one in every place', () => {
  const at = placeCtx(placeBySlug('canada-ontario-toronto')!), hub = { reason: null, feature: null }, tight = { reason: REASONS[9]!, feature: FEATURES[0]! };
  for (const m of [hub, tight]) for (const place of [null, at]) { const t = allCoins().map((c) => cryptoTitle(c, m, place)); assert.ok(t.every((x) => x.length >= 20 && (place !== null || x.length <= 60))); assert.ok(t.length - new Set(t).size <= (place ? 0 : 5), String(t.length - new Set(t).size)); }
  const c = coinBySlug('uniswap')!, places = coinGridPlaces().map((p) => placeCtx(p));
  for (const m of [hub, tight]) for (const say of [cryptoTitle, cryptoDescription]) { const all = places.map((p) => say(c, m, p)); assert.ok(all.every((x) => x.length >= 20)); assert.equal(new Set(all).size, all.length, say.name); } // a long place name may run over 60
});
test('Arbitrum, Pepe and LayerZero have pages with their contract facts, and are not coins a client pays in', () => {
  for (const a of ADDED) {
    const c = coinBySlug(a.slug)!; assert.equal(`${c.name} ${c.symbol}`, `${a.name} ${a.symbol}`); assert.deepEqual(c.networks, Object.keys(a.contracts));
    const rows = contractRows(a.slug); for (const k of Object.values(a.contracts)) { assert.match(k, /^0x[0-9a-fA-F]{40}$/); assert.ok(rows.some((r) => r[1] === k), a.slug); }
    assert.ok(findCoins(a.symbol).some((x) => x.slug === a.slug) && coinsByLetter(a.slug[0]!).includes(c) && coinsByReach().includes(c));
    assert.equal(withAdded([c]).filter((x) => x.slug === a.slug).length, 1, 'a row the kit already has is not added twice');
  }
  assert.deepEqual(contractRows('uniswap'), []);
  const payable = readFileSync(new URL('../../../db/migrations/0027_crypto_payments.sql', import.meta.url), 'utf8');
  for (const a of ADDED) for (const k of Object.values(a.contracts)) assert.ok(!payable.toLowerCase().includes(k.toLowerCase()));
});
