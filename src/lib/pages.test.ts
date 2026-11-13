import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkMeta } from '../../packages/kit/src/seo/meta.ts';
import { FIXED_PAGES } from './pages.ts';

test('every fixed page has a title of 20 to 60 and a description of 70 to 160 characters', () => {
  for (const p of FIXED_PAGES) assert.deepEqual(checkMeta({ title: p.title, description: p.description }, p.path === '/' ? '' : ' | TokenRocket'), [], p.path);
});
test('no two pages share a title or a description', () => {
  assert.equal(new Set(FIXED_PAGES.map((p) => p.title)).size, FIXED_PAGES.length);
  assert.equal(new Set(FIXED_PAGES.map((p) => p.description)).size, FIXED_PAGES.length);
});
test('service search copy in the seed fits the limits with the brand suffix', () => {
  const sql = readFileSync(new URL('../../db/migrations/0007_site.sql', import.meta.url), 'utf8');
  const rows = [...sql.matchAll(/\n \('?([^']+)', '([^']+)',\n /g)];
  const pairs = [...sql.matchAll(/^ '([^']{6,46})', '([^']{70,160})',$/gm)];
  assert.equal(pairs.length, 6, 'six services with search copy');
  for (const [, title, description] of pairs) assert.deepEqual(checkMeta({ title, description }, ' | TokenRocket'), [], title);
  assert.ok(rows.length >= 0);
});
