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
