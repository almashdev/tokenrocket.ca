import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkPassword, hashPassword, openTotp, sealTotp } from './local-admin.ts';

test('break-glass password: right one passes, wrong, empty or malformed fail', () => {
  const h = hashPassword('correct horse battery');
  assert.ok(h.startsWith('scrypt$') && !h.includes('correct'));
  assert.equal(checkPassword('correct horse battery', h), true);
  assert.equal(checkPassword('wrong', h), false);
  assert.equal(checkPassword('', h), false);
  assert.equal(checkPassword('x', null), false);
  assert.equal(checkPassword('x', 'plain$x$y'), false);
});

test('the authenticator secret: sealed with a fresh nonce, read back, and an old clear value still reads', async () => {
  const totp = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', key = 'unit-session-secret-0123456789abcdef', a = await sealTotp(totp, key), b = await sealTotp(totp, key);
  assert.match(a, /^v1\.[\w-]{16}\.[\w-]{40,}$/); assert.notEqual(a, b); assert.ok(!a.includes(totp));
  assert.deepEqual(await openTotp(a, key), { totp, clear: false });
  assert.deepEqual(await openTotp(totp, undefined), { totp, clear: true });
});
test('a wrong, missing or short key, a changed value and an unknown form all fail, and no message holds a secret', async () => {
  const totp = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', key = 'unit-session-secret-0123456789abcdef', other = 'another-session-secret-0123456789abcdef', a = await sealTotp(totp, key);
  const flipped = a.slice(0, 20) + (a[20] === 'A' ? 'B' : 'A') + a.slice(21);
  for (const [v, k] of [[a, other], [a, undefined], [a, 'short'], [flipped, key], ['v2' + a.slice(2), key], ['', key], ['not a value', key]] as const)
    await assert.rejects(openTotp(v, k), (e: Error) => e.message.length > 10 && ![totp, key, other, a].some((x) => e.message.includes(x)));
  await assert.rejects(sealTotp(totp, undefined), /SESSION_SECRET/);
});
