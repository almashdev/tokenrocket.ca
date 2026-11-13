import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readUnsubscribe, unsubscribeUrl } from './unsubscribe-token.ts';

test('an unsubscribe link opens for its own address only', () => {
  const u = new URL(unsubscribeUrl('https://tokenrocket.example.test', 'Ada@Example.test', 'a'.repeat(32)));
  assert.equal(readUnsubscribe(u.searchParams.get('e'), u.searchParams.get('t'), 'a'.repeat(32)), 'ada@example.test');
  assert.equal(readUnsubscribe(u.searchParams.get('e'), u.searchParams.get('t'), 'b'.repeat(32)), null);
  assert.equal(readUnsubscribe(Buffer.from('other@example.test').toString('base64url'), u.searchParams.get('t'), 'a'.repeat(32)), null);
  assert.equal(readUnsubscribe(null, null, 'a'.repeat(32)), null);
  assert.equal(readUnsubscribe(u.searchParams.get('e'), u.searchParams.get('t'), undefined), null);
});
