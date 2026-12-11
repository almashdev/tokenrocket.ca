import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHECK_EVERY_S, CODE_S, FLOW_S, HUB_GRACE_S, ROLES, TOKEN_S, challengeOf, hubStanding, newVerifier, openCode, openFlow, openToken, roleOf, sealCode, sealFlow, sealToken } from './staff-token.ts';

const SECRET = 'x'.repeat(40);
const OTHER = 'y'.repeat(40);
const NOW = Date.UTC(2026, 11, 7, 12);
const S = Math.floor(NOW / 1000);
const STAFF = '00000000-0000-4000-8000-000000000001';
const code = (o: Partial<Parameters<typeof sealCode>[0]> = {}, now = NOW) =>
  sealCode({ sid: 'sid-abcdef12', staff: STAFF, role: 'sales', checkedAt: S, sessionExp: S + 12 * 3600, challenge: challengeOf('v'.repeat(43)), ...o }, SECRET, now);

test('token: signs and opens, and a wrong secret, an edit or another kind fails', () => {
  const { token, expires } = sealToken({ s: 'sid-abcdef12', i: STAFF, r: 'sales', ca: S, e: S + 99999 }, SECRET, NOW);
  assert.equal(expires, S + TOKEN_S);
  assert.deepEqual(openToken(token, SECRET, NOW), { s: 'sid-abcdef12', i: STAFF, r: 'sales', ca: S, x: S + TOKEN_S });
  assert.equal(openToken(token, OTHER, NOW), null);
  assert.equal(openToken(token, undefined, NOW), null);
  const [p, sig] = token.split('.');
  const forged = Buffer.from(JSON.stringify({ s: 'sid-abcdef12', i: STAFF, r: 'admin', ca: S, x: S + TOKEN_S })).toString('base64url');
  assert.equal(openToken(`${forged}.${sig}`, SECRET, NOW), null);
  assert.equal(openToken(`${p}.${sig}x`, SECRET, NOW), null);
  assert.equal(openToken(code(), SECRET, NOW), null, 'a code is never a token');
  assert.equal(openCode(token, SECRET, NOW), null, 'a token is never a code');
  assert.equal(openToken('not-a-token', SECRET, NOW), null);
});

test('token: expires at 12 hours, and never outlives the hub session', () => {
  const { token } = sealToken({ s: 'sid-abcdef12', i: STAFF, r: 'sales', ca: S, e: S + 99999 }, SECRET, NOW);
  assert.ok(openToken(token, SECRET, NOW + (TOKEN_S - 1) * 1000));
  assert.equal(openToken(token, SECRET, NOW + TOKEN_S * 1000), null);
  const short = sealToken({ s: 'sid-abcdef12', i: STAFF, r: 'sales', ca: S, e: S + 600 }, SECRET, NOW);
  assert.equal(short.expires, S + 600);
  assert.equal(openToken(short.token, SECRET, NOW + 601_000), null);
});

test('token: a role this business does not know is refused', () => {
  const { token } = sealToken({ s: 'sid-abcdef12', i: STAFF, r: 'service', ca: S, e: S + 99 }, SECRET, NOW);
  assert.equal(openToken(token, SECRET, NOW), null);
});

test('code: lives 2 minutes and carries the verifier hash; flow lives 10 minutes', () => {
  const c = code();
  assert.equal(openCode(c, SECRET, NOW)?.c, challengeOf('v'.repeat(43)));
  assert.equal(openCode(c, SECRET, NOW + CODE_S * 1000), null);
  assert.equal(openCode(code({ sid: 'bad sid with spaces' }), SECRET, NOW), null);
  const v = newVerifier();
  const { f, state } = sealFlow(v, SECRET, NOW);
  const fl = openFlow(f, SECRET, NOW);
  assert.equal(fl?.c, challengeOf(v));
  assert.equal(fl?.n, state);
  assert.equal(fl?.t, S);
  assert.equal(openFlow(f, SECRET, NOW + FLOW_S * 1000), null);
  assert.equal(openFlow(f, OTHER, NOW), null);
  assert.notEqual(challengeOf(v), challengeOf(newVerifier()));
});

test('hub age: checked every 5 minutes, ended after 30 minutes of silence (a revoked or old session stops)', () => {
  assert.equal(hubStanding(S, NOW), 'ok');
  assert.equal(hubStanding(S - CHECK_EVERY_S, NOW), 'check');
  assert.equal(hubStanding(S - CHECK_EVERY_S - HUB_GRACE_S, NOW), 'check');
  assert.equal(hubStanding(S - CHECK_EVERY_S - HUB_GRACE_S - 1, NOW), 'ended');
});

test('role map: same as the web sign-in, unknown roles are no access', () => {
  assert.equal(roleOf('admin'), 'admin');
  assert.equal(roleOf('sales'), 'sales');
  assert.equal(roleOf('service'), 'delivery');
  assert.equal(roleOf('finance'), 'finance');
  assert.equal(roleOf('owner'), null);
  assert.equal(roleOf('toString'), null);
  assert.equal(roleOf(undefined), null);
  const web = readFileSync(new URL('../staff-session.ts', import.meta.url), 'utf8');
  const m = /ROLE_FROM_HUB: Record<string, string> = (\{[^}]*\})/.exec(web);
  assert.ok(m);
  assert.deepEqual(Function(`return ${m[1]}`)(), ROLES);
});

test('staff sign-in hands back to the universal link, never the custom scheme', () => {
  const src = readFileSync(new URL('./staff-signin.ts', import.meta.url), 'utf8').split('\n').filter((l) => !l.trimStart().startsWith('//')).join('\n');
  assert.match(src, /\$\{env\.appUrl\}\/app\/staff-callback\?/);
  assert.doesNotMatch(src, /tokenrocket:\/\//);
});
