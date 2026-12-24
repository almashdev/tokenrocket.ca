import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storable } from './clean.ts';

test('a zero byte or half a surrogate pair never reaches the database; everything else is kept', () => {
  assert.deepEqual(storable({ name: 'a\0b', list: ['x\ud800y', 3, null], deep: { emoji: 'ok 🚀 العربية' } }), { name: 'ab', list: ['x\ufffdy', 3, null], deep: { emoji: 'ok 🚀 العربية' } });
  const d = new Date(0);
  assert.equal(storable(d), d);
});
