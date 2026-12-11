import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canonicalFilePath, fileName } from './staff-files-logic.ts';
import { gscFlowFor, openGscFlow, sealGscFlow } from './gsc-flow.ts';
import { openFlow } from './staff-token.ts';

const SECRET = 'x'.repeat(40);
const ID = '00000000-0000-4000-8000-0000000000a1';

test('a signed file link covers the path and query, in a fixed order, without its own parts', () => {
  const a = canonicalFilePath(new URL('https://tokenrocket.ca/staff/accounting/export?view=tb&format=pdf&to=2026-11-30'));
  const b = canonicalFilePath(new URL('https://tokenrocket.ca/staff/accounting/export?to=2026-11-30&st=1&sig=z&format=pdf&exp=9&view=tb&sid=s&r=admin'));
  assert.equal(a, b); assert.equal(a, '/staff/accounting/export?format=pdf&to=2026-11-30&view=tb');
  assert.notEqual(a, canonicalFilePath(new URL('https://tokenrocket.ca/staff/accounting/export?view=gl&format=pdf&to=2026-11-30')));
  assert.equal(canonicalFilePath(new URL('https://tokenrocket.ca/staff/payments/export?sig=z')), '/staff/payments/export');
});
test('file names are safe to keep on the phone', () => {
  assert.equal(fileName('INV 2026/001', 'invoice', 'pdf'), 'inv-2026-001.pdf');
  assert.equal(fileName('../../etc/passwd', 'x', 'pdf'), 'etc-passwd.pdf');
  assert.equal(fileName('', 'document', 'csv'), 'document.csv');
  assert.equal(fileName('Deck.pdf', 'd', 'pdf'), 'deck.pdf');
});
test('search console hand-off: fresh, for this Admin, with the right verifier, never read as a sign-in flow', () => {
  const now = Date.now();
  const { f, state, verifier } = sealGscFlow(ID, SECRET, now);
  assert.equal(openGscFlow(f, SECRET, now)?.n, state);
  assert.ok(gscFlowFor(f, verifier, ID, SECRET, now));
  assert.equal(gscFlowFor(f, verifier, '00000000-0000-4000-8000-0000000000b2', SECRET, now), null, 'another Admin');
  assert.equal(gscFlowFor(f, `${verifier}x`, ID, SECRET, now), null, 'wrong verifier');
  assert.equal(gscFlowFor(f, verifier, ID, SECRET, now + 11 * 60_000), null, 'too old');
  assert.equal(gscFlowFor(f, verifier, ID, 'y'.repeat(40), now), null, 'other secret');
  assert.equal(openFlow(f, SECRET, now), null, 'not a staff sign-in flow');
});
