import { env } from '@/lib/env';
import { safeEqual } from '@almash/kit/auth';
import { currentStaff } from '@/server/staff-session';
import { gscFinish } from '@/server/gsc-connect';
import { gscAppCallback, isAppState } from '@/server/mobile-views/gsc-app';

// Back from Google: the state must match the cookie, the person must be a signed-in Admin, and Search Console must have
// stayed ticked. The token goes straight to the database vault; it is never logged, returned or put in a URL. A connection
// started in the app (state app.<n>) passes Google's code on to the app, which finishes it with its own secret verifier.
export const dynamic = 'force-dynamic';
export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url);
  if (isAppState(url.searchParams.get('state'))) return gscAppCallback(req);
  const done = (q: string) => new Response(null, { status: 303, headers: { location: `/admin/seo?${q}`, 'set-cookie': '__Host-tokenrocket_gsc=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' } });
  const fail = (m: string) => done(`error=${encodeURIComponent(m)}`);
  const s = await currentStaff();
  if (!s || s.role !== 'admin') return Response.redirect(new URL('/sign-in', env.appUrl), 303);
  const state = url.searchParams.get('state') ?? '', code = url.searchParams.get('code') ?? '';
  const kept = /(?:^|;\s*)__Host-tokenrocket_gsc=([^;]+)/.exec(req.headers.get('cookie') ?? '')?.[1] ?? '';
  if (!state || !kept || !safeEqual(state, kept)) return fail('That connection attempt has expired. Press Connect again.');
  const err = await gscFinish(s.id, code);
  return err ? fail(err) : done('done=1');
}
