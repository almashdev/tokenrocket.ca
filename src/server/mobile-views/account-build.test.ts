import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from './account-build.ts';
import type { Owed } from '../../features/pay/owed.ts';
import type { Block, ViewDoc } from '@almash/kit/native-app/view';

// One test per view builder: the ViewDoc shape from fake data (REQ-094).
const flat = (d: ViewDoc): Block[] => d.blocks.flatMap((b) => (b.t === 'card' || b.t === 'panel' ? b.blocks : [b]));
const acts = (d: ViewDoc): string[] => flat(d).flatMap((b) => (b.t === 'form' ? [b.submit.act] : b.t === 'button' && b.act ? [b.act.act] : []));
const text = (d: ViewDoc) => JSON.stringify(d);
const clean = (d: ViewDoc) => assert.ok(!new RegExp(`[${String.fromCharCode(0x2013, 0x2014)}]`).test(text(d)) && !/undefined|\[object/.test(text(d)), 'no long dashes, no undefined');

const me: B.Me = { id: 'c1', name: 'Ada Example', email: 'ada@example.test', company: null, country: null, second_name: null, second_email: null, terms_ok: true, terms_version: '2', delete_asked_at: null };
const owed: Owed = { invoice_id: 'i1', project_id: 'p1', number: 'TR-1-1', label: 'Deposit', project_name: 'Orbit', currency: 'usd', cents: 500, paid_cents: 0, due_on: '2026-12-01', overdue: true, seen: null, offered: true, asked: false };
const empty: B.Home = { projects: [], proposals: [], invoices: [], updates: [] };

test('home: hello, empty states, invoices to pay, the terms gate', () => {
  const d = B.homeDoc(me, empty, []);
  assert.equal(d.title, 'Hello Ada');
  assert.ok(text(d).includes('Your projects appear here once you accept a proposal.') && text(d).includes('Nothing yet.'));
  const h: B.Home = { ...empty, projects: [{ id: 'p1', number: 'TR-1', project_name: 'Orbit', status: 'live', currency: 'usd', next: null, open_cents: 500, to_answer: 1, done: 1, milestones: 3, waiting: [{ kind: 'milestone', title: 'Strategy' }, { kind: 'case_study', title: 'Our story', token: 'ctok' }],
    report: { week_start: '2026-11-30', published_at: '2026-12-04T15:00:00Z', summary: 'Good week.' }, message: { author: 'staff', from: 'Sam', body: 'Hello.', at: '2026-12-04T15:00:00Z' } }],
    invoices: [{ id: 'i1', number: 'TR-1-1', label: 'Deposit', status: 'open', total_cents: 1000, paid_cents: 0, currency: 'usd', due_on: '2026-12-01', project_id: 'p1', overdue: true }],
    owed: [owed, { ...owed, invoice_id: 'i2', number: 'TR-1-2', label: 'Extra', cents: 250, overdue: false }], proposals: [{ number: 'TR-2', project_name: 'Nova', expires_at: '2026-12-20T00:00:00Z', token: 'tok', total_cents: 100, currency: 'usd' }] };
  const d2 = B.homeDoc(me, h, [{ code: 'x', severity: 'block', message: 'Add your company.', fix: '/account/profile' }]);
  assert.ok(acts(d2).includes('pay') && text(d2).includes('Still to pay: USD 7.50') && text(d2).includes('Overdue since December 1, 2026') && text(d2).includes('"invoice_id":"i2"') && text(d2).includes('/proposal/tok') && text(d2).includes('Fix it now'));
  assert.ok(text(d2).includes('1 of 3 done') && text(d2).includes('/approve/ctok') && text(d2).includes('Approve: Strategy') && text(d2).includes('Sam: Hello.') && acts(d2).includes('file'));
  assert.ok(d2.blocks.some((b) => b.t === 'card' && b.to === '/account/projects/p1'));
  const g = B.homeDoc({ ...me, terms_ok: false }, empty, []);
  assert.equal(g.title, 'Our terms have changed');
  assert.deepEqual(acts(g), ['terms']);
  clean(d2);
});

test('project: milestones to approve, invoices with PDF and pay, changes, messages, files', () => {
  const p: B.Project = { report: { week_start: '2026-11-30', published_at: '2026-12-04T15:00:00Z', summary: 'Good week.' }, case_study: null, id: 'p1', number: 'TR-1', project_name: 'Orbit', status: 'live', currency: 'usd', starts_on: null, signed_at: '2026-11-01', lead: 'Sam',
    proposal: { summary: 'Launch.', lines: [{ name: 'Plan', detail: null, qty: 2, amount_cents: 1000 }], subtotal_cents: 1000, tax_cents: 130, total_cents: 1130, token: null },
    milestones: [{ id: 'm1', title: 'Strategy', due_on: '2026-12-01', status: 'review', note: null, needs_approval: true, done_at: null }],
    invoices: [{ id: 'i1', number: 'TR-1-1', kind: 'balance', label: 'Balance', status: 'open', total_cents: 500, paid_cents: 0, due_on: '2026-12-02', issued_at: '2026-11-02' }],
    owed: [owed], money: { total_cents: 1130, later_cents: 0, paid_cents: 2000, refunded_cents: 0, back_cents: 870, extras: ['5 USDC'] }, changes: [{ id: 's1', body: 'Add an AMA', status: 'quoted', amount_cents: -100, weeks: 1, answer: null, asked_by: 'client', created_at: '2026-11-03' }],
    messages: [{ author: 'staff', from: 'Sam', body: 'Hi', at: '2026-11-04' }], documents: [] };
  const d = B.projectDoc(p, false);
  for (const a of ['milestone_answer', 'change_answer', 'change', 'message', 'pay', 'file']) assert.ok(acts(d).includes(a), a);
  assert.ok(text(d).includes('Priced: USD 1.00 less, before tax') && text(d).includes('"amount_cents":-100') && text(d).includes('["Going back to you","USD 8.70"]') && text(d).includes('You sent 5 USDC more than asked'));
  const way = B.projectDoc({ ...p, owed: [{ ...owed, seen: { amount: '500 USDC', chain: 'base', confirmations: 3, needed: 30 } }] }, false);
  assert.ok(!acts(way).includes('pay') && text(way).includes('3 of 30 confirmations'), 'a payment on its way takes the button away');
  assert.ok(text(d).includes('Plan x 2') && text(d).includes('with HST') && !text(d).includes('Apple Wallet'));
  assert.ok(B.projectDoc(p, true).blocks.some((b) => b.t === 'button' && b.label === 'Add to Apple Wallet'));
  const f = B.projectDoc({ ...p, files: [{ id: 'f1', name: 'TR-1-file-1.pdf', type: 'application/pdf', bytes: 2097152, created_at: '2026-12-04T15:00:00Z' }], files_note: { months: 24, gone: 1, gone_at: '2026-12-04T15:00:00Z' } }, false);
  assert.ok(text(f).includes('TR-1-file-1.pdf (PDF, 2.0 MB)') && text(f).includes('1 file was deleted on December 4, 2026. Files are deleted 24 months after the project ends.') && acts(f).includes('add_file'));
  assert.ok(!acts(B.projectDoc({ ...p, status: 'closed' }, false)).includes('add_file'), 'a closed project takes no file');
  assert.ok(!acts(B.projectDoc({ ...p, status: 'closed', changes: [] }, false)).includes('change'), 'a closed project takes no new change');
  clean(d);
});

test('updates and rewards: lists with empty states, a copyable link', () => {
  assert.equal((B.updatesDoc([]).blocks[0] as Extract<Block, { t: 'list' }>).empty, 'Nothing yet. Each step of your project shows here and arrives by email.');
  const r = B.rewardsDoc({ code: 'ABC123', active: true, reward_bp: 500, sent: 2, won: 1, rewards: [] }, 'https://tokenrocket.ca/r/ABC123');
  assert.ok(r.blocks.some((b) => b.t === 'code' && b.copy && b.text.endsWith('/r/ABC123')) && text(r).includes('you earn 5% of what they pay'));
  clean(r);
});

test('profile: the details form, then Delete my account (typed DELETE) or the reason it cannot yet', () => {
  const d = B.profileDoc(me, { blocker: null, email: me.email, sent_at: null, minutes: 20 });
  assert.deepEqual(acts(d), ['profile', 'sign_out_all', 'delete_begin']);
  const f = flat(d).find((b) => b.t === 'form' && b.submit.act === 'delete_begin') as Extract<Block, { t: 'form' }>;
  assert.equal(f.fields[0]!.label, 'Type DELETE to confirm');
  assert.equal(f.submit.kind, 'danger');
  const blocked = B.profileDoc(me, { blocker: 'You have an unpaid invoice.', email: me.email, sent_at: null, minutes: 20 });
  assert.deepEqual(acts(blocked), ['profile', 'sign_out_all']);
  assert.ok(text(blocked).includes('You have an unpaid invoice.'));
  assert.ok(text(B.profileDoc(me, { blocker: null, email: me.email, sent_at: '2026-12-07T15:00:00Z', minutes: 20 })).includes('Email me a new link'));
  const del = B.deleteDoc();
  assert.deepEqual(acts(del), ['finish']);
  clean(d);
});

test('unsubscribe, review and my request: valid, used and broken links', () => {
  assert.deepEqual(acts(B.unsubscribeDoc(true, false)), ['unsubscribe']);
  assert.equal(B.unsubscribeDoc(false, false).blocks.length, 1);
  assert.equal(B.unsubscribeDoc(true, true).title, 'You are unsubscribed');
  const r = B.reviewDoc({ ok: true, project: 'Orbit' }, 'tok');
  assert.equal(r.title, 'How did Orbit go?');
  assert.deepEqual(acts(r), ['submit']);
  assert.equal(B.reviewDoc({ ok: true, done: true, project: 'Orbit' }, 'tok').title, 'Thank you');
  assert.equal(B.reviewDoc({ ok: false }, 'tok').title, 'This review link does not work');
  const q = B.myRequestDoc({ number: 'TR-1', status: 'new', project_name: 'Orbit', stage: 'pre', budget_band: null, timeline: null, chain: 'Base', services: [], created_at: '2026-11-01T12:00:00Z' }, (_k, id) => (id === 'pre' ? 'Pre-launch' : id));
  assert.ok(text(q).includes('Pre-launch') && !text(q).includes('Budget range'));
  assert.deepEqual(acts(q), [], 'no answer box without a question');
  assert.deepEqual(acts(B.myRequestDoc({ number: 'TR-1', status: 'reviewing', project_name: 'Orbit', stage: null, budget_band: null, timeline: null, chain: null, services: [], created_at: '2026-11-01T12:00:00Z', question: 'Which chain?' }, () => null)), ['answer']);
  assert.equal(B.myRequestDoc(null, () => null).title, 'This link has no request');
});

const quote: B.Quote = { asset_code: 'usdc-base', symbol: 'USDC', chain: 'base', name: 'USD Coin', decimals: 6, address: '0xabc', amount_units: '6000370000', amount: '6000.37', received: '0', derived: false,
  rate: '1.0000000000', rate_source: 'peg', currency: 'usd', due_cents: 600000, status: 'open', late: false, expires_at: '2099-12-07T15:30:00Z', confirmations: 12, transfers: [] };
const payv: B.PayView = { number: 'TR-1-1', label: 'Deposit', kind: 'deposit', project: 'TR-1', project_name: 'Orbit', project_id: 'p1', currency: 'usd', subtotal_cents: 600000, tax_cents: 0, total_cents: 600000,
  paid_cents: 0, due_cents: 600000, status: 'open', link_expired: false, offered: [{ code: 'usdc-base', chain: 'base', symbol: 'USDC' }], quote: null, proposal_token: null };

test('pay: pick a coin, then amount, address and network with copy buttons, a QR code and live refresh', () => {
  const pick = B.payDoc(payv, 'tok', null, false);
  assert.deepEqual(acts(pick), ['coin', 'help']);
  assert.equal(pick.live, undefined);
  const live = B.payDoc({ ...payv, quote }, 'tok', ['101', '010', '101'], false);
  assert.equal(live.live, 20);
  const codes = flat(live).filter((b) => b.t === 'code') as Array<Extract<Block, { t: 'code' }>>;
  assert.deepEqual(codes.map((c) => [c.text, c.copy]), [['6000.37', true], ['0xabc', true]]);
  assert.ok(flat(live).some((b) => b.t === 'qr') && text(live).includes('Send only USDC, and only on the Base network'));
  assert.ok(text(live).includes('Fresh amount: USDC on Base') && acts(live).includes('help'));
  const over = B.payDoc({ ...payv, quote: { ...quote, expires_at: '2026-01-01T00:00:00Z' } }, 'tok', null, false);
  assert.ok(text(over).includes('The time for this amount is over') && !text(over).includes('0xabc') && over.live === 20, 'an amount past its time is not offered, and the page keeps reading');
  const rest = B.payDoc({ ...payv, paid_cents: 1000, due_cents: 599000, quote: { ...quote, status: 'underpaid', received: '10' } }, 'tok', null, false), late = B.payDoc({ ...payv, moved: 'usdc-base' }, 'tok', null, false);
  assert.ok(text(rest).includes('We received 10 USDC, less than the 6000.37 USDC asked') && text(rest).includes('Pay the rest in USDC on Base') && text(late).includes('Get a fresh amount in USDC on Base') && text(late).includes('What is due changed'));
  const more = B.payDoc({ ...payv, status: 'paid', extras: [{ extra: '10 USDC', received: '6010.37 USDC', asked: '6000.37 USDC' }] }, 'tok', null, false);
  assert.ok(text(more).includes('We received 6010.37 USDC: 10 USDC more than the 6000.37 USDC asked'));
  assert.ok(text(B.payDoc({ ...payv, status: 'void' }, 'tok', null, false)).includes('Back to my project') && text(B.payDoc({ ...payv, link_expired: true }, 'tok', null, false)).includes('Back to my project'), 'no dead end');
  const seen = B.payDoc({ ...payv, quote: { ...quote, status: 'seen', transfers: [{ tx_hash: '0xfeed', amount: '6000.37', confirmations: 3, status: 'seen' }] } }, 'tok', null, true);
  assert.ok(text(seen).includes('3 of 12 confirmations') && acts(seen).includes('test'));
  assert.ok(flat(seen).some((b) => b.t === 'list' && b.items[0]!.to === 'https://basescan.org/tx/0xfeed'));
  const paid = B.payDoc({ ...payv, status: 'paid', quote: { ...quote, status: 'paid' } }, 'tok', null, false);
  assert.equal(paid.title, 'Invoice paid');
  assert.equal(B.payDoc({ ...payv, offered: [] }, 'tok', null, false).blocks.some((b) => b.t === 'note'), true);
  clean(live);
});

test('proposal: the three steps, sign form, the deposit, booked', () => {
  const v: B.Proposal = { number: 'TR-1', project_name: 'Orbit', status: 'sent', live: true, currency: 'usd', summary: 'Launch.', weeks: 4, deposit_pct: 50, subtotal_cents: 1000, tax_cents: 0, total_cents: 1000,
    expires_at: '2026-12-20T00:00:00Z', lines: [{ name: 'Plan', detail: null, qty: 1, unit_cents: 1000, amount_cents: 1000 }], milestones: [{ title: 'Strategy', week: 1 }], client: { name: 'Ada Example' }, sow: { x: '1' }, project: null };
  const sow = { blocks: [{ t: 'title', text: 'Statement of work' }, { t: 'li', text: 'One' }], contentSha256: 'abc' };
  const d = B.proposalDoc(v, 'tok', sow, 'I agree to sign.');
  const signForm = (x: ViewDoc) => flat(x).find((b) => b.t === 'form' && b.id === 'sign');
  const f = signForm(d) as Extract<Block, { t: 'form' }>;
  assert.equal(f.submit.act, 'sign');
  assert.equal(f.submit.params?.content_sha256, 'abc');
  assert.equal((signForm(B.proposalDoc({ ...v, version: 3 }, 'tok', sow, 'x')) as Extract<Block, { t: 'form' }>).submit.params?.version, 3);
  assert.deepEqual(f.fields.map((x) => x.id), ['signed_name', 'terms', 'consent']);
  const pay = B.proposalDoc({ ...v, status: 'accepted', project: { id: 'p1', status: 'signed', signed: true, deposit: { id: 'i1', number: 'TR-1-1', status: 'open', total_cents: 500, currency: 'usd' }, document_id: null } }, 'tok', sow, 'x');
  assert.ok(acts(pay).includes('pay') && !acts(pay).includes('sign'));
  const done = B.proposalDoc({ ...v, status: 'accepted', project: { id: 'p1', status: 'live', signed: true, deposit: { id: 'i1', number: 'TR-1-1', status: 'paid', total_cents: 500, currency: 'usd' }, document_id: 'd1' } }, 'tok', sow, 'x');
  assert.ok(text(done).includes('You are booked') && text(done).includes('/account/projects/p1'));
  const shut = B.proposalDoc({ ...v, live: false, status: 'withdrawn' }, 'tok', sow, 'x');
  assert.ok(text(shut).includes('We withdrew this proposal') && acts(shut).includes('ask'));
  assert.ok(text(B.proposalDoc({ ...v, live: false, status: 'expired', newer: 'tok2' }, 'tok', sow, 'x')).includes('/proposal/tok2'));
  const part = B.proposalDoc({ ...v, status: 'accepted', project: { id: 'p1', status: 'signed', signed: true, deposit: { id: 'i1', number: 'TR-1-1', status: 'open', total_cents: 500, paid_cents: 200, currency: 'usd' }, document_id: null } }, 'tok', sow, 'x');
  assert.ok(text(part).includes('Pay USD 3.00 in crypto') && text(part).includes('USD 2.00 of USD 5.00 is paid.'));
  assert.ok(acts(d).includes('code'), 'a code can be typed before accepting');
  const coded = B.proposalDoc({ ...v, discount_cents: 100, discount_code: 'LAUNCH10' }, 'tok', sow, 'x');
  assert.ok(text(coded).includes('["Discount, code LAUNCH10","-USD 1.00"]') && !acts(coded).includes('code'));
  const other = B.proposalDoc({ ...v, status: 'accepted', project: { id: 'p1', status: 'signed', signed: true, signed_outside: { on: '2027-01-02' }, deposit: null, document_id: 'd1' } }, 'tok', sow, 'x');
  assert.ok(text(other).includes('Signed another way on January 2, 2027.'));
  const look = B.proposalPreviewDoc({ ...v, preview: 'draft' }, 'e1', sow, 'I agree to sign.');
  assert.deepEqual(acts(look), [], 'nothing in the preview can be pressed');
  assert.ok(text(look).includes('Button: Accept and sign') && text(look).includes('I agree to sign.') && text(look).includes('once you send the proposal'));
  assert.equal(B.proposalDoc(null, 'tok', null, 'x').title, 'This link has no proposal');
  clean(d);
});

test('investor portal: documents with open, empty library, the release feed, notices', () => {
  const me2: B.InvMe = { id: 'i', name: 'Ivy Investor', email: 'ivy@example.test', unread: 1, notices: [{ item: 'd1', version: 2, title: 'Plan', at: '2026-11-01T00:00:00Z', read: false }] };
  const lib: B.InvLibrary = { kinds: [{ key: 'plan', label: 'Business plan', items: [{ id: 'd1', title: 'Plan', version: 2, file_kind: 'pdf', updated_on: '2026-11-01', size_bytes: 2 * 1024 * 1024 }] }] };
  const h = B.investorHomeDoc('TokenRocket', me2, lib, [{ id: 'r1', title: 'Accounts', date: '2026-11-02', points: ['Clients sign in.'] }]);
  assert.equal(h.title, 'Hello Ivy');
  assert.ok(acts(h).includes('open') && acts(h).includes('sign_out') && text(h).includes('2.0 MB'));
  assert.ok(text(B.investorDocsDoc({ kinds: [] })).includes('The documents are being prepared.'));
  const u = B.investorUpdatesDoc('TokenRocket', me2, []);
  assert.ok(text(u).includes('New: Plan, version 2') && text(u).includes('The first release notes appear here'));
  clean(h);
});

test('results: the newest week, the change, sources, corrections and older weeks; nothing yet', () => {
  const f = (value: string) => ({ id: value, label: 'Members', value, unit: 'members', source_url: 'https://example.test/x', source_note: null });
  const r = (week_start: string, v: string) => ({ id: week_start, week_start, status: 'published', summary: 'Went well.', next_steps: 'More calls.', published_at: '2026-12-04T15:00:00Z', figures: [f(v)], corrections: v === '1290' ? [{ note: 'Counted twice.', at: '2026-12-05T15:00:00Z' }] : [] });
  const p = { id: 'p1', number: 'TR-1', project_name: 'Orbit', status: 'live', reports: [r('2026-11-30', '1290'), r('2026-11-23', '1250')] };
  const d = B.reportsDoc(p, null);
  assert.ok(text(d).includes('1,290') && text(d).includes('Up 40 (3.2%) since last week') && text(d).includes('Counted twice.') && text(d).includes('https://example.test/x') && text(d).includes('?week=2026-11-23') && flat(d).some((b) => b.t === 'bars'));
  assert.ok(text(B.reportsDoc(p, '2026-11-23')).includes('First week of this figure'));
  assert.ok(text(B.reportsDoc({ ...p, reports: [] }, null)).includes('No report yet'));
  clean(d);
});
test('case study link: approve with words and a name choice, decline, withdraw, a dead link', () => {
  const v: B.CaseView = { status: 'sent', project: 'Orbit', title: 'A community first', challenge: 'c', work: 'w', quote: '', quote_by: '', show_name: false, public_name: 'Orbit Labs', slug: null, sha256: 'a'.repeat(64), results: [{ label: 'Members', value: '1290', unit: 'members', source_url: null, source_note: 'Counted', week_start: '2026-11-30' }] };
  assert.deepEqual(acts(B.caseDoc(v, 'tok')), ['approve', 'decline']);
  const on = B.caseDoc({ ...v, status: 'published', slug: 'a-community-first' }, 'tok');
  assert.ok(acts(on).includes('withdraw') && text(on).includes('/case-studies/a-community-first'));
  assert.deepEqual(acts(B.caseDoc({ ...v, status: 'withdrawn' }, 'tok')), []);
  assert.deepEqual(acts(B.caseDoc(null, 'tok')), []);
  clean(on);
});
