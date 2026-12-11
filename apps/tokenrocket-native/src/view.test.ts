import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matches } from './routes.ts';
import { split } from './path.ts';

test('route patterns match like the server', () => {
  assert.equal(matches('/staff/leads/:id', '/staff/leads/abc'), true);
  assert.equal(matches('/staff/leads/:id', '/staff/leads'), false);
  assert.equal(matches('/crypto/*', '/crypto/btc/price'), true);
});
test('a route splits into path and query', () => assert.deepEqual(split('/staff/leads?tab=mine'), { path: '/staff/leads', query: 'tab=mine' }));
