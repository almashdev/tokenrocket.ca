import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkMeta } from '@almash/kit/seo';
import { allPages, teamPages } from './pages.ts';
import { firstName, personInfo, photoUrl } from './team.ts';
import { searchItems } from '../features/search/items.ts';
import type { SiteData } from './site-types.ts';

const at = '2026-12-24T00:00:00Z', one = { handle: 'jordan-lee', name: 'Jordan Lee', headline: 'Launch plans for new tokens.', photo: null, updated_at: at };
test('a live page is in the sitemap and the search; no page, no line', () => {
  const s = { settings: {}, services: [], stats: [], legal: [], redirects: [], content_at: at } as SiteData;
  assert.deepEqual(teamPages(s), []);
  assert.ok(allPages({ ...s, team: [one] }).some((p) => p.path === '/p/jordan-lee'));
  assert.ok(searchItems({ services: [], team: [one] }).some((x) => x.h === '/p/jordan-lee'));
});
test('title and description fit whatever a person wrote', () => {
  for (const name of ['Al', 'Jordan Lee', 'A name of exactly '.repeat(4).slice(0, 60).trim()]) for (const headline of [null, 'Short.', 'x'.repeat(100)]) {
    const i = personInfo({ ...one, name, headline });
    assert.deepEqual(checkMeta({ title: i.title, description: i.description }, ' | TokenRocket'), [], `${name} ${headline}`);
  }
  assert.equal(firstName(' Jordan  Lee '), 'Jordan');
  assert.equal(photoUrl('jordan-lee', 'pages/x/y.jpg'), '/p/jordan-lee/photo?v=y.jpg');
});
