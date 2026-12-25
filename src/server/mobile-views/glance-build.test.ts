import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liveProps, lookOf, pickLive } from '@almash/kit/glance';
import { needsFor } from '../../features/portal/needs.ts';
import * as G from './glance-build.ts';

// by address: the app's own types stay out of the site's type check
const { brand } = await import(new URL('../../../apps/tokenrocket-native/src/theme.ts', import.meta.url).href) as { brand: Parameters<typeof lookOf>[0] };

const NOW = Date.parse('2026-12-25T15:00:00Z'), PJ = '11111111-1111-4111-8111-111111111111', Q = '22222222-2222-4222-8222-222222222222';
const none: G.ClientFacts = { paying: [], invoices: [], answers: [], to_sign: [], proposals: [], next: null, projects: 1 };
const clean = (v: ReturnType<typeof G.clientView>) => { const s = G.safe(v); assert.deepEqual(s.refused, []); return s.view; };

test('a payment: the rate counts down, then it confirms, on one and the same card', () => {
  const pay = { id: Q, invoice: 'TR-1016-1', project_id: PJ, seen_at: null, expires_at: '2026-12-25T15:20:00Z' };
  const held = clean(G.clientView({ ...none, paying: [pay] }, NOW)), seen = clean(G.clientView({ ...none, paying: [{ ...pay, seen_at: '2026-12-25T14:58:00Z' }] }, NOW));
  assert.equal(held.live[0]!.title, 'Send your payment'); assert.equal(held.live[0]!.endsAt, pay.expires_at); assert.equal(held.board!.lead.until, pay.expires_at);
  assert.equal(seen.live[0]!.title, 'Payment confirming'); assert.equal(seen.live[0]!.step, 'TR-1016-1, on the network'); assert.equal(seen.board!.lead.value, 'Confirming');
  assert.equal(held.live[0]!.id, seen.live[0]!.id);
  assert.equal(pickLive(seen.live, NOW, [], null)?.id, Q);
  assert.equal(liveProps(seen.live[0]!, G.LOOK).url, `tokenrocket://account/projects/${PJ}`);
});
test('what waits for a client, at most three rows, a late invoice in words', () => {
  const v = clean(G.clientView({ ...none, to_sign: [{ number: 'TR-1' }], invoices: [{ number: 'TR-2-1', project_id: PJ, due_on: '2026-12-20', late: true }, { number: 'TR-2-2', project_id: PJ, due_on: '2026-12-25', late: false }],
    answers: [{ number: 'TR-2', project_id: PJ }], proposals: [{ number: 'TR-3', expires_at: '2027-01-02T12:00:00Z' }] }, NOW));
  assert.equal(v.board!.lead.value, '5'); assert.equal(v.board!.lead.label, 'things wait for you');
  assert.deepEqual(v.board!.rows.map((r) => [r.title, r.note, r.time]), [['Sign to start', 'Project TR-1', ''], ['Pay TR-2-1', 'Late', 'Sun, Dec 20'], ['Pay TR-2-2', 'Due', 'Today']]);
});
test('nothing waits: the next milestone, all clear, or a first project', () => {
  assert.equal(clean(G.clientView({ ...none, next: { due_on: '2026-12-26', project_id: PJ, number: 'TR-1' } }, NOW)).board!.lead.value, 'Tomorrow');
  assert.equal(clean(G.clientView(none, NOW)).board!.lead.value, 'All clear');
  assert.equal(clean(G.clientView({ ...none, projects: 0 }, NOW)).board!.lead.path, '/contact');
  assert.deepEqual(G.clientView(null, NOW), { at: new Date(NOW).toISOString(), board: null, live: [] });
  assert.equal(clean(G.investorView(NOW)).board!.title, 'Investor room');
});
test('every line of the staff list has its phrase, one or many, and opens a page of the app', () => {
  for (const n of [1, 12]) {
    const list = <T,>(x: T) => Array.from({ length: n }, () => x);
    const needs = needsFor('admin', { today: '2026-12-25', waiting: { leads: list({ late: false }), messages: list({ late: true }) }, tasks: list({ priority: 1, due: null }), late_milestones: n,
      money: { refunds_waiting: n, refunds_approved: n, transfers_to_match: n, open_invoices: n, overdue_invoices: n } });
    assert.equal(needs.length, 8);
    for (const x of needs) assert.equal(clean(G.staffView('admin', [x], NOW)).board!.rows[0]!.title, `${n} ${x.brief}`);
  }
  assert.equal(clean(G.staffView('sales', [], NOW)).board!.lead.value, 'All clear');
});
test('Edit Widget offers the boards of the role, and the chip counts what is late', () => {
  const d = { today: '2026-12-25', waiting: { leads: [{ late: true }, { late: false }], messages: [{ late: true }] }, tasks: [{ priority: 1, due: '2026-12-24' }], late_milestones: 2,
    money: { refunds_waiting: 1, refunds_approved: 0, transfers_to_match: 0, open_invoices: 3, overdue_invoices: 1 } };
  const view = (role: string) => clean(G.staffView(role, needsFor(role, d), NOW)), names = (role: string) => view(role).more!.map((m) => m.name);
  assert.deepEqual(names('admin'), ['Waiting replies', 'Tasks', 'Money', 'Milestones']);
  assert.deepEqual(names('sales'), ['Waiting replies', 'Tasks', 'Milestones']); assert.deepEqual(names('finance'), ['Waiting replies', 'Tasks', 'Money']);
  assert.deepEqual(view('admin').board!.chip, { text: '6 late', tone: 'bad' });
  assert.deepEqual(view('admin').more!.map((m) => [m.board.lead.value, m.board.chip?.text]), [['3', '2 late'], ['1', '1 late'], ['2', '1 late'], ['2', '2 late']]);
  assert.equal(clean(G.staffView('sales', [], NOW)).board!.chip, undefined);
  const c = clean(G.clientView({ ...none, invoices: [{ number: 'TR-2-1', project_id: PJ, due_on: '2026-12-20', late: true }], next: { due_on: '2026-12-26', project_id: PJ, number: 'TR-2' } }, NOW));
  assert.deepEqual(c.more!.map((m) => [m.name, m.board.lead.value, m.board.rows[0]!.title]), [['Invoices', '1', 'Pay TR-2-1'], ['Next milestone', 'Tomorrow', 'Project TR-2']]);
  assert.equal(c.board!.chip!.text, '1 late');
  assert.deepEqual(clean(G.clientView({ ...none, projects: 0 }, NOW)).more, []);
});
test('a row fits beside its date, and a count fits the medium widget', () => {
  assert.ok(G.VOCAB.phrases.pay!.replace('{ref}', 'TR-1204-3').length <= 14);
  for (const x of G.VOCAB.items!) assert.ok(`12 ${x}`.length <= 24, x);
});
test('a Lock Screen never shows more than its phrases', () => {
  const v = G.clientView(none, NOW);
  for (const title of ['Pay $6,000', 'Pay 0.5 ETH', 'Sam Client', 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh', '416 555 0100']) assert.ok(G.safe({ ...v, board: { ...v.board!, rows: [{ title, note: '', time: '', icon: 'job', tone: 'brand', path: '/account' }] } }).refused.length, title);
});
test("the server's card has the app's own colours", () => { assert.deepEqual(G.LOOK, lookOf(brand, 'tokenrocket', 'paperplane.fill')); });
