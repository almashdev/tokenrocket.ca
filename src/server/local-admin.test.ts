import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkPassword, hashPassword } from './local-admin.ts';

test('break-glass password: right one passes, wrong, empty or malformed fail', () => {
  const h = hashPassword('correct horse battery');
  assert.ok(h.startsWith('scrypt$') && !h.includes('correct'));
  assert.equal(checkPassword('correct horse battery', h), true);
  assert.equal(checkPassword('wrong', h), false);
  assert.equal(checkPassword('', h), false);
  assert.equal(checkPassword('x', null), false);
  assert.equal(checkPassword('x', 'plain$x$y'), false);
});
