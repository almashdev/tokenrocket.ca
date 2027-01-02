import assert from 'node:assert/strict';
import { test } from 'node:test';
import { forPhone } from '../../../apps/tokenrocket-native/src/kept.ts';
import { homeDoc, projectDoc, updatesDoc, type Home, type Me, type Project } from './account-build.ts';

// What the phone app keeps for a moment without a signal, from the pages as the site makes them.
const ID = '00000000-0000-4000-8000-000000000001', KEY = 'k'.repeat(43);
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
  const t = phone(projectDoc({ ...p, files: [{ id: ID, name: 'TR-1-file-1.pdf', type: 'application/pdf', bytes: 9, created_at: '2026-12-20' }] }, false));
  assert.ok(t.includes('Launch plan') && t.includes('Waiting for your approval') && t.includes('show with a signal'));
  for (const no of [KEY, 'SECRET', '1,234', '50.00', '77.00', 'I-1', 'Signed statement', 'Add a page', 'Invoices', 'Messages', 'file-1.pdf']) assert.ok(!t.includes(no), no);
});
