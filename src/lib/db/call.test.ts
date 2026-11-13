import { test } from 'node:test';
import assert from 'node:assert/strict';
import { callSql } from './call.ts';

test('named arguments; objects and arrays go as JSON text cast in SQL', () => {
  const c = callSql('app', 'door', { p_staff: 'x', p: { a: 1 }, p_list: [1, 2], p_none: undefined, p_n: 5 });
  assert.equal(c.text, 'select app.door(p_staff => $1, p => $2::text::jsonb, p_list => $3::text::jsonb, p_none => $4, p_n => $5) as r');
  assert.deepEqual(c.params, ['x', '{"a":1}', '[1,2]', null, 5]);
});
test('names that are not plain identifiers are refused', () => {
  assert.throws(() => callSql('app', 'x; drop table y', {}));
  assert.throws(() => callSql('app', 'fn', { 'a => 1); --': 1 }));
});
