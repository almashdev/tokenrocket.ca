import assert from 'node:assert/strict';
import { test } from 'node:test';
import { callbackPage } from './callback-page.ts';
import { readCallback } from '../../../apps/tokenrocket-native/src/staff-signin.ts';

const o = { scheme: 'staff-callback', title: 'Finish', lead: 'Lead', again: 'Again', web: '/sign-in', webLabel: 'Web' };
const page = async (q: string) => (await callbackPage(new Request(`https://tokenrocket.ca/app/staff-callback${q}`), o)).text();
test('the fallback button hands the same code and state to the app, and the app reads it', async () => {
  const code = 'eyJzIjoic2lkIn0.abcDEF_-123456789012';
  const href = /href="(tokenrocket:[^"]+)"/.exec(await page(`?code=${code}&state=abcdefghij12&x=1`))![1]!.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
  assert.deepEqual(readCallback(href), { code, state: 'abcdefghij12' });
});
test('nothing usable in the link: no button, and nothing from the link is written into the page', async () => {
  assert.ok(!(await page('')).includes('tokenrocket:'));
  const h = await page('?code=%22%3E%3Cscript%3Ealert(1)%3C/script%3E&state=%3Cb%3E');
  assert.ok(!h.includes('<script') && !h.includes('<b>'));
});
