import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { readHandoff } from '@almash/kit/native-app/handoff-logic';
import { HANDOFF_WORDS, SEO_CALLBACK } from './handoff-logic.ts';
import { adminRoutes } from './routes-admin.ts';
import { matches, screenFor } from './routes.ts';

const code = '4/0AbCdEf-ghIJ_kl';
test('the Search Console link back is read with the kit hand-off, in the Google words', () => {
  assert.deepEqual(readHandoff(`https://tokenrocket.ca/app/seo-callback?code=${encodeURIComponent(code)}&state=abcdefghij12`, SEO_CALLBACK), { code, state: 'abcdefghij12' });
  assert.deepEqual(readHandoff(`tokenrocket://seo-callback?code=${encodeURIComponent(code)}&state=abcdefghij12`, SEO_CALLBACK), { code, state: 'abcdefghij12' });
  assert.deepEqual(readHandoff('https://tokenrocket.ca/app/seo-callback?problem=google&state=abcdefghij12', SEO_CALLBACK), { problem: 'google' });
  assert.equal(readHandoff('https://tokenrocket.ca/app/staff-callback?code=x&state=abcdefghij12', SEO_CALLBACK), null);
  assert.equal(readHandoff('https://evil.example.test/app/seo-callback?code=x&state=abcdefghij12', SEO_CALLBACK), null);
  for (const t of Object.values(HANDOFF_WORDS)) assert.ok(!/[\u2013\u2014]/.test(t));
});
test('SEO and its link back open the SEO screen', () => {
  const seo = adminRoutes.filter(([r]) => matches(r, '/admin/seo') || matches(r, '/app/seo-callback'));
  assert.equal(seo[0]![0], '/admin/seo'); assert.equal(screenFor('/app/seo-callback'), screenFor('/admin/seo')); assert.equal(screenFor('/seo-callback'), screenFor('/admin/seo'));
  assert.equal(JSON.parse(readFileSync('parity.json', 'utf8'))['/admin/seo'], 'AdminSeo');
});
