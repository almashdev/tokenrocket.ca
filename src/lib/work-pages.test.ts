import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { checkMeta } from '@almash/kit/seo';
import { CASES_PAGE, REVIEWS_PAGE, caseSummary, workPages } from './pages.ts';
import { searchItems } from '../features/search/items.ts';

const card = { slug: 'a-community-first', title: 'A community built before the launch', name: null, challenge: 'The team had a product and no community to tell about it yet.', updated_at: '2026-12-01T00:00:00Z', result: null };
test('nothing published: no page of client work is listed anywhere', () => {
  assert.deepEqual(workPages({}), []);
  assert.deepEqual(workPages({ case_studies: [], reviews: null }), []);
  assert.ok(!searchItems({ services: [] }).some((x) => /case-studies|reviews/.test(x.h)));
});
test('published: the list, each case study and the reviews are listed, with titles and descriptions that fit', () => {
  const w = workPages({ case_studies: [card], reviews: { count: 3, average: '4.7', rows: [{ rating: 5, body: null, at: '2026-12-02T00:00:00Z', name: null }] } });
  assert.deepEqual(w.map((p) => p.path), ['/case-studies', '/reviews', '/case-studies/a-community-first']);
  for (const p of [CASES_PAGE, REVIEWS_PAGE, ...w]) assert.deepEqual(checkMeta({ title: p.title, description: p.description }, ' | TokenRocket'), [], p.path);
  assert.ok(caseSummary('word '.repeat(100)).length <= 155);
  assert.ok(searchItems({ services: [], case_studies: [card] }).some((x) => x.h === '/case-studies/a-community-first'));
});
test('no page carries rating markup: Google does not accept ratings a business collects about itself', () => {
  const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [`${d}/${e.name}`] : []));
  for (const f of walk('src')) assert.ok(!/aggregateRating|AggregateRating|reviewRating/.test(readFileSync(f, 'utf8')), f);
});
