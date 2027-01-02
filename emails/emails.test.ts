import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { joinDue } from '@almash/kit/email';
import { CATALOGUE, EMAIL_CODES, renderEmail } from '../src/emails/templates.ts';
import { BRAND, investorHtml } from '../src/emails/theme.ts';
import { investorEmail } from '@almash/kit/src/investor/email.ts';
import { greetingWords } from '@almash/kit/src/greetings/model.ts';
import { privateName } from '@almash/kit/src/seo/private-names.ts';

const catalogue = JSON.parse(readFileSync(new URL('./catalogue.json', import.meta.url), 'utf8')) as { emails: Array<{ code: string; category: string; sample: Record<string, unknown> }> };
const ctx = { appUrl: 'https://tokenrocket.example.test', legalName: 'TokenRocket', mailingAddress: '1 Test Street', deskEmail: 'desk@example.test', complianceNote: 'Not financial advice.' };
const OTHER_BRANDS = /carma|almash|zillions|clean ?guys|piggy ?bank|\b[ae]jar\b|ad ?runners|boook|buy ?back/i;
// every colour and font of the theme (src/emails/theme.ts), its white and its panel line: anything else is not this brand's
const COLOURS = new Set<string>([...Object.values(BRAND).filter((v) => v.startsWith('#')), '#ffffff', '#3a1a2a']);
function ourLook(html: string): void {
  assert.deepEqual([...new Set((html.match(/#[0-9a-f]{3,8}\b/gi) ?? []).map((c) => c.toLowerCase()))].filter((c) => !COLOURS.has(c)), [], 'only this brand\'s colours (REQ-007)');
  assert.deepEqual([...new Set([...html.matchAll(/font-family:([^;"]+)/g)].map((m) => m[1]))].filter((f) => f !== BRAND.font), [], 'only this brand\'s font (REQ-007)');
}

test('the catalogue and the templates list the same codes', () => {
  assert.deepEqual(catalogue.emails.map((e) => e.code).sort(), [...EMAIL_CODES].sort());
});
test('every template names its category, and every email leaves through Amazon SES', () => {
  assert.deepEqual(Object.keys(CATALOGUE).sort(), [...EMAIL_CODES].sort());
  for (const e of catalogue.emails) {
    const t = (CATALOGUE as Record<string, { category: string; provider: string }>)[e.code]!;
    assert.equal(t.category, e.category, e.code);
    assert.equal(t.provider, 'ses', e.code);
  }
});
for (const e of catalogue.emails) {
  test(`${e.code} renders in the TokenRocket theme`, () => {
    const r = renderEmail(e.code, e.sample, ctx)!;
    assert.ok(r.subject.length > 5 && r.subject.length <= 100 && !/[\r\n]/.test(r.subject));
    assert.ok(r.html.includes('Token<span') && r.html.includes('#dc2626') && r.html.includes('1 Test Street'));
    assert.ok(!OTHER_BRANDS.test(r.html + r.text + r.subject), 'no other brand');
    ourLook(r.html);
    assert.equal(privateName(r.html + r.text + r.subject), null, 'no owner name (REQ-181)');
    assert.ok(!new RegExp("[\\u2014\\u2013]").test(r.html + r.text + r.subject), 'no long dashes');
    assert.ok(!/undefined|\[object/.test(r.html + r.text + r.subject));
    assert.ok(r.text.length > 20 && r.text.includes('Questions: desk@example.test') && r.text.includes('1 Test Street'), 'the plain part carries the legal lines too');
    assert.ok(r.html.includes('/apple-icon.png" width="36" height="36" alt=""'), 'the mark, and the name as text beside it for when pictures are off');
    for (const [, href] of r.html.matchAll(/href="([^"]+)"/g)) assert.match(href!, /^(https:\/\/tokenrocket\.example\.test|mailto:desk@example\.test)/, 'links go to this site only');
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
test('a holiday greeting carries the address and the unsubscribe link, and no button on a day of remembrance (REQ-045)', () => {
  const row = { name: '<b>Ada</b> Example', greeting: 'Lest we forget', message: 'today we remember.', solemn: true, points: 0, offer: {} };
  const c = { ...ctx, unsubscribeUrl: 'https://tokenrocket.example.test/u' };
  const r = renderEmail('holiday_greeting', { ...greetingWords(row), solemn: true }, c)!;
  assert.equal(r.subject, 'Lest we forget');
  assert.ok(r.html.includes('1 Test Street') && r.html.includes('/u"') && r.text.includes('Unsubscribe: https://tokenrocket.example.test/u') && !r.html.includes('<b>Ada'));
  assert.ok(!r.html.includes('Visit TokenRocket') && renderEmail('holiday_greeting', greetingWords({ ...row, solemn: false }) as unknown as Record<string, unknown>, c)!.html.includes('Visit TokenRocket'));
});
test('a very long project name keeps the point of the subject', () => {
  const long = 'A project with an extremely long name that a visitor typed without thinking about subjects at all';
  assert.match(renderEmail('proposal_expired', { number: 'TR-1', project_name: long }, ctx)!.subject, /\.\.\. has closed$/);
});
test('the investor emails leave in the same frame', () => {
  const brand = { name: 'TokenRocket', origin: ctx.appUrl, accent: '#dc2626', accentText: '#ffffff', footer: 'TokenRocket', contactEmail: 'desk@example.test' }, link = `${ctx.appUrl}/investor/in/x`;
  for (const mail of [{ kind: 'sign_in', link }, { kind: 'invite', name: 'Ada', link }, { kind: 'document_updated', name: 'Ada', title: 'Business plan', section: 'Plans', version: 2, date: 'January 2, 2027', link }] as const) {
    const m = investorEmail(brand, mail), html = investorHtml(m.html, m.subject, ctx);
    assert.ok(html.includes('Token<span') && html.includes('1 Test Street') && html.includes('/investor/in/x') && !html.includes('background:#f4f4f5'), mail.kind);
    assert.ok(!OTHER_BRANDS.test(html + m.text + m.subject), mail.kind);
  }
});
test('an unknown code renders nothing', () => { assert.equal(renderEmail('nope', {}, ctx), null); });

test('a long hash or address wraps inside the email on a phone (REQ-068 styling audit)', () => {
  const r = renderEmail('crypto_seen', { invoice: 'INV-1', coin: 'USDC', chain: 'ethereum', received: '1', confirmations: 12, tx_hash: `0x${'a'.repeat(64)}`, project_id: '00000000-0000-4000-8000-000000000010' }, ctx)!;
  assert.ok(r.html.includes('overflow-wrap:anywhere'));
});
test('emails that are due together arrive as one, with one header and footer; papers and money go alone (REQ-136)', () => {
  const due = (code: string) => { const e = catalogue.emails.find((x) => x.code === code)!; return { to: 'sam@example.test', attempts: 0, category: e.category, ...renderEmail(code, e.sample, ctx)! }; };
  const sent = joinDue(['enquiry_received', 'enquiry_reply', 'document_to_sign'].map(due));
  assert.deepEqual(sent.map((x) => x.of.length), [2, 1]);
  assert.equal(sent[0]!.row.html.split('Token<span').length, 2); assert.equal(sent[0]!.row.html.split('</h1>').length, 3);
});
