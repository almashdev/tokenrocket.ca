import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { negativeHits } from '../../../packages/kit/src/seo/copy-lint.ts';
import { fixtureFacts } from '../../integrations/chain-feed/fake.ts';
import { money, usd, weeks } from './format.ts';
import { pageFaq, pageText, promises, similarity, wordCount } from './text.ts';
import type { Family, SeoPage } from './types.ts';

// Every service of the seed and every chain of the seed, read from the migrations, with fixture figures.
const site = readFileSync(new URL('../../../db/migrations/0007_site.sql', import.meta.url), 'utf8');
const seo = readFileSync(new URL('../../../db/migrations/0016_seo_pages.sql', import.meta.url), 'utf8');
const SERVICES = [...site.matchAll(/^\('([a-z-]+)', '([^']+)', '([^']+)', '([^']+)', '[a-z-]+', \d,\n[^\n]+\n[^\n]+\n '(\[[^\n]+\])',$/gm)].map((m) => ({ slug: m[1]!, title: m[2]!, summary: m[3]!, outcome: m[4]!, includes: JSON.parse(m[5]!) as string[], steps: [] }));
const CHAINS = [...seo.matchAll(/^\s+\('([a-z-]+)', '([^']+)', '([^']+)', '([^']+)', '\{([^}]+)\}', '\{([^}]+)\}', \d\)/gm)].map((m) => ({ slug: m[1]!, name: m[2]!, vm: m[3]!, token_standard: m[4]!, explorers: m[5]!.split(','), wallets: m[6]!.split(','), delivered_count: null }));
function page(family: Family, service: (typeof SERVICES)[number], chain: (typeof CHAINS)[number], o: { facts?: boolean; price?: boolean } = {}): SeoPage {
  const path = family === 'tr1' ? `/services/${service.slug}/${chain.slug}` : `/cost/${service.slug}/${chain.slug}`;
  let h = 0; for (const c of service.slug) h += c.charCodeAt(0);
  return { family, path, lastmod: null, score: { facts: 11, fresh: true, priced: true, indexable: true, reasons: [] }, service, chain,
    facts: o.facts === false ? {} : (fixtureFacts(chain.slug, '2026-11-13').facts as SeoPage['facts']),
    price: o.price === false ? null : { from_cents: (8000 + (h % 40) * 500) * 100, currency: 'USD', weeks_min: 3 + (h % 3), weeks_max: 8 + (h % 5), updated_at: '2026-11-13T00:00:00Z' }, also_searched: [], related: [] };
}
const flat = (d: SeoPage) => pageText(d).flatMap((b) => [b.heading, ...b.paragraphs]).join(' ') + ' ' + pageFaq(d).map((q) => `${q.q} ${q.a}`).join(' ');
const ALL: SeoPage[] = (['tr1', 'tr4'] as Family[]).flatMap((f) => SERVICES.flatMap((s) => CHAINS.map((c) => page(f, s, c))));

test('the seed is read: six services, nine chains, 108 pages', () => { assert.equal(SERVICES.length, 6); assert.equal(CHAINS.length, 9); assert.equal(ALL.length, 108); });

test('every page that passes the gate has at least 250 words, no unfilled slot and no long dash', () => {
  for (const d of ALL) {
    const t = flat(d), n = wordCount(pageText(d));
    assert.ok(n >= 250 && n <= 600, `${d.path} has ${n} words`);
    assert.ok(!/undefined|null|NaN|\{\w+\}|\[object|\$\s| {2}/.test(t), `${d.path} has an unfilled slot: ${/.{30}(undefined|null|NaN|\{\w+\}|\[object|\$\s| {2}).{30}/.exec(t)?.[0]}`);
    assert.ok(!new RegExp('[\\u2014\\u2013]').test(t), d.path);
  }
});
test('the smallest page that can pass (eight facts: no fee, no block time, no delivered count) still has 250 words', () => {
  for (const s of SERVICES) for (const c of CHAINS) {
    const d = page('tr1', s, c); delete d.facts.median_fee_usd; delete d.facts.block_time_s; delete d.facts.top_dexes;
    assert.ok(wordCount(pageText(d)) >= 250, `${d.path}: ${wordCount(pageText(d))}`);
  }
});
test('no page promises a price move, a listing or a return, and none uses the filler phrases', () => {
  for (const d of ALL) { const t = flat(d); assert.deepEqual(promises(t), [], d.path); assert.deepEqual(negativeHits(t).map((h) => h.phrase), [], d.path); }
});
test('the promise check refuses the sentences it must', () => {
  for (const bad of ['Guaranteed returns of 10x for holders.', 'We will get you listed on a top exchange.', 'The price will rise after launch.', 'Returns of 300% are common.', 'Your token will be listed on every exchange.'])
    assert.ok(promises(bad).length > 0, bad);
  assert.deepEqual(promises('We make no statement about token prices, exchange listings or returns.'), []);
});
test('every live figure on a page names its source and date; our price is the one on file', () => {
  for (const d of ALL.slice(0, 20)) {
    const t = flat(d);
    assert.ok(t.includes(usd(d.facts.median_fee_usd!.value)) && t.includes('(Test fixture (not real data), November 13, 2026)'), d.path);
    assert.ok(t.includes(money(d.price!.from_cents, 'USD')) && t.includes(weeks(d.price!.weeks_min, d.price!.weeks_max)), d.path);
  }
});
test('a missing fact drops its sentence: no price, no figures, nothing invented', () => {
  const d = page('tr1', SERVICES[0]!, CHAINS[0]!, { facts: false, price: false }), t = flat(d);
  assert.ok(!/\$\d|US\$|seven-day|value locked|30 days|starts from/.test(t), t.slice(0, 200));
  assert.ok(pageText(d).every((b) => b.id !== 'price' && b.id !== 'market'));
  assert.equal(pageFaq(d).filter((q) => q.own).length, 2);
});
test('pages are not near copies of each other: under 1% of pairs share half their five-word runs', () => {
  const texts = ALL.map((d) => pageText(d).flatMap((b) => b.paragraphs).join(' '));
  let pairs = 0, close = 0, worst = 0, at = '';
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const s = similarity(texts[i]!, texts[j]!); pairs++;
    if (s >= 0.5) close++;
    if (s > worst) { worst = s; at = `${ALL[i]!.path} ~ ${ALL[j]!.path}`; }
  }
  assert.ok(close / pairs < 0.01, `${close} of ${pairs} pairs are near copies; the closest is ${worst.toFixed(2)} (${at})`);
});
test('figures read as plain words', () => {
  assert.equal(usd(9_100_000_000), '$9.1 billion'); assert.equal(usd(88_000_000_000), '$88 billion'); assert.equal(usd(340_500_000), '$341 million');
  assert.equal(usd(15000), '$15,000'); assert.equal(usd(2.5), '$2.5'); assert.equal(usd(0.0012), '$0.0012'); assert.equal(usd(0.00025), '$0.00025'); assert.equal(usd(0.25), '$0.25');
  assert.equal(money(1_500_000, 'USD'), 'US$15,000'); assert.equal(weeks(4, 8), '4 to 8 weeks'); assert.equal(weeks(1, 1), '1 week');
});
