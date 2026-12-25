import test from 'node:test';
import assert from 'node:assert/strict';
import { sideWidth, underHomeBar } from './split.ts';

const none = { left: 0, right: 0 };
test('one column on a phone, a folded or half screen iPhone Duo and an upright iPad; two on an open iPhone Duo and a wide iPad', () => {
  assert.equal(sideWidth(402, none, 'admin'), 0);
  assert.equal(sideWidth(466, { left: 0, right: 84 }, 'admin'), 0);
  assert.equal(sideWidth(469, none, 'staff'), 0);
  assert.equal(sideWidth(669, none, 'staff'), 0);
  assert.equal(sideWidth(820, none, 'client'), 0);
  assert.equal(sideWidth(951, { left: 0, right: 84 }, 'admin'), 340);
  assert.equal(sideWidth(951, { left: 84, right: 0 }, 'client'), 340);
  assert.equal(sideWidth(1376, none, 'staff'), 400);
});
test('the website portal keeps the whole width', () => assert.equal(sideWidth(1376, none, 'site'), 0));

test('a scrolling page runs under the iPhone home bar; the chat, the home page and Android stay above it', () => {
  for (const p of ['/faq', '/staff/leads?tab=mine', '/pay/x']) { assert.equal(underHomeBar('ios', p), true, p); assert.equal(underHomeBar('android', p), false, p); }
  for (const p of ['/', '/chat', '/chat?from=faq']) assert.equal(underHomeBar('ios', p), false, p);
});
