import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { STAFF_GROUPS, STAFF_NAV, menuFor, navFor } from './portals/staff-nav.ts';
import { portalsFor } from './portals/shown.ts';
import { due, left, unlocked } from './lock.ts';
import { screenFor } from './routes.ts';
import { PENDING_MS, RELOCK_MS, needsUnlock, pendingFor, readCallback } from './staff-signin.ts';

test('staff callback: code and state, a known problem, anything else is a failed sign-in', () => {
  const code = 'eyJzIjoic2lkIn0.abcDEF_-123456789012';
  assert.deepEqual(readCallback(`tokenrocket://staff-callback?code=${code}&state=abcdefghij12`), { code, state: 'abcdefghij12' });
  assert.deepEqual(readCallback('tokenrocket://staff-callback?problem=two_step'), { problem: 'two_step' });
  assert.deepEqual(readCallback('tokenrocket://staff-callback?problem=whatever'), { problem: 'assertion' });
  assert.deepEqual(readCallback('tokenrocket://staff-callback?code=short&state=x'), { problem: 'assertion' });
  const u = 'https://tokenrocket.ca/app/staff-callback';
  assert.deepEqual(readCallback(`${u}?code=${code}&state=abcdefghij12`), { code, state: 'abcdefghij12' });
  assert.deepEqual(readCallback(`${u}?problem=state`), { problem: 'state' });
  assert.equal(readCallback('https://evil.example/app/staff-callback?problem=state'), null);
  assert.equal(readCallback('http://tokenrocket.ca/app/staff-callback?problem=state'), null);
  assert.equal(readCallback('https://tokenrocket.ca/account/verify?t=abc'), null);
  assert.equal(readCallback('tokenrocket://verify?t=abc'), null);
  assert.equal(readCallback(null), null);
});
test('staff callback: only the sign-in this phone started, within 10 minutes', () => {
  const raw = JSON.stringify({ verifier: 'v1', state: 'st1', at: 1000 });
  assert.deepEqual(pendingFor(raw, { state: 'st1' }, 2000), { ok: true, verifier: 'v1' });
  assert.deepEqual(pendingFor(raw, { state: 'other' }, 2000), { ok: false, problem: 'mismatch' });
  assert.deepEqual(pendingFor(raw, { state: 'st1' }, 1000 + PENDING_MS + 1), { ok: false, problem: 'state' });
  assert.deepEqual(pendingFor(null, { state: 'st1' }), { ok: false, problem: 'none' });
  assert.deepEqual(pendingFor('{bad', { state: 'st1' }), { ok: false, problem: 'none' });
});
test('staff unlock: first open, and again after a minute away', () => {
  assert.equal(needsUnlock(null, null, 5), true);
  assert.equal(needsUnlock(1, null, 10 * RELOCK_MS), false);
  assert.equal(needsUnlock(1, 100, 100 + RELOCK_MS), false);
  assert.equal(needsUnlock(1, 100, 101 + RELOCK_MS), true);
});

test('staff menu: the same pages and roles as the website portal, every page once, the daily ones first', () => {
  // the website's menu, wherever it is written under src/features/portal: ["Label", "/staff/...", ["role", ...]]
  const dir = '../../src/features/portal';
  const web = new Map(readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.')).flatMap((f) => [...readFileSync(`${dir}/${f}`, 'utf8').matchAll(/\[\s*["'][^"']+["'],\s*["'](\/staff[^"'?]*)["'],\s*\[([^\]]*)\]\s*\]/g)].map((m): [string, string] => [m[1]!, m[2]!.replace(/["'\s]/g, '').split(',').filter(Boolean).sort().join()])));
  const app = new Map(STAFF_NAV.map(([, href, roles]) => [href, [...roles].sort().join()]));
  assert.equal(app.size, STAFF_NAV.length, 'every page once');
  assert.ok(web.size >= 20, 'the website menu was found');
  for (const [href, roles] of web) assert.equal(app.get(href), roles, href);
  for (const href of app.keys()) assert.ok(existsSync(`../../src/app${href}/page.tsx`), `${href} is a page`);
  assert.equal(STAFF_GROUPS[0]!.title, 'Today');
  assert.ok(navFor('finance').some(([, h]) => h === '/staff/payments'));
  assert.ok(!navFor('delivery').some(([, h]) => h === '/staff/payments'));
  assert.deepEqual(menuFor('sales', 'lead').map((g) => g.title), ['Clients and leads']);
  assert.deepEqual(menuFor('delivery', 'payments'), []);
});
test('portals: a person opens on their own portal, and nobody sees one they cannot use', () => {
  const all = ['public', 'client', 'investor', 'staff', 'admin'].map((role) => ({ id: role, role }));
  assert.deepEqual(portalsFor(all, []).map((p) => p.id), ['public']);
  assert.deepEqual(portalsFor(all, ['client']).map((p) => p.id), ['client', 'public']);
  assert.deepEqual(portalsFor(all, ['staff', 'admin']).map((p) => p.id), ['staff', 'admin', 'public']);
});
test('one unlock serves the whole app, a short absence is forgotten, a long one asks again', () => {
  assert.equal(due(0), true); unlocked(1000);
  assert.equal(due(2000), false); left(3000); left(9000);
  assert.equal(due(5000), false); left(10_000);
  assert.equal(due(10_000 + RELOCK_MS + 1), true);
});
test('staff routes: every staff page and the sign-in open a screen', () => {
  for (const p of ['/staff', '/staff/leads/abc', '/staff/proposals/x', '/sign-in', '/staff-callback', '/app/staff-callback']) assert.ok(screenFor(p), p);
  assert.equal(screenFor('/sign-in/local'), null);
});
