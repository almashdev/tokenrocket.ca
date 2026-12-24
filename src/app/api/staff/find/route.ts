import { rankItems } from '@almash/kit/search';
import { menuFor } from '@/features/portal/menu';
import { currentStaff, door } from '@/server/staff-session';
import { json } from '@/server/request';

// The portal's quick find: the pages on this person's menu, then their records (app.staff_find keeps each list's role
// rules). With no words, or from a browser that sends no session, the answer is empty.
export const dynamic = 'force-dynamic';
export async function GET(req: Request): Promise<Response> {
  const q = (new URL(req.url).searchParams.get('q') ?? '').trim().slice(0, 60);
  if (!q) return json({ items: [] });
  const s = await currentStaff();
  if (!s) return json({ signedIn: false, groups: [] });
  const items = menuFor(s.role).flatMap((g) => g.items.map((i) => ({ t: i.label, s: g.label, h: i.href, g: 'pages', w: i.words })));
  const pages = rankItems(items, q, 6).map((i) => ({ title: i.t, sub: i.s ?? '', href: i.h }));
  const found = await door<{ groups: unknown[] }>('staff_read', 'find', { q }).catch(() => null);
  return json({ q, signedIn: true, groups: [...(pages.length ? [{ key: 'pages', label: 'Pages', rows: pages }] : []), ...(found?.groups ?? [])], ...(found ? {} : { message: 'Records could not be searched just now. Pages still work.' }) });
}
