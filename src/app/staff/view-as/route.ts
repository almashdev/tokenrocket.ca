import { cookies } from 'next/headers';
import { env } from '@/lib/env';
import { currentStaff, doorAction } from '@/server/staff-session';
import { VIEW_COOKIE, VIEW_MINUTES, openView, sealView } from '@/server/view-as';
import { DbError, rpc } from '@/lib/db/repo';

// View as (0163): start and Stop. The database decides who may (an Admin, never for a colleague), keeps the time and writes the log.
export const dynamic = 'force-dynamic';
const go = (path: string) => new Response(null, { status: 303, headers: { location: path, 'cache-control': 'no-store' } });
export async function POST(req: Request): Promise<Response> {
  const s = await currentStaff(), f = await req.formData().catch(() => null), jar = await cookies();
  const id = String(f?.get('id') ?? ''), kind = f?.get('kind') === 'investor' ? 'investor' : 'client', list = kind === 'investor' ? '/admin/investors' : '/admin/clients';
  if (f?.get('do') === 'stop') {
    const view = openView(jar.get(VIEW_COOKIE)?.value);
    if (s && view) await doorAction('admin_do', 'view_as_end', { id: view });
    jar.delete(VIEW_COOKIE);
    return go(s ? list : '/sign-in');
  }
  if (!s) return go('/sign-in');
  const no = (m: string) => go(kind === 'investor' ? `${list}?ok=0&m=${encodeURIComponent(m)}` : `${list}?error=${encodeURIComponent(m)}`);
  if (!/^[0-9a-f-]{36}$/.test(id)) return no('Choose whose account to view.');
  try {
    const v = await rpc<{ id: string }>('door', { p_staff: s.id, p_aal: s.aal, p_call: 'admin_do', p_name: 'view_as_start', p: { id, kind } });
    jar.set(VIEW_COOKIE, sealView(v.id), { httpOnly: true, sameSite: 'lax', secure: env.appUrl.startsWith('https://'), path: '/', maxAge: VIEW_MINUTES * 60 });
  } catch (e) { return s.role === 'admin' ? no(e instanceof DbError ? e.message : 'That did not work. Try again in a moment.') : go('/staff'); }
  return go(kind === 'investor' ? '/investor' : '/account');
}
