import { cookies } from 'next/headers';
import { exchangeCode, newSession, readFlowCookie, seal, setCookieHeader, verifyAssertion } from '@almash/kit/sso';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { SLUG } from '@/lib/schema-marker';
import { hubKeys, hubPost } from '@/server/hub';
import { ROLE_FROM_HUB } from '@/server/staff-session';

// Step 5 to 7 of the hub sign-in: state cookie, one-time code for the assertion (server to server), every check in
// kit/sso verifyAssertion (signature, audience, age, nonce, single use, second factor, known role), then the session.
export const dynamic = 'force-dynamic';
const back = (why: string) => new Response(null, { status: 302, headers: { location: `/sign-in?problem=${why}`, 'set-cookie': `__Host-${SLUG}_sso=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`, 'cache-control': 'no-store' } });

export async function GET(req: Request): Promise<Response> {
  const u = new URL(req.url);
  const secret = env.sessionSecret;
  if (!secret || !env.hubInternalUrl) return back('setup');
  const flow = readFlowCookie((await cookies()).get(`__Host-${SLUG}_sso`)?.value, u.searchParams.get('state'));
  if (!flow) return back('state');
  let assertion: string | null;
  try { assertion = await exchangeCode((path, body) => hubPost(path, body), u.searchParams.get('code') ?? ''); } catch { assertion = null; }
  if (!assertion) return back('hub');
  const v = await verifyAssertion(assertion, { slug: SLUG, nonce: flow.nonce, roles: Object.keys(ROLE_FROM_HUB), keys: hubKeys(), issuer: env.hubIssuer,
    jti: { remember: (jti, expires) => rpc<boolean>('sso_jti_remember', { p_jti: jti, p_expires: expires.toISOString() }) } });
  if (!v.ok) return back(v.reason === 'no_second_factor' ? 'two_step' : v.reason === 'unknown_role' ? 'role' : 'assertion');
  const c = v.claims;
  const role = ROLE_FROM_HUB[c.role]!;
  // the hub may have ended this person while they were signing in: then nothing opens
  if (await rpc<boolean>('staff_sign_in', { p_id: c.sub, p_email: c.email, p_name: c.name, p_role: role, p_owner: c.owner, p_sid: c.sid, p_via: 'hub', p_mv: c.mv }) !== true) return back('role');
  const session = newSession({ sid: c.sid, sub: c.sub, role, functions: c.functions, aal: c.aal, sfa: c.sfa, mv: c.mv });
  const h = new Headers({ location: flow.next, 'cache-control': 'no-store' });
  h.append('set-cookie', setCookieHeader(SLUG, await seal(session, secret)));
  h.append('set-cookie', `__Host-${SLUG}_sso=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`);
  return new Response(null, { status: 302, headers: h });
}
