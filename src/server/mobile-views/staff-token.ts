import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

// Signed pieces of the app's staff sign-in (REQ-094). Pure: the secret and the clock are passed in, so it runs under
// node --test. HMAC SHA-256 with a different label for each kind, so one kind can never be read as another (and never as
// the client token, which uses the label "client"). No JWT, so there is no algorithm to confuse.
//
//   flow  : made by POST /auth/staff/start, rides through the browser in /sso/app?f=..., lives 10 minutes.
//   code  : made by /sso/app after the hub sign-in, sent to the app in https://tokenrocket.ca/app/staff-callback, lives 2 minutes, used once.
//   token : the app's bearer token, bound to the hub session id (sid), lives at most 12 hours.

export const FLOW_S = 600;
export const CODE_S = 120;
export const TOKEN_S = 12 * 3600;
/** Same as the web session: ask the hub every 5 minutes, keep working 30 minutes while the hub is silent. */
export const CHECK_EVERY_S = 5 * 60;
export const HUB_GRACE_S = 30 * 60;
/** Hub role to this business's role; the same map as src/server/staff-session.ts ROLE_FROM_HUB (a test keeps them equal). */
export const ROLES: Record<string, string> = { admin: 'admin', sales: 'sales', service: 'delivery', finance: 'finance' };

export interface Flow { c: string; n: string; t: number; x: number }
export interface Code { s: string; i: string; r: string; ca: number; e: number; c: string; j: string; x: number }
export interface StaffToken { s: string; i: string; r: string; ca: number; x: number }

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const mac = (kind: string, payload: string, secret: string) => createHmac('sha256', secret).update(`mstaff-${kind}|${payload}`).digest('base64url');
const nowS = (now: number) => Math.floor(now / 1000);
const UUID = /^[0-9a-f-]{36}$/;
const SID = /^[A-Za-z0-9_-]{8,128}$/;

/** Sign a small object under a kind label (exported for the app's Search Console hand-off, kind 'gsc'). */
export function seal(kind: string, o: unknown, secret: string): string {
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters');
  const p = b64(o);
  return `${p}.${mac(kind, p, secret)}`;
}
export function open<T>(kind: string, value: string | null | undefined, secret: string | undefined): T | null {
  if (!value || !secret || secret.length < 32 || value.length > 600) return null;
  const parts = value.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const a = Buffer.from(mac(kind, parts[0], secret)), b = Buffer.from(parts[1]);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try { const o = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as unknown; return o && typeof o === 'object' ? (o as T) : null; } catch { return null; }
}
const fresh = (x: unknown, now: number) => typeof x === 'number' && x > nowS(now);

/** The verifier only the app and the server know (it never goes through the browser), and its hash. */
export const newVerifier = () => randomBytes(32).toString('base64url');
export const challengeOf = (verifier: string) => createHash('sha256').update(verifier).digest('base64url');
export function sameText(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function sealFlow(verifier: string, secret: string, now = Date.now()): { f: string; state: string } {
  const state = randomBytes(16).toString('base64url');
  return { f: seal('flow', { c: challengeOf(verifier), n: state, t: nowS(now), x: nowS(now) + FLOW_S } satisfies Flow, secret), state };
}
export function openFlow(value: string | null | undefined, secret: string | undefined, now = Date.now()): Flow | null {
  const f = open<Flow>('flow', value, secret);
  return f && typeof f.c === 'string' && typeof f.n === 'string' && typeof f.t === 'number' && fresh(f.x, now) ? f : null;
}

export function sealCode(a: { sid: string; staff: string; role: string; checkedAt: number; sessionExp: number; challenge: string }, secret: string, now = Date.now()): string {
  return seal('code', { s: a.sid, i: a.staff, r: a.role, ca: a.checkedAt, e: a.sessionExp, c: a.challenge, j: randomBytes(16).toString('base64url'), x: nowS(now) + CODE_S } satisfies Code, secret);
}
export function openCode(value: string | null | undefined, secret: string | undefined, now = Date.now()): Code | null {
  const c = open<Code>('code', value, secret);
  return c && typeof c.s === 'string' && SID.test(c.s) && typeof c.i === 'string' && UUID.test(c.i) && typeof c.r === 'string' && typeof c.ca === 'number' && typeof c.e === 'number' && typeof c.c === 'string' && typeof c.j === 'string' && fresh(c.x, now) ? c : null;
}

/** The bearer token: never outlives the hub session it came from, and never more than 12 hours. */
export function sealToken(c: Pick<Code, 's' | 'i' | 'r' | 'ca' | 'e'>, secret: string, now = Date.now()): { token: string; expires: number } {
  const x = Math.min(c.e, nowS(now) + TOKEN_S);
  return { token: seal('token', { s: c.s, i: c.i, r: c.r, ca: c.ca, x } satisfies StaffToken, secret), expires: x };
}
export function openToken(value: string | null | undefined, secret: string | undefined, now = Date.now()): StaffToken | null {
  const t = open<StaffToken>('token', value, secret);
  return t && typeof t.s === 'string' && SID.test(t.s) && typeof t.i === 'string' && UUID.test(t.i) && typeof t.r === 'string' && Object.values(ROLES).includes(t.r) && typeof t.ca === 'number' && fresh(t.x, now) ? t : null;
}

/** What to do about the hub on this request, given the last good hub check (seconds). Mirrors src/proxy.ts and currentStaff. */
export function hubStanding(lastCheck: number, now = Date.now()): 'ok' | 'check' | 'ended' {
  const since = nowS(now) - lastCheck;
  if (since > CHECK_EVERY_S + HUB_GRACE_S) return 'ended';
  return since >= CHECK_EVERY_S ? 'check' : 'ok';
}
/** The business role for a hub role, or null (an unknown role is no access, never a default). */
export const roleOf = (hubRole: unknown): string | null => (typeof hubRole === 'string' && Object.hasOwn(ROLES, hubRole) ? ROLES[hubRole]! : null);
