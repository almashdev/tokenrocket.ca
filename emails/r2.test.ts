import { test } from 'node:test';
import assert from 'node:assert/strict';
import { R2_TEMPLATES, money, longDate } from '../src/emails/r2-templates.ts';

const ctx = { appUrl: 'https://app.example.test', legalName: 'TokenRocket', mailingAddress: '1 Test Street', deskEmail: 'desk@example.test', complianceNote: 'Not financial advice.' };
test('money is integer cents with the currency code', () => {
  assert.equal(money(1582000, 'cad'), 'CAD 15,820.00');
  assert.equal(money(5, 'usd'), 'USD 0.05');
  assert.equal(money(null, 'usd'), '');
});
test('a day is read as that day, a moment in Toronto time', () => {
  assert.equal(longDate('2026-11-30'), 'November 30, 2026');
  assert.equal(longDate(''), '');
});
test('crypto emails carry the exact amount, the network, the address and the transaction', () => {
  const a = R2_TEMPLATES.crypto_awaiting!({ name: 'Ada Example', invoice: 'TR-1-1', amount: '6000.37', coin: 'USDC', chain: 'base', address: '0xabc', expires_at: '2026-11-16T15:30:00Z', project_id: 'p' }, ctx);
  assert.ok(a.text.includes('6000.37 USDC') && a.text.includes('Network: Base') && a.text.includes('Address: 0xabc') && a.text.includes('another network'));
  const r = R2_TEMPLATES.payment_receipt!({ name: 'Ada', invoice: 'TR-1-1', amount_cents: 100, currency: 'usd', paid: [{ amount: '1 USDC', tx_hash: '0xfeed' }] }, ctx);
  assert.ok(r.text.includes('0xfeed') && r.text.includes('confirmed on the network'));
  const f = R2_TEMPLATES.refund_issued!({ invoice: 'TR-1-1', amount_cents: 100, currency: 'usd', coin: 'USDT', chain: 'tron', to_address: 'Tx', tx_hash: 'beef' }, ctx);
  assert.ok(f.text.includes('Tron') && f.text.includes('Transaction: beef'));
});
test('no email speaks of cards or texts', () => {
  for (const [code, t] of Object.entries(R2_TEMPLATES)) {
    const r = t({ name: 'Ada', invoice: 'X', amount_cents: 1, currency: 'usd', role: 'admin' }, ctx);
    assert.ok(!/\bcard\b|text message|texted/i.test(r.text), code);
  }
});
test('a changed price says what changed, the new price and what is left; a changed proposal keeps its link', () => {
  const p = R2_TEMPLATES.project_price_changed!;
  const down = p({ name: 'Ada', project_name: 'Orbit', project_id: 'p', currency: 'usd', change: 'Drop the AMA', change_cents: -15000, price_cents: 85000, due_cents: 0, back_cents: 5000, later_cents: 0 }, ctx).text;
  assert.ok(down.includes('"Drop the AMA"') && down.includes('Change: USD 150.00 less, before tax') && down.includes('Price now: USD 850.00') && down.includes('Going back to you: USD 50.00') && down.includes('a person approves it') && !down.includes('Still to pay now'));
  const due = p({ project_id: 'p', currency: 'usd', change: 'x', change_cents: -100, price_cents: 85000, due_cents: 7000, back_cents: 0, later_cents: 0 }, ctx).text;
  assert.ok(due.includes('Still to pay now: USD 70.00') && due.includes('See it and pay'));
  const u = R2_TEMPLATES.proposal_updated!({ token: 'tok', currency: 'cad', was_currency: 'usd', was_cents: 100, total_cents: 200, message: 'Hello there.' }, ctx).text;
  assert.ok(u.includes('/proposal/tok') && u.includes('Hello there.') && u.includes('Total before: USD 1.00') && u.includes('Total now: CAD 2.00'));
  assert.ok(R2_TEMPLATES.scope_change_quoted!({ amount_cents: -100, currency: 'usd' }, ctx).text.includes('Then the price goes down'));
});
