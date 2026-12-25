import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { CHECK_EVERY_S, HUB_GRACE_S, cookieName, open, type StaffSession } from '@almash/kit/sso';
import { clearSharedReads } from '@almash/kit/db';
import { SLUG } from '@/lib/schema-marker';
import { env } from '@/lib/env';
import { rpc, DbError } from '@/lib/db/repo';

export const STAFF_COOKIE = cookieName(SLUG);
export const ROLE_FROM_HUB: Record<string, string> = { admin: 'admin', sales: 'sales', service: 'delivery', finance: 'finance' };
export const LOCAL_FN = 'break_glass';

export interface Staff { id: string; role: string; sid: string; aal: 'aal2'; local: boolean; session: StaffSession }

/** The signed-in staff member, or null. Checked on every request: the cookie's signature and expiry, the hub check's
 *  age (five minutes plus a thirty minute grace when the hub is silent), revoked sessions and suspended members. */
export const currentStaff = cache(async (): Promise<Staff | null> => {
  const secret = env.sessionSecret;
  if (!secret) return null;
  const s = await open((await cookies()).get(STAFF_COOKIE)?.value, secret);
  if (!s || s.aal !== 'aal2') return null;
  const local = s.functions.includes(LOCAL_FN);
  const nowS = Math.floor(Date.now() / 1000);
  if (!local && nowS - s.checked_at > CHECK_EVERY_S + HUB_GRACE_S) return null;
  if (!(await rpc<boolean>('session_ok', { p_sid: s.sid, p_staff: s.staff_id }))) return null;
  return { id: s.staff_id, role: s.role, sid: s.sid, aal: 'aal2', local, session: s };
});

export async function requireStaff(admin = false): Promise<Staff> {
  const s = await currentStaff();
  if (!s) redirect('/sign-in');
  if (admin && s.role !== 'admin') redirect('/staff');
  return s;
}

/** Staff reads and writes: app.door decides. A refusal comes back as plain words. */
export async function door<T = Record<string, unknown>>(call: 'staff_read' | 'staff_do' | 'admin_read' | 'admin_do', name: string, params: Record<string, unknown> = {}): Promise<T> {
  const s = await requireStaff(call === 'admin_read');   // a page and its layout run together: send others away before the read refuses and counts as a crash
  const r = await rpc<T>('door', { p_staff: s.id, p_aal: s.aal, p_call: call, p_name: name, p: params });
  if (call.endsWith('_do')) clearSharedReads();   // what a save changed is read again by the next visitor
  return r;
}
export async function doorAction(call: 'staff_do' | 'admin_do', name: string, params: Record<string, unknown>): Promise<{ ok: true } | { ok: false; message: string }> {
  try { await door(call, name, params); return { ok: true }; }
  catch (e) { return { ok: false, message: e instanceof DbError ? e.message : 'That did not work. Try again.' }; }
}
