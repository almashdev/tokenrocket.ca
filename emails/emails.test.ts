import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CATALOGUE, EMAIL_CODES, renderEmail } from '../src/emails/templates.ts';
import { privateName } from '../packages/kit/src/seo/private-names.ts';

const catalogue = JSON.parse(readFileSync(new URL('./catalogue.json', import.meta.url), 'utf8')) as { emails: Array<{ code: string; category: string; sample: Record<string, unknown> }> };
const ctx = { appUrl: 'https://tokenrocket.example.test', legalName: 'TokenRocket', mailingAddress: '1 Test Street', deskEmail: 'desk@example.test', complianceNote: 'Not financial advice.' };
const OTHER_BRANDS = /carma|almash|zillions|cleanguys|piggybank|ejar|adrunners|boook/i;

test('the catalogue and the templates list the same codes', () => {
  assert.deepEqual(catalogue.emails.map((e) => e.code).sort(), [...EMAIL_CODES].sort());
});
test('every template names its category, and the category picks the provider', () => {
  assert.deepEqual(Object.keys(CATALOGUE).sort(), [...EMAIL_CODES].sort());
  for (const e of catalogue.emails) {
    const t = (CATALOGUE as Record<string, { category: string; provider: string }>)[e.code]!;
    assert.equal(t.category, e.category, e.code);
    assert.equal(t.provider, e.category === 'marketing' ? 'resend' : 'ses', e.code);
  }
});
for (const e of catalogue.emails) {
  test(`${e.code} renders in the TokenRocket theme`, () => {
    const r = renderEmail(e.code, e.sample, ctx)!;
    assert.ok(r.subject.length > 5 && r.subject.length <= 150 && !/[\r\n]/.test(r.subject));
    assert.ok(r.html.includes('Token<span') && r.html.includes('#dc2626') && r.html.includes('1 Test Street'));
    assert.ok(!OTHER_BRANDS.test(r.html + r.text + r.subject), 'no other brand');
    assert.equal(privateName(r.html + r.text + r.subject), null, 'no owner name (REQ-181)');
    assert.ok(!new RegExp("[\\u2014\\u2013]").test(r.html + r.text + r.subject), 'no long dashes');
    assert.ok(!/undefined|\[object/.test(r.html + r.text + r.subject));
    assert.ok(r.text.length > 20);
  });
}
test('visitor input is escaped and cannot add a header', () => {
  const r = renderEmail('enquiry_received', { name: '<b>x</b>', number: 'TR-1', project_name: 'P\r\nBcc: a@example.test <script>', token: 'ab' }, ctx)!;
  assert.ok(!r.html.includes('<script>') && !r.html.includes('<b>x</b>'));
  const s = renderEmail('staff_enquiry_new', { number: 'TR-1', project_name: 'P\r\nBcc: a@example.test' }, ctx)!;
  assert.ok(!/[\r\n]/.test(s.subject));
});
test('marketing mail carries the unsubscribe link, transactional does not', () => {
  assert.ok(renderEmail('enquiry_received', { number: 'TR-1' }, { ...ctx, unsubscribeUrl: 'https://tokenrocket.example.test/u' })!.html.includes('Unsubscribe'));
  assert.ok(!renderEmail('enquiry_received', { number: 'TR-1' }, ctx)!.html.includes('Unsubscribe'));
});
test('an unknown code renders nothing', () => { assert.equal(renderEmail('nope', {}, ctx), null); });

test('a long hash or address wraps inside the email on a phone (REQ-068 styling audit)', () => {
  const r = renderEmail('crypto_seen', { invoice: 'INV-1', coin: 'USDC', chain: 'ethereum', received: '1', confirmations: 12, tx_hash: `0x${'a'.repeat(64)}`, project_id: '00000000-0000-4000-8000-000000000010' }, ctx)!;
  assert.ok(r.html.includes('overflow-wrap:anywhere'));
});
