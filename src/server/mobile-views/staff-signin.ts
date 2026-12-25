import 'server-only';
import { SESSION_LIFETIME_S, clearCookieHeader } from '@almash/kit/sso';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { SLUG } from '@/lib/schema-marker';
import { ApiRefusal } from './refusal';
import { LOCAL_FN, currentStaff } from '../staff-session';
import { challengeOf, newVerifier, openCode, openFlow, openToken, sameText, sealCode, sealFlow, sealToken } from './staff-token';

// Staff sign-in in the app (REQ-094). The hub's own sign-in (with its second factor) is the only way in; the app never
// sees a password or a code, and break-glass local sign-in is not offered in the app at all.
//
// 1. App: POST /auth/staff/start. The server makes a secret verifier (kept by the app, never in a URL) and a signed flow
//    that carries the verifier's hash, and answers the address to open: this site's /sso/start?next=/sso/app?f=<flow>.
// 2. The phone's browser runs the website's own hub sign-in unchanged: /sso/start, the hub (two-step), /sso/callback, which
//    checks the assertion with kit verifyAssertion (signature, audience, age, nonce, single use, aal2, known role) and
//    records staff_sign_in. Nothing is checked twice in two ways: the app path reuses that route as it is.
// 3. /sso/app (appHandoff below) needs that fresh session (made after the flow began, never an older cookie), signs a
//    2 minute one-time code bound to the verifier's hash and the session id, removes the browser's staff cookie and sends
//    the browser to the universal link https://tokenrocket.ca/app/staff-callback?code=...&state=....
//    (iOS universal link, Android App Link; the page there is only a fallback for a phone without the app). The old
//    tokenrocket:// callback is accepted by the app for one release but the server never issues it.
// 4. App: POST /auth/staff/exchange { code, verifier }. A code is used once (app.sso_jti_remember) and only with the
//    verifier from step 1, so a code caught by another app on the phone is worthless. The answer is the bearer token.
// 5. App: POST /auth/staff/sign-out revokes the hub session id (app.session_revoke); the token stops at once.

const refuse = (message: string, status = 400): never => { throw new ApiRefusal('refused', message, status); };
const secret = () => env.sessionSecret ?? refuse('Sign-in is not set up on this server yet.', 503);
const str = (v: unknown, max: number) => (typeof v === 'string' && v.length <= max ? v : '');

export function staffStart(): { url: string; verifier: string; state: string } {
  const verifier = newVerifier();
  const { f, state } = sealFlow(verifier, secret());
  const next = `/sso/app?f=${encodeURIComponent(f)}`;
  return { url: `${env.appUrl}/sso/start?next=${encodeURIComponent(next)}`, verifier, state };
}

export async function staffExchange(body: Record<string, unknown>): Promise<{ token: string; expires_at: number; role: string }> {
  const bad = 'That sign-in did not finish. Start again.';
  const c = openCode(str(body.code, 600), secret());
  const verifier = str(body.verifier, 100);
  if (!c || !verifier || !sameText(challengeOf(verifier), c.c)) return refuse(bad);
  if (!(await rpc<boolean>('sso_jti_remember', { p_jti: `app:${c.j}`, p_expires: new Date(Date.now() + 10 * 60_000).toISOString() }))) return refuse(bad);
  if (!(await rpc<boolean>('session_ok', { p_sid: c.s, p_staff: c.i }))) return refuse(bad);
  const t = sealToken(c, secret());
  return { token: t.token, expires_at: t.expires, role: c.r };
}

export async function staffSignOut(req: Request): Promise<Record<string, never>> {
  const m = /^Bearer ([\x21-\x7e]{40,600})$/.exec(req.headers.get('authorization') ?? '');
  const t = m ? openToken(m[1], env.sessionSecret) : null;
  if (!t) throw new ApiRefusal('auth', 'Sign in again.', 401);
  await rpc('session_revoke', { p_sid: t.s, p_reason: 'sign_out' });
  return {};
}

const esc = (v: string) => v.replace(/[^A-Za-z0-9_.~-]/g, '');
/** GET /sso/app?f=<flow>: a plain confirm page. Nothing is minted or cleared until the person taps the button. */
export async function confirmPage(req: Request): Promise<Response> {
  const f = esc(new URL(req.url).searchParams.get('f') ?? '');
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Sign in to the TokenRocket app</title></head><body style="font-family:system-ui;background:#020408;color:#FAFAFA;padding:24px"><h1 style="font-size:22px">Sign in to the TokenRocket app on this phone?</h1><p>Only continue if you just tapped Sign in in the TokenRocket app.</p><form method="post" action="/sso/app?f=${f}"><button style="font-size:18px;padding:14px 20px;border-radius:12px;border:0;background:#DC2626;color:#FFFFFF">Continue to the app</button></form></body></html>`;
  return new Response(html, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'" } });
}

/** POST /sso/app?f=<flow>: the browser hands the fresh hub sign-in to the app. Always answers a redirect into the app. */
export async function appHandoff(req: Request): Promise<Response> {
  const h = new Headers({ 'cache-control': 'no-store' });
  if (req.method !== 'POST' || (req.headers.get('origin') && req.headers.get('origin') !== new URL(env.appUrl).origin)) return new Response(null, { status: 303, headers: { location: '/sign-in', 'cache-control': 'no-store' } });
  const to = (q: Record<string, string>) => { h.set('location', `${env.appUrl}/app/staff-callback?${new URLSearchParams(q)}`); return new Response(null, { status: 302, headers: h }); };
  const s = env.sessionSecret;
  const flow = openFlow(new URL(req.url).searchParams.get('f'), s);
  if (!s || !flow) return to({ problem: 'state' });
  const st = await currentStaff();
  if (!st) return to({ problem: 'assertion', state: flow.n });
  // break-glass is for the website only; and the session must be the one this flow just made, not an older cookie
  const madeAt = st.session.exp - SESSION_LIFETIME_S;
  if (st.local || st.session.functions.includes(LOCAL_FN) || madeAt < flow.t - 5) return to({ problem: 'state', state: flow.n });
  const code = sealCode({ sid: st.sid, staff: st.id, role: st.role, checkedAt: st.session.checked_at, sessionExp: st.session.exp, challenge: flow.c }, s);
  h.append('set-cookie', clearCookieHeader(SLUG));
  return to({ code, state: flow.n });
}
