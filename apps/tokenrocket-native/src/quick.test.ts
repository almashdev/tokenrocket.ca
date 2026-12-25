import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { QUICK } from './quick.ts';

test('every long-press action opens a page of the app, four at most, no name twice', () => {
  const pages = JSON.parse(readFileSync(import.meta.dirname + '/../parity.json', 'utf8') as string) as Record<string, string>;
  const extra = new Set(['/search']); // the app's own page: the website opens its search as a panel
  assert.deepEqual(QUICK.map(([r]) => r), ['admin', 'finance', 'sales', 'delivery', 'client', 'investor', 'public']);
  for (const [role, list] of QUICK) {
    assert.ok(list.length > 0 && list.length <= 4, role);
    assert.equal(new Set(list.map((x) => x.id)).size, list.length, role);
    for (const x of list) assert.ok(pages[x.path] || extra.has(x.path), `${role} ${x.path}`);
  }
});
