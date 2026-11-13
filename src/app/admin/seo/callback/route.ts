import { safeEqual } from '@almash/kit/auth';
import { pickGsc } from '@/integrations/gsc/adapter';
import { rpc, DbError } from '@/lib/db/repo';
import { currentStaff } from '@/server/staff-session';

// Back from Google: the state must match the cookie, the person must be a signed-in Admin, and Search Console must have
// stayed ticked. The token goes straight to the database vault; it is never logged, returned or put in a URL.
export const dynamic = 'force-dynamic';
export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const done = (q: string) => new Response(null, { status: 303, headers: { location: `/admin/seo?${q}`, 'set-cookie': '__Host-tokenrocket_gsc=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' } });
  const fail = (m: string) => done(`error=${encodeURIComponent(m)}`);
  const s = await currentStaff();
  if (!s || s.role !== 'admin') return Response.redirect(new URL('/sign-in', req.url), 303);
  const state = url.searchParams.get('state') ?? '', code = url.searchParams.get('code') ?? '';
  const kept = /(?:^|;\s*)__Host-tokenrocket_gsc=([^;]+)/.exec(req.headers.get('cookie') ?? '')?.[1] ?? '';
  if (!state || !kept || !safeEqual(state, kept)) return fail('That connection attempt has expired. Press Connect again.');
  if (!code) return fail('Google did not finish the connection. Press Connect again.');
  try {
    const g = await pickGsc();
    const r = await g.exchange(code);
    if (!r.scopeOk) return fail('Search Console was not ticked on Google\'s screen. Connect again and leave it ticked.');
    if (g.mode === 'live' && !r.refreshToken) return fail('Google sent no lasting permission. Remove this site under your Google account\'s third-party access, then connect again.');
    await rpc('gsc_connect', { p_staff: s.id, p_email: r.email ?? '', p_token: r.refreshToken });
    return done('done=1');
  } catch (e) { return fail(e instanceof DbError ? e.message : 'Google refused the connection. Try again in a minute.'); }
}
