import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { matches } from './routes.ts';
import { split } from './path.ts';

test('the view contract is the same file on the server and in the app', () => {
  assert.equal(readFileSync('src/view.ts', 'utf8'), readFileSync('../../src/server/mobile-views/types.ts', 'utf8'));
});
test('route patterns match like the server', () => {
  assert.equal(matches('/staff/leads/:id', '/staff/leads/abc'), true);
  assert.equal(matches('/staff/leads/:id', '/staff/leads'), false);
  assert.equal(matches('/crypto/*', '/crypto/btc/price'), true);
});
test('a route splits into path and query', () => assert.deepEqual(split('/staff/leads?tab=mine'), { path: '/staff/leads', query: 'tab=mine' }));
