import { env } from '@/lib/env';
import { randomUUID } from 'node:crypto';
import { pickGsc } from '@/integrations/gsc/adapter';
import { currentStaff } from '@/server/staff-session';

// Admin > SEO > Connect: to Google's consent screen with a one-time state kept in a short cookie.
export const dynamic = 'force-dynamic';
const back = (req: Request, q: string) => Response.redirect(new URL(`/admin/seo?${q}`, env.appUrl), 303);
export async function POST(req: Request): Promise<Response> {
  const s = await currentStaff();
  if (!s || s.role !== 'admin') return Response.redirect(new URL('/sign-in', env.appUrl), 303);
  const state = randomUUID();
  const url = (await pickGsc()).consentUrl(state);
  if (!url) return back(req, `error=${encodeURIComponent('The Google app keys are not on the server yet. See the owner steps, then connect.')}`);
  return new Response(null, { status: 303, headers: { location: url, 'set-cookie': `__Host-tokenrocket_gsc=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600` } });
}
