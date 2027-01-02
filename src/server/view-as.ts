import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { currentStaff } from './staff-session';

// View as (0163): an Admin opens a client's or an investor's account as that person sees it, for 30 minutes, and can change nothing. This cookie
// holds only the id of the view, signed. It works only together with the staff session of the Admin who started it. Every read asks the database
// again (app.view_as_read: role, time and end), and the account's own id never reaches this server.
export const VIEW_COOKIE = 'tr_view_as';
export const VIEW_MINUTES = 30;
export const VIEW_ONLY = 'You are viewing this account as the client sees it. Nothing can be changed here.';
export interface Viewer { view: string; staff: string }
export interface View extends Viewer { live: boolean; kind: 'client' | 'investor' | null; name: string; email: string; until: string }

const mac = (id: string) => createHmac('sha256', env.sessionSecret ?? '').update(`view|${id}`).digest('base64url');
export const sealView = (id: string): string => `${id}.${mac(id)}`;
export function openView(value: string | undefined): string | null {
  const [id, sig] = (value ?? '').split('.');
  if (!id || !sig || !env.sessionSecret || !/^[0-9a-f-]{36}$/.test(id)) return null;
  const a = Buffer.from(mac(id)), b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b) ? id : null;
}
/** The view of this browser, or null when there is none. `live` is false once it ended: the pages then say so, and never fall back to another account. */
export const currentView = cache(async (): Promise<View | null> => {
  const view = openView((await cookies()).get(VIEW_COOKIE)?.value);
  if (!view) return null;
  const s = await currentStaff(), none: View = { view, staff: s?.id ?? '', live: false, kind: null, name: '', email: '', until: '' };
  if (!s || s.role !== 'admin') return none;
  const w = await rpc<Omit<View, 'live' | 'view' | 'staff'>>('view_as_read', { p_view: view, p_staff: s.id, p_name: 'who' }).catch(() => null);
  return w ? { ...none, ...w, live: true } : none;
});
/** True while this browser has a view open, live or ended. Every action of a client, an investor or an emailed link asks this before it does anything. */
export const viewing = async (): Promise<boolean> => openView((await cookies()).get(VIEW_COOKIE)?.value) !== null;
