import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KEEP, forPhone } from './kept.ts';
import { homeDoc, projectDoc, updatesDoc, type Home, type Me, type Project } from '../../../src/server/mobile-views/account-build.ts';

const kept = (p: string) => KEEP.some((k) => k.test(p));
const ID = '00000000-0000-4000-8000-000000000001', KEY = 'k'.repeat(43);
test('the site and my own projects stay on the phone', () => {
  for (const p of ['/v/', '/v/contact', '/v/services', '/v/services/launch/base/x', '/v/notes?q=mint', '/v/account', `/v/account/projects/${ID}`, `/v/account/projects/${ID}/reports?week=2026-12-07`, '/v/account/updates']) assert.ok(kept(p), p);
});
test('links with a key, money, sign-in, investors and staff do not', () => {
  for (const p of ['/meta', '/session', '/me', '/notifications', `/v/proposal/${KEY}`, `/v/pay/${KEY}`, `/v/approve/${KEY}`, `/v/review/${KEY}`, `/v/my-request/${KEY}`, '/v/contact?continue=x', '/v/account/rewards', '/v/account/profile',
    '/v/account/delete?t=x', '/v/account/sign-in', '/v/investor', '/v/investor/documents', '/v/staff', '/v/staff/leads', '/v/admin', '/v/admin/clients', '/v/unsubscribe?e=x']) assert.ok(!kept(p), p);
});

const me = { id: ID, name: 'Dana Example', email: 'dana@example.test', company: null, country: null, second_name: null, second_email: null, terms_ok: true, terms_version: '1', delete_asked_at: null } satisfies Me;
const phone = (doc: unknown) => forPhone(JSON.stringify({ url: 'u', body: { ok: true, data: doc } }));
test('a kept account page holds no key, no money and no message', () => {
  const h: Home = { projects: [{ id: ID, number: 'TR-1', project_name: 'Moon', status: 'active', currency: 'USD', next: { title: 'Launch plan', due_on: '2027-01-04', status: 'open' }, open_cents: 100, to_answer: 1, done: 1, milestones: 3,
    waiting: [{ kind: 'case_study', id: ID, title: 'Moon story', token: KEY } as never], report: null, message: { author: 'staff', from: 'Sam', body: 'SECRET words', at: '2026-12-20T10:00:00Z' } }],
    proposals: [{ number: 'P-7', project_name: 'Moon', expires_at: '2027-01-04T10:00:00Z', token: KEY, total_cents: 123400, currency: 'USD' }],
    invoices: [{ id: ID, number: 'I-1', label: 'Deposit', status: 'open', total_cents: 5000, paid_cents: 0, currency: 'USD', due_on: '2027-01-04', project_id: ID, overdue: false }], updates: [{ code: 'project_price_changed', at: '2026-12-20', vars: { price_cents: 987600, currency: 'USD', change_cents: 100 } }, { code: 'project_started', at: '2026-12-20', vars: {} }] };
  const t = phone(homeDoc(me, h, []));
  assert.ok(t.includes('Moon') && t.includes('Next: Launch plan') && t.includes('1 of 3 done') && t.includes('show with a signal'));
  for (const no of [KEY, 'SECRET', '1,234', 'Statement of account', '9,876']) assert.ok(!t.includes(no), no);
  assert.ok(t.includes('Work has started') && !phone(updatesDoc(h.updates)).includes('9,876'));
});
test('a kept project page keeps the milestones and leaves out money, papers and messages', () => {
  const p: Project = { id: ID, number: 'TR-1', project_name: 'Moon', status: 'active', currency: 'USD', starts_on: '2026-12-01', signed_at: null, lead: 'Sam',
    proposal: { summary: 'A plan', lines: [{ name: 'Plan', detail: null, qty: 1, amount_cents: 123400 }], subtotal_cents: 123400, tax_cents: 0, total_cents: 123400, token: KEY },
    milestones: [{ id: ID, title: 'Launch plan', due_on: '2027-01-04', status: 'review', note: null, needs_approval: true, done_at: null }],
    invoices: [{ id: ID, number: 'I-1', kind: 'deposit', label: 'Deposit', status: 'open', total_cents: 5000, paid_cents: 0, due_on: '2027-01-04', issued_at: '2026-12-20' }],
    changes: [{ id: ID, body: 'Add a page', status: 'quoted', amount_cents: 7700, weeks: 1, answer: null, asked_by: 'client', created_at: '2026-12-20' }],
    messages: [{ author: 'staff', from: 'Sam', body: 'SECRET words', at: '2026-12-20T10:00:00Z' }], documents: [{ id: ID, kind: 'signed_sow', filename: null, created_at: '2026-12-20' }], report: null, case_study: { status: 'sent', token: KEY, title: 'Moon' } };
  const t = phone(projectDoc(p, false));
  assert.ok(t.includes('Launch plan') && t.includes('Waiting for your approval') && t.includes('show with a signal'));
  for (const no of [KEY, 'SECRET', '1,234', '50.00', '77.00', 'I-1', 'Signed statement', 'Add a page', 'Invoices', 'Messages']) assert.ok(!t.includes(no), no);
});
test('a link with a key goes even when the server did not mark it', () => {
  assert.ok(!phone({ title: 'x', blocks: [{ t: 'card', blocks: [{ t: 'button', label: 'Go', to: `/pay/${KEY}` }] }, { t: 'list', items: [{ id: '1', title: 'a', to: `https://tokenrocket.ca/proposal/${KEY}` }] }] }).includes(KEY));
  assert.equal(phone({ version: 1 }), JSON.stringify({ url: 'u', body: { ok: true, data: { version: 1 } } }));
});
