import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KEEP, forPhone } from './kept.ts';

const kept = (p: string) => KEEP.some((k) => k.test(p));
const ID = '00000000-0000-4000-8000-000000000001', KEY = 'k'.repeat(43);
test('the site and my own projects stay on the phone', () => {
  for (const p of ['/v/', '/v/contact', '/v/services', '/v/services/launch/base/x', '/v/notes?q=mint', '/v/account', `/v/account/projects/${ID}`, `/v/account/projects/${ID}/reports?week=2026-12-07`, '/v/account/updates']) assert.ok(kept(p), p);
});
test('links with a key, money, sign-in, investors and staff do not', () => {
  for (const p of ['/meta', '/session', '/me', '/notifications', `/v/proposal/${KEY}`, `/v/pay/${KEY}`, `/v/approve/${KEY}`, `/v/review/${KEY}`, `/v/my-request/${KEY}`, '/v/contact?continue=x', '/v/account/rewards', '/v/account/profile',
    '/v/account/delete?t=x', '/v/account/sign-in', '/v/investor', '/v/investor/documents', '/v/staff', '/v/staff/leads', '/v/admin', '/v/admin/clients', '/v/unsubscribe?e=x']) assert.ok(!kept(p), p);
});

const phone = (doc: unknown) => forPhone(JSON.stringify({ url: 'u', body: { ok: true, data: doc } }));
test('a link with a key goes even when the server did not mark it', () => {
  assert.ok(!phone({ title: 'x', blocks: [{ t: 'card', blocks: [{ t: 'button', label: 'Go', to: `/pay/${KEY}` }] }, { t: 'list', items: [{ id: '1', title: 'a', to: `https://tokenrocket.ca/proposal/${KEY}` }] }] }).includes(KEY));
  assert.equal(phone({ version: 1 }), JSON.stringify({ url: 'u', body: { ok: true, data: { version: 1 } } }));
});
