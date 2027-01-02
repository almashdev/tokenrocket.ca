import assert from 'node:assert/strict';
import { test } from 'node:test';
import { investorLinkToken, onSessionChange, queryToken, sessionChanged } from './account-paths.ts';
import { accountRoutes } from './routes-account.ts';
import { matches } from './routes.ts';
import { ALMASH_FAILED, almashAnswer } from './almash-signin.ts';

test('the token of an emailed link is read from its path', () => {
  assert.equal(queryToken('/account/delete?t=abcdefghijklmnopqrstuvwxyz'), 'abcdefghijklmnopqrstuvwxyz');
  assert.equal(queryToken('/account/verify?x=1&t=abcdefghijklmnopqrstuvwxyz'), 'abcdefghijklmnopqrstuvwxyz');
  assert.equal(queryToken('/account/delete?t=short'), null);
  assert.equal(queryToken('/account/delete?t=<script>aaaaaaaaaaaaaaaaaaaaa'), null);
  assert.equal(queryToken('/account/delete'), null);
});
test('the investor link token is exactly the kit token', () => {
  const t = 'a'.repeat(43);
  assert.equal(investorLinkToken(`/investor/in/${t}`), t);
  assert.equal(investorLinkToken(`/investor/in/${t}?x=1`), t);
  assert.equal(investorLinkToken('/investor/in/short'), null);
  assert.equal(investorLinkToken(`/investor/in/${t}b`), null);
});
test('a session change reaches every listener until it stops listening', () => {
  let n = 0;
  const stop = onSessionChange(() => { n++; });
  sessionChanged();
  stop();
  sessionChanged();
  assert.equal(n, 1);
});
test('every account route has a screen and the bespoke ones win', () => {
  const pats = accountRoutes.map(([r]) => r);
  for (const p of ['/account', '/account/projects/abc', '/account/projects/abc/reports', '/account/profile', '/account/notifications', '/account/delete', '/account/join', '/account/sign-in', '/account/verify',
    '/investor', '/investor/documents', '/investor/updates', '/investor/sign-in', `/investor/in/${'a'.repeat(43)}`, '/pay/tok', '/proposal/tok', '/review/tok', '/approve/tok', '/my-request/tok', '/unsubscribe'])
    assert.ok(pats.some((r) => matches(r, p)), p);
});
test('the Almash login comes back with a code or a reason, from the site link or the app link', () => {
  const code = 'a'.repeat(43);
  assert.deepEqual(almashAnswer(`/app/account-callback?code=${code}`), { code });
  assert.deepEqual(almashAnswer(`/account-callback?code=${code}`), { code });
  assert.match((almashAnswer('/app/account-callback?error=cancelled') as { error: string }).error, /nothing changed/);
  for (const q of ['code=short', 'error=constructor', '']) assert.deepEqual(almashAnswer(`/app/account-callback?${q}`), { error: ALMASH_FAILED });
  assert.equal(almashAnswer('/account/verify?t=1'), null);
});
