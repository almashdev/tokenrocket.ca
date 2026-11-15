import { test } from 'node:test';
import assert from 'node:assert/strict';
import { URGENT_TEXT, money, longDate } from '../src/emails/r2-templates.ts';

const facts = { name: 'Ada Example', number: 'TR-1001', project_id: '00000000-0000-4000-8000-000000000010', invoice: 'TR-1001-2', amount_cents: 600000, currency: 'cad' };
test('urgent texts never name the business, stay short and link to the project', () => {
  for (const [code, t] of Object.entries(URGENT_TEXT)) {
    const body = t(facts, 'https://app.example.test');
    assert.ok(!/tokenrocket/i.test(body), code);
    assert.ok(body.length < 560 && body.startsWith('Hi Ada,'), code);
    assert.ok(body.includes('https://app.example.test/account/projects/00000000-0000-4000-8000-000000000010'), code);
  }
});
test('money is integer cents with the currency code', () => {
  assert.equal(money(1582000, 'cad'), 'CAD 15,820.00');
  assert.equal(money(5, 'usd'), 'USD 0.05');
  assert.equal(money(null, 'usd'), '');
});
test('a day is read as that day, a moment in Toronto time', () => {
  assert.equal(longDate('2026-11-30'), 'November 30, 2026');
  assert.equal(longDate(''), '');
});
