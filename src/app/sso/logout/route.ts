import { clearCookieHeader } from '@almash/kit/sso';
import { rpc } from '@/lib/db/repo';
import { SLUG } from '@/lib/schema-marker';
import { currentStaff, doorAction } from '@/server/staff-session';
import { cookies } from 'next/headers';
import { VIEW_COOKIE, openView } from '@/server/view-as';

export const dynamic = 'force-dynamic';
export async function POST(): Promise<Response> {
  const s = await currentStaff(), jar = await cookies(), view = openView(jar.get(VIEW_COOKIE)?.value);
  if (s && view) await doorAction('admin_do', 'view_as_end', { id: view });
  if (s) await rpc('session_revoke', { p_sid: s.sid, p_reason: 'sign_out' });
  const headers = new Headers({ location: '/sign-in', 'cache-control': 'no-store' });
  headers.append('set-cookie', clearCookieHeader(SLUG));
  headers.append('set-cookie', `${VIEW_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`);
  return new Response(null, { status: 303, headers });
}
