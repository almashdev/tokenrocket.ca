import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { layBar, planFor, unnamed } from '@almash/kit/native-app/bar-map';
import { BAR_MAP, barLinks } from './bar-map.ts';

const read = (f: string) => String(readFileSync(new URL(f, import.meta.url).pathname));
const pages = Object.keys(JSON.parse(read('../parity.json')) as Record<string, string>).filter((p) => p !== '/[...rest]' && p !== '/sign-in/local');
/** Every tab, read from the portals' own files, so a new tab without buttons fails here. */
const tabs = ['public', 'client', 'investor', 'staff', 'admin'].flatMap((f) => {
  const s = read(`./portals/${f}.ts`), portal = /id: '([a-z]+)', label/.exec(s)![1]!;
  return [...s.matchAll(/(?:\{ id: |\b(?:tab|view)\()'([a-z]+)', (?:label: )?'/g)].map((m) => m[1]!).filter((id) => id !== portal).map((id) => `${portal}:${id}`);
});
test('every tab and every page has its buttons chosen', () => {
  assert.equal(tabs.length, 25);
  assert.deepEqual(unnamed(BAR_MAP, [...tabs, ...pages]), []);
});
test('a page behind a private link or a sign-in is never offered to share, and no screen has a Call button', () => {
  const has = (p: string) => { const l = layBar(planFor(BAR_MAP, { path: p }), () => true, false); return [...l.main, ...l.more]; };
  for (const p of pages.filter((x) => /^\/(account|investor|staff|admin|my-request|proposal|pay|review|approve|unsubscribe|sign-in|sign)(\/|$)/.test(x))) assert.ok(!has(p).includes('share'), p);
  assert.ok(has('/services/token-launch-strategy').includes('share') && has('/reviews').includes('share'));
  assert.ok(!JSON.stringify(BAR_MAP).includes('call'));
});
test('nobody is offered a staff page but staff, and a page never offers itself', () => {
  assert.deepEqual(barLinks('/services', []), { alerts: null, tasks: null, help: null, bug: null, chat: '/chat', search: '/search', account: '/account/sign-in' });
  assert.deepEqual(barLinks('/staff/alerts?x=1', ['staff', 'sales']), { alerts: null, tasks: '/staff/tasks', help: '/staff/guide', bug: '/staff/bug-reports', chat: null, search: '/search', account: null });
  assert.equal(barLinks('/account', ['client']).account, '/account/profile');
  assert.equal(barLinks('/account/profile', ['client']).account, null);
});
